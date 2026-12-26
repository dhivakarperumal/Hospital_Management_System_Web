import { useCallback, useContext, useEffect, useState } from "react";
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
  Bed,
  BedDouble,
  Building2,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardPlus,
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

const TILE_THEMES = {
  forest: {
    icon: "superadmin-metric-forest",
    dot: "superadmin-metric-dot-forest",
    surface: "bg-[color-mix(in_srgb,var(--color-primary)_6%,white)] border-[color-mix(in_srgb,var(--color-primary)_18%,var(--color-border))] hover:border-[color-mix(in_srgb,var(--color-primary)_48%,transparent)]",
    accent: "text-[var(--color-primary-dark)]",
  },
  gold: {
    icon: "superadmin-metric-gold",
    dot: "superadmin-metric-dot-gold",
    surface: "bg-[color-mix(in_srgb,var(--color-metric-emerald)_6%,white)] border-[color-mix(in_srgb,var(--color-metric-emerald)_18%,var(--color-border))] hover:border-[color-mix(in_srgb,var(--color-metric-emerald)_48%,transparent)]",
    accent: "text-[var(--color-metric-emerald)]",
  },
  blue: {
    icon: "superadmin-metric-blue",
    dot: "superadmin-metric-dot-blue",
    surface: "bg-[color-mix(in_srgb,var(--color-metric-amber)_8%,white)] border-[color-mix(in_srgb,var(--color-metric-amber)_22%,var(--color-border))] hover:border-[color-mix(in_srgb,var(--color-metric-amber)_50%,transparent)]",
    accent: "text-amber-700",
  },
  rust: {
    icon: "superadmin-metric-rust",
    dot: "superadmin-metric-dot-rust",
    surface: "bg-[color-mix(in_srgb,var(--color-metric-rose)_6%,white)] border-[color-mix(in_srgb,var(--color-metric-rose)_20%,var(--color-border))] hover:border-[color-mix(in_srgb,var(--color-metric-rose)_48%,transparent)]",
    accent: "text-[var(--color-metric-rose)]",
  },
  slate: {
    icon: "superadmin-metric-slate",
    dot: "superadmin-metric-dot-slate",
    surface: "bg-[color-mix(in_srgb,var(--color-metric-blue)_6%,white)] border-[color-mix(in_srgb,var(--color-metric-blue)_18%,var(--color-border))] hover:border-[color-mix(in_srgb,var(--color-metric-blue)_48%,transparent)]",
    accent: "text-[var(--color-accent-dark)]",
  },
  indigo: {
    icon: "superadmin-metric-indigo",
    dot: "superadmin-metric-dot-indigo",
    surface: "bg-[color-mix(in_srgb,var(--color-metric-indigo)_6%,white)] border-[color-mix(in_srgb,var(--color-metric-indigo)_18%,var(--color-border))] hover:border-[color-mix(in_srgb,var(--color-metric-indigo)_45%,transparent)]",
    accent: "text-[var(--color-metric-indigo)]",
  },
  teal: {
    icon: "superadmin-metric-teal",
    dot: "superadmin-metric-dot-teal",
    surface: "bg-[color-mix(in_srgb,var(--color-metric-orange)_6%,white)] border-[color-mix(in_srgb,var(--color-metric-orange)_20%,var(--color-border))] hover:border-[color-mix(in_srgb,var(--color-metric-orange)_48%,transparent)]",
    accent: "text-[var(--color-metric-orange)]",
  },
  burgundy: {
    icon: "superadmin-metric-burgundy",
    dot: "superadmin-metric-dot-burgundy",
    surface: "bg-[color-mix(in_srgb,var(--color-metric-violet)_6%,white)] border-[color-mix(in_srgb,var(--color-metric-violet)_18%,var(--color-border))] hover:border-[color-mix(in_srgb,var(--color-metric-violet)_45%,transparent)]",
    accent: "text-[var(--color-metric-violet)]",
  },
};

function MetricTile({ label, value, icon: Icon, theme = "forest", spanClass = "" }) {
  const colors = TILE_THEMES[theme] || TILE_THEMES.forest;

  return (
    <article
      className={`group flex items-center gap-3.5 rounded-2xl border px-4 py-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-12px_rgba(8,43,89,0.22)] ${colors.surface} ${spanClass}`}
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${colors.icon}`}
      >
        <Icon size={19} strokeWidth={2.1} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="superadmin-heading truncate text-xl font-black leading-none tracking-tight tabular-nums sm:text-[22px]">
          {value}
        </p>
        <p className="mt-1.5 flex items-center gap-1.5 truncate text-[11px] font-bold text-[var(--color-text-secondary)]">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
          <span className="truncate">{label}</span>
        </p>
      </div>
    </article>
  );
}

function MetricGroupPanel({ title, subtitle, icon: Icon, iconTheme = "forest", badge, gridClassName, className = "", items }) {
  const headerIcon = TILE_THEMES[iconTheme]?.icon || TILE_THEMES.forest.icon;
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
      <div className={`grid flex-1 gap-3 ${gridClassName}`}>
        {items.map((item) => (
          <MetricTile
            key={item.label}
            label={item.label}
            value={item.value}
            icon={item.icon}
            theme={item.theme}
            spanClass={item.spanClass}
          />
        ))}
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { user, profileName } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const response = await api.get("/admin/dashboard");
      if (!response.data?.data) {
        throw new TypeError("Dashboard response is invalid.");
      }
      setData(response.data.data);
      setError("");
      if (isRefresh) toast.success("Dashboard refreshed.");
    } catch (err) {
      console.error("Admin dashboard load error:", err);
      const message = err.response?.data?.message
        || "Could not load your hospital dashboard. Please ensure the backend server is running.";
      setError(message);
      if (isRefresh) toast.error(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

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

  return (
    <div className="space-y-5 pb-8">
      {/* Welcome Hero */}
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-3xl border p-5 text-white sm:p-6">
        <img
          src="/images/Welcome%20Banner.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover object-center opacity-45"
        />
        <div aria-hidden="true" className="superadmin-hero-overlay-x pointer-events-none absolute inset-0 -z-10" />
        <div aria-hidden="true" className="superadmin-hero-overlay-y pointer-events-none absolute inset-0 -z-10" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="superadmin-dashboard-accent text-[10px] font-extrabold uppercase tracking-[0.22em]">
              Q Techx Hospital · Branch Admin
            </p>
            <h2 className="superadmin-profile-hero-name mt-1 text-2xl font-black tracking-tight sm:text-[28px]">
              Welcome back, {adminName}
            </h2>
            <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
              {branch
                ? `${branch.name} (${branch.code}) — real-time hospital summary and subscription status.`
                : "Your Q Techx Hospital workspace is ready. Hospital branch assignment will appear here once linked."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {branch && (
              <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold capitalize backdrop-blur">
                <span className="superadmin-dashboard-accent-bg h-2 w-2 rounded-full" />
                {branch.approvalStatus || branch.status || "pending"}
              </span>
            )}
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void loadDashboard(true)}
              className="superadmin-hero-secondary-button inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-extrabold backdrop-blur-md transition active:scale-95 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 text-[#5FE3D4] ${refreshing ? "animate-spin" : ""}`} />
              <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
            </button>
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
      <div className="grid gap-5 xl:grid-cols-12">
        <MetricGroupPanel
          className="xl:col-span-6"
          title="Patients & Clinical Team"
          subtitle="Registered patients, doctors, staff, and nurses"
          icon={Users}
          iconTheme="forest"
          badge="4 Metrics"
          gridClassName="sm:grid-cols-2"
          items={[
            { label: "Total Patients", value: formatCount(metrics.totalPatients), icon: Users, theme: "forest" },
            { label: "Total Doctors", value: formatCount(metrics.totalDoctors), icon: Stethoscope, theme: "slate" },
            { label: "Total Staff", value: formatCount(metrics.totalStaff), icon: UserCog, theme: "indigo" },
            { label: "Total Nurses", value: formatCount(metrics.totalNurses), icon: HeartPulse, theme: "burgundy" },
          ]}
        />

        <MetricGroupPanel
          className="xl:col-span-6"
          title="Appointments"
          subtitle="Overall, today's, pending, and completed visits"
          icon={CalendarDays}
          iconTheme="slate"
          badge="4 Metrics"
          gridClassName="sm:grid-cols-2"
          items={[
            { label: "Total Appointments", value: formatCount(metrics.totalAppointments), icon: CalendarDays, theme: "slate" },
            { label: "Today's Appointments", value: formatCount(metrics.todaysAppointments), icon: CalendarCheck2, theme: "forest" },
            { label: "Pending Appointments", value: formatCount(metrics.pendingAppointments), icon: CalendarClock, theme: "blue" },
            { label: "Completed Appointments", value: formatCount(metrics.completedAppointments), icon: CheckCircle2, theme: "gold" },
          ]}
        />
      </div>

      {/* Row 2: Inpatient, Beds & Emergency */}
      <MetricGroupPanel
        title="Inpatient, Beds & Emergency"
        subtitle="Admissions, discharges, bed occupancy, and emergency cases"
        icon={BedDouble}
        iconTheme="burgundy"
        badge="7 Metrics"
        gridClassName="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        items={[
          { label: "Total Admissions", value: formatCount(metrics.totalAdmissions), icon: UserPlus, theme: "indigo" },
          { label: "Today's Admissions", value: formatCount(metrics.todaysAdmissions), icon: ClipboardPlus, theme: "slate" },
          { label: "Total Discharges", value: formatCount(metrics.totalDischarges), icon: LogOut, theme: "forest" },
          { label: "Total Beds", value: formatCount(metrics.totalBeds), icon: BedDouble, theme: "burgundy" },
          { label: "Available Beds", value: formatCount(metrics.availableBeds), icon: Bed, theme: "gold" },
          { label: "Occupied Beds", value: formatCount(metrics.occupiedBeds), icon: Hospital, theme: "teal" },
          { label: "Emergency Patients", value: formatCount(metrics.emergencyPatients), icon: Ambulance, theme: "rust", spanClass: "sm:col-span-2 lg:col-span-3 xl:col-span-2" },
        ]}
      />

      {/* Row 3: Billing & Revenue + Pharmacy & Diagnostics */}
      <div className="grid gap-5 xl:grid-cols-12">
        <MetricGroupPanel
          className="xl:col-span-7"
          title="Billing & Revenue"
          subtitle="Hospital income, pending collections, and bills"
          icon={IndianRupee}
          iconTheme="gold"
          badge="5 Metrics"
          gridClassName="sm:grid-cols-2 lg:grid-cols-3"
          items={[
            { label: "Total Revenue", value: formatCurrency(metrics.totalRevenue), icon: IndianRupee, theme: "gold", spanClass: "sm:col-span-2 lg:col-span-2" },
            { label: "Today's Revenue", value: formatCurrency(metrics.todaysRevenue), icon: TrendingUp, theme: "forest" },
            { label: "Pending Payments", value: formatCurrency(metrics.pendingPayments), icon: CreditCard, theme: "blue" },
            { label: "Total Bills", value: formatCount(metrics.totalBills), icon: Receipt, theme: "slate" },
            { label: "Pending Bills", value: formatCount(metrics.pendingBills), icon: FileClock, theme: "rust" },
          ]}
        />

        <MetricGroupPanel
          className="xl:col-span-5"
          title="Pharmacy & Diagnostics"
          subtitle="Medicine sales and lab test reporting"
          icon={FlaskConical}
          iconTheme="teal"
          badge="3 Metrics"
          gridClassName="grid-cols-1"
          items={[
            { label: "Total Pharmacy Sales", value: formatCurrency(metrics.totalPharmacySales), icon: Pill, theme: "teal" },
            { label: "Total Lab Tests", value: formatCount(metrics.totalLabTests), icon: FlaskConical, theme: "indigo" },
            { label: "Pending Lab Reports", value: formatCount(metrics.pendingLabReports), icon: FileWarning, theme: "burgundy" },
          ]}
        />
      </div>

      {/* Analytics + Subscription Plan */}
      <section className="grid gap-5 lg:grid-cols-12">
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
