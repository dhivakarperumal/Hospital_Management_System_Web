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
  Settings,
  ShoppingBag,
  ShoppingCart,
  Truck,
  X,
} from "lucide-react";
import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { getPharmacistIdentity } from "../utils/identity";

const navigation = [
  { label: "Dashboard", path: "/pharmacist", icon: LayoutDashboard, end: true },
  {
    label: "Medicine Management",
    icon: Pill,
    children: [
      { label: "Medicine Type", path: "/pharmacist/medicines/types", icon: Pill },
      { label: "Category", path: "/pharmacist/medicines/categories", icon: FolderKanban },
      { label: "Add Medicine", path: "/pharmacist/medicines/add", icon: FilePlus2 },
      { label: "All Medicines", path: "/pharmacist/medicines/all", icon: ListChecks },
      { label: "Stock Update", path: "/pharmacist/stock-update", icon: Boxes },
    ],
  },
  { label: "Prescriptions", path: "/pharmacist/prescriptions", icon: ClipboardList, badge: "8" },
  { label: "Inventory Management", path: "/pharmacist/inventory", icon: Boxes },
  { label: "Expiry Management", path: "/pharmacist/expiry", icon: Clock3, badge: "6" },
  { label: "Sales & Billing", path: "/pharmacist/sales", icon: ShoppingCart },
  { label: "Suppliers", path: "/pharmacist/suppliers", icon: Truck },
  { label: "Purchase Orders", path: "/pharmacist/purchase-orders", icon: ShoppingBag },
  { label: "Reports & Analytics", path: "/pharmacist/reports", icon: BarChart3 },
  { label: "Settings", path: "/pharmacist/settings", icon: Settings },
];

export default function PharmacistSidebar({ isOpen, onClose }) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { name, email, roleLabel, initials, avatarUrl } = getPharmacistIdentity(user);
  const [medicinesOpen, setMedicinesOpen] = useState(() =>
    window.location.pathname.startsWith("/pharmacist/medicines")
  );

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
        {navigation.map(({ label, path, icon: Icon, end, badge, children }) => {
          if (children) {
            const isActive = pathname.startsWith("/pharmacist/medicines");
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
                  <ChevronDown className={`h-4 w-4 transition-transform ${medicinesOpen ? "rotate-180" : ""}`} />
                </button>
                {medicinesOpen && (
                  <div className="ml-5 mt-1 space-y-1 border-l border-white/10 py-1 pl-3">
                    {children.map(({ label: childLabel, path: childPath, icon: ChildIcon }) => (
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
                            <span>{childLabel}</span>
                          </>
                        )}
                      </NavLink>
                    ))}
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
                  {badge && (
                    <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${isActive ? "bg-teal-400/15 text-teal-200" : "bg-white/10 text-slate-400"}`}>
                      {badge}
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
