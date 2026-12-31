import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  Settings,
  UserRound,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { useAuth } from "../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../utils/media";

const pageTitles = {
  "/doctor": "Dashboard",
  "/doctor/settings": "Settings",
  "/doctor/patients": "My Assigned Patients",
  "/doctor/equipment-requests": "Equipment Requests",
  "/doctor/equipment-requests/new": "Request Equipment",
  "/doctor/patients/add": "Add New Patient",
  "/doctor/consultation/patients": "My Assigned Patients",
  "/doctor/patients/pending": "Pending Patients",
  "/doctor/patients/discharged": "Discharge Patients",
  "/doctor/treatments": "Assigned Lab",
  "/doctor/consultations/new": "New Consultation",
  "/doctor/lab-reports": "Lab Reports",
  "/doctor/attendance/summary": "Attendance",
};

const getPageTitle = (pathname) => {
  if (pageTitles[pathname]) return pageTitles[pathname];
  const match = Object.entries(pageTitles)
    .filter(([path]) => path !== "/doctor")
    .sort(([a], [b]) => b.length - a.length)
    .find(([path]) => pathname.startsWith(`${path}/`));
  return match ? match[1] : "Dashboard";
};

export default function DoctorHeader({ onMenuClick }) {
  const { user, profileName, email, role, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState("");
  const profileRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const displayName = profileName || user?.name || "Doctor";
  const avatarUrl = resolveMediaUrl(user?.profile_image);
  const showAvatar = Boolean(avatarUrl && avatarUrl !== failedAvatarUrl);
  const displayRole = role
    ? `${role.charAt(0).toUpperCase()}${role.slice(1)}`
    : "Doctor";
  const pageTitle = getPageTitle(location.pathname);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!profileRef.current?.contains(event.target)) setProfileOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setProfileOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleLogout = () => {
    setProfileOpen(false);
    logout();
    toast.success("Signed out safely.");
    navigate("/login", { replace: true });
  };

  const showUnavailableMessage = (item) => {
    setProfileOpen(false);
    toast(`${item} is not available in the Doctor Portal yet.`);
  };

  const initials = displayName.trim().charAt(0).toUpperCase() || "D";

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 shadow-[0_4px_24px_color-mix(in_srgb,var(--color-secondary)_5%,transparent)] backdrop-blur-md">
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open doctor navigation"
            className="superadmin-header-theme-neutral inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl p-2 shadow-sm transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] lg:hidden"
          >
            <Menu className="superadmin-header-theme-icon h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
          </button>
          <div className="flex min-w-0 flex-col">
            <h1 className="superadmin-heading truncate text-lg font-black leading-none tracking-tight sm:text-2xl">
              {pageTitle}
            </h1>
            <p className="superadmin-header-accent-text mt-1 hidden truncate text-[10px] font-bold uppercase tracking-[0.2em] opacity-90 sm:block">
              Hi Welcome, {displayName} ({displayRole})
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => toast("Search is not available in the Doctor Portal yet.")}
            aria-label="Search"
            title="Search"
            className="superadmin-header-theme-button inline-flex cursor-pointer items-center justify-center rounded-xl p-2 shadow-md transition-all hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 sm:p-2.5"
          >
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => toast("There are no urgent alerts right now.")}
            aria-label="Urgent alerts"
            title="Urgent alerts"
            className="superadmin-header-theme-button inline-flex cursor-pointer items-center justify-center rounded-xl p-2 shadow-md transition-all hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 sm:p-2.5"
          >
            <AlertTriangle className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => toast("You have no new notifications.")}
            aria-label="Notifications"
            title="Notifications"
            className="superadmin-header-theme-button inline-flex cursor-pointer items-center justify-center rounded-xl p-2 shadow-md transition-all hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 sm:p-2.5"
          >
            <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>

          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((open) => !open)}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              aria-label="Open account menu"
              className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border px-2 py-1.5 text-left transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 sm:px-2.5 sm:py-2 ${
                profileOpen
                  ? "superadmin-header-theme-soft border-[color-mix(in_srgb,var(--color-primary)_30%,transparent)] shadow-md"
                  : "superadmin-header-theme-neutral"
              }`}
            >
              <span className="superadmin-header-theme-avatar flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl text-xs font-black">
                {showAvatar ? (
                  <img
                    src={avatarUrl}
                    alt=""
                    onError={() => setFailedAvatarUrl(avatarUrl)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials
                )}
              </span>
              <span className="hidden min-w-0 leading-tight md:block">
                <span className="superadmin-heading block max-w-36 truncate text-xs font-black">
                  {displayName}
                </span>
                <span className="superadmin-header-accent-text block truncate text-[9px] font-bold uppercase tracking-widest">
                  {displayRole}
                </span>
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`hidden h-3.5 w-3.5 shrink-0 text-[var(--color-text-secondary)] transition-transform duration-300 sm:block ${
                  profileOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {profileOpen && (
              <div
                role="menu"
                aria-label="Account menu"
                className="absolute right-0 z-50 mt-3 w-56 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-2xl"
              >
                <div className="mb-1 border-b border-[var(--color-border)]/70 px-3 py-2">
                  <p className="superadmin-heading truncate text-sm font-bold">{displayName}</p>
                  <p className="truncate text-xs text-[var(--color-text-secondary)]">
                    {email || "Doctor Portal"}
                  </p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => showUnavailableMessage("Profile")}
                  className="superadmin-header-theme-hover superadmin-header-theme-link flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold transition"
                >
                  <UserRound className="superadmin-header-accent-text h-4 w-4" aria-hidden="true" />
                  Profile
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate("/doctor/settings");
                  }}
                  className="superadmin-header-theme-hover superadmin-header-theme-link flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold transition"
                >
                  <Settings className="superadmin-header-accent-text h-4 w-4" aria-hidden="true" />
                  Settings
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="mt-0.5 flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-[var(--color-danger)] transition hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
