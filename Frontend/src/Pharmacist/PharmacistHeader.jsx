import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, ChevronDown, LogOut, Menu, Search, Settings, UserRound } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../PrivateRouter/AuthContext";
import { getPharmacistIdentity } from "./Utils/identity";

const pageNames = {
  "/pharmacist": "Dashboard",
  "/pharmacist/profile": "Profile",
  "/pharmacist/medicines": "Medicine Management",
  "/pharmacist/medicines/types": "Medicine Type",
  "/pharmacist/medicines/categories": "Medicine Category",
  "/pharmacist/medicines/add": "Add Medicine",
  "/pharmacist/medicines/all": "All Medicines",
  "/pharmacist/prescriptions": "Prescriptions",
  "/pharmacist/inventory": "Inventory Management",
  "/pharmacist/expiry": "Expiry Management",
  "/pharmacist/sales": "Sales & Billing",
  "/pharmacist/attendance/summary": "Attendance Summary",
  "/pharmacist/reports": "Reports & Analytics",
  "/pharmacist/settings": "Settings",
};

export default function PharmacistHeader({ onMenuClick }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { name, email, roleLabel, initials, avatarUrl } = getPharmacistIdentity(user);
  const title = pageNames[pathname]
    || (pathname.startsWith("/pharmacist/medicines/edit/") ? "Edit Medicine" : null)
    || (/^\/pharmacist\/medicines\/[^/]+$/.test(pathname) ? "Medicine Details" : null)
    || "Pharmacy";
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const profileMenuRef = useRef(null);

  useEffect(() => {
    if (!showLogoutConfirm) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setShowLogoutConfirm(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [showLogoutConfirm]);

  const handleLogout = () => {
    setShowLogoutConfirm(false);
    logout();
    navigate("/login", { replace: true });
  };

  useEffect(() => {
    if (!isProfileMenuOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!profileMenuRef.current?.contains(event.target)) {
        setIsProfileMenuOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsProfileMenuOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isProfileMenuOpen]);

  return (
    <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          aria-label="Open navigation"
          className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
          onClick={onMenuClick}
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">{title}</h1>
          <p className="hidden text-[11px] text-slate-500 sm:block">Pharmacy operations overview</p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <label className="hidden h-10 w-56 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 md:flex">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            aria-label="Search pharmacy"
            className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
            placeholder="Search medicines, orders..."
          />
          <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[9px] text-slate-400">⌘ K</kbd>
        </label>
        <button aria-label="Notifications" className="relative rounded-xl border border-slate-200 p-2.5 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800">
          <Bell className="h-[18px] w-[18px]" />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-rose-500 ring-2 ring-white" />
        </button>
        <div className="relative" ref={profileMenuRef}>
          <button
            aria-controls="pharmacist-profile-menu"
            aria-expanded={isProfileMenuOpen}
            aria-label={`Account menu for ${name}`}
            className="flex items-center gap-2 rounded-xl border border-slate-200 p-1.5 pr-2.5 transition hover:bg-slate-50"
            onClick={() => setIsProfileMenuOpen((open) => !open)}
            type="button"
          >
            <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-teal-100 text-xs font-bold text-teal-800">
              {avatarUrl ? <img alt="" className="h-full w-full object-cover" src={avatarUrl} /> : initials}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block max-w-36 truncate text-xs font-semibold text-slate-800">{name}</span>
              <span className="block max-w-40 truncate text-[10px] text-slate-500" title={email || roleLabel}>{email || roleLabel}</span>
            </span>
            <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform ${isProfileMenuOpen ? "rotate-180" : ""}`} />
          </button>
          {isProfileMenuOpen && (
            <div
              className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white py-2 shadow-xl shadow-slate-900/10"
              id="pharmacist-profile-menu"
            >
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="truncate text-sm font-semibold text-slate-800">{name}</p>
                <p className="mt-0.5 truncate text-xs text-slate-500">{email || roleLabel}</p>
              </div>
              <Link
                className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-teal-50 hover:text-teal-700"
                onClick={() => setIsProfileMenuOpen(false)}
                to="/pharmacist/profile"
              >
                <UserRound className="h-4 w-4" />
                Profile
              </Link>
              <Link
                className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-teal-50 hover:text-teal-700"
                onClick={() => setIsProfileMenuOpen(false)}
                to="/pharmacist/settings"
              >
                <Settings className="h-4 w-4" />
                Settings
              </Link>
              <div className="mt-1 border-t border-slate-100 pt-1">
                <button
                  className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-rose-600 transition hover:bg-rose-50 hover:text-rose-700"
                  onClick={() => {
                    setIsProfileMenuOpen(false);
                    setShowLogoutConfirm(true);
                  }}
                  type="button"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {showLogoutConfirm && createPortal(
        <div
          className="fixed inset-0 z-[1100] flex h-screen w-screen items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowLogoutConfirm(false);
          }}
          role="presentation"
        >
          <section
            aria-labelledby="pharmacist-logout-title"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-2xl"
            role="dialog"
          >
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <LogOut className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900" id="pharmacist-logout-title">
              Confirm Logout
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Are you sure you want to log out of your account?
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                onClick={() => setShowLogoutConfirm(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="flex-1 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-rose-600/20 transition hover:bg-rose-700"
                onClick={handleLogout}
                type="button"
              >
                Logout
              </button>
            </div>
          </section>
        </div>,
        document.body
      )}
    </header>
  );
}
