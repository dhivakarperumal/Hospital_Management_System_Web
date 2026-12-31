import {
  BarChart3,
  CalendarOff,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ClipboardList,
  Clock3,
  FilePlus2,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  Pill,
  ShoppingCart,
  X,
} from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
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
    path: "/pharmacist/medicines/all",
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
  { label: "Apply Leave", path: "/pharmacist/leaves/apply", icon: CalendarOff },
  { label: "Reports & Analytics", path: "/pharmacist/reports", icon: BarChart3 },
];

const SECTION_BY_INDEX = {
  0: "Overview",
  1: "Clinical Care",
  4: "Operations",
};

function SectionHeading({ label, collapsed }) {
  if (collapsed) {
    return (
      <>
        <div className="mx-3 my-5 hidden h-px bg-white/10 lg:block" />
        <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]/70 lg:hidden">
          {label}
        </p>
      </>
    );
  }
  return (
    <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]/70">
      {label}
    </p>
  );
}

export default function PharmacistSidebar({ isOpen, onClose, collapsed = false, onToggleCollapse }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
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
    <>
      <div
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity lg:hidden ${
          isOpen ? "visible opacity-100" : "invisible opacity-0"
        }`}
      />

      <aside
        className={`fixed left-0 top-0 z-50 flex h-full flex-col border-r font-sans transition-all duration-300 superadmin-sidebar-shell ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0 ${collapsed ? "w-[min(20rem,88vw)] lg:w-20" : "w-[min(20rem,88vw)] lg:w-80"}`}
      >
        <div
          className={`relative flex h-24 shrink-0 items-center border-b border-white/[0.08] bg-white/[0.02] ${
            collapsed ? "px-5 lg:justify-center lg:px-3" : "px-5"
          }`}
        >
          <div className="superadmin-sidebar-glow pointer-events-none absolute inset-x-0 top-0 h-24" />
          <div className={`relative flex min-w-0 items-center ${collapsed ? "gap-3 lg:justify-center lg:gap-0" : "gap-3"}`}>
            <div className="superadmin-sidebar-logo flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#5FE3D4]/75 transition-transform duration-200 hover:scale-[1.03]">
              <img
                src="/images/tab.png"
                alt="Q Techx Hospital"
                className="h-full w-full scale-[1.10] object-cover"
              />
            </div>
            <div className={`min-w-0 overflow-hidden ${collapsed ? "lg:hidden" : ""}`}>
              <p className="superadmin-brand-title">
                Q Techx <span>Hospital</span>
              </p>
              <p className="superadmin-brand-subtitle">Pharmacist Panel</p>
              <div className="superadmin-brand-tagline">
                <span className="superadmin-brand-status" />
                <span>Pharmacy Workspace</span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close navigation menu"
            className="absolute right-3 cursor-pointer rounded-xl border border-transparent p-2 text-white/60 transition-all hover:border-white/10 hover:bg-white/10 hover:text-white lg:hidden"
            type="button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Pharmacist navigation" className="hide-scrollbar flex-1 space-y-2 overflow-y-auto px-4 py-5">
          {navigation.map((item, index) => {
            const { label, path, icon: Icon, end, badgeKey, children } = item;
            const sectionHeading = SECTION_BY_INDEX[index]
              ? <SectionHeading label={SECTION_BY_INDEX[index]} collapsed={collapsed} />
              : null;
            const badge = badgeKey ? sidebarCounts[badgeKey] : undefined;
            if (children) {
              const isActive =
                pathname.startsWith("/pharmacist/medicines") ||
                pathname === "/pharmacist/inventory" ||
                pathname === "/pharmacist/expiry";
              return (
                <Fragment key={path}>
                  {sectionHeading}
                  <div key={label} className="space-y-1.5">
                  <button
                    type="button"
                    aria-expanded={medicinesOpen}
                    title={collapsed ? label : undefined}
                    onClick={() => {
                      if (collapsed) {
                        navigate(path);
                        if (isOpen) onClose?.();
                      } else {
                        setMedicinesOpen((open) => !open);
                      }
                    }}
                    className={`superadmin-nav-link group relative flex w-full cursor-pointer items-center gap-3 rounded-2xl border text-left ${
                      !collapsed && isActive && medicinesOpen ? "min-h-16" : "min-h-14"
                    } ${collapsed ? "px-4 lg:justify-center lg:px-1" : "px-4"} ${
                      isActive ? "superadmin-nav-link-active" : "superadmin-nav-link-idle"
                    }`}
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-300 ${
                        isActive ? "superadmin-nav-icon-active scale-[1.03]" : "superadmin-nav-icon-idle"
                      }`}
                    >
                      <Icon className="superadmin-nav-icon-glyph h-5 w-5 shrink-0 transition-colors" />
                    </span>
                    <span className={`min-w-0 flex-1 text-sm leading-snug tracking-wide ${isActive ? "font-bold" : "font-semibold"} ${collapsed ? "lg:hidden" : ""}`}>
                      {label}
                    </span>
                    {badge !== undefined && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          isActive ? "bg-[#00A99D]/25 text-[#7BE9DD]" : "bg-white/10 text-white/65"
                        } ${collapsed ? "lg:hidden" : ""}`}
                        title={badge === null ? `${label} count unavailable` : `${badge} medicines`}
                      >
                        {badge === null ? "!" : badge}
                      </span>
                    )}
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 text-[#9DC0DB] transition-transform duration-200 ${
                        medicinesOpen ? "rotate-180 text-[#5FE3D4]" : ""
                      } ${collapsed ? "lg:hidden" : ""}`}
                    />
                  </button>

                  {medicinesOpen && (
                    <div className={`ml-7 space-y-2 border-l border-white/12 py-1 pl-3.5 ${collapsed ? "lg:hidden" : ""}`}>
                      {children.map(({ label: childLabel, path: childPath, badgeKey: childBadgeKey }) => {
                        const childBadge = childBadgeKey ? sidebarCounts[childBadgeKey] : undefined;
                        return (
                          <NavLink
                            key={childPath}
                            to={childPath}
                            onClick={onClose}
                            className={({ isActive: childIsActive }) =>
                              `flex items-center gap-2.5 rounded-xl px-3 py-3 text-[13px] transition-all duration-150 ${
                                childIsActive
                                  ? "bg-[#00A99D]/20 font-semibold text-white ring-1 ring-[#5FE3D4]/30"
                                  : "font-medium text-white/65 hover:bg-white/[0.06] hover:text-white"
                              }`
                            }
                          >
                            {({ isActive: childIsActive }) => (
                              <>
                                <span
                                  aria-hidden="true"
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                    childIsActive
                                      ? "bg-[#5FE3D4] shadow-[0_0_8px_rgba(95,227,212,0.95)]"
                                      : "bg-white/30"
                                  }`}
                                />
                                <span className="min-w-0 flex-1 truncate">{childLabel}</span>
                                {childBadge !== undefined && (
                                  <span
                                    className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold ${
                                      childIsActive ? "bg-[#00A99D]/30 text-[#7BE9DD]" : "bg-white/10 text-white/60"
                                    }`}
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
                </Fragment>
              );
            }

            return (
              <Fragment key={path}>
                {sectionHeading}
                <NavLink
                  key={path}
                  to={path}
                  end={end}
                  title={collapsed ? label : undefined}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `superadmin-nav-link group relative flex min-h-14 items-center gap-3 rounded-2xl border ${
                      collapsed ? "px-4 lg:justify-center lg:px-1" : "px-4"
                    } ${isActive ? "superadmin-nav-link-active" : "superadmin-nav-link-idle"}`
                  }
                >
                  {({ isActive }) => (
                    <>
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-300 ${
                        isActive ? "superadmin-nav-icon-active scale-[1.03]" : "superadmin-nav-icon-idle"
                      }`}
                    >
                      <Icon className="superadmin-nav-icon-glyph h-5 w-5 shrink-0 transition-colors" />
                    </span>
                    <span className={`min-w-0 flex-1 text-sm leading-snug tracking-wide ${isActive ? "font-bold" : "font-semibold"} ${collapsed ? "lg:hidden" : ""}`}>
                      {label}
                    </span>
                    {badge !== undefined && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          isActive ? "bg-[#00A99D]/25 text-[#7BE9DD]" : "bg-white/10 text-white/65"
                        } ${collapsed ? "lg:hidden" : ""}`}
                        title={badge === null ? `${label} count unavailable` : `${badge} ${label.toLowerCase()}`}
                      >
                        {badge === null ? "!" : badge}
                      </span>
                    )}
                    {isActive && (
                      <span aria-hidden="true" className={`superadmin-nav-indicator h-2 w-2 shrink-0 rounded-full ring-4 ${collapsed ? "lg:hidden" : ""}`} />
                    )}
                    </>
                  )}
                </NavLink>
              </Fragment>
            );
          })}
        </nav>

        <div className={`shrink-0 border-t border-white/10 ${collapsed ? "px-3 py-4 lg:px-2" : "px-4 py-4"}`}>
          <div
            title={collapsed ? `${name} - ${roleLabel}` : undefined}
            className={`flex h-20 items-center rounded-2xl border border-white/[0.09] bg-gradient-to-br from-white/[0.07] to-white/[0.025] px-3 shadow-inner shadow-white/[0.02] ${
              collapsed ? "gap-3 lg:justify-center lg:gap-0 lg:px-0" : "gap-3"
            }`}
          >
            <span className="superadmin-avatar relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-black ring-1 ring-white/30">
              {avatarUrl ? (
                <img alt="" className="h-full w-full rounded-2xl object-cover" src={avatarUrl} />
              ) : (
                <span>{initials}</span>
              )}
              <span className="superadmin-avatar-status absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2" />
            </span>
            <span className={`min-w-0 flex-1 ${collapsed ? "lg:hidden" : ""}`}>
              <span className="block truncate text-sm font-bold text-white">{name}</span>
              <span className="mt-0.5 block truncate text-[10px] text-white/55" title={email || "Email not provided"}>
                {email || "Email not provided"}
              </span>
              <span className="superadmin-role-badge mt-1 inline-flex max-w-full items-center truncate rounded-full border px-2 py-0.5 text-[10px] font-semibold">
                {roleLabel}
              </span>
            </span>
          </div>
        </div>

        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="superadmin-sidebar-collapse absolute -right-3 top-1/2 z-50 hidden h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border shadow-[0_4px_14px_rgba(0,0,0,0.35)] transition-all hover:scale-110 lg:flex"
            type="button"
          >
            <ChevronLeft className={`h-4 w-4 transition-transform ${collapsed ? "rotate-180" : ""}`} />
          </button>
        )}
      </aside>
    </>
  );
}
