import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  ClipboardCheck,
  Clock3,
  IndianRupee,
  Pill,
  Plus,
  ScanLine,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { MetricCard } from "../components/SectionPage";
import { getPharmacistIdentity } from "../utils/identity";

const DAY_MS = 24 * 60 * 60 * 1000;
const LOW_STOCK_THRESHOLD = 20;
const EXPIRY_WARNING_DAYS = 90;
const INITIAL_DATE = new Date();

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateKeyFromValue(value) {
  if (!value) return "";
  const match = String(value).match(/^\d{4}-\d{2}-\d{2}/);
  if (match && Number.isFinite(new Date(`${match[0]}T00:00:00.000Z`).getTime())) {
    return match[0];
  }
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? localDateKey(parsed) : "";
}

function daysUntil(expiryDate, todayKey) {
  const expiryKey = dateKeyFromValue(expiryDate);
  if (!expiryKey) return null;
  const expiryTime = new Date(`${expiryKey}T00:00:00.000Z`).getTime();
  const todayTime = new Date(`${todayKey}T00:00:00.000Z`).getTime();
  return Math.round((expiryTime - todayTime) / DAY_MS);
}

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function shortDate(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export default function Dashboard() {
  const { user } = useAuth();
  const { name } = getPharmacistIdentity(user);
  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [currentTime, setCurrentTime] = useState(INITIAL_DATE);

  useEffect(() => {
    let active = true;

    const loadDashboard = async () => {
      setCurrentTime(new Date());
      setIsLoading(true);
      try {
        const [medicineResponse, prescriptionResponse, orderResponse] = await Promise.all([
          api.get("/medicines"),
          api.get("/prescriptions"),
          api.get("/pharmacy-orders"),
        ]);
        const medicines = medicineResponse.data.medicines;
        const prescriptions = prescriptionResponse.data.prescriptions;
        const orders = orderResponse.data.orders;
        if (!Array.isArray(medicines) || !Array.isArray(prescriptions) || !Array.isArray(orders)) {
          throw new Error("The dashboard received an invalid response from the server.");
        }
        if (!active) return;
        setDashboardData({ medicines, prescriptions, orders });
        setError("");
      } catch (requestError) {
        if (!active) return;
        setError(requestError.response?.data?.message || requestError.message || "Could not load pharmacy dashboard data.");
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadDashboard();
    const intervalId = window.setInterval(loadDashboard, 60_000);
    window.addEventListener("focus", loadDashboard);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", loadDashboard);
    };
  }, [refreshKey]);

  const medicines = dashboardData?.medicines || [];
  const prescriptions = dashboardData?.prescriptions || [];
  const orders = dashboardData?.orders || [];
  const dataAvailable = dashboardData !== null;
  const todayKey = localDateKey(currentTime);

  const activeMedicines = medicines.filter((medicine) => medicine.status === "active");
  const stockSummary = useMemo(() => {
    const healthy = activeMedicines.filter((medicine) => Number(medicine.stockQuantity || 0) >= LOW_STOCK_THRESHOLD).length;
    const low = activeMedicines.filter((medicine) => {
      const quantity = Number(medicine.stockQuantity || 0);
      return quantity > 0 && quantity < LOW_STOCK_THRESHOLD;
    }).length;
    const out = activeMedicines.filter((medicine) => Number(medicine.stockQuantity || 0) <= 0).length;
    return { healthy, low, out, total: activeMedicines.length };
  }, [activeMedicines]);
  const totalStock = medicines.reduce((total, medicine) => total + (Number(medicine.stockQuantity) || 0), 0);
  const lowStockAlertCount = activeMedicines.filter((medicine) => (
    Number(medicine.stockQuantity || 0) < LOW_STOCK_THRESHOLD
  )).length;
  const pendingPrescriptionCount = prescriptions.filter((prescription) => (
    !prescription.billingOrder || prescription.billingOrder.orderStatus === "draft"
  )).length;
  const expiryReviewCount = medicines.filter((medicine) => {
    if (Number(medicine.stockQuantity || 0) <= 0) return false;
    const days = daysUntil(medicine.expiryDate, todayKey);
    return days === null || days <= EXPIRY_WARNING_DAYS;
  }).length;

  const confirmedOrders = orders.filter((order) => order.orderStatus === "confirmed");
  const salesByDate = new Map();
  confirmedOrders.forEach((order) => {
    const dateKey = dateKeyFromValue(order.orderDate);
    if (!dateKey) return;
    salesByDate.set(dateKey, (salesByDate.get(dateKey) || 0) + (Number(order.totalAmount) || 0));
  });
  const todaySales = salesByDate.get(todayKey) || 0;
  const yesterday = new Date(currentTime.getTime());
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdaySales = salesByDate.get(localDateKey(yesterday)) || 0;
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(currentTime.getTime());
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    return {
      key: localDateKey(date),
      label: new Intl.DateTimeFormat("en-IN", { weekday: "short" }).format(date),
      amount: salesByDate.get(localDateKey(date)) || 0,
    };
  });
  const weeklySales = weekDays.reduce((total, day) => total + day.amount, 0);
  const maxDailySales = Math.max(1, ...weekDays.map((day) => day.amount));
  const salesChange = yesterdaySales > 0
    ? `${Math.abs(((todaySales - yesterdaySales) / yesterdaySales) * 100).toFixed(1)}% ${todaySales >= yesterdaySales ? "up" : "down"} vs yesterday`
    : todaySales > 0 ? "Sales recorded today; none yesterday" : "No sales today or yesterday";

  const recentOrders = [...orders]
    .filter((order) => order.orderStatus !== "cancelled")
    .sort((first, second) => new Date(second.orderDate).getTime() - new Date(first.orderDate).getTime())
    .slice(0, 4);

  const healthPercent = stockSummary.total ? Math.round((stockSummary.healthy / stockSummary.total) * 100) : 0;
  const lowPercent = stockSummary.total ? (stockSummary.low / stockSummary.total) * 100 : 0;
  const healthGradient = stockSummary.total
    ? `conic-gradient(#0d9488 0% ${healthPercent}%, #f59e0b ${healthPercent}% ${healthPercent + lowPercent}%, #e2e8f0 ${healthPercent + lowPercent}% 100%)`
    : "conic-gradient(#e2e8f0 0% 100%)";
  const currentHour = currentTime.getHours();
  const greeting = currentHour < 12 ? "Good morning" : currentHour < 18 ? "Good afternoon" : "Good evening";
  const todayLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(currentTime);

  const attentionItems = [
    lowStockAlertCount > 0 && {
      to: "/pharmacist/inventory",
      color: "amber",
      icon: ArrowDownRight,
      title: `${pluralize(lowStockAlertCount, "medicine")} below ${LOW_STOCK_THRESHOLD} units`,
      detail: "Review low and out-of-stock medicines",
    },
    expiryReviewCount > 0 && {
      to: "/pharmacist/expiry",
      color: "rose",
      icon: Clock3,
      title: `${pluralize(expiryReviewCount, "medicine")} need expiry review`,
      detail: "Expired, due within 90 days, or missing an expiry date",
    },
    pendingPrescriptionCount > 0 && {
      to: "/pharmacist/prescriptions",
      color: "blue",
      icon: ShoppingCart,
      title: `${pluralize(pendingPrescriptionCount, "prescription")} awaiting billing`,
      detail: "Create or complete the prescription bill",
    },
  ].filter(Boolean);

  return (
    <div className="animate-in fade-in space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#092b49] via-[#0b4660] to-[#087f7c] px-6 py-7 text-white shadow-xl shadow-teal-950/10 sm:px-9 sm:py-9">
        <div className="pointer-events-none absolute -right-10 -top-24 h-72 w-72 rounded-full border-[36px] border-white/[0.06]" />
        <div className="pointer-events-none absolute bottom-[-100px] right-[25%] h-52 w-52 rounded-full bg-teal-300/10 blur-2xl" />
        <div className="relative max-w-2xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-teal-200/20 bg-white/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-100">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-300" /> Pharmacy overview · {todayLabel}
          </div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-[32px]">{greeting}, {name} <span aria-hidden="true">✦</span></h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-200">Here’s what’s happening at your pharmacy today. Keep prescriptions moving and stay ahead of stock alerts.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/pharmacist/sales" className="inline-flex items-center gap-2 rounded-xl bg-teal-400 px-4 py-2.5 text-xs font-bold text-[#07334a] shadow-lg shadow-teal-950/20 transition hover:bg-teal-300"><Plus className="h-4 w-4" /> New sale</Link>
            <Link to="/pharmacist/prescriptions" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/15"><ScanLine className="h-4 w-4" /> Review prescriptions</Link>
          </div>
        </div>
        <Pill className="absolute bottom-8 right-10 hidden h-32 w-32 -rotate-12 text-white/[0.09] sm:block" strokeWidth={1} />
      </section>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
          <span>{error}</span>
          <button className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold hover:bg-rose-100" onClick={() => setRefreshKey((key) => key + 1)} type="button">
            Retry
          </button>
        </div>
      )}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Today's sales" value={dataAvailable ? money(todaySales) : "—"} change={dataAvailable ? salesChange : "Loading billing data"} icon={IndianRupee} tone="teal" />
        <MetricCard label="Prescriptions" value={dataAvailable ? prescriptions.length : "—"} change={dataAvailable ? `${pendingPrescriptionCount} awaiting billing` : "Loading prescription data"} icon={ClipboardCheck} tone="blue" />
        <MetricCard label="Individual units in stock" value={dataAvailable ? totalStock.toLocaleString() : "—"} change={dataAvailable ? `Across ${activeMedicines.length} active medicines` : "Loading inventory data"} icon={Boxes} tone="teal" />
        <MetricCard label="Low stock alerts" value={dataAvailable ? lowStockAlertCount : "—"} change={`Active medicines below ${LOW_STOCK_THRESHOLD} units`} icon={Clock3} tone="amber" />
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.65fr_1fr]">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Sales overview</h3>
              <p className="mt-1 text-xs text-slate-500">Confirmed bill totals for the last 7 days</p>
            </div>
            <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600">Last 7 days</span>
          </div>
          <div className="mt-5 flex items-end gap-2">
            <p className="text-2xl font-bold tracking-tight text-slate-900">{dataAvailable ? money(weeklySales) : "—"}</p>
            {dataAvailable && (
              <span className={`mb-1 inline-flex items-center gap-1 text-[11px] font-semibold ${todaySales >= yesterdaySales ? "text-emerald-600" : "text-rose-600"}`}>
                {todaySales >= yesterdaySales ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                {salesChange}
              </span>
            )}
          </div>
          <div className="mt-5 flex h-36 items-end gap-1.5 sm:gap-2">
            {weekDays.map((day) => (
              <div key={day.key} className="group relative flex h-full flex-1 items-end">
                <div
                  className={`w-full rounded-t-[4px] transition-colors ${day.key === todayKey ? "bg-teal-500" : "bg-teal-100 group-hover:bg-teal-300"}`}
                  style={{ height: `${dataAvailable ? Math.max(day.amount > 0 ? 4 : 0, (day.amount / maxDailySales) * 100) : 0}%` }}
                  title={`${day.label}: ${money(day.amount)}`}
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-between text-[10px] font-medium text-slate-400">
            {weekDays.map((day) => <span key={day.key}>{day.label}</span>)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <div className="flex items-start justify-between">
            <div><h3 className="text-sm font-bold text-slate-800">Stock health</h3><p className="mt-1 text-xs text-slate-500">Active medicine stock levels</p></div>
            <span className="rounded-lg bg-teal-50 p-2 text-teal-700"><Boxes className="h-4 w-4" /></span>
          </div>
          <div className="mt-6 flex items-center gap-5">
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full" style={{ background: healthGradient }}>
              <div className="flex h-[82px] w-[82px] flex-col items-center justify-center rounded-full bg-white"><span className="text-xl font-bold text-slate-900">{dataAvailable ? `${healthPercent}%` : "—"}</span><span className="text-[9px] text-slate-500">Healthy</span></div>
            </div>
            <div className="flex-1 space-y-3">
              {[
                ["Healthy stock", stockSummary.healthy, "bg-teal-500"],
                ["Low stock", stockSummary.low, "bg-amber-400"],
                ["Out of stock", stockSummary.out, "bg-slate-300"],
              ].map(([label, count, color]) => (
                <div key={label} className="flex items-center gap-2.5"><span className={`h-2 w-2 rounded-full ${color}`} /><span className="flex-1 text-[11px] text-slate-600">{label}</span><span className="text-[10px] font-semibold text-slate-700">{dataAvailable ? pluralize(count, "medicine") : "—"}</span></div>
              ))}
            </div>
          </div>
          <Link to="/pharmacist/inventory" className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-semibold text-teal-700 hover:text-teal-800">View inventory <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <div><h3 className="text-sm font-bold text-slate-800">Recent activity</h3><p className="mt-1 text-xs text-slate-500">Latest pharmacy bills</p></div>
            <Link to="/pharmacist/sales" className="text-xs font-semibold text-teal-700 hover:text-teal-800">View all</Link>
          </div>
          <div className="divide-y divide-slate-100 px-5 sm:px-6">
            {recentOrders.map((order) => {
              const firstMedicine = order.items?.[0]?.medicineName || "Pharmacy bill";
              const itemCount = order.items?.length || 0;
              const status = order.orderStatus === "draft"
                ? "Draft"
                : `${String(order.paymentStatus || "confirmed").charAt(0).toUpperCase()}${String(order.paymentStatus || "confirmed").slice(1)}`;
              const statusColor = order.orderStatus === "draft"
                ? "bg-amber-50 text-amber-700"
                : order.paymentStatus === "paid" ? "bg-teal-50 text-teal-700" : "bg-blue-50 text-blue-700";
              return (
                <div key={order.id} className="flex items-center gap-3 py-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-[11px] font-bold text-teal-700">{firstMedicine.slice(0, 2).toUpperCase()}</span>
                  <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-slate-800">{firstMedicine}{itemCount > 1 ? ` +${itemCount - 1} more` : ""}</p><p className="mt-1 truncate text-[10px] text-slate-500">{order.customerName || "Customer"} · {shortDate(order.orderDate)}</p></div>
                  <span className={`rounded-full px-2.5 py-1 text-[9px] font-semibold ${statusColor}`}>{status}</span>
                </div>
              );
            })}
            {dataAvailable && recentOrders.length === 0 && <p className="py-8 text-center text-xs text-slate-500">No billing activity yet.</p>}
            {!dataAvailable && <p className="py-8 text-center text-xs text-slate-500">{isLoading ? "Loading billing activity…" : "Billing activity is unavailable."}</p>}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <div><h3 className="text-sm font-bold text-slate-800">Needs attention</h3><p className="mt-1 text-xs text-slate-500">Items requiring pharmacy review</p></div>
            <span className="rounded-lg bg-amber-50 p-2 text-amber-600"><TrendingUp className="h-4 w-4" /></span>
          </div>
          <div className="space-y-3 p-5 sm:p-6">
            {attentionItems.map((item) => {
              const Icon = item.icon;
              const styles = {
                amber: "border-amber-100 bg-amber-50/60 hover:bg-amber-50 text-amber-600",
                rose: "border-rose-100 bg-rose-50/60 hover:bg-rose-50 text-rose-600",
                blue: "border-blue-100 bg-blue-50/60 hover:bg-blue-50 text-blue-600",
              };
              return (
                <Link key={item.to} to={item.to} className={`flex items-center gap-3 rounded-xl border p-3.5 transition ${styles[item.color]}`}>
                  <span className="rounded-lg bg-white p-2 shadow-sm"><Icon className="h-4 w-4" /></span>
                  <span className="flex-1"><span className="block text-xs font-semibold text-slate-800">{item.title}</span><span className="mt-1 block text-[10px] text-slate-500">{item.detail}</span></span><ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
              );
            })}
            {dataAvailable && attentionItems.length === 0 && <p className="py-4 text-center text-xs text-slate-500">Nothing needs attention right now.</p>}
            {!dataAvailable && <p className="py-4 text-center text-xs text-slate-500">{isLoading ? "Loading alerts…" : "Alerts are unavailable until dashboard data loads."}</p>}
          </div>
        </div>
      </section>
    </div>
  );
}
