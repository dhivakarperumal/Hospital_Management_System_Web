import {
  Activity,
  BarChart3,
  Boxes,
  ChevronDown,
  ClipboardList,
  Clock3,
  FilePlus2,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  PackageSearch,
  Pill,
  ShoppingCart,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import api from "../api";
import { useAuth } from "../PrivateRouter/AuthContext";
import { getPharmacistIdentity } from "./Utils/identity";

const DAY_MS = 24 * 60 * 60 * 1000;

function countExpiryAttention(medicines) {
  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());

  return medicines.filter((medicine) => {
    if (Number(medicine.stockQuantity || 0) <= 0) return false;
    if (!medicine.expiryDate) return true;

    const expiryDate = String(medicine.expiryDate).slice(0, 10);
    const expiryTime = new Date(`${expiryDate}T00:00:00.000Z`).getTime();
    if (!Number.isFinite(expiryTime)) return false;
    const daysUntilExpiry = Math.round((expiryTime - todayUtc) / DAY_MS);
    return daysUntilExpiry <= 30;
  }).length;
}

const navigation = [
  { label: "Dashboard", path: "/pharmacist", icon: LayoutDashboard, end: true },
  {
    label: "Medicine",
    icon: Pill,
    badgeKey: "medicineCount",
    children: [
      { label: "All Medicines", path: "/pharmacist/medicines/all", icon: ListChecks, badgeKey: "medicineCount" },
      { label: "Add Medicine", path: "/pharmacist/medicines/add", icon: FilePlus2 },
      { label: "Category", path: "/pharmacist/medicines/categories", icon: FolderKanban, badgeKey: "categoryCount" },
      { label: "Medicine Type", path: "/pharmacist/medicines/types", icon: Pill, badgeKey: "medicineTypeCount" },
      { label: "Inventory Management", path: "/pharmacist/inventory", icon: Boxes, badgeKey: "inStockMedicineCount" },
      { label: "Expiry Management", path: "/pharmacist/expiry", icon: Clock3, badgeKey: "expiry" },
    ],
  },
  { label: "Prescriptions", path: "/pharmacist/prescriptions", icon: ClipboardList, badgeKey: "prescriptions" },
  { label: "Sales & Billing", path: "/pharmacist/sales", icon: ShoppingCart },
  { label: "Attendance", path: "/pharmacist/attendance/summary", icon: Clock3 },
  { label: "Reports & Analytics", path: "/pharmacist/reports", icon: BarChart3 },
];

export default function PharmacistSidebar({ isOpen, onClose }) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { name, email, roleLabel, initials, avatarUrl } = getPharmacistIdentity(user);
  const [sidebarCounts, setSidebarCounts] = useState({});
  const [medicinesOpen, setMedicinesOpen] = useState(() =>
    pathname.startsWith("/pharmacist/medicines") ||
    pathname === "/pharmacist/inventory" ||
    pathname === "/pharmacist/expiry"
  );

  useEffect(() => {
    let active = true;

    const loadCounts = async () => {
      const [prescriptionsResult, medicinesResult, categoriesResult, typesResult] = await Promise.allSettled([
        api.get("/prescriptions"),
        api.get("/medicines"),
        api.get("/medicine-categories"),
        api.get("/medicine-types"),
      ]);

      if (!active) return;
      const medicines = medicinesResult.status === "fulfilled" &&
        Array.isArray(medicinesResult.value.data.medicines)
        ? medicinesResult.value.data.medicines
        : null;
      setSidebarCounts({
        prescriptions: prescriptionsResult.status === "fulfilled" &&
          Array.isArray(prescriptionsResult.value.data.prescriptions)
          ? prescriptionsResult.value.data.prescriptions.length
          : null,
        medicineCount: medicines?.length ?? null,
        inStockMedicineCount: medicines
          ? medicines.filter((medicine) => Number(medicine.stockQuantity || 0) > 0).length
          : null,
        expiry: medicines ? countExpiryAttention(medicines) : null,
        categoryCount: categoriesResult.status === "fulfilled" &&
          Array.isArray(categoriesResult.value.data.categories)
          ? categoriesResult.value.data.categories.length
          : null,
        medicineTypeCount: typesResult.status === "fulfilled" &&
          Array.isArray(typesResult.value.data.medicineTypes)
          ? typesResult.value.data.medicineTypes.length
          : null,
      });
    };

    loadCounts();
    const intervalId = window.setInterval(loadCounts, 60_000);
    window.addEventListener("focus", loadCounts);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", loadCounts);
    };
  }, [pathname]);

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col bg-[#08243e] text-white shadow-xl shadow-slate-950/10 transition-transform duration-300 lg:translate-x-0 ${
        isOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="flex h-[88px] items-center gap-3 border-b border-white/10 px-6">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-300 to-teal-600 shadow-lg shadow-teal-900/40">
          <Activity className="h-6 w-6 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold tracking-tight">Q Techx Hospital</p>
          <p className="mt-0.5 text-[11px] font-medium text-slate-400">Pharmacy workspace</p>
        </div>
        <button
          aria-label="Close navigation"
          className="rounded-lg p-2 text-slate-400 hover:bg-white/10 lg:hidden"
          onClick={onClose}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-5 pb-2 pt-7 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
        Workspace
      </div>
      <nav aria-label="Pharmacist navigation" className="flex-1 space-y-1 overflow-y-auto px-3 pb-5">
        {navigation.map(({ label, path, icon: Icon, end, badgeKey, children }) => {
          const badge = badgeKey ? sidebarCounts[badgeKey] : undefined;
          if (children) {
            const isActive =
              pathname.startsWith("/pharmacist/medicines") ||
              pathname === "/pharmacist/inventory" ||
              pathname === "/pharmacist/expiry";
            return (
              <div key={label}>
                <button
                  aria-expanded={medicinesOpen}
                  className={`group relative flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13px] font-medium transition ${
                    isActive ? "bg-teal-500/15 text-teal-200 shadow-inner shadow-teal-200/5" : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                  }`}
                  onClick={() => setMedicinesOpen((open) => !open)}
                >
                  {isActive && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-teal-400" />}
                  <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? "text-teal-300" : "text-slate-500 group-hover:text-slate-300"}`} />
                  <span className="min-w-0 flex-1">{label}</span>
                  {badge !== undefined && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${isActive ? "bg-teal-400/15 text-teal-200" : "bg-white/10 text-slate-400"}`}
                      title={badge === null ? `${label} count unavailable` : `${badge} medicines`}
                    >
                      {badge === null ? "!" : badge}
                    </span>
                  )}
                  <ChevronDown className={`h-4 w-4 transition-transform ${medicinesOpen ? "rotate-180" : ""}`} />
                </button>
                {medicinesOpen && (
                  <div className="ml-5 mt-1 space-y-1 border-l border-white/10 py-1 pl-3">
                    {children.map(({ label: childLabel, path: childPath, icon: ChildIcon, badgeKey: childBadgeKey }) => {
                      const childBadge = childBadgeKey ? sidebarCounts[childBadgeKey] : undefined;
                      return (
                      <NavLink
                        key={childPath}
                        to={childPath}
                        onClick={onClose}
                        className={({ isActive: childIsActive }) =>
                          `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium transition ${
                            childIsActive ? "bg-teal-500/15 text-teal-200" : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                          }`
                        }
                      >
                        {({ isActive: childIsActive }) => (
                          <>
                            <ChildIcon className={`h-4 w-4 shrink-0 ${childIsActive ? "text-teal-300" : "text-slate-500"}`} />
                            <span className="min-w-0 flex-1 truncate">{childLabel}</span>
                            {childBadge !== undefined && (
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold ${childIsActive ? "bg-teal-400/15 text-teal-200" : "bg-white/10 text-slate-400"}`}
                                title={childBadge === null ? `${childLabel} count unavailable` : `${childBadge} ${childLabel.toLowerCase()}`}
                              >
                                {childBadge === null ? "!" : childBadge}
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return (
            <NavLink
              key={path}
              to={path}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `group relative flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition ${
                  isActive
                    ? "bg-teal-500/15 text-teal-200 shadow-inner shadow-teal-200/5"
                    : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-teal-400" />}
                  <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? "text-teal-300" : "text-slate-500 group-hover:text-slate-300"}`} />
                  <span className="min-w-0 flex-1">{label}</span>
                  {badge !== undefined && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${isActive ? "bg-teal-400/15 text-teal-200" : "bg-white/10 text-slate-400"}`}
                      title={badge === null ? `${label} count unavailable` : `${badge} ${label.toLowerCase()}`}
                    >
                      {badge === null ? "!" : badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3 rounded-xl bg-white/[0.05] p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal-500/20 text-sm font-bold text-teal-200">
            {avatarUrl ? <img alt="" className="h-full w-full object-cover" src={avatarUrl} /> : initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">{name}</p>
            <p className="mt-0.5 truncate text-[10px] text-slate-400" title={email || "Email not provided"}>{email || "Email not provided"}</p>
            <p className="mt-0.5 truncate text-[10px] text-teal-300">{roleLabel}</p>
          </div>
          <PackageSearch className="h-4 w-4 shrink-0 text-slate-500" />
        </div>
      </div>
    </aside>
  );
}
