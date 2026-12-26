import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Bell,
  Building2,
  CalendarDays,
  CircleAlert,
  FileText,
  Hash,
  Home,
  KeyRound,
  LayoutDashboard,
  LoaderCircle,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { Link } from "react-router-dom";
import { useAuth } from "../../PrivateRouter/AuthContext";
import api from "../../api";

const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || "http://localhost:5000").replace(/\/$/, "");

const EMPTY_PREFERENCES = { email: true, orders: true };

function formatRole(value) {
  const role = String(value || "superadmin").toLowerCase().replace(/[\s_-]/g, "");
  if (role === "superadmin") return "Super Admin";
  return role.replace(/^\w/, (letter) => letter.toUpperCase());
}

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not available"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function resolvePhotoUrl(path) {
  if (!path) return "";
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  return `${BACKEND_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export default function SuperSettings() {
  const { user } = useAuth();
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [savingPreference, setSavingPreference] = useState("");

  const fetchAccount = useCallback(async (signal) => {
    const { data } = await api.get("/users/me", signal ? { signal } : undefined);
    const userData = data?.user || data;
    if (!userData?.user_id && !userData?.id) {
      throw new Error("Account details could not be loaded.");
    }
    return {
      ...userData,
      notification_preferences: {
        ...EMPTY_PREFERENCES,
        ...(userData.notification_preferences || {}),
      },
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchAccount(controller.signal)
      .then((nextAccount) => {
        setAccount(nextAccount);
        setLoadError("");
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load Super Admin settings account:", error);
        setLoadError(error.response?.data?.message || "Unable to load account settings.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [fetchAccount]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setLoadError("");
    try {
      const nextAccount = await fetchAccount();
      setAccount(nextAccount);
      toast.success("Settings synced.");
    } catch (error) {
      console.error("Failed to refresh settings:", error);
      const message = error.response?.data?.message || "Unable to refresh account settings.";
      setLoadError(message);
      toast.error(message);
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  };

  const togglePreference = async (key) => {
    if (!account || savingPreference) return;
    const previous = account.notification_preferences || EMPTY_PREFERENCES;
    const next = { ...previous, [key]: !previous[key] };
    setAccount((current) => ({ ...current, notification_preferences: next }));
    setSavingPreference(key);
    try {
      const { data } = await api.put("/users/me/notifications", next);
      setAccount((current) => ({
        ...current,
        notification_preferences: {
          ...EMPTY_PREFERENCES,
          ...(data?.user?.notification_preferences || next),
        },
      }));
      toast.success("Notification preference saved.");
    } catch (error) {
      setAccount((current) => ({ ...current, notification_preferences: previous }));
      toast.error(error.response?.data?.message || "Unable to update notification preference.");
    } finally {
      setSavingPreference("");
    }
  };

  const activeUser = account || user || {};
  const displayName = activeUser.name || activeUser.username || "Super Admin";
  const roleLabel = formatRole(activeUser.role);
  const statusLabel = activeUser.status || "active";
  const preferences = account?.notification_preferences || EMPTY_PREFERENCES;
  const enabledAlertsCount = Number(Boolean(preferences.email)) + Number(Boolean(preferences.orders));

  const initials = useMemo(
    () =>
      displayName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("") || "SA",
    [displayName],
  );

  const quickSettingsCards = [
    {
      title: "Personal Profile",
      description: "Update your full name, email address, mobile number, address, and profile photo.",
      badge: "Account",
      actionLabel: "Open profile",
      to: "/superadmin/profile",
      icon: UserRound,
      tone: "superadmin-metric-forest",
      hoverClass: "superadmin-metric-card-forest",
    },
    {
      title: "Security & Password",
      description: "Change your Super Admin password and review recommended protection steps.",
      badge: "Security",
      actionLabel: "Manage security",
      to: "/superadmin/profile?tab=security",
      icon: KeyRound,
      tone: "superadmin-metric-blue",
      hoverClass: "superadmin-metric-card-blue",
    },
    {
      title: "Notification Alerts",
      description: `${enabledAlertsCount} of 2 alert channels enabled. Manage email and platform update settings.`,
      badge: "Alerts",
      actionLabel: "Configure alerts",
      to: "/superadmin/profile?tab=notifications",
      icon: Bell,
      tone: "superadmin-metric-slate",
      hoverClass: "superadmin-metric-card-slate",
    },
    {
      title: "Code Generation",
      description: "Customize ID prefixes, separators, and sequence padding for branches and records.",
      badge: "Records",
      actionLabel: "Configure codes",
      to: "/superadmin/code-settings",
      icon: Hash,
      tone: "superadmin-metric-indigo",
      hoverClass: "superadmin-metric-card-indigo",
    },
    {
      title: "Control Dashboard",
      description: "Return to hospital KPIs, analytics charts, and recent activity across Q Techx Hospital.",
      badge: "Overview",
      actionLabel: "View dashboard",
      to: "/superadmin",
      icon: LayoutDashboard,
      tone: "superadmin-metric-burgundy",
      hoverClass: "superadmin-metric-card-burgundy",
    },
  ];

  const upcomingModules = [
    {
      title: "Branch Defaults",
      description: "Set default operating rules, onboarding checks, and material alert thresholds.",
      icon: Building2,
      tone: "superadmin-metric-gold",
    },
    {
      title: "Tax & Billing Defaults",
      description: "Configure platform-wide GST slabs, invoice headers, and reporting preferences.",
      icon: FileText,
      tone: "superadmin-metric-teal",
    },
  ];

  if (loading) {
    return (
      <div role="status" aria-label="Loading settings" className="mx-auto w-full max-w-[1400px] space-y-6 pb-8">
        <div className="superadmin-profile-skeleton-hero h-44 animate-pulse rounded-[28px]" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="superadmin-profile-skeleton-card h-48 animate-pulse rounded-3xl" />
          ))}
        </div>
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)]">
          <div className="superadmin-profile-skeleton-card h-80 animate-pulse rounded-3xl" />
          <div className="superadmin-profile-skeleton-card h-80 animate-pulse rounded-3xl" />
        </div>
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-6 pb-8">
      {/* HERO BANNER */}
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-[28px] border p-6 sm:p-8">
        <div aria-hidden="true" className="superadmin-profile-hero-ring absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full border-[34px]" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-gold absolute -bottom-28 right-1/3 -z-10 h-56 w-56 rounded-full blur-3xl" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-primary absolute -left-20 -top-24 -z-10 h-64 w-64 rounded-full blur-3xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="superadmin-profile-role-badge rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em]">
                System Preferences
              </span>
              <span className="superadmin-profile-status-badge inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold capitalize">
                <span aria-hidden="true" className="superadmin-profile-status-dot h-1.5 w-1.5 animate-pulse rounded-full" />
                {statusLabel}
              </span>
              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={refreshing}
                className="superadmin-hero-secondary-button inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition disabled:cursor-wait disabled:opacity-60"
              >
                <RefreshCw size={11} className={refreshing ? "animate-spin" : ""} />
                Sync
              </button>
            </div>

            <h2 className="superadmin-profile-hero-name text-2xl font-black tracking-tight sm:text-4xl">
              Q Techx <span className="superadmin-dashboard-accent">Hospital</span> Settings
            </h2>
            <p className="superadmin-profile-hero-email text-xs leading-relaxed sm:text-sm">
              Manage your Super Admin profile, password security, live notification preferences, and upcoming platform configurations from one place.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">
            <div className="superadmin-settings-hero-pill flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 backdrop-blur-md">
              <div className="superadmin-profile-avatar-frame flex h-11 w-11 shrink-0 items-center justify-center rounded-xl p-0.5">
                <div className="superadmin-profile-avatar-inner flex h-full w-full items-center justify-center overflow-hidden rounded-[10px] text-sm font-black">
                  {activeUser.profile_image ? (
                    <img
                      src={resolvePhotoUrl(activeUser.profile_image)}
                      alt={`${displayName} avatar`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </div>
              </div>
              <div className="min-w-0">
                <p className="superadmin-profile-hero-name truncate text-sm font-extrabold">{displayName}</p>
                <p className="superadmin-profile-hero-meta truncate text-[11px]">{roleLabel} · {activeUser.email || "—"}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/superadmin"
                className="superadmin-hero-secondary-button inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold backdrop-blur-md transition"
              >
                <Home size={14} />
                Dashboard
              </Link>
              <Link
                to="/superadmin/profile"
                className="superadmin-dashboard-accent-button inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <UserRound size={14} />
                Edit Profile
              </Link>
            </div>
          </div>
        </div>
      </section>

      {loadError && (
        <div role="alert" className="superadmin-profile-error-card flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="superadmin-profile-error-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
              <CircleAlert size={19} />
            </span>
            <div>
              <p className="superadmin-heading text-sm font-extrabold">Could not sync latest user settings</p>
              <p className="superadmin-profile-error-text text-xs">{loadError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="superadmin-profile-primary-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:opacity-60"
          >
            <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
            Try again
          </button>
        </div>
      )}

      {/* QUICK SETTINGS DIRECTORY */}
      <section aria-label="Settings directory" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {quickSettingsCards.map(({ title, description, badge, actionLabel, to, icon: Icon, tone, hoverClass }) => (
          <Link
            key={title}
            to={to}
            className={`superadmin-dashboard-card ${hoverClass} group flex min-h-[208px] flex-col justify-between rounded-3xl border p-5 transition-all duration-200 hover:-translate-y-1`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className={`${tone} flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105`}>
                  <Icon size={21} strokeWidth={2} />
                </span>
                <span className="superadmin-shortcut-badge rounded-full border px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider transition-colors">
                  {badge}
                </span>
              </div>
              <h3 className="superadmin-heading mt-4 text-base font-extrabold tracking-tight">{title}</h3>
              <p className="superadmin-text-muted mt-1.5 text-xs leading-relaxed">{description}</p>
            </div>

            <div className="superadmin-divider superadmin-settings-card-footer mt-5 flex items-center justify-between border-t pt-3.5 text-[11px] font-extrabold uppercase tracking-wider">
              <span>{actionLabel}</span>
              <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </Link>
        ))}
      </section>

      {/* LOWER WORKSPACE */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(290px,0.75fr)]">
        <div className="space-y-5">
          {/* LIVE NOTIFICATION CONTROLS */}
          <section className="superadmin-dashboard-panel rounded-3xl border p-5 transition-all sm:p-6">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span aria-hidden="true" className="superadmin-panel-bar mt-0.5 h-9 w-1.5 shrink-0 rounded-full" />
                <div>
                  <h2 className="superadmin-heading text-base font-extrabold tracking-tight">Quick Notification Controls</h2>
                  <p className="superadmin-text-muted mt-0.5 text-xs">Toggle alert channels saved directly to your user account</p>
                </div>
              </div>
              <span className="superadmin-dashboard-badge-accent rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider">
                {enabledAlertsCount}/2 Active
              </span>
            </div>

            <div className="space-y-3">
              {[
                {
                  key: "email",
                  label: "Email Notifications",
                  description: "Receive account security updates and important platform digests by email.",
                  icon: Mail,
                  tone: "superadmin-metric-indigo",
                },
                {
                  key: "orders",
                  label: "Orders & Platform Alerts",
                  description: "Get notified about new branch updates, orders, and system alerts.",
                  icon: Bell,
                  tone: "superadmin-metric-burgundy",
                },
              ].map(({ key, label, description, icon: Icon, tone }) => {
                const enabled = Boolean(preferences[key]);
                return (
                  <div
                    key={key}
                    className="superadmin-profile-pref-card flex items-center justify-between gap-4 rounded-2xl border p-4 transition-all duration-200 sm:p-5"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span className={`${tone} flex h-11 w-11 shrink-0 items-center justify-center rounded-xl`}>
                        <Icon size={18} />
                      </span>
                      <div className="min-w-0">
                        <h3 className="superadmin-heading text-sm font-extrabold">{label}</h3>
                        <p className="superadmin-text-muted mt-1 text-xs leading-5">{description}</p>
                        <span className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${enabled ? "superadmin-profile-pref-on" : "superadmin-profile-pref-off"}`}>
                          {enabled ? "Enabled" : "Disabled"}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={label}
                      disabled={!account || Boolean(savingPreference)}
                      onClick={() => void togglePreference(key)}
                      className={`superadmin-profile-switch relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-60 ${enabled ? "superadmin-profile-switch-on" : "superadmin-profile-switch-off"}`}
                    >
                      {savingPreference === key && (
                        <LoaderCircle size={13} className="absolute left-1 top-1 animate-spin text-white" />
                      )}
                      <span
                        className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all ${enabled ? "left-6" : "left-1"}`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* PLATFORM MODULES */}
          <section className="superadmin-dashboard-panel rounded-3xl border p-5 transition-all sm:p-6">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span aria-hidden="true" className="superadmin-panel-bar mt-0.5 h-9 w-1.5 shrink-0 rounded-full" />
                <div>
                  <h2 className="superadmin-heading text-base font-extrabold tracking-tight">Platform Configuration</h2>
                  <p className="superadmin-text-muted mt-0.5 text-xs">Global Q Techx Hospital configuration modules</p>
                </div>
              </div>
              <span className="superadmin-dashboard-badge-soft rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider">
                Planned Modules
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {upcomingModules.map(({ title, description, icon: Icon, tone, to }) => (
                <article
                  key={title}
                  className="superadmin-settings-module-card flex flex-col justify-between rounded-2xl border p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`${tone} flex h-10 w-10 items-center justify-center rounded-xl`}>
                        <Icon size={18} />
                      </span>
                      {to ? (
                        <Link to={to} className="superadmin-settings-soon-pill rounded-full border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider">
                          Open
                        </Link>
                      ) : (
                        <span className="superadmin-settings-soon-pill rounded-full border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider">
                          Soon
                        </span>
                      )}
                    </div>
                    <h3 className="superadmin-heading mt-3.5 text-sm font-extrabold">{title}</h3>
                    <p className="superadmin-text-muted mt-1 text-[11px] leading-5">{description}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>

        {/* LIVE ACCOUNT SNAPSHOT */}
        <aside className="space-y-5 xl:sticky xl:top-6">
          <section className="superadmin-profile-aside rounded-3xl border p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3">
              <span className="superadmin-profile-aside-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <ShieldCheck size={19} />
              </span>
              <div>
                <p className="superadmin-profile-aside-kicker text-[9px] font-extrabold uppercase tracking-[0.15em]">
                  Account Snapshot
                </p>
                <h2 className="superadmin-heading text-base font-extrabold">Signed-in User</h2>
              </div>
            </div>

            <dl className="superadmin-divider mt-5 divide-y text-xs">
              <div className="superadmin-divider flex items-center justify-between gap-3 py-3">
                <dt className="superadmin-text-muted">Full Name</dt>
                <dd className="superadmin-heading truncate text-right font-bold">{displayName}</dd>
              </div>
              <div className="superadmin-divider flex items-center justify-between gap-3 py-3">
                <dt className="superadmin-text-muted">Username</dt>
                <dd className="superadmin-table-code rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold">
                  {activeUser.username || "—"}
                </dd>
              </div>
              <div className="superadmin-divider flex items-center justify-between gap-3 py-3">
                <dt className="superadmin-text-muted">Email</dt>
                <dd className="superadmin-heading max-w-[180px] truncate text-right font-semibold">{activeUser.email || "—"}</dd>
              </div>
              <div className="superadmin-divider flex items-center justify-between gap-3 py-3">
                <dt className="superadmin-text-muted inline-flex items-center gap-1.5">
                  <Phone size={12} /> Mobile
                </dt>
                <dd className="superadmin-heading font-semibold tabular-nums">{activeUser.phone || "—"}</dd>
              </div>
              <div className="superadmin-divider flex items-center justify-between gap-3 py-3">
                <dt className="superadmin-text-muted">Role</dt>
                <dd className="superadmin-dashboard-badge-primary rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold">
                  {roleLabel}
                </dd>
              </div>
              <div className="superadmin-divider flex items-center justify-between gap-3 py-3">
                <dt className="superadmin-text-muted">Status</dt>
                <dd className="superadmin-profile-aside-status font-extrabold capitalize">{statusLabel}</dd>
              </div>
              <div className="superadmin-divider flex items-center justify-between gap-3 py-3">
                <dt className="superadmin-text-muted inline-flex items-center gap-1.5">
                  <CalendarDays size={12} /> Joined
                </dt>
                <dd className="superadmin-heading font-semibold">{formatDate(activeUser.created_at)}</dd>
              </div>
              <div className="superadmin-divider flex items-center justify-between gap-3 py-3">
                <dt className="superadmin-text-muted">Last Updated</dt>
                <dd className="superadmin-heading font-semibold">{formatDate(activeUser.updated_at)}</dd>
              </div>
            </dl>

            <Link
              to="/superadmin/profile"
              className="superadmin-profile-primary-btn mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold transition hover:-translate-y-0.5"
            >
              <UserRound size={15} />
              Open Full Profile
            </Link>
          </section>

          <section className="superadmin-profile-tip-card rounded-3xl border p-5">
            <span className="superadmin-profile-tip-icon flex h-10 w-10 items-center justify-center rounded-xl shadow-sm">
              <Sparkles size={18} />
            </span>
            <h3 className="superadmin-heading mt-3 text-sm font-extrabold">Security Reminder</h3>
            <p className="superadmin-text-muted mt-1 text-xs leading-5">
              Rotate your Super Admin password regularly and keep both notification channels enabled to stay ahead of account activity.
            </p>
            <Link
              to="/superadmin/profile?tab=security"
              className="superadmin-dashboard-link mt-3 inline-flex items-center gap-1.5 text-xs font-extrabold transition"
            >
              Update password <ArrowRight size={13} />
            </Link>
          </section>
        </aside>
      </div>
    </main>
  );
}
