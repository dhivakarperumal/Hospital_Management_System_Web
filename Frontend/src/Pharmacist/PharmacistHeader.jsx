import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  ChevronDown,
  LogOut,
  Maximize,
  Menu,
  Search,
  Settings,
  UserRound,
  X,
} from "lucide-react";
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
  "/pharmacist/settings/codes": "Code Settings",
  "/pharmacist/settings/receipts": "Receipt Settings",
};

export default function PharmacistHeader({ onMenuClick }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { name, email, roleLabel, initials, avatarUrl } = getPharmacistIdentity(user);
  const title = pageNames[pathname]
    || (pathname.startsWith("/pharmacist/medicines/edit/") ? "Edit Medicine" : null)
    || (/^\/pharmacist\/medicines\/[^/]+$/.test(pathname) ? "Medicine Details" : null)
    || (/^\/pharmacist\/prescriptions\/[^/]+$/.test(pathname) ? "Prescription Details" : null)
    || "Pharmacy";

  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const profileMenuRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (showSearch && searchInputRef.current) {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 250);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [showSearch]);

  useEffect(() => {
    if (!showLogoutConfirm) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setShowLogoutConfirm(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [showLogoutConfirm]);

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

  const handleLogout = () => {
    setShowLogoutConfirm(false);
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200/60 bg-white shadow-[0_4px_30px_rgba(0,0,0,0.04)]">
        <div className="flex items-center justify-between px-4 py-3 sm:px-6">
          {/* LEFT */}
          <div className="flex min-w-0 items-center gap-4">
            <button
              aria-label="Open navigation"
              className="superadmin-header-theme-icon cursor-pointer rounded-xl border border-slate-200 bg-white p-2 shadow-sm transition-all hover:bg-slate-50 active:scale-95 lg:hidden"
              onClick={onMenuClick}
              type="button"
            >
              <Menu className="h-6 w-6" />
            </button>

            <div className="flex min-w-0 flex-col">
              <h1 className="truncate text-xl font-black leading-none tracking-tight text-slate-800 sm:text-2xl">
                {title}
              </h1>
              <p className="superadmin-header-accent-text mt-1 hidden text-[10px] font-bold uppercase tracking-[0.2em] opacity-85 sm:block">
                Hi Welcome, {name} ({roleLabel})
              </p>
            </div>
          </div>

          {/* RIGHT */}
          <div className="flex items-center gap-3">
            {/* SEARCH */}
            <div className="relative flex items-center">
              <div
                className={`flex items-center transition-all duration-300 ${
                  showSearch ? "mr-2 w-48 opacity-100 sm:w-64" : "pointer-events-none w-0 overflow-hidden opacity-0"
                }`}
              >
                <div className="relative w-full">
                  <Search className="superadmin-header-theme-icon pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
                  <input
                    aria-label="Search pharmacy"
                    className="superadmin-header-theme-input w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-8 text-sm text-slate-700 transition-all focus:outline-none"
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search medicines, orders..."
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                  />
                  {searchQuery && (
                    <button
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700"
                      onClick={() => setSearchQuery("")}
                      type="button"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <button
                aria-label="Toggle search"
                className={`superadmin-header-theme-button cursor-pointer rounded-xl p-2.5 transition-all hover:scale-105 active:scale-95 ${
                  showSearch ? "shadow-lg" : "shadow-md"
                }`}
                onClick={() => {
                  setShowSearch((prev) => !prev);
                  if (showSearch) setSearchQuery("");
                }}
                type="button"
              >
                <Search className="h-[18px] w-[18px]" />
              </button>
            </div>

            {/* NOTIFICATIONS */}
            <button
              aria-label="Notifications"
              className="superadmin-header-theme-button relative cursor-pointer rounded-xl p-2.5 shadow-md transition-all hover:scale-105 active:scale-95"
              type="button"
            >
              <Bell className="h-[18px] w-[18px]" />
              <span className="superadmin-header-theme-counter absolute -right-1 -top-1 flex h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
            </button>

            {/* FULLSCREEN TOGGLE */}
            <button
              aria-label="Toggle Fullscreen"
              className="superadmin-header-theme-icon hidden cursor-pointer items-center justify-center rounded-xl border border-slate-200 p-2.5 shadow-sm transition-all hover:bg-slate-50 active:scale-95 sm:flex"
              onClick={() => {
                if (!document.fullscreenElement) {
                  document.documentElement.requestFullscreen().catch(() => {});
                } else {
                  document.exitFullscreen().catch(() => {});
                }
              }}
              title="Toggle Fullscreen"
              type="button"
            >
              <Maximize className="h-[18px] w-[18px]" />
            </button>

            {/* PROFILE */}
            <div className="relative" ref={profileMenuRef}>
              <button
                aria-controls="pharmacist-profile-menu"
                aria-expanded={isProfileMenuOpen}
                aria-label={`Account menu for ${name}`}
                className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border px-2.5 py-2 transition-all active:scale-95 ${
                  isProfileMenuOpen ? "superadmin-header-theme-soft shadow-md" : "superadmin-header-theme-neutral"
                }`}
                onClick={() => setIsProfileMenuOpen((open) => !open)}
                type="button"
              >
                <span className="superadmin-header-theme-avatar flex h-8 w-8 items-center justify-center overflow-hidden rounded-xl text-xs font-black">
                  {avatarUrl ? <img alt="" className="h-full w-full object-cover" src={avatarUrl} /> : initials}
                </span>

                <span className="hidden text-left leading-tight md:block">
                  <span className="block max-w-36 truncate text-xs font-black text-slate-800">{name}</span>
                  <span className="superadmin-header-accent-text block max-w-40 truncate text-[9px] font-bold uppercase tracking-widest">
                    {roleLabel}
                  </span>
                </span>

                <ChevronDown
                  className={`hidden h-3.5 w-3.5 text-slate-400 transition-transform duration-300 sm:block ${
                    isProfileMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isProfileMenuOpen && (
                <div
                  className="absolute right-0 z-50 mt-4 w-56 overflow-hidden rounded-2xl border border-slate-100 bg-white p-2 shadow-2xl"
                  id="pharmacist-profile-menu"
                >
                  <div className="mb-1 border-b border-slate-50 px-3 py-2">
                    <p className="truncate text-sm font-semibold text-black">{name}</p>
                    <p className="truncate text-xs text-black/60">{email || roleLabel}</p>
                  </div>
                  <Link
                    className="superadmin-header-theme-hover superadmin-header-theme-link flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition"
                    onClick={() => setIsProfileMenuOpen(false)}
                    to="/pharmacist/profile"
                  >
                    <UserRound className="superadmin-header-accent-text h-4 w-4" />
                    Profile
                  </Link>
                  <Link
                    className="superadmin-header-theme-hover superadmin-header-theme-link flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition"
                    onClick={() => setIsProfileMenuOpen(false)}
                    to="/pharmacist/settings"
                  >
                    <Settings className="superadmin-header-accent-text h-4 w-4" />
                    Settings
                  </Link>
                  <button
                    className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-rose-500 transition hover:bg-rose-50 hover:text-rose-600"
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
              )}
            </div>
          </div>
        </div>
      </header>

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
                className="flex-1 cursor-pointer rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                onClick={() => setShowLogoutConfirm(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="flex-1 cursor-pointer rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-rose-600/20 transition hover:bg-rose-700"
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
    </>
  );
}
