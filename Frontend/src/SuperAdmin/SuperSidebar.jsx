import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  CalendarOff,
  Building2,
  ChevronDown,
  ChevronLeft,
  CreditCard,
  Layers3,
  LayoutDashboard,
  Settings,
  Users,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "../PrivateRouter/AuthContext";

const navItems = [
  { path: "/superadmin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { path: "/superadmin/branches", label: "Hospital Management", icon: Building2 },
  { path: "/superadmin/users", label: "User Management", icon: Users },
  { path: "/superadmin/leave-management", label: "Leave Management (Read Only)", icon: CalendarOff },
  { path: "/superadmin/subscription-plans", label: "Subscription Plans", icon: Layers3 },
  {
    label: "Payment Management",
    path: "/superadmin/payments",
    icon: CreditCard,
    children: [
      { path: "/superadmin/payments", label: "All Payments", exact: true },
      { path: "/superadmin/payments/trial-agencies", label: "Plans Ending Soon", exact: true },
      { path: "/superadmin/payments/today-expired", label: "Expiring Today", exact: true },
      { path: "/superadmin/payments/expired-agencies", label: "Expired Hospitals", exact: true },
    ],
  },
  { path: "/superadmin/revenue-reports", label: "Hospital Revenue Report", icon: BarChart3 },
  { path: "/superadmin/profile", label: "My Profile", icon: UserRound, exact: true },
  { path: "/superadmin/settings", label: "Settings", icon: Settings, exact: true },
];

/* ================= SIDEBAR ================= */
const SuperSidebar = ({ isOpen, onClose, collapsed, onToggleCollapse }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const displayName = user?.name?.trim() || user?.username || "Super Admin";
  const normalizedRole = String(user?.role || "superadmin").toLowerCase().replace(/[\s_-]/g, "");
  const roleLabel = normalizedRole === "superadmin"
    ? "Super Admin"
    : String(user?.role || "Admin").replace(/^\w/, (letter) => letter.toUpperCase());
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || "S";
  const [openMenus, setOpenMenus] = useState({});

  const toggleMenu = (label, defaultOpen) => {
    setOpenMenus((prev) => ({ ...prev, [label]: !(prev[label] ?? defaultOpen) }));
  };

  /* ================= HELPERS & LOGIC ================= */
  const matchesRoute = (routePath) => {
    const currentSegments = location.pathname.split("/").filter(Boolean);
    const routeSegments = routePath.split("/").filter(Boolean);
    const hasDynamicSegment = routeSegments.some(segment => segment.startsWith(":"));

    return (hasDynamicSegment
      ? currentSegments.length === routeSegments.length
      : currentSegments.length >= routeSegments.length) &&
      routeSegments.every((segment, index) =>
        segment.startsWith(":") || segment === currentSegments[index]
      );
  };

  const isActiveRoute = (item) => {
    if (!item.path) return false;
    if (item.search) return location.pathname === item.path && location.search === item.search;
    if (item.path === "/superadmin/settings" && location.pathname === "/superadmin/code-settings") {
      return true;
    }
    if (item.path === "/superadmin/profile" && location.pathname === item.path) {
      return !location.search || location.search === "?tab=personal";
    }
    return item.exact
      ? location.pathname === item.path
      : matchesRoute(item.path);
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Super Admin logout failed:", error);
    }
  };

  return (
    <>
      {/* ========== MOBILE OVERLAY ========== */}
      <div
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden
        transition-opacity ${isOpen ? "opacity-100 visible" : "opacity-0 invisible"}`}
      />

      {/* ========== SIDEBAR ========== */}
      <aside
        className={`
        fixed top-0 left-0 z-50 h-full
        superadmin-sidebar-shell border-r
        font-sans
        
        flex flex-col transition-all duration-300
        ${isOpen ? "translate-x-0" : "-translate-x-full"}
        lg:translate-x-0
        ${collapsed ? "w-[min(20rem,88vw)] lg:w-20" : "w-[min(20rem,88vw)] lg:w-80"}
      `}
      >
        {/* ========== LOGO ========== */}
        <div className={`relative flex h-24 shrink-0 items-center border-b border-white/[0.08] bg-white/[0.02] ${collapsed ? "lg:justify-center px-5 lg:px-3" : "px-5"}`}>
          <div className="superadmin-sidebar-glow pointer-events-none absolute inset-x-0 top-0 h-24" />
          <div className={`relative flex min-w-0 items-center ${collapsed ? "lg:justify-center gap-3 lg:gap-0" : "gap-3"}`}>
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
              <p className="superadmin-brand-subtitle">
                Super Admin Panel
              </p>
              <div className="superadmin-brand-tagline">
                <span className="superadmin-brand-status" />
                <span>Hospital Management</span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close navigation menu"
            className="absolute right-3 rounded-xl border border-transparent p-2 text-white/60 transition-all hover:border-white/10 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ========== NAVIGATION ========== */}
        <nav aria-label="Super Admin navigation" className="hide-scrollbar flex-1 space-y-2 overflow-y-auto px-4 py-5">
          <p className={`superadmin-nav-section-label mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] ${collapsed ? "lg:hidden" : ""}`}>
            Navigation
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const hasChildren = Boolean(item.children?.length);
            const isChildActive = hasChildren
              && item.children.some((child) => isActiveRoute(child));
            const isActive = isActiveRoute(item) || isChildActive;
            const isExpanded = openMenus[item.label] ?? isChildActive;

            if (hasChildren) {
              return (
                <div key={item.label} className="space-y-1.5">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    title={collapsed ? item.label : undefined}
                    onClick={() => {
                      if (collapsed) {
                        navigate(item.path);
                        if (isOpen) onClose();
                      } else {
                        toggleMenu(item.label, isChildActive);
                      }
                    }}
                    className={`
                      superadmin-nav-link group relative flex ${!collapsed && isActive && isExpanded ? "min-h-16" : "min-h-14"} w-full cursor-pointer items-center gap-3 rounded-2xl border text-left
                      ${collapsed ? "lg:justify-center lg:px-1 px-4" : "px-4"}
                      ${isActive ? "superadmin-nav-link-active" : "superadmin-nav-link-idle"}
                    `}
                  >
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-300 ${isActive ? "superadmin-nav-icon-active scale-[1.03]" : "superadmin-nav-icon-idle"}`}>
                      <Icon className="superadmin-nav-icon-glyph h-5 w-5 shrink-0 transition-colors" />
                    </span>
                    <span className={`min-w-0 flex-1 text-sm leading-snug tracking-wide ${isActive ? "font-bold" : "font-semibold"} ${collapsed ? "lg:hidden" : ""}`}>
                      {item.label}
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 text-[#9DC0DB] transition-transform duration-200 ${isExpanded ? "rotate-180 text-[#5FE3D4]" : ""} ${collapsed ? "lg:hidden" : ""}`}
                    />
                  </button>

                  {isExpanded && (
                    <div className={`ml-7 space-y-2 border-l border-white/12 py-1 pl-3.5 ${collapsed ? "lg:hidden" : ""}`}>
                      {item.children.map((child) => {
                        const childActive = isActiveRoute(child);
                        return (
                          <NavLink
                            key={child.path}
                            to={child.path}
                            end={child.exact}
                            aria-current={childActive ? "page" : undefined}
                            onClick={() => {
                              if (isOpen) onClose();
                            }}
                            className={`flex items-center gap-2.5 rounded-xl px-3 py-3 text-[13px] transition-all duration-150 ${
                              childActive
                                ? "bg-[#00A99D]/20 font-semibold text-white ring-1 ring-[#5FE3D4]/30"
                                : "font-medium text-white/65 hover:bg-white/[0.06] hover:text-white"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                childActive
                                  ? "bg-[#5FE3D4] shadow-[0_0_8px_rgba(95,227,212,0.95)]"
                                  : "bg-white/30"
                              }`}
                            />
                            <span className="truncate">{child.label}</span>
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
                key={`${item.path}${item.search || ""}`}
                to={item.search ? { pathname: item.path, search: item.search } : item.path}
                end={item.exact}
                aria-current={isActive ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                onClick={() => {
                  if (isOpen) onClose();
                }}
                className={`
                  superadmin-nav-link group relative flex min-h-14 items-center gap-3 rounded-2xl border
                  ${collapsed ? "lg:justify-center lg:px-1 px-4" : "px-4"}
                  ${isActive ? "superadmin-nav-link-active" : "superadmin-nav-link-idle"}
                `}
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-300 ${isActive ? "superadmin-nav-icon-active scale-[1.03]" : "superadmin-nav-icon-idle"}`}>
                  <Icon className="superadmin-nav-icon-glyph h-5 w-5 shrink-0 transition-colors" />
                </span>
                <span className={`min-w-0 flex-1 text-sm leading-snug tracking-wide ${isActive ? "font-bold" : "font-semibold"} ${collapsed ? "lg:hidden" : ""}`}>{item.label}</span>
                {isActive && (
                  <span aria-hidden="true" className={`superadmin-nav-indicator h-2 w-2 shrink-0 rounded-full ring-4 ${collapsed ? "lg:hidden" : ""}`} />
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className={`shrink-0 border-t border-white/10 ${collapsed ? "px-3 py-4 lg:px-2" : "px-4 py-4"}`}>
          <div
            title={collapsed ? `${displayName} - ${roleLabel}` : undefined}
            className={`flex h-20 items-center rounded-2xl border border-white/[0.09] bg-gradient-to-br from-white/[0.07] to-white/[0.025] px-3 shadow-inner shadow-white/[0.02] ${collapsed ? "lg:justify-center lg:px-0 gap-3 lg:gap-0" : "gap-3"}`}
          >
            <span className="superadmin-avatar relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-black ring-1 ring-white/30">
              <span>{avatarInitial}</span>
              <span className="superadmin-avatar-status absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2" />
            </span>
            <span className={`min-w-0 flex-1 ${collapsed ? "lg:hidden" : ""}`}>
                <span className="block truncate text-sm font-bold text-white">{displayName}</span>
                <span className="superadmin-role-badge mt-1 inline-flex max-w-full items-center truncate rounded-full border px-2 py-0.5 text-[10px] font-semibold">{roleLabel}</span>
            </span>
          </div>
         
        </div>

        {/* ========== COLLAPSE BUTTON ========== */}
        <button
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="
            hidden lg:flex absolute -right-3 top-1/2 -translate-y-1/2
            h-7 w-7 rounded-full
            superadmin-sidebar-collapse border
            shadow-[0_4px_14px_rgba(0,0,0,0.35)]
            items-center justify-center
            transition-all hover:scale-110 z-50
          "
        >
          <ChevronLeft
            className={`w-4 h-4 transition-transform ${collapsed ? "rotate-180" : ""
              }`}
          />
        </button>
      </aside>
    </>
  );
};

export default SuperSidebar;
