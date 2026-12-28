import { useEffect, useState } from "react";
import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronDown,
  ClipboardList,
  FlaskConical,
  FileText,
  FolderHeart,
  HeartPulse,
  Home,
  LayoutDashboard,
  LogOut,
  Pill,
  Receipt,
  Stethoscope,
  Users,
  UserPlus,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../utils/media";

const soonItems = (labels, icon) => labels.map((label) => ({ label, icon, soon: true }));

const NAV_GROUPS = [
  {
    heading: "Main Menu",
    items: [
      { path: "/doctor", label: "Dashboard", icon: LayoutDashboard, exact: true },
      { label: "Quick Registration", icon: UserPlus, soon: true },
      {
        label: "Patient Management",
        icon: Users,
        children: soonItems(
          [
            "All Patients", "Add New Patient", "Patient Visit History",
            "Patient Medical History", "Patient Documents",
          ],
          FileText,
        ),
      },
    ],
  },
  {
    heading: "Clinical Services",
    items: [
      {
        label: "Appointment Management",
        icon: CalendarDays,
        children: soonItems(
          [
            "All Appointments", "Book Appointment", "Today's Appointments",
            "Upcoming Appointments", "Appointment Calendar", "Walk-in Patients",
            "Cancelled Appointments",
          ],
          CalendarDays,
        ),
      },
      {
        label: "Patient Queue Management",
        icon: ClipboardList,
        children: soonItems(
          ["Today's Queue", "Waiting Patients", "Current Patient", "Completed Patients", "Missed Patients", "Token Management"],
          ClipboardList,
        ),
      },
      {
        label: "Doctor Consultation",
        icon: Stethoscope,
        children: soonItems(
          [
            "New Consultation", "Consultation History", "Patient Vitals", "Clinical Examination",
            "Diagnosis Management", "Treatment Management", "Previous Consultation",
          ],
          Stethoscope,
        ),
      },
      {
        label: "Prescription Management",
        icon: Pill,
        children: soonItems(
          ["Create Prescription", "Prescription History", "Medicine Master", "Medicine Categories", "Prescription Templates"],
          Pill,
        ),
      },
      {
        label: "Laboratory Management",
        icon: FlaskConical,
        children: soonItems(
          [
            "Lab Dashboard", "Lab Test Master", "Lab Categories", "Book Lab Tests", "Sample Collection",
            "Lab Test Processing", "Lab Report Entry", "Pending Lab Reports", "Completed Lab Reports",
          ],
          FlaskConical,
        ),
      },
      {
        label: "Pharmacy Management",
        icon: Pill,
        children: soonItems(
          [
            "Pharmacy Dashboard", "Medicine Master", "Medicine Categories", "Medicine Purchase",
            "Medicine Sales", "Medicine Stock", "Batch Management", "Expiry Management",
            "Low Stock Medicines", "Stock Adjustment",
          ],
          Pill,
        ),
      },
      {
        label: "Follow-up Management",
        icon: CalendarDays,
        children: soonItems(
          [
            "Today's Follow-ups", "Upcoming Follow-ups", "Pending Follow-ups", "Missed Follow-ups",
            "Follow-up History", "Follow-up Reminders",
          ],
          CalendarDays,
        ),
      },
      {
        label: "Medical Records",
        icon: FolderHeart,
        children: soonItems(
          [
            "Patient Medical Records", "Medical History", "X-Ray Reports", "Scan Reports",
            "ECG Reports", "Uploaded Documents", "Medical Certificates",
          ],
          FolderHeart,
        ),
      },
    ],
  },
  {
    heading: "Administration",
    items: [
      {
        label: "Equipment Management",
        icon: Wrench,
        children: soonItems(
          [
            "Equipment List", "Add Equipment", "Equipment Categories", "Equipment Maintenance",
            "Service History", "Warranty Tracking",
          ],
          Wrench,
        ),
      },
      {
        label: "Expense Management",
        icon: Receipt,
        children: soonItems(
          [
            "Expense Dashboard", "Add New Expense", "Expense Categories", "Expense Transactions",
            "Vendor Management", "Expense Reports",
          ],
          Receipt,
        ),
      },
      {
        label: "Reports & Analytics",
        icon: BarChart3,
        children: soonItems(
          [
            "Patient Reports", "Appointment Reports", "Consultation Reports", "Diagnosis Reports",
            "Prescription Reports", "Laboratory Reports", "Pharmacy Reports", "Daily Collection",
            "Monthly Collection", "Payment Reports", "Expense Reports", "Profit & Loss Reports",
          ],
          BarChart3,
        ),
      },
    ],
  },
];

const formatRole = (role) => {
  if (!role) return "DOCTOR";
  return String(role).trim().toUpperCase();
};

const DoctorSidebar = ({ isOpen, onClose, collapsed, onToggleCollapse }) => {
  const { user, profileName, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [openDropdowns, setOpenDropdowns] = useState({});

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const avatarUrl = resolveMediaUrl(user?.profile_image);
  const displayName = profileName || "Doctor User";
  const displayInitial = displayName.charAt(0).toUpperCase();
  const visibleNavGroups = NAV_GROUPS;

  const isActiveRoute = (item) => {
    if (!item.path) return false;
    if (item.exact || item.path === "/" || item.path === "/admin") {
      return location.pathname === item.path;
    }
    return (
      location.pathname === item.path ||
      location.pathname.startsWith(`${item.path}/`)
    );
  };

  const handleLogout = () => {
    logout();
    if (isOpen) onClose?.();
    toast.success("Signed out safely.");
    navigate("/login", { replace: true });
  };

  const handleComingSoon = (label) => {
    toast(`${label} module is coming soon.`, { icon: "🩺" });
    if (isOpen) onClose?.();
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-[#020C1C]/60 backdrop-blur-sm transition-opacity duration-200 lg:hidden ${
          isOpen ? "visible opacity-100" : "invisible opacity-0 pointer-events-none"
        }`}
      />

      {/* Sidebar */}
      <aside
        aria-label="Doctor navigation"
        className={`font-portal fixed inset-y-0 left-0 z-50 flex flex-col border-r border-white/10 bg-gradient-to-b from-[#041730] via-[#062142] to-[#041A33] text-white shadow-[8px_0_32px_-12px_rgba(2,12,28,0.45)] transition-all duration-300 ease-in-out ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0 ${collapsed ? "w-80 max-w-[85vw] lg:w-20" : "w-80 max-w-[85vw]"}`}
      >
        {/* Atmospheric background texture */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 portal-cross-grid opacity-30" />
          <div className="absolute -top-20 -left-16 h-56 w-56 rounded-full bg-[#00A99D]/18 blur-3xl" />
          <div className="absolute -bottom-24 -right-16 h-56 w-56 rounded-full bg-[#087EBD]/16 blur-3xl" />
        </div>

        {/* Brand Header */}
        <div
          className={`relative z-10 flex h-[100px] shrink-0 items-center overflow-hidden border-b border-white/10 ${
            collapsed ? "justify-center px-3" : "justify-between gap-2.5 px-4"
          }`}
        >
          {/* Decorative Header Accents */}
          {!collapsed && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              <div className="absolute -left-2 top-1/2 h-24 w-24 -translate-y-1/2 rounded-full bg-[#00A99D]/20 blur-2xl" />
              <div className="absolute -right-12 -top-14 h-36 w-36 rounded-full border border-[#5FE3D4]/12" />
              <div className="absolute -right-4 -top-6 h-24 w-24 rounded-full border border-[#7BE9DD]/10" />
              <HeartPulse className="absolute bottom-2.5 right-3 h-12 w-12 -rotate-12 text-[#7BE9DD]/[0.07]" />
            </div>
          )}

          <Link
            to="/doctor"
            onClick={() => isOpen && onClose?.()}
            className={`group relative z-10 flex min-w-0 items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4] ${
              collapsed ? "rounded-[14px]" : "flex-1 gap-3.5 rounded-xl"
            }`}
            aria-label="Q Techx Hospital Doctor Dashboard"
          >
            {collapsed ? (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-white shadow-[0_0_20px_-4px_rgba(95,227,212,0.55),0_8px_20px_-10px_rgba(0,0,0,0.65)] ring-[1.5px] ring-[#5FE3D4]/75 transition-transform duration-200 group-hover:scale-[1.04]">
                <img
                  src="/images/tab.png"
                  alt="Q Techx Hospital"
                  className="h-full w-full scale-[1.10] object-cover"
                />
              </div>
            ) : (
              <>
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[15px] bg-white shadow-[0_0_24px_-4px_rgba(95,227,212,0.55),0_10px_24px_-10px_rgba(0,0,0,0.65)] ring-[1.5px] ring-[#5FE3D4]/75 transition-transform duration-200 group-hover:scale-[1.03]">
                  <img
                    src="/images/tab.png"
                    alt="Q Techx Hospital"
                    className="h-full w-full scale-[1.10] object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-[18.5px] font-extrabold leading-none tracking-tight sm:text-[20px]">
                    <span className="text-white">Q Techx</span>{" "}
                    <span className="text-[#5FE3D4]">Hospital</span>
                  </p>
                  <p className="mt-1 truncate text-[11.5px] font-medium leading-tight text-[#A9C7DD]">
                    Your Health Our Priority
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#5FE3D4]/35 bg-[#00A99D]/15 px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#7BE9DD] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-[#5FE3D4] shadow-[0_0_8px_rgba(95,227,212,0.95)]"
                    />
                    Doctor Panel
                  </span>
                </div>
              </>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="relative z-10 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.08] text-white/80 transition-colors hover:border-white/30 hover:bg-white/[0.14] hover:text-white lg:hidden cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="relative z-10 flex-1 space-y-6 overflow-y-auto px-3 py-6 hide-scrollbar">
          {visibleNavGroups.map((group, groupIndex) => (
            <div key={group.heading}>
              {collapsed ? (
                groupIndex > 0 && <div className="mx-3 mb-5 h-px bg-white/10" />
              ) : (
                <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]/70">
                  {group.heading}
                </p>
              )}

              <ul className="space-y-2.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const hasActiveChild = Boolean(
                    item.children?.some((child) => isActiveRoute(child))
                  );
                  const active = isActiveRoute(item) || hasActiveChild;
                  const isExpanded = openDropdowns[item.label] ?? hasActiveChild;

                  const itemBaseClass = collapsed
                    ? "group relative mx-auto flex h-12 w-12 items-center justify-center rounded-xl transition-all duration-200"
                    : `group relative flex w-full items-center gap-3.5 overflow-hidden rounded-xl ${hasActiveChild && isExpanded ? "py-3.5" : "py-2.5"} pl-3 pr-3.5 text-sm transition-all duration-200`;

                  const stateClass = active
                    ? collapsed
                      ? "border border-[#5FE3D4]/50 bg-gradient-to-br from-[#27D7C7] via-[#00A99D] to-[#087EBD] text-white shadow-[0_10px_24px_-8px_rgba(0,196,182,0.8),inset_0_1px_0_rgba(255,255,255,0.35)] ring-2 ring-[#5FE3D4]/20"
                      : hasActiveChild && isExpanded
                        ? "border border-[#5FE3D4]/25 bg-gradient-to-r from-[#00A99D]/18 via-[#087EBD]/10 to-white/[0.02] font-semibold text-white shadow-[0_10px_24px_-14px_rgba(0,169,157,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-sm"
                        : "border border-[#5FE3D4]/30 bg-gradient-to-r from-[#00A99D]/26 via-[#087EBD]/14 to-white/[0.03] font-semibold text-white shadow-[0_12px_28px_-14px_rgba(0,169,157,0.75),inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-sm"
                    : item.soon
                      ? "border border-transparent font-medium text-white/55 hover:border-white/10 hover:bg-white/[0.05] hover:text-white/90"
                      : isExpanded
                        ? "border border-white/10 bg-white/[0.04] font-medium text-white/90 hover:border-white/15 hover:bg-white/[0.07] hover:text-white"
                        : "border border-transparent font-medium text-white/75 hover:border-white/10 hover:bg-white/[0.07] hover:text-white";

                  const iconWrapClass = collapsed
                    ? "flex items-center justify-center"
                    : active
                      ? "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#27D7C7] via-[#00A99D] to-[#087EBD] text-white shadow-[0_6px_16px_-6px_rgba(0,196,182,0.9),inset_0_1px_0_rgba(255,255,255,0.38)] ring-1 ring-white/25"
                      : item.soon
                        ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.03] text-[#9DC0DB]/75 transition-colors duration-200 group-hover:bg-white/[0.08] group-hover:text-[#9DC0DB]"
                        : isExpanded
                          ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.08] text-[#7BE9DD] transition-colors duration-200 group-hover:bg-white/[0.12] group-hover:text-[#8FF3E7]"
                          : "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-[#9DC0DB] transition-colors duration-200 group-hover:bg-white/[0.1] group-hover:text-[#7BE9DD]";

                  return (
                    <li key={item.label} className="relative">
                      {/* Collapsed outer left active indicator rail */}
                      {active && collapsed && (
                        <span
                          aria-hidden="true"
                          className="absolute -left-3 top-1/2 hidden h-7 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-[#8FF3E7] via-[#00D1C1] to-[#38BDF8] shadow-[0_0_12px_rgba(95,227,212,0.95)] lg:block"
                        />
                      )}

                      {item.children ? (
                        <div>
                          <button
                            type="button"
                            title={collapsed ? item.label : undefined}
                            aria-label={collapsed ? item.label : undefined}
                            aria-expanded={collapsed ? undefined : isExpanded}
                            onClick={() => {
                              if (collapsed) {
                                onToggleCollapse?.();
                                setOpenDropdowns((current) => ({ ...current, [item.label]: true }));
                                return;
                              }
                              setOpenDropdowns((current) => ({
                                [item.label]: !(current[item.label] ?? hasActiveChild),
                              }));
                            }}
                            className={`${itemBaseClass} ${stateClass} cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4]`}
                          >
                            {active && !collapsed && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="absolute left-0 top-1/2 h-7 w-[3.5px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-[#8FF3E7] via-[#00D1C1] to-[#38BDF8] shadow-[0_0_12px_rgba(95,227,212,0.95)]"
                                />
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute -left-3 top-1/2 h-16 w-24 -translate-y-1/2 rounded-full bg-[#00D1C1]/20 blur-xl"
                                />
                              </>
                            )}
                            <span className={iconWrapClass}>
                              <Icon
                                className={`h-[18px] w-[18px] shrink-0 ${
                                  active ? "text-white" : ""
                                }`}
                                aria-hidden="true"
                              />
                            </span>
                            {!collapsed && (
                              <>
                                <span
                                  className={`relative z-10 flex-1 truncate tracking-[0.01em] text-left ${
                                    active ? "text-white" : ""
                                  }`}
                                >
                                  {item.label}
                                </span>
                                <ChevronDown
                                  aria-hidden="true"
                                  className={`relative z-10 h-4 w-4 shrink-0 transition-all duration-200 ${
                                    isExpanded ? "rotate-180" : ""
                                  } ${
                                    active || isExpanded
                                      ? "text-[#5FE3D4]"
                                      : "text-[#9DC0DB]/80 group-hover:text-white"
                                  }`}
                                />
                              </>
                            )}
                          </button>

                          {!collapsed && isExpanded && (
                            <ul className="ml-[30px] mt-2 space-y-2 border-l border-white/12 py-1 pl-4">
                              {item.children.map((child) => {
                                const childActive = isActiveRoute(child);
                                return (
                                  <li key={child.path || child.label} className="relative">
                                    {childActive && (
                                      <span
                                        aria-hidden="true"
                                        className="pointer-events-none absolute -left-[17.5px] top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-gradient-to-b from-[#8FF3E7] via-[#00D1C1] to-[#38BDF8] shadow-[0_0_10px_rgba(95,227,212,0.9)]"
                                      />
                                    )}
                                    {child.soon ? (
                                      <button
                                        type="button"
                                        onClick={() => handleComingSoon(child.label)}
                                        className="group/child relative flex w-full items-center gap-2.5 overflow-hidden rounded-xl border border-transparent px-3 py-2 text-left text-[13px] font-medium text-white/55 transition-all duration-200 hover:border-white/10 hover:bg-white/[0.06] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4]"
                                      >
                                        <span aria-hidden="true" className="relative z-10 h-1.5 w-1.5 shrink-0 rounded-full bg-white/25" />
                                        <span className="relative z-10 flex-1 truncate tracking-[0.01em]">
                                          {child.label}
                                        </span>
                                        <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#9DC0DB]/85">
                                          Soon
                                        </span>
                                      </button>
                                    ) : (
                                      <NavLink
                                        to={child.path}
                                        end={child.exact}
                                        aria-current={childActive ? "page" : undefined}
                                        onClick={() => isOpen && onClose?.()}
                                        className={`group/child relative flex items-center gap-2.5 overflow-hidden rounded-xl border px-3 ${childActive ? "py-3" : "py-2"} text-[13px] transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4] ${
                                          childActive
                                            ? "border-[#5FE3D4]/35 bg-gradient-to-r from-[#00A99D]/28 via-[#087EBD]/16 to-white/[0.04] font-semibold text-white shadow-[0_8px_20px_-10px_rgba(0,169,157,0.75),inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-sm"
                                            : "border-transparent font-medium text-white/65 hover:border-white/10 hover:bg-white/[0.06] hover:text-white"
                                        }`}
                                      >
                                        {childActive && (
                                          <span
                                            aria-hidden="true"
                                            className="pointer-events-none absolute -left-2 top-1/2 h-10 w-14 -translate-y-1/2 rounded-full bg-[#00D1C1]/20 blur-lg"
                                          />
                                        )}
                                        <span
                                          aria-hidden="true"
                                          className={`relative z-10 h-1.5 w-1.5 shrink-0 rounded-full transition-all duration-200 ${
                                            childActive
                                              ? "bg-[#5FE3D4] shadow-[0_0_8px_rgba(95,227,212,0.95)] ring-[3px] ring-[#5FE3D4]/20"
                                              : "bg-white/25 group-hover/child:bg-[#7BE9DD]/85 group-hover/child:shadow-[0_0_6px_rgba(95,227,212,0.6)]"
                                          }`}
                                        />
                                        <span className="relative z-10 flex-1 truncate tracking-[0.01em]">
                                          {child.label}
                                        </span>
                                      </NavLink>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      ) : item.path ? (

                        <NavLink
                          to={item.path}
                          end={item.exact}
                          title={collapsed ? item.label : undefined}
                          aria-label={collapsed ? item.label : undefined}
                          onClick={() => isOpen && onClose?.()}
                          className={`${itemBaseClass} ${stateClass} focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4]`}
                        >
                          {active && !collapsed && (
                            <>
                              <span
                                aria-hidden="true"
                                className="absolute left-0 top-1/2 h-7 w-[3.5px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-[#8FF3E7] via-[#00D1C1] to-[#38BDF8] shadow-[0_0_12px_rgba(95,227,212,0.95)]"
                              />
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute -left-3 top-1/2 h-16 w-24 -translate-y-1/2 rounded-full bg-[#00D1C1]/25 blur-xl"
                              />
                            </>
                          )}

                          <span className={iconWrapClass}>
                            <Icon
                              className={`h-[18px] w-[18px] shrink-0 ${
                                active ? "text-white" : ""
                              }`}
                              aria-hidden="true"
                            />
                          </span>

                          {!collapsed && (
                            <>
                              <span
                                className={`relative z-10 flex-1 truncate tracking-[0.01em] ${
                                  active ? "text-white" : ""
                                }`}
                              >
                                {item.label}
                              </span>
                              {active && (
                                <span
                                  aria-hidden="true"
                                  className="relative z-10 h-1.5 w-1.5 shrink-0 rounded-full bg-[#5FE3D4] shadow-[0_0_10px_rgba(95,227,212,0.95)] ring-4 ring-[#5FE3D4]/15"
                                />
                              )}
                            </>
                          )}
                        </NavLink>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleComingSoon(item.label)}
                          title={collapsed ? `${item.label} (Coming soon)` : undefined}
                          aria-label={collapsed ? `${item.label} (Coming soon)` : undefined}
                          className={`${itemBaseClass} ${stateClass} cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4]`}
                        >
                          <span className={iconWrapClass}>
                            <Icon
                              className="h-[18px] w-[18px] shrink-0"
                              aria-hidden="true"
                            />
                          </span>
                          {!collapsed && (
                            <>
                              <span className="flex-1 truncate text-left">
                                {item.label}
                              </span>
                              <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#9DC0DB]/85">
                                Soon
                              </span>
                            </>
                          )}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Footer Profile Card */}
        <div className="relative z-10 shrink-0 px-3 pb-3 pt-2.5">
          {/* Subtle glowing top divider */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-[#5FE3D4]/45 to-transparent"
          />

          {collapsed ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-[#5FE3D4]/25 bg-white/[0.06] p-2 shadow-[0_12px_28px_-14px_rgba(2,12,28,0.7),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md">
              <div
                title={`${displayName} — ${formatRole(role)}`}
                className="relative shrink-0"
              >
                <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#27D7C7] via-[#00A99D] to-[#087EBD] text-sm font-extrabold text-white shadow-[0_0_16px_-4px_rgba(0,196,182,0.55),inset_0_1px_0_rgba(255,255,255,0.3)] ring-1 ring-white/20">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    displayInitial
                  )}
                </div>
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#051E3C] bg-[#00E096] shadow-[0_0_8px_rgba(0,224,150,0.75)]"
                />
              </div>

              <div className="h-px w-6 bg-white/12" />

              <Link
                to="/"
                onClick={() => isOpen && onClose?.()}
                title="Back Home"
                aria-label="Back Home"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5FE3D4] transition-colors duration-150 hover:bg-[#5FE3D4]/15 hover:text-[#8FF3E7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4]"
              >
                <Home className="h-[18px] w-[18px]" aria-hidden="true" />
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#9DC0DB] transition-colors duration-150 hover:bg-rose-500/15 hover:text-rose-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4]"
              >
                <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border border-[#5FE3D4]/25 bg-white/[0.06] px-3 py-2.5 shadow-[0_12px_28px_-14px_rgba(2,12,28,0.7),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md">
              <div className="relative shrink-0">
                <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#27D7C7] via-[#00A99D] to-[#087EBD] text-base font-extrabold text-white shadow-[0_0_16px_-4px_rgba(0,196,182,0.55),inset_0_1px_0_rgba(255,255,255,0.3)] ring-1 ring-white/20">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    displayInitial
                  )}
                </div>
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#051E3C] bg-[#00E096] shadow-[0_0_8px_rgba(0,224,150,0.75)]"
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-bold leading-tight tracking-tight text-white">
                  {displayName}
                </p>
                <span className="mt-1 inline-flex max-w-full items-center truncate rounded-full border border-[#5FE3D4]/30 bg-[#00A99D]/15 px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#7BE9DD]">
                  {formatRole(role)}
                </span>
              </div>

              <span className="h-7 w-px shrink-0 bg-white/12" aria-hidden="true" />

              <div className="flex shrink-0 items-center gap-1">
                <Link
                  to="/"
                  onClick={() => isOpen && onClose?.()}
                  title="Back Home"
                  aria-label="Back Home"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5FE3D4] transition-colors duration-150 hover:bg-[#5FE3D4]/15 hover:text-[#8FF3E7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4]"
                >
                  <Home className="h-[18px] w-[18px]" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#9DC0DB] transition-colors duration-150 hover:bg-rose-500/15 hover:text-rose-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4]"
                >
                  <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Desktop Collapse Toggle — centered on the header divider */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className="absolute -right-3.5 top-[100px] -translate-y-1/2 z-50 hidden h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-[#082B59] text-white/90 shadow-[0_6px_16px_rgba(2,12,28,0.45)] transition-all duration-150 hover:scale-105 hover:border-[#5FE3D4]/70 hover:bg-[#00A99D] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4] lg:flex cursor-pointer"
        >
          <ChevronLeft
            className={`h-4 w-4 transition-transform duration-200 ${
              collapsed ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>
      </aside>
    </>
  );
};

export default DoctorSidebar;
