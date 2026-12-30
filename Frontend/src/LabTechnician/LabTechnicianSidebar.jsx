import {
  ChevronDown,
  ClipboardList,
  CalendarOff,
  ChevronLeft,
  Clock3,
  Droplets,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  Scan,
  ScanLine,
  Stethoscope,
  TestTube2,
  X,
} from "lucide-react";
import { Fragment, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../PrivateRouter/AuthContext";
import { getLabTechnicianIdentity } from "./Utils/identity";

const navigation = [
  { label: "Dashboard", path: "/lab-technician", icon: LayoutDashboard, end: true },
  { label: "Test Catalog", path: "/lab-technician/test-catalog", icon: ClipboardList },
  { label: "Assigned Test", path: "/lab-technician/assigned-tests", icon: FlaskConical },
  {
    label: "Laboratory",
    path: "/lab-technician/laboratory/blood-test",
    icon: FlaskConical,
    basePath: "/lab-technician/laboratory",
    children: [
      { label: "Blood Test", path: "/lab-technician/laboratory/blood-test", icon: Droplets },
      { label: "Urine Test", path: "/lab-technician/laboratory/urine-test", icon: TestTube2 },
    ],
  },
  {
    label: "Diagnostics",
    path: "/lab-technician/diagnostics/scan",
    icon: Stethoscope,
    basePath: "/lab-technician/diagnostics",
    children: [
      { label: "Scan", path: "/lab-technician/diagnostics/scan", icon: Scan },
      { label: "ECG", path: "/lab-technician/diagnostics/ecg", icon: HeartPulse },
      { label: "X-ray", path: "/lab-technician/diagnostics/xray", icon: ScanLine },
    ],
  },
  { label: "Attendance", path: "/lab-technician/attendance/summary", icon: Clock3 },
  { label: "Apply Leave", path: "/lab-technician/leaves/apply", icon: CalendarOff },
];

const SECTION_BY_INDEX = {
  0: "Overview",
  1: "Clinical Care",
  5: "Operations",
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
    <p className="relative mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]/70">
      {label}
      <span aria-hidden="true" className="absolute -bottom-2 left-3 h-px w-24 bg-gradient-to-r from-[#FF5D70] via-[#FF5D70] to-[#00A99D]/40" />
    </p>
  );
}

export default function LabTechnicianSidebar({ isOpen, onClose, collapsed = false, onToggleCollapse }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { name, email, roleLabel, initials, avatarUrl } = getLabTechnicianIdentity(user);
  const [openGroups, setOpenGroups] = useState(() => ({
    Laboratory: pathname.startsWith("/lab-technician/laboratory"),
    Diagnostics: pathname.startsWith("/lab-technician/diagnostics"),
  }));

  const toggleGroup = (label) => {
    setOpenGroups((current) => ({ ...current, [label]: !current[label] }));
  };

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
              <p className="superadmin-brand-subtitle">Lab Technician Panel</p>
              <div className="superadmin-brand-tagline">
                <span className="superadmin-brand-status" />
                <span>Lab &amp; Diagnostics</span>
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

        <nav aria-label="Lab Technician navigation" className="hide-scrollbar flex-1 space-y-2 overflow-y-auto px-4 py-5">
          {navigation.map((item, index) => {
            const { label, path, icon: Icon, end, basePath, children } = item;
            const sectionHeading = SECTION_BY_INDEX[index]
              ? <SectionHeading label={SECTION_BY_INDEX[index]} collapsed={collapsed} />
              : null;
            if (children) {
              const isActive = pathname.startsWith(basePath);
              const isGroupOpen = Boolean(openGroups[label]);
              return (
                <Fragment key={path}>
                  {sectionHeading}
                  <div key={label} className="space-y-1.5">
                  <button
                    type="button"
                    aria-expanded={isGroupOpen}
                    title={collapsed ? label : undefined}
                    onClick={() => {
                      if (collapsed) {
                        navigate(path);
                        if (isOpen) onClose?.();
                      } else {
                        toggleGroup(label);
                      }
                    }}
                    className={`superadmin-nav-link group relative flex w-full cursor-pointer items-center gap-3 rounded-2xl border text-left ${
                      !collapsed && isActive && isGroupOpen ? "min-h-16" : "min-h-14"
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
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 text-[#9DC0DB] transition-transform duration-200 ${
                        isGroupOpen ? "rotate-180 text-[#5FE3D4]" : ""
                      } ${collapsed ? "lg:hidden" : ""}`}
                    />
                  </button>

                  {isGroupOpen && (
                    <div className={`ml-7 space-y-2 border-l border-white/12 py-1 pl-3.5 ${collapsed ? "lg:hidden" : ""}`}>
                      {children.map(({ label: childLabel, path: childPath }) => (
                        <NavLink
                          key={childPath}
                          onClick={onClose}
                          to={childPath}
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
                            </>
                          )}
                        </NavLink>
                      ))}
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
                  end={end}
                  key={path}
                  onClick={onClose}
                  title={collapsed ? label : undefined}
                  to={path}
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
