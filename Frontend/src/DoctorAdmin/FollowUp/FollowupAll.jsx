import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  LayoutGrid,
  List,
  LoaderCircle,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../../api.js";

const PAGE_SIZE = 25;

const FOLLOWUP_VIEWS = [
  { key: "pending", label: "Pending", countKey: "pending" },
  { key: "today", label: "Today", countKey: "today" },
  { key: "upcoming", label: "Upcoming", countKey: "upcoming" },
  { key: "overdue", label: "Overdue", countKey: "overdue" },
  { key: "completed", label: "Completed", countKey: "completed" },
  { key: "all", label: "All", countKey: "total" },
];

const EMPTY_SUMMARY = {
  total: 0,
  pending: 0,
  upcoming: 0,
  today: 0,
  overdue: 0,
  completed: 0,
};

const STAT_THEMES = {
  teal: {
    card: "superadmin-stat-card-purple",
    icon: "superadmin-metric-forest",
    note: "superadmin-stat-note-purple",
    dot: "superadmin-metric-dot-forest",
    glow: "superadmin-metric-glow-forest",
    bar: "superadmin-stat-bar-purple",
    activeRing: "ring-2 ring-[var(--color-primary)]/35 border-[var(--color-primary)]/50",
  },
  amber: {
    card: "superadmin-stat-card-amber",
    icon: "superadmin-metric-blue",
    note: "superadmin-stat-note-amber",
    dot: "superadmin-metric-dot-blue",
    glow: "superadmin-metric-glow-blue",
    bar: "superadmin-stat-bar-amber",
    activeRing: "ring-2 ring-amber-400/50 border-amber-400/60",
  },
  rose: {
    card: "superadmin-stat-card-rose",
    icon: "superadmin-metric-rust",
    note: "superadmin-stat-note-rose",
    dot: "superadmin-metric-dot-rust",
    glow: "superadmin-metric-glow-rust",
    bar: "superadmin-stat-bar-rose",
    activeRing: "ring-2 ring-rose-400/50 border-rose-400/60",
  },
  emerald: {
    card: "superadmin-stat-card-emerald",
    icon: "superadmin-metric-gold",
    note: "superadmin-stat-note-emerald",
    dot: "superadmin-metric-dot-gold",
    glow: "superadmin-metric-glow-gold",
    bar: "superadmin-stat-bar-emerald",
    activeRing: "ring-2 ring-emerald-400/50 border-emerald-400/60",
  },
};

const BUCKET_META = {
  completed: {
    label: "Completed",
    badge: "superadmin-badge-success",
    strip: "bg-emerald-500",
    avatar: "from-emerald-500 to-teal-600",
    dateText: "text-emerald-700",
    icon: CheckCircle2,
  },
  overdue: {
    label: "Overdue",
    badge: "superadmin-badge-danger",
    strip: "bg-rose-500",
    avatar: "from-rose-500 to-orange-500",
    dateText: "text-rose-700",
    icon: AlertTriangle,
  },
  today: {
    label: "Due Today",
    badge: "superadmin-badge-warning",
    strip: "bg-amber-400",
    avatar: "from-amber-500 to-orange-500",
    dateText: "text-amber-700",
    icon: Clock3,
  },
  upcoming: {
    label: "Upcoming",
    badge: "superadmin-dashboard-badge-accent",
    strip: "bg-[var(--color-primary)]",
    avatar: "from-[#27D7C7] via-[#00A99D] to-[#087EBD]",
    dateText: "text-[var(--color-primary-dark)]",
    icon: CalendarDays,
  },
};

function getLocalTodayKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseIsoDay(value) {
  const iso = String(value || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function formatFollowupDate(value) {
  if (!value) return "—";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function getRelativeDueLabel(value, bucket, todayKey) {
  if (bucket === "completed") return "Visit completed";
  const targetMs = parseIsoDay(value);
  const todayMs = parseIsoDay(todayKey);
  if (targetMs === null || todayMs === null) return "";
  const diffDays = Math.round((targetMs - todayMs) / 86400000);
  if (diffDays === 0) return "Scheduled today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays > 1) return `In ${diffDays} days`;
  if (diffDays === -1) return "1 day overdue";
  return `${Math.abs(diffDays)} days overdue`;
}

function getPatientInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "P";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function BucketBadge({ bucket }) {
  const meta = BUCKET_META[bucket] || BUCKET_META.upcoming;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${meta.badge}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {meta.label}
    </span>
  );
}

function StatCard({ label, value, note, icon: Icon, theme, active, onClick }) {
  const colors = STAT_THEMES[theme] || STAT_THEMES.teal;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`group relative isolate flex min-h-32 w-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-5 text-left shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${colors.card} ${
        active ? colors.activeRing : ""
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`}
      />
      <div className="relative flex w-full items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="superadmin-text-subtle truncate text-[11px] font-extrabold uppercase tracking-[0.12em]">
            {label}
          </p>
          <p className="superadmin-heading mt-2 text-3xl font-black leading-none tracking-tight tabular-nums">
            {value === null || value === undefined ? "—" : Number(value).toLocaleString("en-IN")}
          </p>
        </div>
        <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
          <Icon size={21} strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
      <div className="relative mt-4 flex w-full items-center justify-between gap-2">
        <p className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[11px] font-bold ${colors.note}`}>
          <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${colors.dot}`} />
          <span className="truncate">{note}</span>
        </p>
        <span className="flex shrink-0 items-end gap-0.5 opacity-65" aria-hidden="true">
          <span className={`h-2 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-3.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-2.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-4 w-1 rounded-full ${colors.bar}`} />
        </span>
      </div>
    </button>
  );
}

export default function FollowupAll() {
  const [todayKey] = useState(() => getLocalTodayKey());
  const [view, setView] = useState("pending");
  const [viewMode, setViewMode] = useState("table");
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [followups, setFollowups] = useState([]);
  const [summary, setSummary] = useState(null);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      setLoading(true);
      setError("");
      api.get("/doctor/follow-ups", {
        params: {
          view,
          search: search.trim(),
          fromDate,
          toDate,
          page,
          pageSize: PAGE_SIZE,
        },
        signal: controller.signal,
      })
        .then(({ data }) => {
          if (!Array.isArray(data?.followups) || !data?.pagination) {
            throw new TypeError("Follow-up patients response is invalid.");
          }
          setFollowups(data.followups);
          setPagination(data.pagination);
          if (data.summary && typeof data.summary === "object") {
            setSummary({ ...EMPTY_SUMMARY, ...data.summary });
          }
        })
        .catch((requestError) => {
          if (controller.signal.aborted) return;
          setFollowups([]);
          setPagination({ total: 0, totalPages: 1 });
          setError(requestError.response?.data?.message || "Could not load follow-up patients.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, search.trim() ? 250 : 0);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [fromDate, page, refreshKey, search, toDate, view]);

  const markCompleted = async (followup) => {
    setUpdatingId(String(followup.id));
    try {
      const { data } = await api.patch(
        `/doctor/follow-ups/${encodeURIComponent(followup.id)}/status`,
        { status: "Completed" },
      );
      toast.success(data.message || "Follow-up marked completed.");
      setPage(1);
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Could not update follow-up status.");
    } finally {
      setUpdatingId("");
    }
  };

  const selectView = (nextView) => {
    setView(nextView);
    setPage(1);
  };

  const clearFilters = () => {
    setSearch("");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  const hasFilters = Boolean(search.trim() || fromDate || toDate);
  const activeTabLabel = FOLLOWUP_VIEWS.find((item) => item.key === view)?.label || "Follow-ups";
  const firstVisible = followups.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastVisible = followups.length ? firstVisible + followups.length - 1 : 0;

  return (
    <div className="space-y-5 pb-6">
      {/* Hero Banner */}
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-3xl border p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="superadmin-profile-hero-ring absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[28px]"
        />
        <div
          aria-hidden="true"
          className="superadmin-profile-hero-glow-gold absolute -right-2 -top-14 -z-10 h-44 w-44 rounded-full blur-2xl"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="superadmin-profile-code-icon mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner">
              <CalendarCheck size={22} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Doctor · Follow-up Care
              </p>
              <h1 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                Follow-up Patients
              </h1>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                Track scheduled return visits, prioritize overdue check-ins, and mark completed consultations in one place.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
            <button
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
              disabled={loading}
              className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />
              Refresh
            </button>
            <Link
              to="/doctor/patients"
              className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
            >
              <Users size={16} aria-hidden="true" /> All Patients
            </Link>
          </div>
        </div>
      </section>

      {/* Interactive KPI Summary Cards */}
      <section aria-label="Follow-up summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pending"
          value={summary ? summary.pending : null}
          note={summary ? `${summary.upcoming.toLocaleString("en-IN")} upcoming visits` : "Awaiting consultation"}
          icon={CalendarClock}
          theme="teal"
          active={view === "pending"}
          onClick={() => selectView("pending")}
        />
        <StatCard
          label="Due Today"
          value={summary ? summary.today : null}
          note="Scheduled for today"
          icon={Clock3}
          theme="amber"
          active={view === "today"}
          onClick={() => selectView("today")}
        />
        <StatCard
          label="Overdue"
          value={summary ? summary.overdue : null}
          note="Needs priority follow-up"
          icon={AlertTriangle}
          theme="rose"
          active={view === "overdue"}
          onClick={() => selectView("overdue")}
        />
        <StatCard
          label="Completed"
          value={summary ? summary.completed : null}
          note={summary ? `${summary.total.toLocaleString("en-IN")} total scheduled` : "Finished follow-ups"}
          icon={CheckCircle2}
          theme="emerald"
          active={view === "completed"}
          onClick={() => selectView("completed")}
        />
      </section>

      {/* Main Follow-ups Panel */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
        {/* Panel Gradient Header */}
        <header className="superadmin-divider flex flex-col justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
              <CalendarDays size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                {activeTabLabel} Follow-ups
              </h2>
              <p className="superadmin-text-muted truncate text-xs font-medium">
                Only patients with a scheduled follow-up are listed here.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
            <span className="superadmin-dashboard-badge-accent rounded-full border px-3 py-1 text-[11px] font-black tabular-nums">
              {Number(pagination.total || 0).toLocaleString("en-IN")} record{pagination.total === 1 ? "" : "s"}
            </span>
            <div
              role="group"
              aria-label="View layout"
              className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1"
            >
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                title="Table view"
                aria-label="Table view"
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition ${
                  viewMode === "table"
                    ? "bg-[var(--color-primary)] text-white shadow-sm"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-light-teal)]/60 hover:text-[var(--color-primary-dark)]"
                }`}
              >
                <List size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                aria-pressed={viewMode === "cards"}
                title="Card view"
                aria-label="Card view"
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition ${
                  viewMode === "cards"
                    ? "bg-[var(--color-primary)] text-white shadow-sm"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-light-teal)]/60 hover:text-[var(--color-primary-dark)]"
                }`}
              >
                <LayoutGrid size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        {/* Tabs + Filters */}
        <div className="superadmin-divider space-y-4 border-b bg-[var(--color-surface)] p-4 sm:p-5">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Follow-up status">
            {FOLLOWUP_VIEWS.map((tab) => {
              const isSelected = view === tab.key;
              const tabCount = summary ? summary[tab.countKey] : null;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => selectView(tab.key)}
                  className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-xs font-extrabold transition ${
                    isSelected
                      ? "superadmin-profile-tab-active"
                      : "superadmin-action-pill hover:border-[var(--color-primary)]/35"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tabCount !== null && tabCount !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums ${
                        isSelected
                          ? "bg-white/20 text-white"
                          : "bg-[var(--color-background)] text-[var(--color-text-secondary)]"
                      }`}
                    >
                      {Number(tabCount).toLocaleString("en-IN")}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(240px,1fr)_190px_190px_auto]">
            <label className="superadmin-profile-label block text-[10.5px] font-extrabold uppercase tracking-[0.09em]">
              Search patients
              <span className="relative mt-1.5 block">
                <Search
                  size={15}
                  aria-hidden="true"
                  className="superadmin-icon-muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  maxLength={100}
                  placeholder="Name, patient ID, code, or phone"
                  className="superadmin-profile-input min-h-10 w-full rounded-xl border py-2 pl-10 pr-9 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-[var(--color-text-secondary)]/70"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setPage(1);
                    }}
                    aria-label="Clear search"
                    className="superadmin-icon-muted absolute right-2.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md hover:bg-[var(--color-background)] hover:text-[var(--color-text-primary)]"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </span>
            </label>

            <label className="superadmin-profile-label block text-[10.5px] font-extrabold uppercase tracking-[0.09em]">
              From date
              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(event) => {
                  setFromDate(event.target.value);
                  setPage(1);
                }}
                className="superadmin-profile-input mt-1.5 min-h-10 w-full rounded-xl border px-3 text-sm font-medium outline-none transition"
              />
            </label>

            <label className="superadmin-profile-label block text-[10.5px] font-extrabold uppercase tracking-[0.09em]">
              To date
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(event) => {
                  setToDate(event.target.value);
                  setPage(1);
                }}
                className="superadmin-profile-input mt-1.5 min-h-10 w-full rounded-xl border px-3 text-sm font-medium outline-none transition"
              />
            </label>

            <button
              type="button"
              onClick={clearFilters}
              disabled={!hasFilters}
              className="superadmin-action-pill inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 self-end rounded-xl border px-4 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw size={14} aria-hidden="true" /> Clear filters
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="m-4 flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-semibold text-rose-800 sm:m-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="inline-flex items-center gap-2.5">
              <AlertCircle size={18} className="shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </span>
            <button
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
              className="inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-xl border border-rose-300 bg-white px-3.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 sm:self-center"
            >
              <RefreshCw size={13} aria-hidden="true" /> Retry
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {loading ? (
          <div className="p-4 sm:p-5" role="status" aria-label="Loading follow-up patients">
            {viewMode === "table" ? (
              <div className="space-y-3">
                <div className="superadmin-skeleton h-12 animate-pulse rounded-2xl" />
                {[1, 2, 3, 4, 5].map((item) => (
                  <div key={item} className="superadmin-skeleton h-16 animate-pulse rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="grid gap-3.5 md:grid-cols-2">
                {[1, 2, 3, 4].map((item) => (
                  <div key={item} className="superadmin-skeleton h-44 animate-pulse rounded-2xl" />
                ))}
              </div>
            )}
          </div>
        ) : !error && followups.length > 0 ? (
          viewMode === "table" ? (
            /* Rounded Inset Table View */
            <div className="p-4 sm:p-5">
              <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[0_8px_24px_-20px_rgba(8,43,89,0.22)]">
                <div className="overflow-x-auto overscroll-x-contain">
                  <table className="w-full min-w-[900px] table-auto border-separate border-spacing-0 text-left text-sm">
                    <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                      <tr>
                        <th className="rounded-tl-2xl border-b border-white/10 px-4 py-4">Patient</th>
                        <th className="whitespace-nowrap border-b border-white/10 px-4 py-4">Contact</th>
                        <th className="whitespace-nowrap border-b border-white/10 px-4 py-4">Follow-up Date</th>
                        <th className="border-b border-white/10 px-4 py-4">Doctor Notes</th>
                        <th className="whitespace-nowrap border-b border-white/10 px-4 py-4">Status</th>
                        <th className="whitespace-nowrap rounded-tr-2xl border-b border-white/10 px-4 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {followups.map((followup) => {
                        const meta = BUCKET_META[followup.bucket] || BUCKET_META.upcoming;
                        const DateIcon = meta.icon;
                        const isUpdating = updatingId === String(followup.id);
                        const relativeHint = getRelativeDueLabel(followup.followUpDate, followup.bucket, todayKey);
                        const patientUrl = `/doctor/patients/${encodeURIComponent(followup.patientId)}`;

                        return (
                          <tr key={followup.id} className="superadmin-table-row group/row transition-colors">
                            <td className="border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0 group-last/row:first:rounded-bl-2xl">
                              <div className="flex min-w-0 items-center gap-3">
                                <span
                                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-xs font-black text-white shadow-sm ${meta.avatar}`}
                                >
                                  {getPatientInitials(followup.patientName)}
                                </span>
                                <div className="min-w-0">
                                  <Link
                                    to={patientUrl}
                                    className="superadmin-heading block truncate font-extrabold transition hover:text-[var(--color-primary)]"
                                  >
                                    {followup.patientName}
                                  </Link>
                                  <span className="superadmin-table-cell-accent mt-0.5 inline-flex rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-black">
                                    {followup.patientCode || followup.patientId}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                              {followup.mobileNumber ? (
                                <span className="superadmin-text-body inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums">
                                  <Phone size={13} className="superadmin-icon-muted shrink-0" aria-hidden="true" />
                                  {followup.mobileNumber}
                                </span>
                              ) : (
                                <span className="superadmin-text-subtle text-xs">—</span>
                              )}
                            </td>

                            <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                              <div className="flex items-center gap-2">
                                <DateIcon size={15} className={`shrink-0 ${meta.dateText}`} aria-hidden="true" />
                                <div>
                                  <p className="superadmin-heading text-xs font-extrabold tabular-nums">
                                    {formatFollowupDate(followup.followUpDate)}
                                  </p>
                                  {relativeHint && (
                                    <p className={`text-[10.5px] font-bold ${meta.dateText}`}>
                                      {relativeHint}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="max-w-xs border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                              {followup.doctorNotes ? (
                                <p
                                  title={followup.doctorNotes}
                                  className="superadmin-text-body line-clamp-2 whitespace-pre-wrap text-xs leading-5"
                                >
                                  {followup.doctorNotes}
                                </p>
                              ) : (
                                <span className="superadmin-text-subtle text-xs italic">No doctor notes</span>
                              )}
                            </td>

                            <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                              <BucketBadge bucket={followup.bucket} />
                            </td>

                            <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 text-right group-last/row:border-b-0 group-last/row:last:rounded-br-2xl">
                              <div className="inline-flex items-center justify-end gap-2">
                                <Link
                                  to={patientUrl}
                                  title="View patient profile"
                                  aria-label={`View ${followup.patientName}`}
                                  className="superadmin-action-pill inline-flex h-9 w-9 items-center justify-center rounded-xl border transition hover:border-[var(--color-primary)]/40"
                                >
                                  <Eye size={15} aria-hidden="true" />
                                </Link>
                                {followup.followUpStatus === "Pending" && (
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => markCompleted(followup)}
                                    className="superadmin-dashboard-accent-button inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition disabled:cursor-wait disabled:opacity-60"
                                  >
                                    {isUpdating
                                      ? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                                      : <CheckCircle2 size={14} aria-hidden="true" />}
                                    Complete
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            /* Card Grid View */
            <div className="grid gap-3.5 p-4 sm:p-5 md:grid-cols-2">
              {followups.map((followup) => {
                const meta = BUCKET_META[followup.bucket] || BUCKET_META.upcoming;
                const DateIcon = meta.icon;
                const isUpdating = updatingId === String(followup.id);
                const relativeHint = getRelativeDueLabel(followup.followUpDate, followup.bucket, todayKey);
                const patientUrl = `/doctor/patients/${encodeURIComponent(followup.patientId)}`;

                return (
                  <article
                    key={followup.id}
                    className="superadmin-shop-grid-card relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-5"
                  >
                    <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${meta.strip}`} />

                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-sm font-black text-white shadow-sm ${meta.avatar}`}
                          >
                            {getPatientInitials(followup.patientName)}
                          </span>
                          <div className="min-w-0">
                            <Link
                              to={patientUrl}
                              className="superadmin-heading block truncate text-sm font-black transition hover:text-[var(--color-primary)] sm:text-base"
                            >
                              {followup.patientName}
                            </Link>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span className="superadmin-table-cell-accent inline-flex rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-black">
                                {followup.patientCode || followup.patientId}
                              </span>
                              {followup.mobileNumber && (
                                <span className="superadmin-table-pill inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold tabular-nums">
                                  <Phone size={10} aria-hidden="true" />
                                  {followup.mobileNumber}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <BucketBadge bucket={followup.bucket} />
                      </div>

                      <div className="superadmin-shop-info-card mt-3.5 rounded-xl border px-3.5 py-2.5">
                        <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-[0.09em]">
                          Doctor Notes
                        </p>
                        <p className="superadmin-text-body mt-1 whitespace-pre-wrap text-xs leading-5">
                          {followup.doctorNotes || "No doctor notes recorded for this follow-up."}
                        </p>
                      </div>
                    </div>

                    <div className="superadmin-divider mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3.5">
                      <div className="flex items-center gap-2">
                        <DateIcon size={16} className={`shrink-0 ${meta.dateText}`} aria-hidden="true" />
                        <div>
                          <p className="superadmin-heading text-xs font-extrabold tabular-nums">
                            {formatFollowupDate(followup.followUpDate)}
                          </p>
                          {relativeHint && (
                            <p className={`text-[10.5px] font-bold ${meta.dateText}`}>
                              {relativeHint}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          to={patientUrl}
                          className="superadmin-action-pill inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition hover:border-[var(--color-primary)]/40"
                        >
                          <Eye size={14} aria-hidden="true" /> View
                        </Link>
                        {followup.followUpStatus === "Pending" && (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => markCompleted(followup)}
                            className="superadmin-dashboard-accent-button inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition disabled:cursor-wait disabled:opacity-60"
                          >
                            {isUpdating
                              ? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                              : <CheckCircle2 size={14} aria-hidden="true" />}
                            Mark completed
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : !error ? (
          /* Empty State */
          <div className="flex min-h-60 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm">
              <CalendarDays size={24} aria-hidden="true" />
            </span>
            <h3 className="superadmin-heading mt-4 text-base font-extrabold">
              {hasFilters
                ? "No matching follow-ups found"
                : `No ${view === "all" ? "" : `${activeTabLabel.toLowerCase()} `}follow-ups`}
            </h3>
            <p className="superadmin-text-muted mt-1.5 max-w-md text-xs leading-5">
              {hasFilters
                ? "Try broadening your search text or clearing the selected date range."
                : "Patients scheduled for follow-up in this category will appear here automatically."}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="superadmin-action-pill mt-4 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-4 text-xs font-extrabold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Clear filters
              </button>
            )}
          </div>
        ) : null}

        {/* Pagination Footer */}
        <footer className="superadmin-table-toolbar flex flex-col gap-3 border-t px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="superadmin-text-muted text-xs font-semibold tabular-nums">
            Showing <span className="superadmin-heading font-bold">{firstVisible}–{lastVisible}</span> of{" "}
            <span className="superadmin-heading font-bold">{Number(pagination.total || 0).toLocaleString("en-IN")}</span> follow-up{pagination.total === 1 ? "" : "s"}
          </p>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              disabled={loading || page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              aria-label="Previous page"
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <span className="superadmin-dashboard-badge-accent inline-flex min-w-16 items-center justify-center rounded-xl border px-3 py-1.5 text-xs font-black tabular-nums">
              {page} / {pagination.totalPages || 1}
            </span>
            <button
              type="button"
              disabled={loading || page >= (pagination.totalPages || 1)}
              onClick={() => setPage((current) => Math.min(pagination.totalPages || 1, current + 1))}
              aria-label="Next page"
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
