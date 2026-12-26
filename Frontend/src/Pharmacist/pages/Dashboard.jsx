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
import { MetricCard } from "../components/SectionPage";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { getPharmacistIdentity } from "../utils/identity";

const sales = [32, 46, 38, 55, 48, 64, 51, 72, 58, 79, 62, 88, 68, 82, 70, 94, 76, 87, 65, 98, 81, 90, 73, 100, 86, 96, 77, 91];

const activity = [
  { name: "Amoxicillin 500mg", detail: "Prescription #RX-2048 · 10:42 AM", state: "Dispensed", color: "bg-teal-100 text-teal-700", initials: "AM" },
  { name: "Vitamin D3 60,000 IU", detail: "Walk-in sale · 10:28 AM", state: "Completed", color: "bg-blue-100 text-blue-700", initials: "VD" },
  { name: "Metformin 850mg", detail: "Prescription #RX-2045 · 10:05 AM", state: "Processing", color: "bg-amber-100 text-amber-700", initials: "ME" },
];

export default function Dashboard() {
  const { user } = useAuth();
  const { name } = getPharmacistIdentity(user);

  return (
    <div className="space-y-6 animate-in fade-in">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#092b49] via-[#0b4660] to-[#087f7c] px-6 py-7 text-white shadow-xl shadow-teal-950/10 sm:px-9 sm:py-9">
        <div className="pointer-events-none absolute -right-10 -top-24 h-72 w-72 rounded-full border-[36px] border-white/[0.06]" />
        <div className="pointer-events-none absolute bottom-[-100px] right-[25%] h-52 w-52 rounded-full bg-teal-300/10 blur-2xl" />
        <div className="relative max-w-2xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-teal-200/20 bg-white/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-100">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-300" /> Pharmacy overview · Friday, 26 December
          </div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-[32px]">Good morning, {name} <span aria-hidden="true">✦</span></h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-200">Here’s what’s happening at your pharmacy today. Keep prescriptions moving and stay ahead of stock alerts.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/pharmacist/sales" className="inline-flex items-center gap-2 rounded-xl bg-teal-400 px-4 py-2.5 text-xs font-bold text-[#07334a] shadow-lg shadow-teal-950/20 transition hover:bg-teal-300"><Plus className="h-4 w-4" /> New sale</Link>
            <Link to="/pharmacist/prescriptions" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/15"><ScanLine className="h-4 w-4" /> Review prescriptions</Link>
          </div>
        </div>
        <Pill className="absolute bottom-8 right-10 hidden h-32 w-32 -rotate-12 text-white/[0.09] sm:block" strokeWidth={1} />
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Today's sales" value="₹24,680" change="+12.8% compared to yesterday" icon={IndianRupee} tone="teal" />
        <MetricCard label="Prescriptions" value="38" change="8 awaiting review" icon={ClipboardCheck} tone="blue" />
        <MetricCard label="Items in stock" value="1,284" change="Across 216 medicines" icon={Boxes} tone="teal" />
        <MetricCard label="Low stock alerts" value="12" change="Needs attention today" icon={Clock3} tone="amber" />
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.65fr_1fr]">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Sales overview</h3>
              <p className="mt-1 text-xs text-slate-500">Your revenue performance this week</p>
            </div>
            <button className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600">This week</button>
          </div>
          <div className="mt-5 flex items-end gap-2">
            <p className="text-2xl font-bold tracking-tight text-slate-900">₹1,84,290</p>
            <span className="mb-1 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600"><ArrowUpRight className="h-3.5 w-3.5" /> 8.4%</span>
          </div>
          <div className="mt-5 flex h-36 items-end gap-1.5 sm:gap-2">
            {sales.map((height, index) => (
              <div key={index} className="group relative flex h-full flex-1 items-end">
                <div
                  className={`w-full rounded-t-[4px] transition-colors ${index === 23 ? "bg-teal-500" : "bg-teal-100 group-hover:bg-teal-300"}`}
                  style={{ height: `${height}%` }}
                  title={`Sales activity ${index + 1}`}
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-between text-[10px] font-medium text-slate-400">
            <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <div className="flex items-start justify-between">
            <div><h3 className="text-sm font-bold text-slate-800">Stock health</h3><p className="mt-1 text-xs text-slate-500">Current inventory status</p></div>
            <span className="rounded-lg bg-teal-50 p-2 text-teal-700"><Boxes className="h-4 w-4" /></span>
          </div>
          <div className="mt-6 flex items-center gap-5">
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full" style={{ background: "conic-gradient(#0d9488 0% 72%, #f59e0b 72% 88%, #e2e8f0 88% 100%)" }}>
              <div className="flex h-[82px] w-[82px] flex-col items-center justify-center rounded-full bg-white"><span className="text-xl font-bold text-slate-900">72%</span><span className="text-[9px] text-slate-500">Healthy</span></div>
            </div>
            <div className="flex-1 space-y-3">
              {[["Healthy stock", "928 items", "bg-teal-500"], ["Low stock", "204 items", "bg-amber-400"], ["Out of stock", "152 items", "bg-slate-300"]].map(([label, count, color]) => (
                <div key={label} className="flex items-center gap-2.5"><span className={`h-2 w-2 rounded-full ${color}`} /><span className="flex-1 text-[11px] text-slate-600">{label}</span><span className="text-[10px] font-semibold text-slate-700">{count}</span></div>
              ))}
            </div>
          </div>
          <Link to="/pharmacist/inventory" className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-semibold text-teal-700 hover:text-teal-800">View inventory <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <div><h3 className="text-sm font-bold text-slate-800">Recent activity</h3><p className="mt-1 text-xs text-slate-500">Latest pharmacy transactions</p></div>
            <Link to="/pharmacist/sales" className="text-xs font-semibold text-teal-700 hover:text-teal-800">View all</Link>
          </div>
          <div className="divide-y divide-slate-100 px-5 sm:px-6">
            {activity.map((item) => (
              <div key={item.name} className="flex items-center gap-3 py-4">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-bold ${item.color}`}>{item.initials}</span>
                <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-slate-800">{item.name}</p><p className="mt-1 truncate text-[10px] text-slate-500">{item.detail}</p></div>
                <span className={`rounded-full px-2.5 py-1 text-[9px] font-semibold ${item.state === "Processing" ? "bg-amber-50 text-amber-700" : "bg-teal-50 text-teal-700"}`}>{item.state}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <div><h3 className="text-sm font-bold text-slate-800">Needs attention</h3><p className="mt-1 text-xs text-slate-500">A few things to check today</p></div>
            <span className="rounded-lg bg-amber-50 p-2 text-amber-600"><TrendingUp className="h-4 w-4" /></span>
          </div>
          <div className="space-y-3 p-5 sm:p-6">
            <Link to="/pharmacist/inventory" className="flex items-center gap-3 rounded-xl border border-amber-100 bg-amber-50/60 p-3.5 transition hover:bg-amber-50">
              <span className="rounded-lg bg-white p-2 text-amber-600 shadow-sm"><ArrowDownRight className="h-4 w-4" /></span>
              <span className="flex-1"><span className="block text-xs font-semibold text-slate-800">12 medicines running low</span><span className="mt-1 block text-[10px] text-slate-500">Review reorder levels</span></span><ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
            <Link to="/pharmacist/expiry" className="flex items-center gap-3 rounded-xl border border-rose-100 bg-rose-50/60 p-3.5 transition hover:bg-rose-50">
              <span className="rounded-lg bg-white p-2 text-rose-600 shadow-sm"><Clock3 className="h-4 w-4" /></span>
              <span className="flex-1"><span className="block text-xs font-semibold text-slate-800">6 batches expiring soon</span><span className="mt-1 block text-[10px] text-slate-500">Within the next 90 days</span></span><ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
            <Link to="/pharmacist/prescriptions" className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 transition hover:bg-blue-50">
              <span className="rounded-lg bg-white p-2 text-blue-600 shadow-sm"><ShoppingCart className="h-4 w-4" /></span>
              <span className="flex-1"><span className="block text-xs font-semibold text-slate-800">8 prescriptions to review</span><span className="mt-1 block text-[10px] text-slate-500">Customers are waiting</span></span><ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
