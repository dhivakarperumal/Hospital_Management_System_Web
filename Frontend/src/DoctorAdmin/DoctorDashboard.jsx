import { useCallback, useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bar } from "react-chartjs-2";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  LinearScale,
  Tooltip,
} from "chart.js";
import {
  AlertCircle,
  Ambulance,
  Clock3,
  Bed,
  BedDouble,
  Building2,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardPlus,
  FileText,
  CreditCard,
  FileClock,
  FileWarning,
  FlaskConical,
  HeartPulse,
  Hospital,
  IndianRupee,
  Layers3,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Pill,
  Receipt,
  RefreshCw,
  Stethoscope,
  TrendingUp,
  UserCog,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { AuthContext } from "../PrivateRouter/AuthContext";
import api from "../api";
import { formatCurrency } from "../utils/currency";
import TodayAttendanceCard from "../Components/Attendance/TodayAttendanceCard";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

const STATUS_BADGES = {
  active: "superadmin-badge-success",
  approved: "superadmin-badge-success",
  paid: "superadmin-badge-success",
  pending: "superadmin-badge-warning",
  inactive: "superadmin-badge-muted",
  expired: "superadmin-badge-orange",
  failed: "superadmin-badge-danger",
  rejected: "superadmin-badge-danger",
  suspended: "superadmin-badge-danger",
};

const EMPTY_METRICS = {
  totalPatients: 0,
  totalDoctors: 0,
  totalStaff: 0,
  totalNurses: 0,
  totalAppointments: 0,
  todaysAppointments: 0,
  pendingAppointments: 0,
  completedAppointments: 0,
  totalAdmissions: 0,
  todaysAdmissions: 0,
  totalDischarges: 0,
  totalBeds: 0,
  availableBeds: 0,
  occupiedBeds: 0,
  emergencyPatients: 0,
  totalRevenue: 0,
  todaysRevenue: 0,
  pendingPayments: 0,
  totalBills: 0,
  pendingBills: 0,
  totalPharmacySales: 0,
  totalLabTests: 0,
  pendingLabReports: 0,
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value,
  );
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatDuration(value) {
  if (!value || value === "—") return "—";
  return String(value).replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase());
}

function formatFeatureLabel(key) {
  return String(key)
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

function formatCount(value) {
  return Number(value || 0).toLocaleString("en-IN");
}

function StatusBadge({ value }) {
  const normalized = String(value || "pending").toLowerCase();
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ring-1 ring-inset ${
        STATUS_BADGES[normalized] || "superadmin-badge-muted"
      }`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
      {normalized === "none" ? "No Plan" : normalized}
    </span>
  );
}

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
  teal: {
    iconBg: "superadmin-metric-teal",
    glow: "superadmin-metric-glow-teal",
    dot: "superadmin-metric-dot-teal",
    hoverBorder: "superadmin-metric-card-teal",
    strokeColor: "#EA580C",
  },
  burgundy: {
    iconBg: "superadmin-metric-burgundy",
    glow: "superadmin-metric-glow-burgundy",
    dot: "superadmin-metric-dot-burgundy",
    hoverBorder: "superadmin-metric-card-burgundy",
    strokeColor: "#7C3AED",
  },
};

function MiniSparkline({ id, color, trendUp = true }) {
  const gradId = `admin-spark-${id}`;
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

function MetricCard({ id, label, value, note, icon: Icon, tone = "forest", trendUp = true, spanClass = "" }) {
  const colors = METRIC_THEMES[tone] || METRIC_THEMES.forest;

  return (
    <article
      className={`superadmin-dashboard-card ${colors.hoverBorder} group relative isolate flex min-h-[140px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-4 backdrop-blur-2xl transition-all duration-300 hover:-translate-y-0.5 ${spanClass}`}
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
          <Icon size={18} strokeWidth={2} />
        </span>

        <span className="superadmin-metric-note inline-flex max-w-[130px] items-center gap-1.5 truncate rounded-full border px-2 py-0.5 text-[10px] font-bold">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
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
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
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

function MetricGroupPanel({ title, subtitle, icon: Icon, iconTone = "forest", badge, gridClassName, className = "", items }) {
  const headerIcon = METRIC_THEMES[iconTone]?.iconBg || METRIC_THEMES.forest.iconBg;
  return (
    <section
      aria-label={title}
      className={`flex flex-col rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[0_10px_30px_-18px_rgba(8,43,89,0.18)] sm:p-5 ${className}`}
    >
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--color-border)]/70 pb-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${headerIcon}`}>
            <Icon size={17} strokeWidth={2.1} />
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
            spanClass={item.spanClass}
          />
        ))}
      </div>
    </section>
  );
}

const DOCTOR_CARD_THEMES = {
  teal: {
    card: "superadmin-stat-card-purple",
    icon: "superadmin-metric-forest",
    note: "superadmin-stat-note-purple",
    dot: "superadmin-metric-dot-forest",
    glow: "superadmin-metric-glow-forest",
    bar: "superadmin-stat-bar-purple",
  },
  emerald: {
    card: "superadmin-stat-card-emerald",
    icon: "superadmin-metric-gold",
    note: "superadmin-stat-note-emerald",
    dot: "superadmin-metric-dot-gold",
    glow: "superadmin-metric-glow-gold",
    bar: "superadmin-stat-bar-emerald",
  },
  amber: {
    card: "superadmin-stat-card-amber",
    icon: "superadmin-metric-blue",
    note: "superadmin-stat-note-amber",
    dot: "superadmin-metric-dot-blue",
    glow: "superadmin-metric-glow-blue",
    bar: "superadmin-stat-bar-amber",
  },
  blue: {
    card: "border-[color-mix(in_srgb,var(--color-metric-blue)_26%,transparent)] bg-gradient-to-br from-[var(--color-surface)] to-[var(--color-light-blue)]",
    icon: "superadmin-metric-slate",
    note: "border-[color-mix(in_srgb,var(--color-metric-blue)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-metric-blue)_10%,transparent)] text-[var(--color-accent-dark)]",
    dot: "superadmin-metric-dot-slate",
    glow: "superadmin-metric-glow-slate",
    bar: "bg-[var(--color-metric-blue)]",
  },
  indigo: {
    card: "border-[color-mix(in_srgb,var(--color-metric-indigo)_24%,transparent)] bg-gradient-to-br from-[var(--color-surface)] to-[color-mix(in_srgb,var(--color-metric-indigo)_9%,#FFFFFF)]",
    icon: "superadmin-metric-indigo",
    note: "border-[color-mix(in_srgb,var(--color-metric-indigo)_28%,transparent)] bg-[color-mix(in_srgb,var(--color-metric-indigo)_10%,transparent)] text-[#3730A3]",
    dot: "superadmin-metric-dot-indigo",
    glow: "superadmin-metric-glow-indigo",
    bar: "bg-[var(--color-metric-indigo)]",
  },
  violet: {
    card: "border-[color-mix(in_srgb,var(--color-metric-violet)_24%,transparent)] bg-gradient-to-br from-[var(--color-surface)] to-[color-mix(in_srgb,var(--color-metric-violet)_9%,#FFFFFF)]",
    icon: "superadmin-metric-burgundy",
    note: "border-[color-mix(in_srgb,var(--color-metric-violet)_28%,transparent)] bg-[color-mix(in_srgb,var(--color-metric-violet)_10%,transparent)] text-[#6D28D9]",
    dot: "superadmin-metric-dot-burgundy",
    glow: "superadmin-metric-glow-burgundy",
    bar: "bg-[var(--color-metric-violet)]",
  },
};

function DoctorDashboardSummary({
  doctorName,
  branchName,
  metrics,
  assignedPatients = [],
  assignedPatientCount,
  syncMeta,
  error,
  refreshing,
  onRefresh,
}) {
  const patientCount = assignedPatientCount ?? assignedPatients.length;
  const greetingName = /^dr\.?\s/i.test(String(doctorName || "").trim())
    ? String(doctorName).trim()
    : `Dr. ${String(doctorName || "Doctor").trim()}`;
  const cards = [
    { label: "Total Assigned Patients", value: patientCount, note: "Patients", icon: Users, theme: "blue" },
    { label: "Today's Appointments", value: metrics?.today, note: "Today", icon: CalendarCheck2, theme: "emerald" },
    { label: "Waiting Patients", value: metrics?.waitingPatients, note: "Pending", icon: Clock3, theme: "amber" },
    { label: "Pending Lab Reports", value: metrics?.pendingLabReports, note: "Reports", icon: FileText, theme: "violet" },
    { label: "Prescriptions Today", value: metrics?.prescriptionsToday, note: "Today's Rx", icon: Pill, theme: "teal" },
    { label: "Completed Consultations", value: metrics?.completed, note: "Completed", icon: CheckCircle2, theme: "indigo" },
  ];

  return (
    <div className="space-y-5 pb-8">
      {/* Welcome Hero Banner */}
      <section
        aria-labelledby="doctor-dashboard-welcome-title"
        className="superadmin-dashboard-hero relative flex min-h-[220px] items-center overflow-hidden rounded-3xl border px-5 py-7 sm:min-h-[245px] sm:px-8"
      >
        <img
          src="/images/Welcome%20Banner.png"
          alt="Q Techx Hospital doctor portal banner"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right"
        />
        <div aria-hidden="true" className="superadmin-hero-overlay-x pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="superadmin-hero-overlay-y pointer-events-none absolute inset-0" />

        <div className="relative z-10 flex w-full flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="max-w-2xl space-y-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="superadmin-dashboard-accent-soft inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md">
                <span className="superadmin-dashboard-accent-bg h-1.5 w-1.5 animate-pulse rounded-full" />
                {branchName || "Doctor Portal"}
              </span>
              {syncMeta?.dateLabel && (
                <span className="superadmin-hero-chip inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-semibold backdrop-blur-md">
                  <CalendarDays size={11} aria-hidden="true" />
                  {syncMeta.dateLabel}
                </span>
              )}
              {syncMeta?.timeLabel && (
                <span className="superadmin-hero-chip rounded-full border px-3 py-1 text-[10px] font-semibold backdrop-blur-md">
                  Synced {syncMeta.timeLabel}
                </span>
              )}
              <button
                type="button"
                aria-label="Refresh doctor dashboard"
                onClick={onRefresh}
                disabled={refreshing}
                className="superadmin-hero-secondary-button inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition disabled:cursor-wait disabled:opacity-60"
              >
                <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
                {refreshing ? "Syncing" : "Refresh"}
              </button>
            </div>

            <div className="space-y-1.5">
              <h2
                id="doctor-dashboard-welcome-title"
                className="superadmin-dashboard-hero-title text-2xl font-black leading-tight tracking-tight drop-shadow-sm sm:text-4xl"
              >
                Welcome back, <span className="superadmin-dashboard-accent">{greetingName}</span>
              </h2>
              <p className="superadmin-hero-subtitle max-w-xl text-xs leading-relaxed sm:text-sm">
                Review today&apos;s appointments, waiting patients, pending lab reports, and prescriptions from your clinical workspace.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                to="/doctor/consultations/new"
                className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <ClipboardPlus size={15} aria-hidden="true" />
                New Consultation
              </Link>
              <Link
                to="/doctor/patients"
                className="superadmin-hero-secondary-button inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold backdrop-blur-md transition hover:-translate-y-0.5"
              >
                <Users size={15} aria-hidden="true" />
                My Patients
              </Link>
              <Link
                to="/doctor/lab-reports"
                className="superadmin-hero-secondary-button inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold backdrop-blur-md transition hover:-translate-y-0.5"
              >
                <FlaskConical size={15} aria-hidden="true" />
                Lab Reports
              </Link>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      <TodayAttendanceCard summaryPath="/doctor/attendance/summary" />

      <section aria-label="Doctor dashboard statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ label, value, note, icon: Icon, theme }) => {
          const colors = DOCTOR_CARD_THEMES[theme] || DOCTOR_CARD_THEMES.teal;
          return (
            <article
              key={label}
              className={`group relative isolate flex min-h-34 flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl ${colors.card}`}
            >
              <span
                aria-hidden="true"
                className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`}
              />
              <div className="relative flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="superadmin-text-subtle truncate text-[11px] font-extrabold uppercase tracking-[0.12em]">
                    {label}
                  </p>
                  <p className="superadmin-heading mt-2 text-3xl font-black leading-none tracking-tight tabular-nums">
                    {value === undefined ? "—" : formatCount(value)}
                  </p>
                </div>
                <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
                  <Icon size={21} strokeWidth={2} aria-hidden="true" />
                </span>
              </div>
              <div className="relative mt-4 flex items-center justify-between gap-2">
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
            </article>
          );
        })}
      </section>

      <section
        aria-label="Assigned patients"
        className="superadmin-dashboard-panel overflow-hidden rounded-3xl border"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
          <div>
            <h2 className="superadmin-heading text-base font-black">My Patients</h2>
            <p className="superadmin-text-muted mt-1 text-xs">
              Patients registered under your care
            </p>
          </div>
          <span className="superadmin-dashboard-badge-primary rounded-full border px-3 py-1 text-xs font-bold">
            {formatCount(patientCount)} patients
          </span>
        </div>

        {assignedPatients.length ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="superadmin-text-subtle bg-[var(--color-background)] text-[10px] font-bold uppercase tracking-wider">
                  <tr>
                    <th scope="col" className="px-5 py-3">Patient</th>
                    <th scope="col" className="px-4 py-3">Patient ID</th>
                    <th scope="col" className="px-4 py-3">Department</th>
                    <th scope="col" className="px-4 py-3">Mobile</th>
                    <th scope="col" className="px-4 py-3">Registered date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {assignedPatients.map((patient) => (
                    <tr key={patient.id} className="superadmin-table-row">
                      <td className="px-5 py-3">
                        <span className="superadmin-heading font-bold">
                          {[patient.firstName, patient.lastName].filter(Boolean).join(" ") || "Patient"}
                        </span>
                      </td>
                      <td className="superadmin-text-muted px-4 py-3">{patient.patientCode || "—"}</td>
                      <td className="superadmin-text-muted px-4 py-3">{patient.department || "—"}</td>
                      <td className="superadmin-text-muted px-4 py-3">{patient.mobileNumber || "—"}</td>
                      <td className="superadmin-text-muted px-4 py-3">
                        {formatDate(patient.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {patientCount > assignedPatients.length && (
              <p className="superadmin-text-muted border-t border-[var(--color-border)] px-5 py-3 text-center text-xs">
                Showing the first {formatCount(assignedPatients.length)} of {formatCount(patientCount)} assigned patients.
              </p>
            )}
          </>
        ) : (
          <p className="superadmin-text-muted px-5 py-8 text-center text-sm">
            No patients are currently assigned to you.
          </p>
        )}
      </section>
    </div>
  );
}

export default function Dashboard() {
  const { user, profileName } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [syncMeta, setSyncMeta] = useState({ dateLabel: "", timeLabel: "" });
  const isDoctor = user?.role === "doctor";
  const dashboardEndpoint = isDoctor ? "/doctor/dashboard" : "/admin/dashboard";

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const response = await api.get(dashboardEndpoint);
      if (!response.data?.data) {
        throw new TypeError("Dashboard response is invalid.");
      }
      if (isDoctor && (!response.data.data.branch || !response.data.data.metrics)) {
        throw new TypeError("Doctor dashboard response is incomplete.");
      }
      const now = new Date();
      setData(response.data.data);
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
    } catch (err) {
      console.error("Dashboard load error:", err);
      const message = err.response?.data?.message
        || "Could not load your hospital dashboard. Please ensure the backend server is running.";
      setError(message);
      if (isRefresh) toast.error(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [dashboardEndpoint, isDoctor]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadDashboard(false), 0);
    return () => window.clearTimeout(timer);
  }, [loadDashboard]);

  const adminName = profileName || user?.username || user?.name || "Admin";
  const branch = data?.branch || null;
  const plan = data?.plan || null;
  const subscription = data?.subscription || { status: "none" };
  const summary = data?.summary || {
    totalPayments: 0,
    paidPayments: 0,
    pendingPayments: 0,
    failedPayments: 0,
    totalPaidAmount: 0,
    pendingAmount: 0,
  };
  const metrics = { ...EMPTY_METRICS, ...(data?.hospitalMetrics || {}) };
  const monthlyPayments = Array.isArray(data?.monthlyPayments) ? data.monthlyPayments : [];
  const recentPayments = Array.isArray(data?.recentPayments) ? data.recentPayments : [];
  const enabledFeatures = Object.entries(plan?.features || {})
    .filter(([, enabled]) => Boolean(enabled))
    .map(([key]) => formatFeatureLabel(key));

  const chartData = {
    labels: monthlyPayments.map((item) => item.label),
    datasets: [
      {
        label: "Verified Payments",
        data: monthlyPayments.map((item) => item.amount),
        backgroundColor: "#00A99D",
        hoverBackgroundColor: "#087EBD",
        borderRadius: 8,
        borderSkipped: false,
        barPercentage: 0.58,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "#051B3A",
        titleColor: "#FFFFFF",
        bodyColor: "#5FE3D4",
        padding: 12,
        cornerRadius: 10,
        callbacks: {
          label: (context) => `Paid: ${formatCurrency(context.parsed.y || 0)}`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          color: "#718096",
          font: { size: 11 },
          callback: (value) => (value >= 1000 ? `₹${(value / 1000).toFixed(0)}k` : `₹${value}`),
        },
        grid: { color: "#DCE9EF" },
        border: { display: false },
      },
      x: {
        ticks: { color: "#718096", font: { size: 11, weight: 600 } },
        grid: { display: false },
        border: { display: false },
      },
    },
  };

  if (loading) {
    return (
      <div className="space-y-5 pb-8" aria-label="Loading dashboard" role="status">
        <div className="superadmin-skeleton h-36 animate-pulse rounded-3xl" />
        <div className="grid gap-5 xl:grid-cols-12">
          <div className="superadmin-skeleton h-56 animate-pulse rounded-3xl xl:col-span-6" />
          <div className="superadmin-skeleton h-56 animate-pulse rounded-3xl xl:col-span-6" />
        </div>
        <div className="superadmin-skeleton h-56 animate-pulse rounded-3xl" />
      </div>
    );
  }

  if (isDoctor) {
    return (
      <DoctorDashboardSummary
        doctorName={data?.doctor?.name || profileName || "Doctor"}
        branchName={data?.branch?.name}
        metrics={data?.metrics}
        assignedPatients={Array.isArray(data?.assignedPatients) ? data.assignedPatients : []}
        assignedPatientCount={data?.assignedPatientCount}
        syncMeta={syncMeta}
        error={error}
        refreshing={refreshing}
        onRefresh={() => void loadDashboard(true)}
      />
    );
  }

  const scrollToSection = (sectionId) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Welcome Hero Banner */}
      <section
        aria-labelledby="admin-dashboard-welcome-title"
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
                <span className="superadmin-dashboard-accent-bg h-1.5 w-1.5 animate-pulse rounded-full" />
                {branch ? `${branch.approvalStatus || branch.status || "Live"} Hospital Branch` : "Hospital Admin Portal"}
              </span>
              {syncMeta.dateLabel && (
                <span className="superadmin-hero-chip inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-semibold backdrop-blur-md">
                  <CalendarDays size={11} />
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
                <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
                {refreshing ? "Syncing" : "Refresh"}
              </button>
            </div>

            <div className="space-y-1.5">
              <h2
                id="admin-dashboard-welcome-title"
                className="superadmin-dashboard-hero-title text-2xl font-black leading-tight tracking-tight drop-shadow-sm sm:text-4xl"
              >
                Welcome back, <span>{adminName}</span>
              </h2>
              <p className="superadmin-hero-subtitle max-w-xl text-xs leading-relaxed sm:text-sm">
                {branch
                  ? `${branch.name} — oversee patients, doctors, appointments, inpatient beds, emergency care, billing, pharmacy sales, and lab reports from one unified command center.`
                  : "Oversee patients, doctors, appointments, inpatient beds, emergency care, billing, pharmacy sales, and lab reports from one unified hospital command center."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => scrollToSection("admin-hospital-summary")}
                className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <Building2 size={15} />
                Operations Overview
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("admin-subscription-overview")}
                className="superadmin-hero-secondary-button inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold backdrop-blur-md transition hover:-translate-y-0.5"
              >
                <CreditCard size={15} />
                Plan &amp; Billing
              </button>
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
            <AlertCircle className="h-5 w-5 shrink-0 text-[var(--color-danger)]" />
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

      {/* Row 1: Patients & Clinical Team + Appointments */}
      <div id="admin-hospital-summary" className="grid scroll-mt-24 gap-5 xl:grid-cols-12">
        <MetricGroupPanel
          className="xl:col-span-6"
          title="Patients & Clinical Team"
          subtitle="Registered patients, doctors, staff, and nurses"
          icon={Users}
          iconTone="forest"
          badge="4 Metrics"
          gridClassName="sm:grid-cols-2"
          items={[
            { id: "patients", label: "Total Patients", value: formatCount(metrics.totalPatients), note: "Registered", icon: Users, tone: "forest", trendUp: true },
            { id: "doctors", label: "Total Doctors", value: formatCount(metrics.totalDoctors), note: "Active team", icon: Stethoscope, tone: "slate", trendUp: true },
            { id: "staff", label: "Total Staff", value: formatCount(metrics.totalStaff), note: "Support staff", icon: UserCog, tone: "indigo", trendUp: true },
            { id: "nurses", label: "Total Nurses", value: formatCount(metrics.totalNurses), note: "On duty", icon: HeartPulse, tone: "burgundy", trendUp: true },
          ]}
        />

        <MetricGroupPanel
          className="xl:col-span-6"
          title="Appointments"
          subtitle="Overall, today's, pending, and completed visits"
          icon={CalendarDays}
          iconTone="slate"
          badge="4 Metrics"
          gridClassName="sm:grid-cols-2"
          items={[
            { id: "appts-total", label: "Total Appointments", value: formatCount(metrics.totalAppointments), note: "All scheduled", icon: CalendarDays, tone: "slate", trendUp: true },
            { id: "appts-today", label: "Today's Appointments", value: formatCount(metrics.todaysAppointments), note: "Today", icon: CalendarCheck2, tone: "forest", trendUp: true },
            { id: "appts-pending", label: "Pending Appointments", value: formatCount(metrics.pendingAppointments), note: "Awaiting setup", icon: CalendarClock, tone: "blue", trendUp: true },
            { id: "appts-done", label: "Completed Appointments", value: formatCount(metrics.completedAppointments), note: "Completed", icon: CheckCircle2, tone: "gold", trendUp: true },
          ]}
        />
      </div>

      {/* Row 2: Inpatient, Beds & Emergency */}
      <MetricGroupPanel
        title="Inpatient, Beds & Emergency"
        subtitle="Admissions, discharges, bed occupancy, and emergency cases"
        icon={BedDouble}
        iconTone="burgundy"
        badge="7 Metrics"
        gridClassName="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        items={[
          { id: "admissions-total", label: "Total Admissions", value: formatCount(metrics.totalAdmissions), note: "Inpatient log", icon: UserPlus, tone: "indigo", trendUp: true },
          { id: "admissions-today", label: "Today's Admissions", value: formatCount(metrics.todaysAdmissions), note: "Admitted today", icon: ClipboardPlus, tone: "slate", trendUp: true },
          { id: "discharges", label: "Total Discharges", value: formatCount(metrics.totalDischarges), note: "Completed", icon: LogOut, tone: "forest", trendUp: true },
          { id: "beds-total", label: "Total Beds", value: formatCount(metrics.totalBeds), note: "Total capacity", icon: BedDouble, tone: "burgundy", trendUp: true },
          { id: "beds-available", label: "Available Beds", value: formatCount(metrics.availableBeds), note: "Open & ready", icon: Bed, tone: "gold", trendUp: true },
          { id: "beds-occupied", label: "Occupied Beds", value: formatCount(metrics.occupiedBeds), note: "In use now", icon: Hospital, tone: "teal", trendUp: false },
          { id: "emergency", label: "Emergency Patients", value: formatCount(metrics.emergencyPatients), note: "Priority care", icon: Ambulance, tone: "rust", trendUp: false, spanClass: "sm:col-span-2 lg:col-span-3 xl:col-span-2" },
        ]}
      />

      {/* Row 3: Billing & Revenue + Pharmacy & Diagnostics */}
      <div className="grid gap-5 xl:grid-cols-12">
        <MetricGroupPanel
          className="xl:col-span-7"
          title="Billing & Revenue"
          subtitle="Hospital income, pending collections, and bills"
          icon={IndianRupee}
          iconTone="gold"
          badge="5 Metrics"
          gridClassName="sm:grid-cols-2 lg:grid-cols-3"
          items={[
            { id: "revenue-total", label: "Total Revenue", value: formatCurrency(metrics.totalRevenue), note: "Cumulative", icon: IndianRupee, tone: "gold", trendUp: true, spanClass: "sm:col-span-2 lg:col-span-2" },
            { id: "revenue-today", label: "Today's Revenue", value: formatCurrency(metrics.todaysRevenue), note: "Collected today", icon: TrendingUp, tone: "forest", trendUp: true },
            { id: "payments-pending", label: "Pending Payments", value: formatCurrency(metrics.pendingPayments), note: "Awaiting due", icon: CreditCard, tone: "blue", trendUp: false },
            { id: "bills-total", label: "Total Bills", value: formatCount(metrics.totalBills), note: "Generated", icon: Receipt, tone: "slate", trendUp: true },
            { id: "bills-pending", label: "Pending Bills", value: formatCount(metrics.pendingBills), note: "Unpaid bills", icon: FileClock, tone: "rust", trendUp: false },
          ]}
        />

        <MetricGroupPanel
          className="xl:col-span-5"
          title="Pharmacy & Diagnostics"
          subtitle="Medicine sales and lab test reporting"
          icon={FlaskConical}
          iconTone="teal"
          badge="3 Metrics"
          gridClassName="grid-cols-1"
          items={[
            { id: "pharmacy-sales", label: "Total Pharmacy Sales", value: formatCurrency(metrics.totalPharmacySales), note: "Medicine sales", icon: Pill, tone: "teal", trendUp: true },
            { id: "lab-tests", label: "Total Lab Tests", value: formatCount(metrics.totalLabTests), note: "Conducted", icon: FlaskConical, tone: "indigo", trendUp: true },
            { id: "lab-pending", label: "Pending Lab Reports", value: formatCount(metrics.pendingLabReports), note: "Awaiting report", icon: FileWarning, tone: "burgundy", trendUp: false },
          ]}
        />
      </div>

      {/* Analytics + Subscription Plan */}
      <section id="admin-subscription-overview" className="grid scroll-mt-24 gap-5 lg:grid-cols-12">
        <div className="superadmin-dashboard-panel flex flex-col rounded-3xl border p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="superadmin-heading text-base font-black tracking-tight">
                Subscription Payment Activity
              </h3>
              <p className="superadmin-text-muted mt-0.5 text-xs">
                Verified subscription payments over the last 6 months
              </p>
            </div>
            <span className="superadmin-dashboard-badge-primary inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold">
              <CalendarDays className="h-3.5 w-3.5" /> 6 Months
            </span>
          </div>
          <div className="relative min-h-[250px] flex-1">
            <Bar data={chartData} options={chartOptions} />
          </div>
        </div>

        <div className="superadmin-dashboard-panel flex flex-col rounded-3xl border p-5 lg:col-span-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="superadmin-header-theme-soft flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                <Layers3 className="h-5 w-5" />
              </span>
              <div>
                <h3 className="superadmin-heading text-base font-black tracking-tight">
                  {plan?.name || "Subscription Plan"}
                </h3>
                <p className="superadmin-text-muted text-xs">
                  {plan?.code ? `${plan.code} · ${formatDuration(subscription.duration)}` : "No active plan assigned"}
                </p>
              </div>
            </div>
            <StatusBadge value={subscription.status} />
          </div>

          {plan ? (
            <div className="flex flex-1 flex-col justify-between gap-4">
              <dl className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3">
                  <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Start Date</dt>
                  <dd className="superadmin-heading mt-1 font-bold">{formatDate(subscription.startDate)}</dd>
                </div>
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3">
                  <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Expiry Date</dt>
                  <dd className="superadmin-heading mt-1 font-bold">
                    {subscription.isLifetime ? "Lifetime" : formatDate(subscription.endDate)}
                  </dd>
                </div>
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3">
                  <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Max Staff</dt>
                  <dd className="superadmin-heading mt-1 font-bold">{plan.maxStaff ?? "Unlimited"}</dd>
                </div>
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3">
                  <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Max Users</dt>
                  <dd className="superadmin-heading mt-1 font-bold">{plan.maxUsers ?? "Unlimited"}</dd>
                </div>
              </dl>

              {enabledFeatures.length > 0 && (
                <div>
                  <p className="superadmin-text-subtle mb-2 text-[10px] font-extrabold uppercase tracking-[0.12em]">
                    Included Features
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {enabledFeatures.slice(0, 6).map((feature) => (
                      <span
                        key={feature}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-light-teal)]/70 px-2.5 py-1 text-[11px] font-semibold text-[var(--color-primary-dark)]"
                      >
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                        {feature}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)] p-6 text-center">
              <Layers3 className="h-8 w-8 text-[var(--color-muted)] opacity-50" />
              <p className="superadmin-heading mt-2 text-sm font-bold">No plan linked yet</p>
              <p className="superadmin-text-muted mt-1 text-xs">
                Contact your Q Techx Hospital Super Admin to assign a subscription plan.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Recent Payments + Branch Profile */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="superadmin-table-wrapper overflow-hidden rounded-3xl border lg:col-span-8">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
            <div>
              <h3 className="superadmin-heading text-base font-black tracking-tight">Recent Subscription Payments</h3>
              <p className="superadmin-text-muted mt-0.5 text-xs">Subscription invoices and verification history</p>
            </div>
            <span className="superadmin-dashboard-badge-primary rounded-full border px-3 py-1 text-[11px] font-bold">
              {summary.totalPayments} Total
            </span>
          </div>

          <div className="overflow-x-auto bg-[var(--color-background)] px-3 pb-2 sm:px-4">
            <table className="w-full min-w-[600px] border-separate border-spacing-x-0 border-spacing-y-2 text-left text-xs">
              <thead>
                <tr className="bg-gradient-to-r from-[#051B3A] via-[#082B59] to-[#00877F] text-[10px] font-extrabold uppercase tracking-[0.08em] text-white">
                  <th className="rounded-l-xl px-4 py-3.5">Payment ID</th>
                  <th className="px-4 py-3.5">Plan</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Method</th>
                  <th className="px-4 py-3.5 text-right">Amount</th>
                  <th className="rounded-r-xl px-4 py-3.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentPayments.length > 0 ? (
                  recentPayments.map((payment) => (
                    <tr key={payment.id} className="group">
                      <td className="whitespace-nowrap rounded-l-xl border-y border-l border-[var(--color-border)] bg-white px-4 py-3.5 transition group-hover:bg-[var(--color-light-teal)]/55">
                        <span className="superadmin-table-cell-accent rounded-md border px-2 py-1 font-mono text-[10px] font-black">
                          {payment.paymentId}
                        </span>
                      </td>
                      <td className="border-y border-[var(--color-border)] bg-white px-4 py-3.5 transition group-hover:bg-[var(--color-light-teal)]/55">
                        <p className="superadmin-heading font-bold">{payment.planName}</p>
                        <p className="superadmin-text-muted text-[10px]">{formatDuration(payment.duration)}</p>
                      </td>
                      <td className="whitespace-nowrap border-y border-[var(--color-border)] bg-white px-4 py-3.5 text-[var(--color-text-secondary)] transition group-hover:bg-[var(--color-light-teal)]/55">
                        {formatDate(payment.date)}
                      </td>
                      <td className="whitespace-nowrap border-y border-[var(--color-border)] bg-white px-4 py-3.5 font-semibold text-[var(--color-text)] transition group-hover:bg-[var(--color-light-teal)]/55">
                        {payment.method}
                      </td>
                      <td className="whitespace-nowrap border-y border-[var(--color-border)] bg-white px-4 py-3.5 text-right font-black text-[var(--color-heading)] transition group-hover:bg-[var(--color-light-teal)]/55">
                        {formatCurrency(payment.amount)}
                      </td>
                      <td className="whitespace-nowrap rounded-r-xl border-y border-r border-[var(--color-border)] bg-white px-4 py-3.5 text-center transition group-hover:bg-[var(--color-light-teal)]/55">
                        <StatusBadge value={payment.status} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="rounded-xl border border-[var(--color-border)] bg-white px-4 py-12 text-center">
                      <CreditCard className="mx-auto h-8 w-8 text-[var(--color-muted)] opacity-45" />
                      <p className="superadmin-heading mt-2 text-sm font-bold">No payment records yet</p>
                      <p className="superadmin-text-muted mt-1 text-xs">
                        Subscription payments for this hospital branch will appear here.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="superadmin-dashboard-panel rounded-3xl border p-5 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="superadmin-metric-forest flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                <Building2 className="h-5 w-5" />
              </span>
              <div>
                <h3 className="superadmin-heading text-base font-black tracking-tight">Hospital Profile</h3>
                <p className="superadmin-text-muted text-xs">{branch?.code || "Not linked"}</p>
              </div>
            </div>
            {branch && <StatusBadge value={branch.status} />}
          </div>

          {branch ? (
            <dl className="space-y-3 text-xs">
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3">
                <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary-dark)]" />
                <div className="min-w-0">
                  <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Manager</dt>
                  <dd className="superadmin-heading mt-0.5 truncate font-bold">{branch.managerName || "—"}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary-dark)]" />
                <div className="min-w-0">
                  <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Email</dt>
                  <dd className="superadmin-heading mt-0.5 truncate font-bold">{branch.email || "—"}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary-dark)]" />
                <div className="min-w-0">
                  <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Mobile</dt>
                  <dd className="superadmin-heading mt-0.5 font-bold">{branch.mobile || "—"}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary-dark)]" />
                <div className="min-w-0">
                  <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Location</dt>
                  <dd className="superadmin-heading mt-0.5 font-bold leading-5">
                    {[branch.address, branch.city, branch.state, branch.pincode].filter(Boolean).join(", ") || "—"}
                  </dd>
                </div>
              </div>
            </dl>
          ) : (
            <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)] p-6 text-center">
              <Building2 className="h-8 w-8 text-[var(--color-muted)] opacity-50" />
              <p className="superadmin-heading mt-2 text-sm font-bold">No branch linked</p>
              <p className="superadmin-text-muted mt-1 text-xs">
                Once a hospital branch is approved for this account, its profile details will appear here.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
