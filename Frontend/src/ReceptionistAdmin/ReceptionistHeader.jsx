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

function getPageTitle(pathname) {
  if (pathname === "/receptionist") return "Dashboard";
  if (pathname === "/receptionist/profile") return "My Profile";
  if (pathname === "/receptionist/settings") return "Settings";
  if (pathname === "/receptionist/bed-assignment") return "Bed Assignment";
  if (pathname.startsWith("/receptionist/patients")) return "Patient Management";
  if (pathname.startsWith("/receptionist/billing")) return "Billing & Payments";
  if (pathname.startsWith("/receptionist/attendance")) return "Attendance";
  if (pathname.endsWith("/add")) return "Book Appointment";
  if (pathname.includes("/appointments")) return "Appointments";
  return "Receptionist Portal";
}

export default function ReceptionistHeader({ onMenuClick }) {
  const { user, profileName, email, role, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const displayName = profileName || user?.name || "Receptionist";
  const displayRole = role || "Receptionist";
  const avatarUrl = resolveMediaUrl(user?.profile_image);
  const initials = displayName.trim().charAt(0).toUpperCase() || "R";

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
    logout();
    toast.success("Signed out safely.");
    navigate("/login", { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-[0_3px_18px_rgba(8,43,89,0.06)] backdrop-blur-md">
      <div className="flex min-h-[92px] items-center justify-between gap-3 px-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open receptionist navigation"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#082B59] text-white transition hover:bg-[#0b3a73] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00A99D] lg:hidden"
          >
            <Menu size={19} aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[25px] font-black leading-tight tracking-[-0.03em] text-[#082B59] sm:text-[29px]">
              {getPageTitle(location.pathname)}
            </h1>
            <p className="mt-1 truncate text-[10px] font-extrabold uppercase tracking-[0.19em] text-[#009F96] sm:text-xs">
              Hi welcome, {displayName} ({displayRole})
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => navigate("/receptionist/appointments")}
            aria-label="Search appointments"
            title="Search appointments"
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#009EAD] text-white shadow-[0_4px_9px_rgba(8,43,89,0.16)] transition hover:bg-[#008d9a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00A99D] sm:h-12 sm:w-12"
          >
            <Search size={21} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => toast("No urgent appointment alerts right now.")}
            aria-label="Urgent alerts"
            title="Urgent alerts"
            className="hidden h-10 w-10 items-center justify-center rounded-2xl bg-[#009EAD] text-white shadow-[0_4px_9px_rgba(8,43,89,0.16)] transition hover:bg-[#008d9a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00A99D] sm:inline-flex sm:h-12 sm:w-12"
          >
            <AlertTriangle size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => toast("You have no new notifications.")}
            aria-label="Notifications"
            title="Notifications"
            className="hidden h-10 w-10 items-center justify-center rounded-2xl bg-[#009EAD] text-white shadow-[0_4px_9px_rgba(8,43,89,0.16)] transition hover:bg-[#008d9a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00A99D] sm:inline-flex sm:h-12 sm:w-12"
          >
            <Bell size={20} aria-hidden="true" />
          </button>

          <div className="relative ml-1" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((open) => !open)}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              aria-label="Open account menu"
              className="flex h-[54px] items-center gap-2 rounded-[20px] border border-[#a5e5e0] bg-[#e8f8f6] px-2.5 text-left shadow-[0_4px_9px_rgba(8,43,89,0.10)] transition hover:bg-[#ddf4f1] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00A99D] sm:gap-3 sm:px-3"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-[#009EAD] text-sm font-black text-white">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  initials
                )}
              </span>
              <span className="hidden min-w-0 sm:block">
                <span className="block max-w-36 truncate text-xs font-extrabold text-[#082B59]">
                  {displayName}
                </span>
                <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-[#009F96]">
                  {displayRole}
                </span>
              </span>
              <ChevronDown
                size={16}
                aria-hidden="true"
                className={`shrink-0 text-slate-500 transition-transform ${profileOpen ? "rotate-180" : ""}`}
              />
            </button>

            {profileOpen && (
              <div
                role="menu"
                aria-label="Account menu"
                className="absolute right-0 top-[calc(100%+12px)] z-50 w-[min(260px,calc(100vw-24px))] rounded-[22px] border border-slate-200 bg-white p-2.5 shadow-[0_18px_45px_rgba(8,43,89,0.18)]"
              >
                <div className="border-b border-slate-100 px-3 py-3">
                  <p className="truncate text-sm font-extrabold text-[#082B59]">{displayName}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {email || "Receptionist Portal"}
                  </p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate("/receptionist/profile");
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#082B59] transition hover:bg-[#effaf9]"
                >
                  <UserRound size={18} className="text-[#009F96]" aria-hidden="true" />
                  Profile
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate("/receptionist/settings");
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#082B59] transition hover:bg-[#effaf9]"
                >
                  <Settings size={18} className="text-[#009F96]" aria-hidden="true" />
                  Settings
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-red-600 transition hover:bg-red-50"
                >
                  <LogOut size={18} aria-hidden="true" />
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
