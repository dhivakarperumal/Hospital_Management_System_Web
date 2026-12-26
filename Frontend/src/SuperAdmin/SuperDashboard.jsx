import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip
} from "chart.js";
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  Clock3,
  CreditCard,
  ExternalLink,
  IndianRupee,
  LoaderCircle,
  Navigation,
  RefreshCw,
  ShieldCheck,
  Store,
  TrendingUp,
  Users,
  X,
  XCircle
} from "lucide-react";
import { toast } from "react-hot-toast";
import { Link } from "react-router-dom";
import api from "../api";
import { formatCompactCurrency, formatCurrency } from "../utils/currency";

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip
);

const NUMBER_FORMAT = new Intl.NumberFormat("en-IN");
const COMPACT_NUMBER_FORMAT = new Intl.NumberFormat("en-US", {
  notation: "compact",
  compactDisplay: "short",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1
});
const EMPTY_RECENT_SHOPS = [];

const formatCount = (count) => NUMBER_FORMAT.format(Number(count) || 0);
const formatCompactCount = (count) => COMPACT_NUMBER_FORMAT.format(Number(count) || 0);

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatPercentage(value) {
  const change = Number(value) || 0;
  return `${change > 0 ? "+" : ""}${change.toFixed(1)}%`;
}

const DEMO_DASHBOARD_STATS = {
  totalGoldShops: 48,
  activeGoldShops: 39,
  pendingGoldShops: 6,
  rejectedGoldShops: 3,
  totalUsers: 184,
  activeSubscriptions: 41,
  expiredSubscriptions: 7,
  totalRevenue: 1485000,
  changes: {
    totalGoldShops: 14.3,
    totalUsers: 11.8,
    activeSubscriptions: 9.5,
    totalRevenue: 18.4
  }
};

const DEMO_DASHBOARD_ANALYTICS = {
  monthlyRevenue: [
    { label: "Jan", revenue: 82000 },
    { label: "Feb", revenue: 94500 },
    { label: "Mar", revenue: 108000 },
    { label: "Apr", revenue: 116500 },
    { label: "May", revenue: 124000 },
    { label: "Jun", revenue: 132500 },
    { label: "Jul", revenue: 119000 },
    { label: "Aug", revenue: 141000 },
    { label: "Sep", revenue: 136500 },
    { label: "Oct", revenue: 152000 },
    { label: "Nov", revenue: 164500 },
    { label: "Dec", revenue: 178000 }
  ],
  shopRegistrations: [
    { label: "Jan", registrations: 2 },
    { label: "Feb", registrations: 3 },
    { label: "Mar", registrations: 4 },
    { label: "Apr", registrations: 3 },
    { label: "May", registrations: 5 },
    { label: "Jun", registrations: 4 },
    { label: "Jul", registrations: 6 },
    { label: "Aug", registrations: 5 },
    { label: "Sep", registrations: 4 },
    { label: "Oct", registrations: 7 },
    { label: "Nov", registrations: 6 },
    { label: "Dec", registrations: 8 }
  ],
  subscriptionGrowth: [
    { label: "Jan", subscriptions: 14 },
    { label: "Feb", subscriptions: 17 },
    { label: "Mar", subscriptions: 20 },
    { label: "Apr", subscriptions: 22 },
    { label: "May", subscriptions: 25 },
    { label: "Jun", subscriptions: 28 },
    { label: "Jul", subscriptions: 31 },
    { label: "Aug", subscriptions: 33 },
    { label: "Sep", subscriptions: 35 },
    { label: "Oct", subscriptions: 37 },
    { label: "Nov", subscriptions: 39 },
    { label: "Dec", subscriptions: 41 }
  ],
  shopStatus: {
    active: 39,
    expired: 7
  },
  recentShops: [
    {
      id: 101,
      shop_code: "QT-HP-001",
      shop_name: "Q Techx Hospital — Main Campus",
      owner_name: "Dr. Arjun Menon",
      email: "main@qtechxhospital.in",
      mobile: "9840123456",
      plan_name: "Enterprise Hospital",
      created_at: "2026-12-15T10:30:00Z",
      approval_status: "approved"
    },
    {
      id: 102,
      shop_code: "QT-HP-002",
      shop_name: "Q Techx Hospital — Anna Nagar",
      owner_name: "Dr. Priya Nair",
      email: "annanagar@qtechxhospital.in",
      mobile: "9845678901",
      plan_name: "Multi-Specialty Pro",
      created_at: "2026-12-14T14:15:00Z",
      approval_status: "pending"
    },
    {
      id: 103,
      shop_code: "QT-HP-003",
      shop_name: "Q Techx Hospital — RS Puram",
      owner_name: "Dr. Karthik Raja",
      email: "rspuram@qtechxhospital.in",
      mobile: "9789012345",
      plan_name: "Enterprise Hospital",
      created_at: "2026-12-12T09:45:00Z",
      approval_status: "approved"
    },
    {
      id: 104,
      shop_code: "QT-HP-004",
      shop_name: "Q Techx Hospital — Madurai Clinic",
      owner_name: "Dr. Vikram Das",
      email: "madurai@qtechxhospital.in",
      mobile: "9811223344",
      plan_name: "Starter Clinic",
      created_at: "2026-12-10T16:20:00Z",
      approval_status: "pending"
    }
  ],
  recentPayments: [
    {
      id: 501,
      paymentId: "PAY-QT-8841",
      shop_name: "Q Techx Hospital — Main Campus",
      plan_name: "Enterprise Hospital",
      amount: 24999,
      payment_date: "2026-12-15T11:05:00Z",
      payment_method: "UPI",
      payment_status: "paid"
    },
    {
      id: 502,
      paymentId: "PAY-QT-8840",
      shop_name: "Q Techx Hospital — RS Puram",
      plan_name: "Enterprise Hospital",
      amount: 24999,
      payment_date: "2026-12-12T10:15:00Z",
      payment_method: "Bank Transfer",
      payment_status: "paid"
    },
    {
      id: 503,
      paymentId: "PAY-QT-8839",
      shop_name: "Q Techx Hospital — Anna Nagar",
      plan_name: "Multi-Specialty Pro",
      amount: 12999,
      payment_date: "2026-12-11T15:40:00Z",
      payment_method: "UPI",
      payment_status: "pending"
    },
    {
      id: 504,
      paymentId: "PAY-QT-8838",
      shop_name: "Q Techx Hospital — Indiranagar",
      plan_name: "Multi-Specialty Pro",
      amount: 12999,
      payment_date: "2026-12-09T09:20:00Z",
      payment_method: "Card",
      payment_status: "paid"
    }
  ]
};

const DASHBOARD_THEME_VARS = {
  primary: "--color-primary",
  primaryLight: "--color-primary-light",
  primaryDark: "--color-primary-dark",
  secondary: "--color-secondary",
  accent: "--color-accent",
  accentLight: "--color-accent-light",
  accentDark: "--color-accent-dark",
  background: "--color-background",
  surface: "--color-surface",
  text: "--color-text",
  border: "--color-border",
  metricEmerald: "--color-metric-emerald",
  metricAmber: "--color-metric-amber",
  metricRose: "--color-metric-rose",
  metricBlue: "--color-metric-blue",
  metricTeal: "--color-metric-teal",
  metricOrange: "--color-metric-orange"
};

function readDashboardTheme() {
  if (typeof window === "undefined") {
    return Object.fromEntries(
      Object.entries(DASHBOARD_THEME_VARS).map(([key, cssVar]) => [key, `var(${cssVar})`])
    );
  }
  const styles = window.getComputedStyle(document.documentElement);
  return Object.fromEntries(
    Object.entries(DASHBOARD_THEME_VARS).map(([key, cssVar]) => [key, styles.getPropertyValue(cssVar).trim()])
  );
}

function withAlpha(color, alpha) {
  const value = String(color || "").trim();
  const hex = value.startsWith("#") ? value.slice(1) : "";
  if (hex.length === 3 && /^[0-9a-fA-F]{3}$/.test(hex)) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (hex.length === 6 && /^[0-9a-fA-F]{6}$/.test(hex)) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  const rgbMatch = value.match(/^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/i);
  if (rgbMatch) {
    return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${alpha})`;
  }
  return `color-mix(in srgb, ${value} ${Math.round(alpha * 100)}%, transparent)`;
}

const metricTones = {
  forest: {
    iconBg: "superadmin-metric-forest",
    glow: "superadmin-metric-glow-forest",
    dot: "superadmin-metric-dot-forest",
    hoverBorder: "superadmin-metric-card-forest",
    strokeKey: "primary"
  },
  gold: {
    iconBg: "superadmin-metric-gold",
    glow: "superadmin-metric-glow-gold",
    dot: "superadmin-metric-dot-gold",
    hoverBorder: "superadmin-metric-card-gold",
    strokeKey: "metricEmerald"
  },
  blue: {
    iconBg: "superadmin-metric-blue",
    glow: "superadmin-metric-glow-blue",
    dot: "superadmin-metric-dot-blue",
    hoverBorder: "superadmin-metric-card-blue",
    strokeKey: "metricAmber"
  },
  rust: {
    iconBg: "superadmin-metric-rust",
    glow: "superadmin-metric-glow-rust",
    dot: "superadmin-metric-dot-rust",
    hoverBorder: "superadmin-metric-card-rust",
    strokeKey: "metricRose"
  },
  slate: {
    iconBg: "superadmin-metric-slate",
    glow: "superadmin-metric-glow-slate",
    dot: "superadmin-metric-dot-slate",
    hoverBorder: "superadmin-metric-card-slate",
    strokeKey: "metricBlue"
  },
  indigo: {
    iconBg: "superadmin-metric-indigo",
    glow: "superadmin-metric-glow-indigo",
    dot: "superadmin-metric-dot-indigo",
    hoverBorder: "superadmin-metric-card-indigo",
    strokeKey: "metricTeal"
  },
  teal: {
    iconBg: "superadmin-metric-teal",
    glow: "superadmin-metric-glow-teal",
    dot: "superadmin-metric-dot-teal",
    hoverBorder: "superadmin-metric-card-teal",
    strokeKey: "metricOrange"
  },
  burgundy: {
    iconBg: "superadmin-metric-burgundy",
    glow: "superadmin-metric-glow-burgundy",
    dot: "superadmin-metric-dot-burgundy",
    hoverBorder: "superadmin-metric-card-burgundy",
    strokeKey: "accent"
  }
};

function MiniSparkline({ id, color, trendUp = true }) {
  const gradId = `super-spark-${id}`;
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

function MetricCard({ id, label, value, fullValue, icon: Icon, change, note, loading, tone = "forest", theme }) {
  const isPositive = change === undefined ? tone !== "rust" && tone !== "teal" : Number(change) >= 0;
  const colors = metricTones[tone] || metricTones.forest;
  const sparkColor = theme[colors.strokeKey] || theme.primary;

  return (
    <article
      className={`superadmin-dashboard-card ${colors.hoverBorder} group relative isolate flex min-h-[154px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-5 backdrop-blur-2xl transition-all duration-300 hover:-translate-y-1`}
    >
      <div className="superadmin-dashboard-card-sheen pointer-events-none absolute inset-0" />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full opacity-25 blur-2xl transition-opacity duration-300 group-hover:opacity-45 ${colors.glow}`}
      />

      <div className="relative flex items-center justify-between gap-2">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-4 ring-white/80 transition-transform duration-300 group-hover:scale-105 ${colors.iconBg}`}
        >
          <Icon size={20} strokeWidth={2} />
        </span>

        {loading ? (
          <div className="superadmin-skeleton h-6 w-16 animate-pulse rounded-full" />
        ) : change !== undefined ? (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
              isPositive
                ? "superadmin-metric-positive"
                : "superadmin-metric-negative"
            }`}
          >
            {isPositive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {formatPercentage(change)}
          </span>
        ) : (
          <span className="superadmin-metric-note inline-flex max-w-[135px] items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[10px] font-bold">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
            <span className="truncate">{note}</span>
          </span>
        )}
      </div>

      <div className="relative mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          {loading ? (
            <div className="superadmin-skeleton h-8 w-24 animate-pulse rounded-lg" />
          ) : (
            <p
              title={fullValue}
              className="superadmin-heading truncate text-2xl font-black leading-none tracking-tight tabular-nums sm:text-[28px]"
            >
              {value}
            </p>
          )}
          <div className="mt-2 flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
            <p className="superadmin-text-muted truncate text-xs font-bold">{label}</p>
          </div>
        </div>

        <MiniSparkline id={id} color={sparkColor} trendUp={isPositive} />
      </div>

      <div className="superadmin-divider superadmin-text-subtle relative mt-3 flex items-center justify-between border-t pt-2.5 text-[10px] font-semibold uppercase tracking-wider">
        <span>{change !== undefined ? "30-day trend" : "Current status"}</span>
        <span className={change !== undefined ? (isPositive ? "superadmin-trend-positive" : "superadmin-trend-negative") : "superadmin-text-muted"}>
          {change !== undefined ? (isPositive ? "Growing" : "Declining") : "Live sync"}
        </span>
      </div>
    </article>
  );
}

function Panel({ title, subtitle, action, children, className = "" }) {
  return (
    <section
      className={`superadmin-dashboard-panel min-w-0 overflow-hidden rounded-3xl border p-5 transition-all duration-300 sm:p-6 ${className}`}
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="superadmin-panel-bar mt-0.5 h-9 w-1.5 shrink-0 rounded-full" />
          <div>
            <h2 className="superadmin-heading text-base font-extrabold tracking-tight">{title}</h2>
            {subtitle && <p className="superadmin-text-muted mt-0.5 text-xs">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function ChartSkeleton() {
  return (
    <div role="status" aria-label="Loading chart" className="superadmin-chart-skeleton flex h-64 items-end gap-3 border-b border-l px-5 pb-2">
      {[38, 57, 44, 71, 50, 82, 63, 90, 58, 76, 49, 68].map((height, index) => (
        <div key={index} className="superadmin-skeleton flex-1 animate-pulse rounded-t-md" style={{ height: `${height}%` }} />
      ))}
    </div>
  );
}

function StatusBadge({ status }) {
  const value = String(status || "pending").toLowerCase();
  const classes = {
    approved: "superadmin-status-approved",
    pending: "superadmin-status-pending",
    rejected: "superadmin-status-rejected",
    paid: "superadmin-status-paid",
    refunded: "superadmin-status-refunded",
    failed: "superadmin-status-failed",
    unpaid: "superadmin-status-unpaid"
  };
  const dotClasses = {
    approved: "superadmin-status-dot-approved",
    pending: "superadmin-status-dot-pending",
    rejected: "superadmin-status-dot-rejected",
    paid: "superadmin-status-dot-paid",
    refunded: "superadmin-status-dot-refunded",
    failed: "superadmin-status-dot-failed",
    unpaid: "superadmin-status-dot-unpaid"
  };

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize ${classes[value] || "superadmin-status-neutral"}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dotClasses[value] || "superadmin-status-dot-neutral"}`} />
      {value}
    </span>
  );
}

function TableLoadingRows({ columns }) {
  return Array.from({ length: 4 }, (_, index) => (
    <tr key={index} aria-hidden="true">
      {Array.from({ length: columns }, (_, columnIndex) => (
        <td key={columnIndex} className="superadmin-divider border-b px-3 py-4">
          <div className="superadmin-skeleton h-3 w-20 animate-pulse rounded" />
        </td>
      ))}
    </tr>
  ));
}

export default function SuperDashboard() {
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [actingOnShop, setActingOnShop] = useState(null);
  const requestId = useRef(0);

  const fetchDashboard = useCallback(async (isManual = false) => {
    const currentRequest = ++requestId.current;
    try {
      const [statsResponse, analyticsResponse] = await Promise.all([
        api.get("/super-admin/dashboard/stats"),
        api.get("/super-admin/dashboard/analytics")
      ]);
      const nextStats = statsResponse.data?.data;
      const nextAnalytics = analyticsResponse.data?.data;
      if (!nextStats || !nextAnalytics || currentRequest !== requestId.current) return;
      setStats(nextStats);
      setAnalytics(nextAnalytics);
      setIsDemo(false);
      setLastUpdated(new Date());
      if (isManual) toast.success("Live dashboard refreshed");
    } catch (error) {
      if (currentRequest !== requestId.current) return;
      console.warn("Super Admin dashboard using preview data:", error?.response?.status || error?.message);
      setStats(DEMO_DASHBOARD_STATS);
      setAnalytics(DEMO_DASHBOARD_ANALYTICS);
      setIsDemo(true);
      setLastUpdated(new Date());
      if (isManual) toast.success("Showing branch preview data");
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    const initialFetch = window.setTimeout(() => void fetchDashboard(false), 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void fetchDashboard(false);
    }, 30000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void fetchDashboard(false);
    };
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      window.clearTimeout(initialFetch);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      requestId.current += 1;
    };
  }, [fetchDashboard]);

  const theme = useMemo(() => readDashboardTheme(), []);

  const chartOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: theme.primaryDark,
        titleColor: theme.accentLight,
        bodyColor: theme.text,
        borderColor: withAlpha(theme.accent, 0.4),
        borderWidth: 1,
        padding: 12,
        cornerRadius: 12,
        displayColors: false
      }
    },
    scales: {
      x: {
        border: { display: false },
        grid: { display: false, drawBorder: false },
        ticks: { color: withAlpha(theme.primaryDark, 0.8), font: { size: 11, weight: "700" }, maxRotation: 0, autoSkip: true }
      },
      y: {
        beginAtZero: true,
        border: { display: false, dash: [4, 4] },
        grid: { color: withAlpha(theme.primary, 0.08), drawBorder: false },
        ticks: { color: withAlpha(theme.primaryDark, 0.62), font: { size: 11, weight: "600" }, precision: 0 }
      }
    }
  }), [theme]);

  const recentShops = Array.isArray(analytics?.recentShops) ? analytics.recentShops : EMPTY_RECENT_SHOPS;
  const monthlyRevenueItems = useMemo(
    () => (Array.isArray(analytics?.monthlyRevenue) ? analytics.monthlyRevenue : []),
    [analytics?.monthlyRevenue]
  );
  const peakMonthlyRevenue = useMemo(
    () => Math.max(...monthlyRevenueItems.map((item) => Number(item.revenue) || 0), 0),
    [monthlyRevenueItems]
  );
  const totalTwelveMonthRevenue = useMemo(
    () => monthlyRevenueItems.reduce((sum, item) => sum + (Number(item.revenue) || 0), 0),
    [monthlyRevenueItems]
  );

  const revenueChartData = useMemo(() => ({
    labels: monthlyRevenueItems.map((item) => item.label),
    datasets: [{
      label: "Revenue",
      data: monthlyRevenueItems.map((item) => Number(item.revenue) || 0),
      backgroundColor: monthlyRevenueItems.map((item) => {
        const val = Number(item.revenue) || 0;
        return val > 0 && val === peakMonthlyRevenue ? theme.accent : theme.primary;
      }),
      hoverBackgroundColor: theme.accentLight,
      borderRadius: 10,
      borderSkipped: false,
      maxBarThickness: 34,
      categoryPercentage: 0.68,
      barPercentage: 0.78
    }]
  }), [monthlyRevenueItems, peakMonthlyRevenue, theme]);

  const registrationChartData = useMemo(() => ({
    labels: (analytics?.shopRegistrations || []).map((item) => item.label),
    datasets: [{
      label: "Hospital branches",
      data: (analytics?.shopRegistrations || []).map((item) => item.registrations),
      borderColor: theme.primaryLight,
      backgroundColor: withAlpha(theme.primaryLight, 0.14),
      pointBackgroundColor: theme.accent,
      pointBorderColor: theme.text,
      pointBorderWidth: 2,
      fill: true,
      tension: 0.36,
      pointRadius: 4,
      pointHoverRadius: 6
    }]
  }), [analytics?.shopRegistrations, theme]);

  const subscriptionChartData = useMemo(() => ({
    labels: (analytics?.subscriptionGrowth || []).map((item) => item.label),
    datasets: [{
      label: "Subscriptions",
      data: (analytics?.subscriptionGrowth || []).map((item) => item.subscriptions),
      borderColor: theme.accentDark,
      backgroundColor: withAlpha(theme.accent, 0.18),
      pointBackgroundColor: theme.primary,
      pointBorderColor: theme.accentLight,
      pointBorderWidth: 2,
      fill: true,
      tension: 0.36,
      pointRadius: 4,
      pointHoverRadius: 6
    }]
  }), [analytics?.subscriptionGrowth, theme]);

  const activeAgencyCount = analytics?.shopStatus?.active || 0;
  const expiredAgencyCount = analytics?.shopStatus?.expired || 0;
  const totalApprovedAgencies = activeAgencyCount + expiredAgencyCount;
  const activeAgencyPct = totalApprovedAgencies > 0
    ? Math.round((activeAgencyCount / totalApprovedAgencies) * 100)
    : 0;

  const shopStatusChartData = useMemo(() => ({
    labels: ["Active", "Expired"],
    datasets: [{
      data: totalApprovedAgencies > 0 ? [activeAgencyCount, expiredAgencyCount] : [1, 0],
      backgroundColor: totalApprovedAgencies > 0
        ? [theme.primary, withAlpha(theme.primary, 0.2)]
        : [withAlpha(theme.primary, 0.14), withAlpha(theme.primary, 0.06)],
      hoverBackgroundColor: totalApprovedAgencies > 0
        ? [theme.primaryLight, withAlpha(theme.primary, 0.32)]
        : [withAlpha(theme.primary, 0.18), withAlpha(theme.primary, 0.08)],
      borderWidth: 2,
      borderColor: "#ffffff",
      hoverOffset: 5
    }]
  }), [activeAgencyCount, expiredAgencyCount, totalApprovedAgencies, theme]);

  const shopStatusOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    cutout: "74%",
    plugins: {
      legend: { display: false },
      tooltip: {
        enabled: totalApprovedAgencies > 0,
        backgroundColor: theme.primaryDark,
        titleColor: theme.accentLight,
        bodyColor: theme.text,
        borderColor: withAlpha(theme.accent, 0.4),
        borderWidth: 1,
        padding: 10,
        cornerRadius: 10
      }
    }
  }), [totalApprovedAgencies, theme]);

  const summaryCards = [
    { label: "Total Branches", value: stats?.totalGoldShops, change: stats?.changes?.totalGoldShops, icon: Building2, tone: "forest" },
    { label: "Active Branches", value: stats?.activeGoldShops, note: "Open & operating", icon: Building2, tone: "gold" },
    { label: "Pending Branches", value: stats?.pendingGoldShops, note: "Awaiting setup", icon: Clock3, tone: "blue" },
    { label: "Closed Branches", value: stats?.rejectedGoldShops, note: "Not operating", icon: XCircle, tone: "rust" },
    { label: "Customers", value: stats?.totalUsers, change: stats?.changes?.totalUsers, icon: Users, tone: "slate" },
    { label: "Active Materials", value: stats?.activeSubscriptions, change: stats?.changes?.activeSubscriptions, icon: ShieldCheck, tone: "indigo" },
    { label: "Low Stock Items", value: stats?.expiredSubscriptions, note: "Needs restocking", icon: CalendarDays, tone: "teal" },
    { label: "Net Revenue", value: stats?.totalRevenue, change: stats?.changes?.totalRevenue, icon: IndianRupee, currency: true, tone: "burgundy" }
  ];

  const handleShopDecision = async (shop, decision) => {
    const action = decision === "approve" ? "approve" : "reject";
    const prompt = action === "approve"
      ? `Approve ${shop.shop_name}?`
      : `Reject ${shop.shop_name}? This cannot be undone from the dashboard.`;
    if (!window.confirm(prompt)) return;

    if (isDemo) {
      setAnalytics((current) => {
        if (!current) return current;
        return {
          ...current,
          recentShops: (current.recentShops || []).map((item) =>
            item.id === shop.id
              ? { ...item, approval_status: action === "approve" ? "approved" : "rejected" }
              : item
          )
        };
      });
      toast.success(`Preview: ${shop.shop_name} marked ${action === "approve" ? "approved" : "rejected"}.`);
      return;
    }

    setActingOnShop(shop.id);
    try {
      await api.post(`/super-admin/gold-shops/${shop.id}/${action}`);
      toast.success(`Branch ${action === "approve" ? "approved" : "rejected"}.`);
      setRefreshing(true);
      await fetchDashboard(false);
    } catch (error) {
      console.error(`Failed to ${action} branch:`, error);
      toast.error(error.response?.data?.message || `Unable to ${action} this branch.`);
    } finally {
      setActingOnShop(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 pb-8">
      {/* HERO BANNER */}
      <section
        aria-labelledby="dashboard-welcome-title"
        className="superadmin-dashboard-hero relative flex min-h-[215px] items-center overflow-hidden rounded-3xl border px-5 py-7 sm:min-h-[245px] sm:px-9"
      >
        <img
          src="/images/Welcome%20Banner.png"
          alt="Q Techx Hospital welcome banner"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right"
        />
        <div className="superadmin-hero-overlay-x pointer-events-none absolute inset-0" />
        <div className="superadmin-hero-overlay-y pointer-events-none absolute inset-0" />

        <div className="relative z-10 flex w-full flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="superadmin-dashboard-accent-soft inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md">
                <span className="superadmin-dashboard-accent-bg h-1.5 w-1.5 animate-pulse rounded-full" />
                {isDemo ? "Preview Mode" : "Live Hospital Platform"}
              </span>
              {lastUpdated && (
                <span className="superadmin-hero-chip rounded-full border px-3 py-1 text-[10px] font-semibold backdrop-blur-md">
                  Synced {lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                </span>
              )}
              <button
                type="button"
                aria-label="Refresh dashboard"
                onClick={() => {
                  setRefreshing(true);
                  void fetchDashboard(true);
                }}
                disabled={refreshing}
                className="superadmin-hero-secondary-button inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition disabled:cursor-wait disabled:opacity-60"
              >
                <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
                Refresh
              </button>
            </div>

            <h2
              id="dashboard-welcome-title"
              className="superadmin-dashboard-hero-title text-2xl font-black leading-tight tracking-tight drop-shadow-sm sm:text-4xl"
            >
              Q Techx <span>Hospital</span> Management
            </h2>
            <p className="superadmin-hero-subtitle max-w-xl text-xs leading-relaxed sm:text-sm">
              Manage hospital branches, monitor user and patient operations, oversee medical resources, and review hospital-wide revenue performance in real time.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/superadmin/branches"
                className="superadmin-dashboard-accent-button inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <Building2 size={15} />
                Manage Branches
              </Link>
              <Link
                to="/superadmin/revenue-reports"
                className="superadmin-hero-secondary-button inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold backdrop-blur-md transition"
              >
                <CreditCard size={15} />
                View Net Report
              </Link>
            </div>
          </div>

          <div className="superadmin-hero-stat-group grid grid-cols-3 gap-2.5 rounded-2xl border p-3.5 backdrop-blur-xl lg:min-w-[330px]">
            <div className="superadmin-hero-stat-card rounded-xl p-3">
              <div className="superadmin-hero-stat-label flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                <Building2 size={13} />
                <span>Branches</span>
              </div>
              <p className="superadmin-hero-stat-value mt-1.5 text-lg font-black tabular-nums">
                {formatCompactCount(stats?.activeGoldShops ?? 0)}
              </p>
              <p className="superadmin-hero-stat-caption text-[10px]">Active branches</p>
            </div>
            <div className="superadmin-hero-stat-card rounded-xl p-3">
              <div className="superadmin-hero-stat-label-soft flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                <Navigation size={13} />
                <span>Stock</span>
              </div>
              <p className="superadmin-hero-stat-value mt-1.5 text-lg font-black tabular-nums">
                {formatCompactCount(stats?.activeSubscriptions ?? 0)}
              </p>
              <p className="superadmin-hero-stat-caption text-[10px]">Active materials</p>
            </div>
            <div className="superadmin-hero-stat-card rounded-xl p-3">
              <div className="superadmin-hero-stat-label-accent flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                <TrendingUp size={13} />
                <span>Health</span>
              </div>
              <p className="superadmin-hero-stat-value mt-1.5 text-lg font-black tabular-nums">
                {activeAgencyPct}%
              </p>
              <p className="superadmin-hero-stat-caption text-[10px]">Active ratio</p>
            </div>
          </div>
        </div>
      </section>

      {/* KPI GRID */}
      <section aria-label="Platform statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card, index) => (
          <MetricCard
            key={card.label}
            id={index}
            {...card}
            theme={theme}
            value={card.value === undefined
              ? "—"
              : card.currency
                ? formatCompactCurrency(card.value ?? 0)
                : formatCompactCount(card.value)}
            fullValue={card.value === undefined
              ? "—"
              : card.currency
                ? formatCurrency(card.value)
                : formatCount(card.value)}
            loading={loading && !stats}
          />
        ))}
      </section>

      {/* QUICK ACTIONS */}
      <section aria-labelledby="quick-access-title" className="superadmin-dashboard-section rounded-3xl border p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="quick-access-title" className="superadmin-heading text-xs font-extrabold uppercase tracking-[0.14em]">
              Quick Actions &amp; Shortcuts
            </h2>
            <p className="superadmin-text-muted mt-1 text-xs">One-click access to core hospital operations</p>
          </div>
          <span className="superadmin-dashboard-control rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide">
            Super Admin Control
          </span>
        </div>
        <nav aria-label="Dashboard shortcuts" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Hospital Management", detail: "Review and manage hospital branches", badge: "Hospitals", to: "/superadmin/branches", icon: Building2, color: "superadmin-metric-forest" },
            { label: "User Management", detail: "Manage admin and staff accounts", badge: "Users", to: "/superadmin/users", icon: Users, color: "superadmin-metric-slate" },
            { label: "Resource Management", detail: "Manage medical supplies and stock", badge: "Resources", to: "/superadmin/materials", icon: ShieldCheck, color: "superadmin-metric-indigo" },
            { label: "Hospital Revenue Report", detail: "Review branch financial performance", badge: "Reports", to: "/superadmin/revenue-reports", icon: CreditCard, color: "superadmin-metric-burgundy" }
          ].map(({ label, detail, badge, to, icon: Icon, color }) => (
            <Link
              key={label}
              to={to}
              className="superadmin-shortcut-card group relative flex min-h-[144px] flex-col justify-between rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${color}`}>
                  <Icon size={19} strokeWidth={1.9} />
                </span>
                <span className="superadmin-shortcut-badge rounded-full border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider transition-colors">
                  {badge}
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between gap-1">
                  <span className="superadmin-shortcut-title block text-xs font-extrabold leading-snug transition-colors sm:text-sm">
                    {label}
                  </span>
                  <ArrowUpRight size={14} className="superadmin-shortcut-arrow shrink-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
                <span className="superadmin-text-muted mt-0.5 block text-[11px] leading-snug">{detail}</span>
              </div>
            </Link>
          ))}
        </nav>
      </section>

      {/* ANALYTICS CHARTS */}
      <section aria-label="Platform analytics" className="grid gap-5 xl:grid-cols-2">
        <Panel
          title="Monthly Revenue"
          subtitle="Collected subscription payments · last 12 months"
          action={
            <span className="superadmin-dashboard-badge-accent rounded-full border px-3 py-1 text-[11px] font-extrabold">
              {formatCompactCurrency(totalTwelveMonthRevenue)} total
            </span>
          }
        >
          {loading && !analytics ? (
            <ChartSkeleton />
          ) : (
            <div className="superadmin-chart-frame h-64 rounded-2xl border p-3">
              <Bar
                data={revenueChartData}
                options={{
                  ...chartOptions,
                  plugins: {
                    ...chartOptions.plugins,
                    tooltip: {
                      ...chartOptions.plugins.tooltip,
                      callbacks: { label: (context) => `Revenue: ${formatCurrency(context.parsed.y)}` }
                    }
                  },
                  scales: {
                    ...chartOptions.scales,
                    y: {
                      ...chartOptions.scales.y,
                      ticks: {
                        ...chartOptions.scales.y.ticks,
                        callback: (value) =>
                          value >= 1000
                            ? `₹${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`
                            : `₹${value}`
                      }
                    }
                  }
                }}
              />
            </div>
          )}
        </Panel>

        <Panel
          title="Branch Registrations"
          subtitle="New branch registrations · last 12 months"
          action={
            <span className="superadmin-dashboard-badge-primary rounded-full border px-3 py-1 text-[11px] font-bold">
              {formatCount(stats?.totalGoldShops ?? 0)} branches
            </span>
          }
        >
          {loading && !analytics ? (
            <ChartSkeleton />
          ) : (
            <div className="superadmin-chart-frame h-64 rounded-2xl border p-3">
              <Line data={registrationChartData} options={chartOptions} />
            </div>
          )}
        </Panel>

        <Panel
          title="Subscription Growth"
          subtitle="Subscriptions created · last 12 months"
          action={
            <span className="superadmin-dashboard-badge-soft rounded-full border px-3 py-1 text-[11px] font-bold">
              {formatCount(stats?.activeSubscriptions ?? 0)} active
            </span>
          }
        >
          {loading && !analytics ? (
            <ChartSkeleton />
          ) : (
            <div className="superadmin-chart-frame h-64 rounded-2xl border p-3">
              <Line data={subscriptionChartData} options={chartOptions} />
            </div>
          )}
        </Panel>

        <Panel title="Active vs Expired Branches" subtitle="Latest subscription status for approved hospital branches">
          {loading && !analytics ? (
            <ChartSkeleton />
          ) : (
            <div className="grid min-h-64 grid-cols-1 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_200px]">
              <div className="relative mx-auto h-56 w-full max-w-[240px]">
                <Doughnut data={shopStatusChartData} options={shopStatusOptions} />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="superadmin-heading text-3xl font-black tracking-tight">
                    {formatCount(totalApprovedAgencies)}
                  </span>
                  <span className="superadmin-text-muted text-[11px] font-semibold">Approved branches</span>
                </div>
              </div>
              <dl className="space-y-3 text-sm">
                <div className="superadmin-legend-active flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3">
                  <dt className="superadmin-legend-active-label flex items-center gap-2 text-xs font-bold">
                    <span className="superadmin-legend-active-dot h-2.5 w-2.5 rounded-full" />
                    Active
                  </dt>
                  <dd className="superadmin-legend-active-value text-sm font-black">{formatCount(activeAgencyCount)}</dd>
                </div>
                <div className="superadmin-legend-muted flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3">
                  <dt className="superadmin-legend-muted-label flex items-center gap-2 text-xs font-bold">
                    <span className="superadmin-legend-muted-dot h-2.5 w-2.5 rounded-full" />
                    Expired
                  </dt>
                  <dd className="superadmin-legend-muted-value text-sm font-black">{formatCount(expiredAgencyCount)}</dd>
                </div>
                <div className="superadmin-retention-box rounded-xl border px-3.5 py-2.5 text-[11px] font-semibold">
                  Retention rate: <span className="superadmin-retention-value font-extrabold">{activeAgencyPct}%</span>
                </div>
              </dl>
            </div>
          )}
        </Panel>
      </section>

      {/* TABLES */}
      <section aria-label="Recent platform activity" className="grid grid-cols-1 items-start gap-5">
        <Panel
          title="Recent Branch Registrations"
          subtitle="Latest branch setup and approval decisions"
          action={
            <Link
              to="/superadmin/branches"
              className="superadmin-action-pill inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition"
            >
              Manage branches <ExternalLink size={13} />
            </Link>
          }
        >
          <div className="superadmin-table-wrapper overflow-x-auto rounded-2xl border">
            <table aria-label="Recent branch registrations" className="w-full min-w-[1050px] border-separate border-spacing-0 text-left text-xs">
              <thead>
                <tr className="superadmin-table-header text-[10px] font-extrabold uppercase tracking-[0.12em]">
                  <th className="rounded-tl-xl border-b px-4 py-4">Branch ID</th>
                  <th className="border-b px-4 py-4">Branch Name</th>
                  <th className="border-b px-4 py-4">Manager</th>
                  <th className="border-b px-4 py-4">Email / Mobile</th>
                  <th className="border-b px-4 py-4">Plan</th>
                  <th className="border-b px-4 py-4">Registered</th>
                  <th className="border-b px-4 py-4">Approval</th>
                  <th className="rounded-tr-xl border-b px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && !analytics ? (
                  <TableLoadingRows columns={8} />
                ) : recentShops.length ? (
                  recentShops.map((shop) => {
                    const approvalStatus = String(shop.approval_status || "pending").toLowerCase();
                    const isActing = actingOnShop === shop.id;
                    return (
                      <tr key={shop.id} className="superadmin-table-row group transition-colors">
                        <td className="whitespace-nowrap px-4 py-4">
                          <span className="superadmin-table-cell-accent inline-flex rounded-lg border px-2.5 py-1 font-mono text-[10px] font-extrabold tracking-wide">
                            {shop.shop_code || shop.id}
                          </span>
                        </td>
                        <td className="max-w-[210px] px-4 py-4">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="superadmin-table-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border shadow-sm transition group-hover:scale-105">
                              <Store size={15} strokeWidth={2} />
                            </span>
                            <span className="superadmin-heading truncate font-semibold">{shop.shop_name}</span>
                          </div>
                        </td>
                        <td className="superadmin-text-body whitespace-nowrap px-4 py-4 font-semibold">{shop.owner_name || "—"}</td>
                        <td className="px-4 py-4">
                          <span className="superadmin-heading block max-w-[190px] truncate font-semibold">{shop.email || "—"}</span>
                          <span className="superadmin-text-muted mt-1 block text-[10px] font-medium">{shop.mobile || "—"}</span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="superadmin-table-pill inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold shadow-sm">
                            {shop.plan_name || "No plan"}
                          </span>
                        </td>
                        <td className="superadmin-text-muted whitespace-nowrap px-4 py-4">
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDays size={13} className="superadmin-icon-muted" />
                            {formatDate(shop.created_at)}
                          </span>
                        </td>
                        <td className="px-4 py-4"><StatusBadge status={approvalStatus} /></td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/superadmin/branches/${shop.id}`}
                              aria-label={`View ${shop.shop_name}`}
                              title="View details"
                              className="superadmin-table-action inline-flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm transition hover:-translate-y-0.5"
                            >
                              <ExternalLink size={14} />
                            </Link>
                            {approvalStatus === "pending" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleShopDecision(shop, "approve")}
                                  disabled={isActing}
                                  aria-label={`Approve ${shop.shop_name}`}
                                  title="Approve"
                                  className="superadmin-table-action inline-flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm transition hover:-translate-y-0.5 disabled:opacity-50"
                                >
                                  {isActing ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={15} />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleShopDecision(shop, "reject")}
                                  disabled={isActing}
                                  aria-label={`Reject ${shop.shop_name}`}
                                  title="Reject"
                                  className="superadmin-table-action-danger inline-flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm transition hover:-translate-y-0.5 disabled:opacity-50"
                                >
                                  <X size={15} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="superadmin-text-muted px-4 py-12 text-center text-sm">
                      <span className="superadmin-empty-icon mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-2xl">
                        <Store size={20} />
                      </span>
                      <span className="superadmin-heading font-semibold">No recent branch registrations</span>
                      <span className="superadmin-text-subtle mt-1 block text-xs">New hospital branch registrations will appear here.</span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel
          title="Recent Payments"
          subtitle="Latest transactions across Q Techx Hospital"
        >
          <div className="superadmin-table-wrapper overflow-hidden rounded-2xl border">
            <div className="superadmin-table-toolbar flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="superadmin-table-icon flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm">
                  <CreditCard size={16} />
                </span>
                <div>
                  <p className="superadmin-heading text-xs font-bold">Hospital transaction activity</p>
                  <p className="superadmin-text-muted mt-0.5 text-[10px]">Latest payments across all Q Techx Hospital branches</p>
                </div>
              </div>
              <span className="superadmin-table-cell-accent inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-bold shadow-sm">
                <span aria-hidden="true" className="superadmin-status-dot-approved h-1.5 w-1.5 rounded-full" />
                {formatCount(analytics?.recentPayments?.length || 0)} recent
              </span>
            </div>
            <div className="overflow-x-auto">
              <table aria-label="Recent payments" className="w-full min-w-[760px] border-separate border-spacing-0 text-left text-xs">
                <thead>
                  <tr className="superadmin-table-header text-[10px] font-extrabold uppercase tracking-[0.12em]">
                    <th className="rounded-tl-xl border-b px-4 py-4">Payment ID</th>
                    <th className="border-b px-4 py-4">Branch</th>
                    <th className="border-b px-4 py-4">Category</th>
                    <th className="border-b px-4 py-4">Amount</th>
                    <th className="border-b px-4 py-4">Payment date</th>
                    <th className="border-b px-4 py-4">Method</th>
                    <th className="rounded-tr-xl border-b px-4 py-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && !analytics ? (
                    <TableLoadingRows columns={7} />
                  ) : analytics?.recentPayments?.length ? (
                    analytics.recentPayments.map((payment) => (
                      <tr key={payment.id} className="superadmin-table-row group transition-colors">
                        <td className="whitespace-nowrap px-4 py-4">
                          <span className="superadmin-table-code inline-flex rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold">
                            {payment.paymentId}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4">
                          <span className="superadmin-heading inline-flex items-center gap-2 font-extrabold">
                            <span className="superadmin-table-icon flex h-8 w-8 items-center justify-center rounded-xl border">
                              <Store size={14} />
                            </span>
                            {payment.shop_name}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="superadmin-table-pill inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold shadow-sm">
                            {payment.plan_name}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4">
                          <span className="superadmin-table-cell-accent inline-flex rounded-lg border px-3 py-1.5 font-extrabold tracking-tight shadow-sm">
                            {formatCurrency(payment.amount)}
                          </span>
                        </td>
                        <td className="superadmin-text-muted whitespace-nowrap px-4 py-4">
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDays size={13} className="superadmin-icon-muted" />
                            {formatDate(payment.payment_date)}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="superadmin-table-method inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 font-semibold">
                            <CreditCard size={13} className="superadmin-icon-muted" />
                            {payment.payment_method || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-4"><StatusBadge status={payment.payment_status} /></td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="superadmin-text-muted px-4 py-12 text-center text-sm">
                        <span className="superadmin-empty-icon mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-2xl">
                          <CreditCard size={20} />
                        </span>
                        <span className="superadmin-heading font-semibold">No recent payment records</span>
                        <span className="superadmin-text-subtle mt-1 block text-xs">New transactions will appear here.</span>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>
      </section>
    </div>
  );
}
