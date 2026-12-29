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
import api from "../api";
import { useAuth } from "../PrivateRouter/AuthContext";
import { GlassMetric } from "./Medicine/CatalogueUI";
import { getPharmacistIdentity } from "./Utils/identity";
import TodayAttendanceCard from "../Components/Attendance/TodayAttendanceCard";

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

const glassCardStyle = {
  background: "linear-gradient(135deg, rgba(255,255,255,0.96) 0%, rgba(255,255,255,0.9) 55%, rgba(220,244,240,0.48) 100%)",
  boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -10px rgba(0, 135, 127, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
};

const glassBlueCardStyle = {
  background: "linear-gradient(135deg, rgba(232,241,252,0.52) 0%, rgba(255,255,255,0.96) 52%, rgba(218,246,241,0.5) 100%)",
  boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.2), 0 6px 18px -10px rgba(0, 135, 127, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
};

export default function PharmacistDashboard() {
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
    : todaySales > 0 ? "Sales recorded today" : "No sales today yet";

  const recentOrders = [...orders]
    .filter((order) => order.orderStatus !== "cancelled")
    .sort((first, second) => new Date(second.orderDate).getTime() - new Date(first.orderDate).getTime())
    .slice(0, 4);

  const healthPercent = stockSummary.total ? Math.round((stockSummary.healthy / stockSummary.total) * 100) : 0;
  const lowPercent = stockSummary.total ? (stockSummary.low / stockSummary.total) * 100 : 0;
  const healthGradient = stockSummary.total
    ? `conic-gradient(#00877F 0% ${healthPercent}%, #087EBD ${healthPercent}% ${healthPercent + lowPercent}%, #dce6ef ${healthPercent + lowPercent}% 100%)`
    : "conic-gradient(#dce6ef 0% 100%)";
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
      tone: "cyan",
      icon: ArrowDownRight,
      title: `${pluralize(lowStockAlertCount, "medicine")} below ${LOW_STOCK_THRESHOLD} units`,
      detail: "Review low and out-of-stock medicines",
    },
    expiryReviewCount > 0 && {
      to: "/pharmacist/expiry",
      tone: "navy",
      icon: Clock3,
      title: `${pluralize(expiryReviewCount, "medicine")} need expiry review`,
      detail: "Expired, due within 90 days, or missing an expiry date",
    },
    pendingPrescriptionCount > 0 && {
      to: "/pharmacist/prescriptions",
      tone: "teal",
      icon: ShoppingCart,
      title: `${pluralize(pendingPrescriptionCount, "prescription")} awaiting billing`,
      detail: "Create or complete the prescription bill",
    },
  ].filter(Boolean);

  return (
    <div className="animate-in fade-in space-y-5">
      <section
        className="relative overflow-hidden rounded-[24px] border border-white/25 px-6 py-7 text-white backdrop-blur-xl sm:px-9 sm:py-8"
        style={{
          background: "linear-gradient(125deg, #082B59 0%, #0A5273 52%, #00877F 100%)",
          boxShadow: "0 20px 44px -20px rgba(8, 43, 89, 0.5), 0 8px 24px -14px rgba(0, 135, 127, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25)",
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.14)_0%,rgba(255,255,255,0.03)_42%,rgba(255,255,255,0)_70%)]"
        />
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-24 h-72 w-72 rounded-full border-[36px] border-white/[0.06]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-[20%] h-56 w-56 rounded-full bg-[#5FE3D4]/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -left-16 bottom-[-70px] h-48 w-48 rounded-full bg-[#087EBD]/25 blur-2xl" />

        <div className="relative max-w-2xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/12 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8FF3E7] backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#5FE3D4] shadow-[0_0_8px_rgba(95,227,212,0.9)]" />
            Pharmacy overview · {todayLabel}
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-[32px]">
            {greeting}, {name} <span aria-hidden="true" className="text-[#7BE9DD]">✦</span>
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/80">
            Here’s what’s happening at your pharmacy today. Keep prescriptions moving and stay ahead of stock alerts.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#27D7C7] to-[#00A99D] px-5 text-xs font-bold text-[#05233D] shadow-[0_10px_22px_-10px_rgba(0,169,157,0.85)] transition hover:from-[#4CE2D4] hover:to-[#00B8AA]"
              to="/pharmacist/sales"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} /> New sale
            </Link>
            <Link
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/25 bg-white/12 px-5 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
              to="/pharmacist/prescriptions"
            >
              <ScanLine className="h-4 w-4 text-[#8FF3E7]" /> Review prescriptions
            </Link>
          </div>
        </div>
        <Pill className="pointer-events-none absolute bottom-7 right-10 hidden h-32 w-32 -rotate-12 text-white/[0.1] sm:block" strokeWidth={1} />
      </section>

      {error && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-800 backdrop-blur-sm"
          role="alert"
        >
          <span>{error}</span>
          <button
            className="cursor-pointer rounded-full border border-rose-300 bg-white px-3.5 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            onClick={() => setRefreshKey((key) => key + 1)}
            type="button"
          >
            Retry
          </button>
        </div>
      )}

      <TodayAttendanceCard summaryPath="/pharmacist/attendance/summary" />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={IndianRupee}
          label="Today's Sales"
          tone="teal"
          trend={dataAvailable ? salesChange : "Loading billing data"}
          value={dataAvailable ? money(todaySales) : "—"}
        />
        <GlassMetric
          icon={ClipboardCheck}
          label="Prescriptions"
          tone="blue"
          trend={dataAvailable ? `${pendingPrescriptionCount} awaiting billing` : "Loading prescriptions"}
          value={dataAvailable ? prescriptions.length : "—"}
        />
        <GlassMetric
          icon={Boxes}
          label="Units in Stock"
          tone="navyTeal"
          trend={dataAvailable ? `Across ${activeMedicines.length} active items` : "Loading inventory"}
          value={dataAvailable ? totalStock.toLocaleString() : "—"}
        />
        <GlassMetric
          direction={lowStockAlertCount > 0 ? "down" : "up"}
          icon={Clock3}
          label="Low Stock Alerts"
          tone="cyan"
          trend={`Below ${LOW_STOCK_THRESHOLD} units`}
          value={dataAvailable ? lowStockAlertCount : "—"}
        />
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.65fr_1fr]">
        <div
          className="relative overflow-hidden rounded-[20px] border border-white/90 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
          style={glassBlueCardStyle}
        >
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -right-12 h-44 w-60 rounded-full bg-teal-100/40 blur-2xl" />
          <div className="relative">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Sales Overview</h3>
                <p className="mt-1 text-xs text-slate-500">Confirmed bill totals for the last 7 days</p>
              </div>
              <span className="inline-flex items-center rounded-full border border-[#00877F]/25 bg-white/90 px-3.5 py-1.5 text-[11px] font-semibold text-[#00877F] shadow-xs">
                Last 7 days
              </span>
            </div>
            <div className="mt-5 flex flex-wrap items-baseline gap-2.5">
              <p className="text-3xl font-extrabold tracking-tight text-[#082B59]">
                {dataAvailable ? money(weeklySales) : "—"}
              </p>
              {dataAvailable && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e2f7f3] px-2.5 py-1 text-[11px] font-semibold text-[#007a73]">
                  {todaySales >= yesterdaySales ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                  {salesChange}
                </span>
              )}
            </div>
            <div className="mt-6 flex h-36 items-end gap-2 sm:gap-3">
              {weekDays.map((day) => {
                const isToday = day.key === todayKey;
                const heightPct = dataAvailable ? Math.max(day.amount > 0 ? 8 : 3, (day.amount / maxDailySales) * 100) : 3;
                return (
                  <div key={day.key} className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <div
                      className={`w-full rounded-xl transition-all duration-300 ${
                        isToday
                          ? "bg-gradient-to-t from-[#082B59] to-[#00A99D] shadow-[0_8px_18px_-8px_rgba(0,135,127,0.5)]"
                          : "bg-gradient-to-t from-[#cfe2f2] to-[#c7ede8] group-hover:from-[#087EBD] group-hover:to-[#00A99D]"
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={`${day.label}: ${money(day.amount)}`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex justify-between gap-2 text-[11px] font-semibold text-slate-500">
              {weekDays.map((day) => (
                <span
                  key={day.key}
                  className={`flex-1 text-center ${day.key === todayKey ? "text-[#082B59]" : ""}`}
                >
                  {day.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div
          className="relative overflow-hidden rounded-[20px] border border-white/90 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
          style={glassCardStyle}
        >
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -right-10 h-40 w-40 rounded-full bg-[#dce8f8]/50 blur-2xl" />
          <div className="relative flex h-full flex-col">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Stock Health</h3>
                <p className="mt-1 text-xs text-slate-500">Active medicine stock levels</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-[#e2faf5] to-[#b8ece3] text-[#00877F] shadow-xs">
                <Boxes className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-6 flex flex-1 items-center gap-5">
              <div
                className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full shadow-[0_10px_24px_-12px_rgba(8,43,89,0.28)]"
                style={{ background: healthGradient }}
              >
                <div className="flex h-[84px] w-[84px] flex-col items-center justify-center rounded-full bg-white/95 shadow-inner">
                  <span className="text-xl font-extrabold text-[#082B59]">{dataAvailable ? `${healthPercent}%` : "—"}</span>
                  <span className="text-[10px] font-medium text-slate-500">Healthy</span>
                </div>
              </div>
              <div className="flex-1 space-y-3">
                {[
                  ["Healthy stock", stockSummary.healthy, "bg-[#00877F]"],
                  ["Low stock", stockSummary.low, "bg-[#087EBD]"],
                  ["Out of stock", stockSummary.out, "bg-slate-300"],
                ].map(([label, count, color]) => (
                  <div key={label} className="flex items-center gap-2.5">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${color}`} />
                    <span className="flex-1 text-xs font-medium text-slate-600">{label}</span>
                    <span className="text-[11px] font-bold text-[#082B59]">{dataAvailable ? pluralize(count, "item") : "—"}</span>
                  </div>
                ))}
              </div>
            </div>
            <Link
              className="mt-6 flex cursor-pointer items-center justify-between border-t border-slate-200/70 pt-4 text-xs font-bold text-[#00877F] transition hover:text-[#082B59]"
              to="/pharmacist/inventory"
            >
              View inventory <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div
          className="relative overflow-hidden rounded-[20px] border border-white/90 ring-1 ring-[#00877F]/15 backdrop-blur-md"
          style={glassCardStyle}
        >
          <div className="flex items-center justify-between border-b border-slate-200/60 px-5 py-4 sm:px-6">
            <div>
              <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Recent Activity</h3>
              <p className="mt-1 text-xs text-slate-500">Latest pharmacy bills</p>
            </div>
            <Link
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#00877F]/25 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-[#00877F] transition hover:bg-[#e5f6f3]"
              to="/pharmacist/sales"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-200/50 px-5 sm:px-6">
            {recentOrders.map((order) => {
              const firstMedicine = order.items?.[0]?.medicineName || "Pharmacy bill";
              const itemCount = order.items?.length || 0;
              const status = order.orderStatus === "draft"
                ? "Draft"
                : `${String(order.paymentStatus || "confirmed").charAt(0).toUpperCase()}${String(order.paymentStatus || "confirmed").slice(1)}`;
              const statusColor = order.orderStatus === "draft"
                ? "bg-[#e3f5fc] text-[#087EBD]"
                : order.paymentStatus === "paid"
                  ? "bg-[#e0f7ee] text-[#00877F]"
                  : "bg-[#eaf1fa] text-[#082B59]";
              return (
                <div key={order.id} className="flex items-center gap-3.5 py-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-[#e2faf5] to-[#c4f0e8] text-[11px] font-extrabold text-[#00877F] shadow-xs">
                    {firstMedicine.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[#082B59]">
                      {firstMedicine}{itemCount > 1 ? ` +${itemCount - 1} more` : ""}
                    </p>
                    <p className="mt-1 truncate text-[11px] text-slate-500">
                      {order.customerName || "Customer"} · {shortDate(order.orderDate)}
                    </p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-[10px] font-semibold ${statusColor}`}>
                    {status}
                  </span>
                </div>
              );
            })}
            {dataAvailable && recentOrders.length === 0 && (
              <p className="py-10 text-center text-xs text-slate-500">No billing activity yet.</p>
            )}
            {!dataAvailable && (
              <p className="py-10 text-center text-xs text-slate-500">
                {isLoading ? "Loading billing activity…" : "Billing activity is unavailable."}
              </p>
            )}
          </div>
        </div>

        <div
          className="relative overflow-hidden rounded-[20px] border border-white/90 ring-1 ring-[#00877F]/15 backdrop-blur-md"
          style={glassBlueCardStyle}
        >
          <div className="flex items-center justify-between border-b border-slate-200/60 px-5 py-4 sm:px-6">
            <div>
              <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Needs Attention</h3>
              <p className="mt-1 text-xs text-slate-500">Items requiring pharmacy review</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59] shadow-xs">
              <TrendingUp className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="space-y-3 p-5 sm:p-6">
            {attentionItems.map((item) => {
              const Icon = item.icon;
              const styles = {
                cyan: {
                  wrap: "border-[#087EBD]/20 bg-white/80 hover:border-[#087EBD]/40 hover:bg-white",
                  icon: "bg-[#e3f5fc] text-[#087EBD]",
                },
                navy: {
                  wrap: "border-[#082B59]/15 bg-white/80 hover:border-[#082B59]/35 hover:bg-white",
                  icon: "bg-[#eaf1fa] text-[#082B59]",
                },
                teal: {
                  wrap: "border-[#00877F]/20 bg-white/80 hover:border-[#00877F]/40 hover:bg-white",
                  icon: "bg-[#e2f7f3] text-[#00877F]",
                },
              };
              const toneStyle = styles[item.tone];
              return (
                <Link
                  key={item.to}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 shadow-[0_6px_16px_-14px_rgba(8,43,89,0.2)] backdrop-blur-sm transition ${toneStyle.wrap}`}
                  to={item.to}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${toneStyle.icon}`}>
                    <Icon className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-bold text-[#082B59]">{item.title}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-500">{item.detail}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#00877F]" />
                </Link>
              );
            })}
            {dataAvailable && attentionItems.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">Nothing needs attention right now.</p>
            )}
            {!dataAvailable && (
              <p className="py-6 text-center text-xs text-slate-500">
                {isLoading ? "Loading alerts…" : "Alerts are unavailable until dashboard data loads."}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
