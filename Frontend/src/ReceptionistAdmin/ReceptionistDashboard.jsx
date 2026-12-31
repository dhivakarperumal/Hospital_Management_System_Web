import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  CreditCard,
  RefreshCw,
  Stethoscope,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../PrivateRouter/AuthContext";
import api from "../api";
import TodayAttendanceCard from "../Components/Attendance/TodayAttendanceCard";

const EMPTY_SUMMARY = {
  total: 0,
  today: 0,
  upcoming: 0,
  confirmed: 0,
  waiting: 0,
  completed: 0,
  cancelled: 0,
  no_show: 0,
  registeredPatients: 0,
  newPatients: 0,
  activePatients: 0,
};

const METRIC_THEMES = {
  forest: {
    iconBg: "superadmin-metric-forest",
    glow: "superadmin-metric-glow-forest",
    dot: "superadmin-metric-dot-forest",
    hoverBorder: "superadmin-metric-card-forest",
    strokeColor: "#00A99D",
  },
  gold: {
    iconBg: "superadmin-metric-gold",
    glow: "superadmin-metric-glow-gold",
    dot: "superadmin-metric-dot-gold",
    hoverBorder: "superadmin-metric-card-gold",
    strokeColor: "#16A36A",
  },
  blue: {
    iconBg: "superadmin-metric-blue",
    glow: "superadmin-metric-glow-blue",
    dot: "superadmin-metric-dot-blue",
    hoverBorder: "superadmin-metric-card-blue",
    strokeColor: "#E9A23B",
  },
  rust: {
    iconBg: "superadmin-metric-rust",
    glow: "superadmin-metric-glow-rust",
    dot: "superadmin-metric-dot-rust",
    hoverBorder: "superadmin-metric-card-rust",
    strokeColor: "#E11D48",
  },
  slate: {
    iconBg: "superadmin-metric-slate",
    glow: "superadmin-metric-glow-slate",
    dot: "superadmin-metric-dot-slate",
    hoverBorder: "superadmin-metric-card-slate",
    strokeColor: "#087EBD",
  },
  indigo: {
    iconBg: "superadmin-metric-indigo",
    glow: "superadmin-metric-glow-indigo",
    dot: "superadmin-metric-dot-indigo",
    hoverBorder: "superadmin-metric-card-indigo",
    strokeColor: "#4F46E5",
  },
  burgundy: {
    iconBg: "superadmin-metric-burgundy",
    glow: "superadmin-metric-glow-burgundy",
    dot: "superadmin-metric-dot-burgundy",
    hoverBorder: "superadmin-metric-card-burgundy",
    strokeColor: "#7C3AED",
  },
};

const QUICK_ACTIONS = [
  {
    to: "/receptionist/appointments/add",
    title: "Book Appointment",
    subtitle: "Schedule a new doctor visit",
    icon: CalendarPlus,
  },
  {
    to: "/receptionist/patients/add",
    title: "Register Patient",
    subtitle: "Create a new patient record",
    icon: UserPlus,
  },
  {
    to: "/receptionist/bed-assignment",
    title: "Bed Assignment",
    subtitle: "Assign an available inpatient bed",
    icon: BedDouble,
  },
  {
    to: "/receptionist/pendingpatients",
    title: "Pending Patients",
    subtitle: "Follow up on awaiting check-ins",
    icon: Clock3,
  },
  {
    to: "/receptionist/patients",
    title: "All Patients",
    subtitle: "Search the hospital directory",
    icon: Users,
  },
  {
    to: "/receptionist/doctors",
    title: "Doctor Directory",
    subtitle: "Check departments & specialists",
    icon: Stethoscope,
  },
  {
    to: "/receptionist/billing",
    title: "Billing & Payments",
    subtitle: "Manage invoices & collections",
    icon: CreditCard,
  },
];

function formatCount(value) {
  return Number(value || 0).toLocaleString("en-IN");
}

function formatTime(value) {
  if (!value) return "—";
  const [hour, minute] = String(value).slice(0, 5).split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return String(value);
  return new Date(2000, 0, 1, hour, minute).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function getInitials(value) {
  return String(value || "PT")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "PT";
}

function statusClass(status) {
  switch (String(status || "").toLowerCase()) {
    case "confirmed":
    case "completed":
      return "superadmin-badge-success";
    case "checked-in":
    case "waiting":
    case "in consultation":
      return "superadmin-badge-warning";
    case "cancelled":
    case "no-show":
      return "superadmin-badge-danger";
    default:
      return "superadmin-dashboard-badge-accent";
  }
}

function MiniSparkline({ id, color, trendUp = true }) {
  const gradId = `receptionist-spark-${id}`;
  const linePath = trendUp
    ? "M2 24 C 11 22, 16 15, 24 16 C 32 17, 37 9, 46 10 C 53 11, 58 4, 66 3"
    : "M2 6 C 12 8, 18 13, 26 12 C 35 11, 41 18, 49 17 C 55 16, 60 22, 66 23";
  const areaPath = `${linePath} L 66 28 L 2 28 Z`;

  return (
    <svg viewBox="0 0 68 28" fill="none" className="h-8 w-[70px] shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MetricCard({ id, label, value, note, icon: Icon, tone = "forest", trendUp = true }) {
  const colors = METRIC_THEMES[tone] || METRIC_THEMES.forest;

  return (
    <article
      className={`superadmin-dashboard-card ${colors.hoverBorder} group relative isolate flex min-h-[140px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-4 backdrop-blur-2xl transition-all duration-300 hover:-translate-y-0.5`}
    >
      <div className="superadmin-dashboard-card-sheen pointer-events-none absolute inset-0" />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-25 blur-2xl transition-opacity duration-300 group-hover:opacity-45 ${colors.glow}`}
      />

      <div className="relative flex items-center justify-between gap-2">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-4 ring-white/80 transition-transform duration-300 group-hover:scale-105 ${colors.iconBg}`}
        >
          <Icon size={18} strokeWidth={2} aria-hidden="true" />
        </span>

        <span className="superadmin-metric-note inline-flex max-w-[130px] items-center gap-1.5 truncate rounded-full border px-2 py-0.5 text-[10px] font-bold">
          <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
          <span className="truncate">{note}</span>
        </span>
      </div>

      <div className="relative mt-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p
            title={String(value)}
            className="superadmin-heading truncate text-2xl font-black leading-none tracking-tight tabular-nums"
          >
            {value}
          </p>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
            <p className="superadmin-text-muted truncate text-[11px] font-bold">{label}</p>
          </div>
        </div>

        <MiniSparkline id={id} color={colors.strokeColor} trendUp={trendUp} />
      </div>

      <div className="superadmin-divider superadmin-text-subtle relative mt-2.5 flex items-center justify-between border-t pt-2 text-[9px] font-semibold uppercase tracking-wider">
        <span>Current status</span>
        <span className="superadmin-text-muted">Live sync</span>
      </div>
    </article>
  );
}

function MetricGroupPanel({ title, subtitle, icon: Icon, iconTone = "forest", badge, gridClassName, items }) {
  const headerIcon = METRIC_THEMES[iconTone]?.iconBg || METRIC_THEMES.forest.iconBg;

  return (
    <section
      aria-label={title}
      className="flex flex-col rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[0_10px_30px_-18px_rgba(8,43,89,0.18)] sm:p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--color-border)]/70 pb-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${headerIcon}`}>
            <Icon size={17} strokeWidth={2.1} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="superadmin-heading truncate text-sm font-black tracking-tight sm:text-[15px]">
              {title}
            </h3>
            <p className="superadmin-text-muted truncate text-[11px] font-medium">
              {subtitle}
            </p>
          </div>
        </div>
        <span className="superadmin-dashboard-badge-primary shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider">
          {badge}
        </span>
      </div>
      <div className={`grid flex-1 gap-3.5 ${gridClassName}`}>
        {items.map((item) => (
          <MetricCard
            key={item.id}
            id={item.id}
            label={item.label}
            value={item.value}
            note={item.note}
            icon={item.icon}
            tone={item.tone}
            trendUp={item.trendUp}
          />
        ))}
      </div>
    </section>
  );
}

export default function ReceptionistDashboard() {
  const { user, profileName } = useAuth();
  const [summary, setSummary] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [branchName, setBranchName] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [syncMeta, setSyncMeta] = useState({ dateLabel: "", timeLabel: "" });

  const displayName = profileName || user?.username || user?.name || "Receptionist";

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [dashboardResponse, todayResponse, contextResponse, patientsResponse] = await Promise.all([
        api.get("/appointments/dashboard"),
        api.get("/appointments/today"),
        api.get("/appointments/context"),
        api.get("/admin/patients", { params: { page: 1, pageSize: 1 } }),
      ]);
      const nextSummary = dashboardResponse.data?.summary;
      const todayList = todayResponse.data?.appointments;
      const patientSummary = patientsResponse.data?.summary;
      if (!nextSummary || !Array.isArray(todayList) || !patientSummary) {
        throw new TypeError("Receptionist dashboard response is invalid.");
      }

      const now = new Date();
      setSummary({
        ...EMPTY_SUMMARY,
        ...nextSummary,
        registeredPatients: Number(patientSummary.total || 0),
        newPatients: Number(patientSummary.newPatients || 0),
        activePatients: Number(patientSummary.active || 0),
      });
      setAppointments(todayList);
      setBranchName(contextResponse.data?.branch?.name || "");
      setSyncMeta({
        dateLabel: now.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        timeLabel: now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
      });
      setError("");
      if (isRefresh) toast.success("Dashboard refreshed.");
    } catch (requestError) {
      console.error("Receptionist dashboard load error:", requestError);
      const message = requestError.response?.data?.message
        || "Could not load receptionist dashboard data. Please try again.";
      setError(message);
      if (isRefresh) toast.error(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadDashboard(), 0);
    return () => window.clearTimeout(timer);
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-5 pb-8" role="status" aria-label="Loading receptionist dashboard">
        <div className="superadmin-skeleton h-56 animate-pulse rounded-3xl" />
        <div className="superadmin-skeleton h-40 animate-pulse rounded-3xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div key={item} className="superadmin-skeleton h-36 animate-pulse rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-5 xl:grid-cols-12">
          <div className="superadmin-skeleton h-72 animate-pulse rounded-3xl xl:col-span-8" />
          <div className="superadmin-skeleton h-72 animate-pulse rounded-3xl xl:col-span-4" />
        </div>
      </div>
    );
  }

  const totalAppointments = Math.max(1, Number(summary?.total || 0));
  const cancelledAndNoShow = Number(summary?.cancelled || 0) + Number(summary?.no_show || 0);
  const statusBreakdown = [
    {
      key: "confirmed",
      label: "Confirmed",
      count: Number(summary?.confirmed || 0),
      barColor: "bg-[#16A36A]",
      dotColor: "superadmin-metric-dot-gold",
    },
    {
      key: "waiting",
      label: "Waiting",
      count: Number(summary?.waiting || 0),
      barColor: "bg-[#E9A23B]",
      dotColor: "superadmin-metric-dot-blue",
    },
    {
      key: "completed",
      label: "Completed",
      count: Number(summary?.completed || 0),
      barColor: "bg-[#7C3AED]",
      dotColor: "superadmin-metric-dot-burgundy",
    },
    {
      key: "cancelled",
      label: "Cancelled / No-show",
      count: cancelledAndNoShow,
      barColor: "bg-[#E11D48]",
      dotColor: "superadmin-metric-dot-rust",
    },
  ];

  return (
    <div className="space-y-5 pb-8">
      {/* Welcome Hero Banner */}
      <section
        aria-labelledby="receptionist-dashboard-welcome-title"
        className="superadmin-dashboard-hero relative flex min-h-[225px] items-center overflow-hidden rounded-3xl border px-5 py-7 sm:min-h-[250px] sm:px-8"
      >
        <img
          src="/images/Welcome%20Banner.png"
          alt="Q Techx Hospital welcome banner"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right"
        />
        <div aria-hidden="true" className="superadmin-hero-overlay-x pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="superadmin-hero-overlay-y pointer-events-none absolute inset-0" />

        <div className="relative z-10 flex w-full flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="max-w-2xl space-y-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="superadmin-dashboard-accent-soft inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md">
                <span aria-hidden="true" className="superadmin-dashboard-accent-bg h-1.5 w-1.5 animate-pulse rounded-full" />
                Receptionist Portal{branchName ? ` · ${branchName}` : ""}
              </span>
              {syncMeta.dateLabel && (
                <span className="superadmin-hero-chip inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-semibold backdrop-blur-md">
                  <CalendarDays size={11} aria-hidden="true" />
                  {syncMeta.dateLabel}
                </span>
              )}
              {syncMeta.timeLabel && (
                <span className="superadmin-hero-chip rounded-full border px-3 py-1 text-[10px] font-semibold backdrop-blur-md">
                  Synced {syncMeta.timeLabel}
                </span>
              )}
              <button
                type="button"
                aria-label="Refresh dashboard"
                disabled={refreshing}
                onClick={() => void loadDashboard(true)}
                className="superadmin-hero-secondary-button inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition disabled:cursor-wait disabled:opacity-60"
              >
                <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
                {refreshing ? "Syncing" : "Refresh"}
              </button>
            </div>

            <div className="space-y-1.5">
              <h2
                id="receptionist-dashboard-welcome-title"
                className="superadmin-dashboard-hero-title text-2xl font-black leading-tight tracking-tight drop-shadow-sm sm:text-4xl"
              >
                Welcome back, <span>{displayName}</span>
              </h2>
              <p className="superadmin-hero-subtitle max-w-xl text-xs leading-relaxed sm:text-sm">
                {branchName
                  ? `${branchName} — manage patient registrations, appointment scheduling, waiting queues, and front-desk check-ins from one workspace.`
                  : "Manage patient registrations, appointment scheduling, waiting queues, and front-desk check-ins from one workspace."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                to="/receptionist/appointments/add"
                className="superadmin-dashboard-accent-button inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <CalendarPlus size={15} aria-hidden="true" />
                Book Appointment
              </Link>
              <Link
                to="/receptionist/bed-assignment"
                className="superadmin-hero-secondary-button inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold backdrop-blur-md transition hover:-translate-y-0.5"
              >
                <BedDouble size={15} aria-hidden="true" />
                Bed Assignment
              </Link>
              <Link
                to="/receptionist/patients/add"
                className="superadmin-hero-secondary-button inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold backdrop-blur-md transition hover:-translate-y-0.5"
              >
                <UserPlus size={15} aria-hidden="true" />
                Register Patient
              </Link>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800 sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2.5 font-semibold">
            <AlertCircle className="h-5 w-5 shrink-0 text-[var(--color-danger)]" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard(true)}
            className="superadmin-profile-primary-btn shrink-0 cursor-pointer rounded-xl px-4 py-2 text-xs font-bold"
          >
            Try again
          </button>
        </div>
      )}

      {/* Today's Attendance */}
      <TodayAttendanceCard summaryPath="/receptionist/attendance/summary" />

      {summary && (
        <>
          {/* Appointments Overview */}
          <MetricGroupPanel
            title="Appointments Overview"
            subtitle="Today's queue, confirmations, completions, and overall schedule"
            icon={CalendarCheck2}
            iconTone="forest"
            badge="6 Metrics"
            gridClassName="sm:grid-cols-2 lg:grid-cols-3"
            items={[
              {
                id: "today",
                label: "Today's Appointments",
                value: formatCount(summary.today),
                note: "Scheduled today",
                icon: CalendarCheck2,
                tone: "forest",
                trendUp: true,
              },
              {
                id: "upcoming",
                label: "Upcoming",
                value: formatCount(summary.upcoming),
                note: "Ahead",
                icon: CalendarClock,
                tone: "slate",
                trendUp: true,
              },
              {
                id: "confirmed",
                label: "Confirmed",
                value: formatCount(summary.confirmed),
                note: "Ready",
                icon: CheckCircle2,
                tone: "gold",
                trendUp: true,
              },
              {
                id: "waiting",
                label: "Waiting Patients",
                value: formatCount(summary.waiting),
                note: "In queue",
                icon: UsersRound,
                tone: "blue",
                trendUp: false,
              },
              {
                id: "completed",
                label: "Completed",
                value: formatCount(summary.completed),
                note: "Finished",
                icon: UserCheck,
                tone: "burgundy",
                trendUp: true,
              },
              {
                id: "total",
                label: "Total Appointments",
                value: formatCount(summary.total),
                note: "All records",
                icon: CalendarDays,
                tone: "indigo",
                trendUp: true,
              },
            ]}
          />

          {/* Patient Directory Metrics */}
          <MetricGroupPanel
            title="Patient Records"
            subtitle="Registered, active, and newly added patients at your branch"
            icon={Users}
            iconTone="slate"
            badge="3 Metrics"
            gridClassName="sm:grid-cols-3"
            items={[
              {
                id: "registered",
                label: "Registered Patients",
                value: formatCount(summary.registeredPatients),
                note: "Branch total",
                icon: UsersRound,
                tone: "slate",
                trendUp: true,
              },
              {
                id: "active-patients",
                label: "Active Patients",
                value: formatCount(summary.activePatients),
                note: "In care",
                icon: UserCheck,
                tone: "gold",
                trendUp: true,
              },
              {
                id: "new-patients",
                label: "New Patient Records",
                value: formatCount(summary.newPatients),
                note: "Recent",
                icon: UserPlus,
                tone: "burgundy",
                trendUp: true,
              },
            ]}
          />

          {/* Today's Appointments Table + Quick Actions & Breakdown */}
          <section className="grid gap-5 xl:grid-cols-12">
            {/* Today's Appointments */}
            <div className="superadmin-table-wrapper flex flex-col overflow-hidden rounded-3xl border xl:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="superadmin-metric-forest flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                    <CalendarClock size={17} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="superadmin-heading text-base font-black tracking-tight">
                      Today&apos;s Appointments
                    </h3>
                    <p className="superadmin-text-muted mt-0.5 text-xs">
                      Patients scheduled at your authorized branch.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="superadmin-dashboard-badge-primary rounded-full border px-3 py-1 text-[11px] font-bold">
                    {formatCount(appointments.length)} Today
                  </span>
                  <Link
                    to="/receptionist/appointments"
                    className="superadmin-dashboard-link inline-flex items-center gap-1 text-xs font-bold transition"
                  >
                    View all
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {appointments.length ? (
                <div className="flex-1 overflow-x-auto bg-[var(--color-background)] px-3 pb-2 sm:px-4">
                  <table className="w-full min-w-[680px] border-separate border-spacing-x-0 border-spacing-y-2 text-left text-xs">
                    <thead>
                      <tr className="bg-gradient-to-r from-[#051B3A] via-[#082B59] to-[#00877F] text-[10px] font-extrabold uppercase tracking-[0.08em] text-white">
                        <th scope="col" className="rounded-l-xl px-4 py-3.5">Time</th>
                        <th scope="col" className="px-4 py-3.5">Patient</th>
                        <th scope="col" className="px-4 py-3.5">Doctor</th>
                        <th scope="col" className="px-4 py-3.5">Appointment ID</th>
                        <th scope="col" className="rounded-r-xl px-4 py-3.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {appointments.slice(0, 8).map((appointment) => (
                        <tr key={appointment.id} className="group">
                          <td className="whitespace-nowrap rounded-l-xl border-y border-l border-[var(--color-border)] bg-white px-4 py-3.5 font-bold text-[var(--color-heading)] transition group-hover:bg-[var(--color-light-teal)]/55">
                            <span className="inline-flex items-center gap-1.5">
                              <Clock3 size={13} className="superadmin-icon-muted shrink-0" aria-hidden="true" />
                              {formatTime(appointment.appointment_time)}
                            </span>
                          </td>
                          <td className="border-y border-[var(--color-border)] bg-white px-4 py-3.5 transition group-hover:bg-[var(--color-light-teal)]/55">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="superadmin-metric-slate flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[10px] font-black">
                                {getInitials(appointment.patient_name)}
                              </span>
                              <div className="min-w-0">
                                <p className="superadmin-heading truncate font-bold">
                                  {appointment.patient_name || "Patient"}
                                </p>
                                <p className="superadmin-text-muted mt-0.5 text-[11px]">
                                  {appointment.patient_mobile || "—"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="border-y border-[var(--color-border)] bg-white px-4 py-3.5 font-medium text-[var(--color-text)] transition group-hover:bg-[var(--color-light-teal)]/55">
                            <span className="inline-flex items-center gap-1.5">
                              <Stethoscope size={13} className="superadmin-icon-muted shrink-0" aria-hidden="true" />
                              <span className="truncate">{appointment.doctor_name || "—"}</span>
                            </span>
                          </td>
                          <td className="whitespace-nowrap border-y border-[var(--color-border)] bg-white px-4 py-3.5 transition group-hover:bg-[var(--color-light-teal)]/55">
                            <span className="superadmin-table-cell-accent rounded-md border px-2 py-1 font-mono text-[10px] font-black">
                              {appointment.appointment_code || "—"}
                            </span>
                          </td>
                          <td className="whitespace-nowrap rounded-r-xl border-y border-r border-[var(--color-border)] bg-white px-4 py-3.5 text-center transition group-hover:bg-[var(--color-light-teal)]/55">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusClass(appointment.status)}`}
                            >
                              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                              {appointment.status || "Booked"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center px-5 py-14 text-center">
                  <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
                    <CalendarClock size={26} aria-hidden="true" />
                  </span>
                  <h4 className="superadmin-heading mt-4 text-sm font-extrabold">
                    No appointments scheduled for today
                  </h4>
                  <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
                    New bookings created for your branch will appear here automatically.
                  </p>
                  <Link
                    to="/receptionist/appointments/add"
                    className="superadmin-profile-primary-btn mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition"
                  >
                    <CalendarPlus size={14} aria-hidden="true" />
                    Book Appointment
                  </Link>
                </div>
              )}

              {appointments.length > 8 && (
                <footer className="superadmin-table-toolbar flex items-center justify-between border-t px-5 py-3 text-xs">
                  <span className="superadmin-text-muted">
                    Showing <span className="superadmin-heading font-bold">8</span> of{" "}
                    <span className="superadmin-heading font-bold">{formatCount(appointments.length)}</span> today
                  </span>
                  <Link to="/receptionist/appointments" className="superadmin-dashboard-link font-bold">
                    See full schedule
                  </Link>
                </footer>
              )}
            </div>

            {/* Right Column: Front Desk Shortcuts & Status Snapshot */}
            <div className="flex flex-col gap-5 xl:col-span-4">
              {/* Status Breakdown */}
              <div className="superadmin-dashboard-panel rounded-3xl border p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="superadmin-panel-bar h-8 w-1.5 shrink-0 rounded-full" aria-hidden="true" />
                    <div>
                      <h3 className="superadmin-heading text-sm font-black tracking-tight sm:text-[15px]">
                        Appointment Status Mix
                      </h3>
                      <p className="superadmin-text-muted text-[11px]">
                        Share of {formatCount(summary.total)} total appointments
                      </p>
                    </div>
                  </div>
                </div>
                <div className="space-y-3">
                  {statusBreakdown.map((item) => {
                    const pct = summary.total > 0 ? Math.min(100, Math.round((item.count / totalAppointments) * 100)) : 0;
                    return (
                      <div key={item.key} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="superadmin-heading inline-flex items-center gap-2 font-semibold">
                            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${item.dotColor}`} />
                            {item.label}
                          </span>
                          <span className="superadmin-text-muted font-bold tabular-nums">
                            {formatCount(item.count)} <span className="text-[10px] font-medium">({pct}%)</span>
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-border)]/60">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${item.barColor}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Front Desk Shortcuts */}
              <div className="superadmin-dashboard-panel flex-1 rounded-3xl border p-5">
                <div className="mb-4 flex items-center gap-3">
                  <span className="superadmin-panel-bar h-8 w-1.5 shrink-0 rounded-full" aria-hidden="true" />
                  <div>
                    <h3 className="superadmin-heading text-sm font-black tracking-tight sm:text-[15px]">
                      Quick Actions
                    </h3>
                    <p className="superadmin-text-muted text-[11px]">
                      Common front-desk workflows
                    </p>
                  </div>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
                  {QUICK_ACTIONS.map(({ to, title, subtitle, icon: Icon }) => (
                    <Link
                      key={to}
                      to={to}
                      className="superadmin-shortcut-card group flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 transition duration-200 hover:-translate-y-0.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="superadmin-shortcut-badge flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition">
                          <Icon size={16} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="superadmin-shortcut-title truncate text-xs font-extrabold transition">
                            {title}
                          </p>
                          <p className="superadmin-text-muted truncate text-[11px]">
                            {subtitle}
                          </p>
                        </div>
                      </div>
                      <ArrowRight
                        size={15}
                        aria-hidden="true"
                        className="superadmin-shortcut-arrow shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                      />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
