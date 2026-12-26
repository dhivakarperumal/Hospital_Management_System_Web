import { useEffect } from "react";
import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  BarChart3,
  Building2,
  CalendarCheck,
  ChevronLeft,
  FlaskConical,
  HeartPulse,
  Home,
  LayoutDashboard,
  LogOut,
  Pill,
  Receipt,
  Settings,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../utils/media";

const NAV_GROUPS = [
  {
    heading: "Overview",
    items: [
      { path: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
    ],
  },
  {
    heading: "Clinical Care",
    items: [
      { label: "Patients", icon: Users, soon: true },
      { label: "Appointments", icon: CalendarCheck, soon: true },
      { label: "Doctors", icon: Stethoscope, soon: true },
      { label: "Departments", icon: Building2, soon: true },
      { label: "Lab Reports", icon: FlaskConical, soon: true },
    ],
  },
  {
    heading: "Operations",
    items: [
      { label: "Pharmacy", icon: Pill, soon: true },
      { label: "Billing", icon: Receipt, soon: true },
      { label: "Reports", icon: BarChart3, soon: true },
    ],
  },
  {
    heading: "System",
    items: [
      { label: "Settings", icon: Settings, soon: true },
      { path: "/", label: "Back to Home", icon: Home, exact: true },
    ],
  },
];

const formatRole = (role) => {
  if (!role) return "Administrator";
  const normalized = String(role).trim().toLowerCase();
  if (normalized === "admin") return "Administrator";
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
};

const Sidebar = ({ isOpen, onClose, collapsed, onToggleCollapse }) => {
  const { user, profileName, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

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
  const displayName = profileName || "Admin User";
  const displayInitial = displayName.charAt(0).toUpperCase();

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
        aria-label="Hospital admin navigation"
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
          className={`relative z-10 flex h-[72px] shrink-0 items-center border-b border-white/10 ${
            collapsed ? "justify-center px-3" : "justify-between gap-2.5 px-3.5"
          }`}
        >
          <Link
            to="/admin"
            onClick={() => isOpen && onClose?.()}
            className={`flex min-w-0 items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4] ${
              collapsed ? "rounded-2xl" : "flex-1 rounded-xl"
            }`}
            aria-label="Q Techx Hospital Admin Dashboard"
          >
            {collapsed ? (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#5FE3D4]/40 bg-gradient-to-br from-[#00A99D] to-[#0872B2] text-white shadow-[0_8px_20px_-8px_rgba(0,169,157,0.65)] ring-1 ring-inset ring-white/25">
                <HeartPulse className="h-5 w-5" aria-hidden="true" />
              </div>
            ) : (
              <div className="flex h-[54px] w-full items-center justify-start gap-3.5 rounded-xl bg-white px-3.5 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.65)] ring-1 ring-white/90 transition-transform duration-150 hover:scale-[1.01]">
                <img
                  src="/images/Q%20Techx%20Hospital%20Healthcare%20Logo.png"
                  alt="Q Techx Hospital"
                  className="h-11 w-auto shrink-0 object-contain"
                />
                <span className="h-6 w-px shrink-0 bg-[#DCE9EF]" aria-hidden="true" />
                <div className="min-w-0 text-left leading-none">
                  <p className="text-[13px] font-extrabold tracking-tight text-[#082B59]">
                    Admin
                  </p>
                  <p className="mt-0.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#00877F]">
                    Console
                  </p>
                </div>
              </div>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.08] text-white/80 transition-colors hover:border-white/30 hover:bg-white/[0.14] hover:text-white lg:hidden cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="relative z-10 flex-1 space-y-5 overflow-y-auto px-3 py-5 hide-scrollbar">
          {NAV_GROUPS.map((group, groupIndex) => (
            <div key={group.heading}>
              {collapsed ? (
                groupIndex > 0 && <div className="mx-3 mb-4 h-px bg-white/10" />
              ) : (
                <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]/70">
                  {group.heading}
                </p>
              )}

              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActiveRoute(item);

                  const itemBaseClass = collapsed
                    ? "mx-auto flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-150"
                    : "flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150";

                  const stateClass = active
                    ? "border border-white/15 bg-gradient-to-r from-[#009E93] via-[#008EA8] to-[#0872B2] text-white shadow-[0_10px_24px_-10px_rgba(0,158,147,0.6),inset_0_1px_0_rgba(255,255,255,0.22)]"
                    : item.soon
                      ? "border border-transparent text-white/55 hover:border-white/10 hover:bg-white/[0.06] hover:text-white/90"
                      : "border border-transparent text-white/75 hover:border-white/10 hover:bg-white/[0.08] hover:text-white";

                  return (
                    <li key={item.label}>
                      {item.path ? (
                        <NavLink
                          to={item.path}
                          end={item.exact}
                          title={collapsed ? item.label : undefined}
                          aria-label={collapsed ? item.label : undefined}
                          onClick={() => isOpen && onClose?.()}
                          className={`${itemBaseClass} ${stateClass} focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4]`}
                        >
                          <Icon
                            className={`h-[18px] w-[18px] shrink-0 ${
                              active ? "text-white" : "text-[#9DC0DB]"
                            }`}
                            aria-hidden="true"
                          />
                          {!collapsed && (
                            <span className="truncate">{item.label}</span>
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
                          <Icon
                            className="h-[18px] w-[18px] shrink-0 text-[#9DC0DB]/80"
                            aria-hidden="true"
                          />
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
        <div className="relative z-10 shrink-0 border-t border-white/10 p-3">
          {collapsed ? (
            <div className="flex flex-col items-center gap-2">
              <div
                title={`${displayName} — ${formatRole(role)}`}
                className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-white/25 bg-gradient-to-br from-[#00A99D] to-[#087EBD] text-sm font-bold text-white shadow-md"
              >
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
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-[#9DC0DB] transition-colors hover:border-rose-400/40 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border border-white/12 bg-white/[0.06] p-3 backdrop-blur-md">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/25 bg-gradient-to-br from-[#00A99D] to-[#087EBD] text-sm font-bold text-white shadow-md">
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
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {displayName}
                </p>
                <p className="truncate text-[11px] font-medium text-[#7BE9DD]/85">
                  {formatRole(role)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-[#9DC0DB] transition-colors hover:border-rose-400/40 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Desktop Collapse Toggle — centered on the header divider */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className="absolute -right-3.5 top-[72px] -translate-y-1/2 z-50 hidden h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-[#082B59] text-white/90 shadow-[0_6px_16px_rgba(2,12,28,0.45)] transition-all duration-150 hover:scale-105 hover:border-[#5FE3D4]/70 hover:bg-[#00A99D] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5FE3D4] lg:flex cursor-pointer"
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

export default Sidebar;
