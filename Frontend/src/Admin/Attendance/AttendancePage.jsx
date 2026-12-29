import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArcElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from "chart.js";
import { Doughnut, Line } from "react-chartjs-2";
import {
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  History,
  LayoutGrid,
  List,
  LoaderCircle,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import CustomSelect from "../../Components/CustomSelect.jsx";
import api from "../../api.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
);

const DATE_FILTERS = ["Today", "Yesterday", "This Week", "This Month", "Custom Date"];
const HISTORY_FILTERS = ["Today", "This Week", "Last Week", "This Month", "Last Month", "Custom Date"];
const ATTENDANCE_STATUSES = ["Present", "Absent", "Half Day", "On Leave", "Holiday"];
const PAGE_SIZE_OPTIONS = [10, 20, 50];

const STATUS_BADGE_STYLES = {
  Present: "superadmin-badge-success",
  "Half Day": "superadmin-badge-warning",
  "On Leave": "border-sky-200 bg-sky-50 text-sky-700",
  Holiday: "border-indigo-200 bg-indigo-50 text-indigo-700",
  Absent: "superadmin-badge-danger",
  Pending: "superadmin-badge-muted",
  Upcoming: "superadmin-badge-muted",
};

function formatDateLocal(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDisplayDate(value) {
  if (!value) return "—";
  const raw = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T00:00:00`
    : value;
  const date = new Date(raw);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function getInitials(value) {
  return String(value || "ST")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "ST";
}

function getCurrentTimeStr() {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
  } catch {
    return new Date().toTimeString().slice(0, 5);
  }
}

function computeRange(filter, customDate) {
  const now = new Date();
  let start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let end = new Date(start);

  if (filter === "Yesterday") {
    start.setDate(start.getDate() - 1);
    end = new Date(start);
  } else if (filter === "This Week") {
    start.setDate(start.getDate() - start.getDay());
    end = new Date(start);
    end.setDate(start.getDate() + 6);
  } else if (filter === "Last Week") {
    start.setDate(start.getDate() - start.getDay() - 7);
    end = new Date(start);
    end.setDate(start.getDate() + 6);
  } else if (filter === "This Month") {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  } else if (filter === "Last Month") {
    start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    end = new Date(now.getFullYear(), now.getMonth(), 0);
  } else if (filter === "Custom Date") {
    const parsed = customDate ? new Date(`${customDate}T00:00:00`) : start;
    start = parsed;
    end = new Date(parsed);
  }

  return { startDate: formatDateLocal(start), endDate: formatDateLocal(end) };
}

function formatRoleLabel(role) {
  return String(role || "Staff")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function parseHoursToMinutes(hoursStr) {
  const match = String(hoursStr || "").match(/(\d+)h\s*(\d+)m/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

function formatDuration(totalMinutes) {
  const safe = Math.max(0, Math.round(totalMinutes));
  return `${Math.floor(safe / 60)}h ${safe % 60}m`;
}

function hasMetricValue(value) {
  return Boolean(value && value !== "No" && value !== "--");
}

function generateDatesInRange(startDate, endDate) {
  const dates = [];
  if (!startDate || !endDate) return dates;
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return dates;
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    dates.push(formatDateLocal(d));
  }
  return dates;
}

function StatusBadge({ status }) {
  const normalized = String(status || "Pending");
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        STATUS_BADGE_STYLES[normalized] || "superadmin-badge-muted"
      }`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {normalized}
    </span>
  );
}

function StatCard({ label, value, note, icon: Icon, theme }) {
  const themes = {
    teal: {
      card: "superadmin-stat-card-purple",
      icon: "superadmin-metric-forest",
      note: "superadmin-stat-note-purple",
      dot: "superadmin-metric-dot-forest",
      glow: "superadmin-metric-glow-forest",
      bar: "superadmin-stat-bar-purple",
    },
    amber: {
      card: "superadmin-stat-card-amber",
      icon: "superadmin-metric-blue",
      note: "superadmin-stat-note-amber",
      dot: "superadmin-metric-dot-blue",
      glow: "superadmin-metric-glow-blue",
      bar: "superadmin-stat-bar-amber",
    },
    emerald: {
      card: "superadmin-stat-card-emerald",
      icon: "superadmin-metric-gold",
      note: "superadmin-stat-note-emerald",
      dot: "superadmin-metric-dot-gold",
      glow: "superadmin-metric-glow-gold",
      bar: "superadmin-stat-bar-emerald",
    },
    rose: {
      card: "superadmin-stat-card-rose",
      icon: "superadmin-metric-rust",
      note: "superadmin-stat-note-rose",
      dot: "superadmin-metric-dot-rust",
      glow: "superadmin-metric-glow-rust",
      bar: "superadmin-stat-bar-rose",
    },
  };
  const colors = themes[theme];

  return (
    <article
      className={`group relative isolate flex min-h-36 flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl ${colors.card}`}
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
            {Number(value || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <span className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
          <Icon size={22} strokeWidth={2} aria-hidden="true" />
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
}

function Modal({
  title,
  subtitle,
  kicker,
  icon: Icon,
  onClose,
  children,
  footer,
  className = "max-w-2xl",
  disabled = false,
}) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !disabled) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [disabled, onClose]);

  return createPortal(
    <div
      className="superadmin-modal-backdrop fixed inset-0 z-[115] flex h-screen items-center justify-center overflow-hidden p-0 backdrop-blur-sm sm:p-4 [height:100dvh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !disabled) onClose();
      }}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`superadmin-modal-shell flex max-h-screen min-h-0 w-full ${className} flex-col overflow-hidden rounded-none sm:max-h-[90vh] sm:rounded-3xl`}
      >
        <header className="superadmin-modal-header flex shrink-0 items-center justify-between gap-4 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3.5">
            {Icon && (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/12 text-[#8FF3E7]">
                <Icon size={20} strokeWidth={2} aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              {kicker && (
                <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.18em]">
                  {kicker}
                </p>
              )}
              <h2 className="truncate text-lg font-extrabold text-white">{title}</h2>
              {subtitle && (
                <p className="truncate text-xs text-white/75">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={disabled}
            aria-label="Close dialog"
            className="superadmin-modal-close shrink-0 cursor-pointer rounded-full p-2 transition disabled:opacity-50"
          >
            <X size={19} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {children}
        </div>
        {footer && (
          <footer className="superadmin-modal-footer flex shrink-0 justify-end gap-2 px-4 py-4 sm:px-6">
            {footer}
          </footer>
        )}
      </section>
    </div>,
    document.body,
  );
}

export default function AttendancePage() {
  const todayStr = formatDateLocal(new Date());

  const [dateFilter, setDateFilter] = useState("Today");
  const [customDate, setCustomDate] = useState(todayStr);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [summaryRows, setSummaryRows] = useState([]);
  const [trendData, setTrendData] = useState([]);
  const [departmentData, setDepartmentData] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [hospitalLocation, setHospitalLocation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  // Mark / Edit Modal
  const [isMarkOpen, setIsMarkOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    employee_id: "",
    date: todayStr,
    check_in_time: "",
    check_out_time: "",
    break_start_time: "",
    break_end_time: "",
    attendance_status: "Present",
    location: "",
    notes: "",
  });

  // Employee History Modal
  const [historyEmployee, setHistoryEmployee] = useState(null);
  const [historyFilter, setHistoryFilter] = useState("This Month");
  const [historyCustomDate, setHistoryCustomDate] = useState(todayStr);
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const activeRange = useMemo(() => computeRange(dateFilter, customDate), [customDate, dateFilter]);

  const loadSummary = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const { data } = await api.get(
        `/attendance/summary?startDate=${activeRange.startDate}&endDate=${activeRange.endDate}`,
      );
      setSummaryRows(Array.isArray(data.data) ? data.data : []);
      setTrendData(Array.isArray(data.trendData) ? data.trendData : []);
      setDepartmentData(Array.isArray(data.departmentData) ? data.departmentData : []);
      setRecentActivity(Array.isArray(data.recentActivity) ? data.recentActivity : []);
      setHospitalLocation(data.location || null);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load attendance summary.");
    } finally {
      setIsLoading(false);
    }
  }, [activeRange.endDate, activeRange.startDate]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  // Prefill existing record when employee or date changes in Mark modal
  useEffect(() => {
    if (!isMarkOpen || !form.employee_id || !form.date) return undefined;
    let cancelled = false;
    api
      .get(`/attendance/by-employee?employee_id=${encodeURIComponent(form.employee_id)}&date=${form.date}`)
      .then(({ data }) => {
        if (cancelled) return;
        const existing = data?.attendance;
        setForm((prev) => ({
          ...prev,
          check_in_time: existing?.check_in_time || "",
          check_out_time: existing?.check_out_time || "",
          break_start_time: existing?.break_start_time || "",
          break_end_time: existing?.break_end_time || "",
          attendance_status: existing?.attendance_status || "Present",
          location: existing?.location || "",
          notes: existing?.notes || "",
        }));
      })
      .catch(() => {
        // Keep form ready for new entry
      });
    return () => {
      cancelled = true;
    };
  }, [form.date, form.employee_id, isMarkOpen]);

  // Load history modal records
  useEffect(() => {
    if (!historyEmployee) return undefined;
    let cancelled = false;
    const range = computeRange(historyFilter, historyCustomDate);
    setHistoryLoading(true);
    setHistoryError("");
    api
      .get(
        `/attendance/${encodeURIComponent(historyEmployee.employee_id)}?startDate=${range.startDate}&endDate=${range.endDate}`,
      )
      .then(({ data }) => {
        if (!cancelled) setHistoryRecords(Array.isArray(data.data) ? data.data : []);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setHistoryError(requestError.response?.data?.message || "Could not load attendance history.");
          setHistoryRecords([]);
        }
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [historyCustomDate, historyEmployee, historyFilter]);

  const roleOptions = useMemo(() => {
    const unique = new Set(summaryRows.map((row) => String(row.employee_role || "").toLowerCase()).filter(Boolean));
    return [
      { value: "all", label: "All roles" },
      ...[...unique].sort().map((role) => ({ value: role, label: formatRoleLabel(role) })),
    ];
  }, [summaryRows]);

  const filteredRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return summaryRows.filter((row) => {
      const matchesRole = roleFilter === "all" || String(row.employee_role || "").toLowerCase() === roleFilter;
      const matchesStatus = statusFilter === "all" || String(row.today_status || "Pending") === statusFilter;
      const matchesQuery = !normalized || [
        row.employee_name,
        row.employee_code,
        row.employee_role,
        row.designation,
      ].some((value) => String(value || "").toLowerCase().includes(normalized));
      return matchesRole && matchesStatus && matchesQuery;
    });
  }, [query, roleFilter, statusFilter, summaryRows]);

  const kpis = useMemo(() => {
    const total = summaryRows.length;
    const present = summaryRows.filter((row) => ["Present", "Half Day"].includes(row.today_status) || row.present_days > 0).length;
    const absent = summaryRows.filter((row) => row.today_status === "Absent").length;
    const late = summaryRows.filter((row) => row.late_days > 0 || hasMetricValue(row.late_entry)).length;
    return { total, present, absent, late };
  }, [summaryRows]);

  const lineChartData = useMemo(
    () => ({
      labels: trendData.length ? trendData.map((d) => d.name) : ["No data"],
      datasets: [
        {
          label: "Present Staff",
          data: trendData.length ? trendData.map((d) => d.count) : [0],
          borderColor: "#00877F",
          backgroundColor: "rgba(0, 169, 157, 0.14)",
          tension: 0.35,
          fill: true,
          pointBackgroundColor: "#082B59",
          pointBorderColor: "#FFFFFF",
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
        },
      ],
    }),
    [trendData],
  );

  const doughnutData = useMemo(
    () => ({
      labels: departmentData.length ? departmentData.map((d) => d.name) : ["No staff"],
      datasets: [
        {
          data: departmentData.length ? departmentData.map((d) => d.value) : [1],
          backgroundColor: departmentData.length ? departmentData.map((d) => d.color) : ["#DCE9EF"],
          borderWidth: 2,
          borderColor: "#ffffff",
        },
      ],
    }),
    [departmentData],
  );

  const openMarkModal = (employee = null) => {
    setForm({
      employee_id: employee?.employee_id || "",
      date: activeRange.startDate || todayStr,
      check_in_time: employee?.check_in_time || "",
      check_out_time: employee?.check_out_time || "",
      break_start_time: employee?.break_start_time || "",
      break_end_time: employee?.break_end_time || "",
      attendance_status: employee?.today_status && ATTENDANCE_STATUSES.includes(employee.today_status) ? employee.today_status : "Present",
      location: employee?.location || "",
      notes: "",
    });
    setFormError("");
    setIsMarkOpen(true);
  };

  const openHistoryModal = (employee) => {
    setHistoryFilter("This Month");
    setHistoryEmployee(employee);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!form.employee_id) {
      setFormError("Please select an employee.");
      return;
    }
    setIsSaving(true);
    setFormError("");
    try {
      const { data } = await api.post("/attendance", form);
      setIsMarkOpen(false);
      toast.success(data.message || "Attendance saved.");
      await loadSummary();
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not save attendance.";
      setFormError(message);
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const historyDateRange = useMemo(
    () => computeRange(historyFilter, historyCustomDate),
    [historyCustomDate, historyFilter],
  );

  const historyCalendarRows = useMemo(() => {
    const recordMap = new Map();
    historyRecords.forEach((record) => {
      const key = String(record.attendance_date || "").slice(0, 10);
      if (key) recordMap.set(key, record);
    });
    const todayStart = new Date(`${todayStr}T00:00:00`);
    return generateDatesInRange(historyDateRange.startDate, historyDateRange.endDate).map((dateStr) => {
      const dateObj = new Date(`${dateStr}T00:00:00`);
      const dayLabel = dateObj.toLocaleDateString("en-IN", { weekday: "short" });
      const record = recordMap.get(dateStr) || null;
      const isFuture = dateObj > todayStart;
      return {
        dateStr,
        displayDate: `${dateStr} (${dayLabel})`,
        record,
        status: record?.attendance_status || (isFuture ? "Upcoming" : "Absent"),
      };
    });
  }, [historyDateRange.endDate, historyDateRange.startDate, historyRecords, todayStr]);

  const historySummary = useMemo(() => {
    const present = historyCalendarRows.filter((row) => row.status === "Present").length;
    const halfDay = historyCalendarRows.filter((row) => row.status === "Half Day").length;
    const absent = historyCalendarRows.filter((row) => row.status === "Absent").length;
    const late = historyCalendarRows.filter((row) => hasMetricValue(row.record?.late_entry)).length;
    const totalMinutes = historyRecords.reduce((sum, item) => sum + parseHoursToMinutes(item.working_hours), 0);
    return { present, halfDay, absent, late, totalHours: formatDuration(totalMinutes) };
  }, [historyCalendarRows, historyRecords]);

  const hasFilters = Boolean(query.trim()) || roleFilter !== "all" || statusFilter !== "all" || dateFilter !== "Today";
  const clearFilters = () => {
    setQuery("");
    setRoleFilter("all");
    setStatusFilter("all");
    setDateFilter("Today");
    setCustomDate(todayStr);
    setCurrentPage(1);
  };

  const rangeLabel = activeRange.startDate === activeRange.endDate
    ? formatDisplayDate(activeRange.startDate)
    : `${formatDisplayDate(activeRange.startDate)} – ${formatDisplayDate(activeRange.endDate)}`;

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredRows.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredRows.length);

  return (
    <main className="space-y-5 pb-6">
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
              <CalendarCheck size={23} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Admin · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                Attendance Management
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                Track daily staff attendance, check-in trends, late entries, and employee history from one place.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <span
              className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur"
              title={
                hospitalLocation?.geofenceConfigured
                  ? `GPS geofence enabled with ${hospitalLocation.allowedRadiusMeters}m radius`
                  : "Set GPS in Settings → Location to enable geofence verification"
              }
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  hospitalLocation?.geofenceConfigured
                    ? "superadmin-dashboard-accent-bg animate-pulse"
                    : "bg-amber-300"
                }`}
              />
              {hospitalLocation?.geofenceConfigured
                ? `Geofence ${hospitalLocation.allowedRadiusMeters}m`
                : "Geofence not set"}
            </span>
            <button
              type="button"
              onClick={() => openMarkModal(null)}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
            >
              <Plus size={17} aria-hidden="true" /> Mark Attendance
            </button>
          </div>
        </div>
      </section>

      {/* Summary Stat Cards */}
      <section aria-label="Attendance summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Staff"
          value={kpis.total}
          note="All hospital staff"
          icon={Users}
          theme="teal"
        />
        <StatCard
          label="Late Entries"
          value={kpis.late}
          note="After 09:30 AM"
          icon={Clock3}
          theme="amber"
        />
        <StatCard
          label="Present"
          value={kpis.present}
          note={rangeLabel}
          icon={CheckCircle2}
          theme="emerald"
        />
        <StatCard
          label="Absent"
          value={kpis.absent}
          note="Unmarked or absent"
          icon={ShieldAlert}
          theme="rose"
        />
      </section>

      {/* Search & Filters Bar */}
      <section aria-label="Attendance search and filters" className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search staff attendance</span>
            <Search className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setCurrentPage(1);
              }}
              className={`superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 text-sm outline-none transition ${query ? "pr-9" : "pr-3.5"}`}
              placeholder="Search by staff name, code, role, or designation..."
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  setCurrentPage(1);
                }}
                className="superadmin-icon-muted hover:text-[var(--color-heading)] absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </label>

          <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
            <span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-1 text-[11px] font-bold uppercase tracking-wide">
              <SlidersHorizontal size={14} aria-hidden="true" /> Filters
            </span>

            <div className="relative">
              <CustomSelect
                value={dateFilter}
                onChange={(event) => {
                  setDateFilter(event.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by date range"
                className="superadmin-profile-input min-h-10 min-w-[140px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
              >
                {DATE_FILTERS.map((filter) => (
                  <option key={filter} value={filter}>{filter}</option>
                ))}
              </CustomSelect>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
              />
            </div>

            {dateFilter === "Custom Date" && (
              <input
                aria-label="Custom date"
                type="date"
                value={customDate}
                onChange={(event) => {
                  setCustomDate(event.target.value);
                  setCurrentPage(1);
                }}
                className="superadmin-profile-input min-h-10 rounded-xl border px-3 text-xs font-semibold outline-none transition"
              />
            )}

            <div className="relative">
              <CustomSelect
                value={roleFilter}
                onChange={(event) => {
                  setRoleFilter(event.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by role"
                className="superadmin-profile-input min-h-10 min-w-[135px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
              >
                {roleOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </CustomSelect>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
              />
            </div>

            <div className="relative">
              <CustomSelect
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by attendance status"
                className="superadmin-profile-input min-h-10 min-w-[135px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
              >
                <option value="all">All statuses</option>
                {[...ATTENDANCE_STATUSES, "Pending"].map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </CustomSelect>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
              />
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Reset
              </button>
            )}

            <div className="superadmin-shop-view-shell ml-auto inline-flex rounded-xl border p-1">
              <button
                type="button"
                title="Table view"
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition ${
                  viewMode === "table"
                    ? "superadmin-shop-view-active"
                    : "superadmin-text-subtle hover:text-[var(--color-primary)]"
                }`}
              >
                <List size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                title="Grid view"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition ${
                  viewMode === "grid"
                    ? "superadmin-shop-view-active"
                    : "superadmin-text-subtle hover:text-[var(--color-primary)]"
                }`}
              >
                <LayoutGrid size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Staff Attendance Summary Table / Grid */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        {isLoading ? (
          <div className="space-y-3 p-5" aria-label="Loading attendance" role="status">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="flex flex-col items-center gap-3 p-10 text-center">
            <span className="superadmin-profile-error-icon flex h-12 w-12 items-center justify-center rounded-2xl">
              <ShieldAlert size={22} aria-hidden="true" />
            </span>
            <p className="superadmin-profile-error-text max-w-md text-sm font-semibold">{error}</p>
            <button
              type="button"
              onClick={loadSummary}
              className="superadmin-profile-primary-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition"
            >
              Try again
            </button>
          </div>
        ) : !filteredRows.length ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
              <Users size={25} aria-hidden="true" />
            </span>
            <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
              {hasFilters ? "No attendance records match these filters" : "No employees found"}
            </h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
              {hasFilters
                ? "Try changing your search term, date range, role, or status filter."
                : "No employees found under your hospital account yet."}
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="superadmin-action-pill mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Clear filters
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openMarkModal(null)}
                className="superadmin-dashboard-accent-button mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <Plus size={15} aria-hidden="true" /> Mark Attendance
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {pageRows.map((row) => {
              const isLate = hasMetricValue(row.late_entry);
              const isOvertime = hasMetricValue(row.overtime);
              return (
                <article
                  key={row.employee_id}
                  className="superadmin-shop-grid-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="superadmin-metric-forest flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-black tracking-wide">
                          {getInitials(row.employee_name)}
                        </span>
                        <div className="min-w-0">
                          <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black tracking-wide">
                            {row.employee_code || "—"}
                          </span>
                          <h3 className="superadmin-heading mt-1 truncate font-bold">{row.employee_name}</h3>
                          <p className="superadmin-text-muted truncate text-xs">
                            {row.designation || formatRoleLabel(row.employee_role)}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={row.today_status} />
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Check In</dt>
                        <dd className="mt-1 font-bold text-[#00877F]">{row.check_in_time || "—"}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Check Out</dt>
                        <dd className="superadmin-heading mt-1 font-bold">{row.check_out_time || "—"}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Break</dt>
                        <dd className="superadmin-text-body mt-1 truncate font-semibold">
                          {row.break_start_time ? `${row.break_start_time} – ${row.break_end_time || "Active"}` : "—"}
                        </dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Hours</dt>
                        <dd className="superadmin-heading mt-1 font-extrabold tabular-nums">{row.working_hours || "0h 0m"}</dd>
                      </div>
                    </dl>

                    {(isLate || isOvertime) && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {isLate && (
                          <span className="superadmin-badge-warning inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold">
                            Late {row.late_entry}
                          </span>
                        )}
                        {isOvertime && (
                          <span className="superadmin-badge-success inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold">
                            OT {row.overtime}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="superadmin-divider mt-4 flex items-center justify-between gap-2 border-t pt-3">
                    <button
                      type="button"
                      onClick={() => openHistoryModal(row)}
                      className="superadmin-dashboard-link cursor-pointer text-[11px] font-bold hover:underline"
                    >
                      View full history
                    </button>
                    <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                      <button
                        type="button"
                        onClick={() => openHistoryModal(row)}
                        title="View history"
                        aria-label={`History for ${row.employee_name}`}
                        className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
                      >
                        <History size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openMarkModal(row)}
                        title="Mark or update attendance"
                        aria-label={`Mark attendance for ${row.employee_name}`}
                        className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-2 transition"
                      >
                        <Pencil size={15} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[960px] table-auto border-separate border-spacing-0 text-left text-sm">
              <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th className="whitespace-nowrap px-4 py-4">Staff ID</th>
                  <th className="px-4 py-4">Employee</th>
                  <th className="whitespace-nowrap px-4 py-4">Role</th>
                  <th className="whitespace-nowrap px-4 py-4">Check In</th>
                  <th className="whitespace-nowrap px-4 py-4">Break</th>
                  <th className="whitespace-nowrap px-4 py-4">Check Out</th>
                  <th className="whitespace-nowrap px-4 py-4">Hours</th>
                  <th className="whitespace-nowrap px-4 py-4">Late / OT</th>
                  <th className="whitespace-nowrap px-4 py-4">Status</th>
                  <th className="whitespace-nowrap px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => {
                  const isLate = hasMetricValue(row.late_entry);
                  const isOvertime = hasMetricValue(row.overtime);
                  return (
                    <tr key={row.employee_id} className="superadmin-table-row group/row transition-colors">
                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-1 font-mono text-[11px] font-black">
                          {row.employee_code || "—"}
                        </span>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-black tracking-wide">
                            {getInitials(row.employee_name)}
                          </span>
                          <div className="min-w-0">
                            <p className="superadmin-heading truncate font-extrabold uppercase tracking-tight">
                              {row.employee_name}
                            </p>
                            <p className="superadmin-text-muted mt-0.5 truncate text-xs">
                              {row.designation || "Staff member"}
                            </p>
                            <button
                              type="button"
                              onClick={() => openHistoryModal(row)}
                              className="superadmin-dashboard-link mt-1 inline-flex cursor-pointer items-center gap-1 text-[10px] font-bold hover:underline"
                            >
                              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)]" />
                              View full history
                            </button>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <span className="superadmin-table-pill inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold">
                          {formatRoleLabel(row.employee_role)}
                        </span>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 text-xs font-bold text-[#00877F] tabular-nums group-last/row:border-b-0">
                        {row.check_in_time || "—"}
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 text-xs font-medium superadmin-text-muted tabular-nums group-last/row:border-b-0">
                        {row.break_start_time ? `${row.break_start_time} – ${row.break_end_time || "Active"}` : "—"}
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 text-xs font-bold superadmin-heading tabular-nums group-last/row:border-b-0">
                        {row.check_out_time || "—"}
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 text-xs font-extrabold superadmin-heading tabular-nums group-last/row:border-b-0">
                        {row.working_hours || "0h 0m"}
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        {isLate || isOvertime ? (
                          <div className="flex flex-wrap gap-1">
                            {isLate && (
                              <span className="superadmin-badge-warning inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold">
                                Late {row.late_entry}
                              </span>
                            )}
                            {isOvertime && (
                              <span className="superadmin-badge-success inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold">
                                OT {row.overtime}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="superadmin-text-subtle text-xs">—</span>
                        )}
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <StatusBadge status={row.today_status} />
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                          <button
                            type="button"
                            title="View full history"
                            aria-label={`History for ${row.employee_name}`}
                            onClick={() => openHistoryModal(row)}
                            className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
                          >
                            <History size={16} />
                          </button>
                          <button
                            type="button"
                            title="Mark or update attendance"
                            aria-label={`Mark attendance for ${row.employee_name}`}
                            onClick={() => openMarkModal(row)}
                            className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-2 transition"
                          >
                            <Pencil size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <footer className="superadmin-table-toolbar flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="superadmin-text-muted text-xs">
            Showing <span className="superadmin-heading font-bold">{firstRecord}–{lastRecord}</span> of{" "}
            <span className="superadmin-heading font-bold">{filteredRows.length.toLocaleString("en-IN")}</span>{" "}
            {filteredRows.length === 1 ? "staff member" : "staff"}
            {hasFilters && summaryRows.length !== filteredRows.length && (
              <span> (filtered from {summaryRows.length.toLocaleString("en-IN")})</span>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative mr-1">
              <CustomSelect
                aria-label="Rows per page"
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setCurrentPage(1);
                }}
                className="superadmin-profile-input h-9 cursor-pointer appearance-none rounded-lg border pl-2.5 pr-7 text-xs font-semibold outline-none transition"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>{size} / page</option>
                ))}
              </CustomSelect>
              <ChevronDown
                size={13}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
              />
            </div>
            <span className="superadmin-text-muted mr-1 text-xs font-semibold">
              Page {safePage} of {pageCount}
            </span>
            <button
              type="button"
              aria-label="Previous page"
              disabled={safePage <= 1 || isLoading}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={safePage >= pageCount || isLoading}
              onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
      </section>

      {/* Analytics & Recent Activity */}
      <section aria-label="Attendance analytics" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <article className="superadmin-dashboard-section rounded-2xl border p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="superadmin-panel-bar h-7 w-1 rounded-full" />
              <div>
                <h3 className="superadmin-heading text-sm font-extrabold">Attendance Trend</h3>
                <p className="superadmin-text-muted text-[11px]">Present staff across selected dates</p>
              </div>
            </div>
            <span className="superadmin-dashboard-badge-primary inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold">
              <CalendarDays size={11} aria-hidden="true" />
              {dateFilter}
            </span>
          </div>
          <div className="superadmin-chart-frame mt-4 h-52 rounded-xl border p-3">
            <Line
              data={lineChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  x: { grid: { display: false }, ticks: { color: "#718096", font: { size: 10 } } },
                  y: { beginAtZero: true, ticks: { stepSize: 1, color: "#718096", font: { size: 10 } } },
                },
              }}
            />
          </div>
        </article>

        <article className="superadmin-dashboard-section rounded-2xl border p-5">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="superadmin-panel-bar h-7 w-1 rounded-full" />
            <div>
              <h3 className="superadmin-heading text-sm font-extrabold">Role Breakdown</h3>
              <p className="superadmin-text-muted text-[11px]">Staff presence by department role</p>
            </div>
          </div>
          <div className="superadmin-chart-frame mt-4 h-52 rounded-xl border p-3">
            <Doughnut
              data={doughnutData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: "62%",
                plugins: {
                  legend: { position: "bottom", labels: { boxWidth: 10, color: "#26384A", font: { size: 11, weight: "600" } } },
                },
              }}
            />
          </div>
        </article>

        <article className="superadmin-dashboard-section rounded-2xl border p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="superadmin-panel-bar h-7 w-1 rounded-full" />
              <div>
                <h3 className="superadmin-heading text-sm font-extrabold">Recent Activity</h3>
                <p className="superadmin-text-muted text-[11px]">Latest check-ins & updates</p>
              </div>
            </div>
            <span className="superadmin-dashboard-badge-soft rounded-full border px-2.5 py-0.5 text-[10px] font-bold">
              {recentActivity.length}
            </span>
          </div>
          <div className="mt-4 max-h-52 space-y-2.5 overflow-y-auto pr-0.5">
            {recentActivity.length ? recentActivity.map((item, index) => (
              <div
                className="superadmin-shop-info-card flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5"
                key={`${item.employee_name}-${index}`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="superadmin-table-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-[10px] font-black">
                    {getInitials(item.employee_name)}
                  </span>
                  <div className="min-w-0">
                    <p className="superadmin-heading truncate text-xs font-bold">{item.employee_name}</p>
                    <p className="superadmin-text-muted truncate text-[10px]">
                      {formatRoleLabel(item.employee_role)}{item.check_in_time ? ` · In ${item.check_in_time}` : ""}
                    </p>
                  </div>
                </div>
                <StatusBadge status={item.status} />
              </div>
            )) : (
              <div className="superadmin-shop-info-card flex h-52 flex-col items-center justify-center rounded-xl border px-4 text-center">
                <Clock3 className="superadmin-icon-muted mb-2 h-6 w-6 opacity-60" aria-hidden="true" />
                <p className="superadmin-text-muted text-xs font-medium">No recent activity for this period.</p>
              </div>
            )}
          </div>
        </article>
      </section>

      {/* Mark / Edit Attendance Modal */}
      {isMarkOpen && (
        <Modal
          className="max-w-xl"
          disabled={isSaving}
          icon={Clock3}
          kicker="Admin Attendance"
          title="Mark / Update Attendance"
          subtitle="Select an employee and date — existing records auto-prefill."
          onClose={() => {
            if (!isSaving) setIsMarkOpen(false);
          }}
          footer={(
            <>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsMarkOpen(false)}
                className="cursor-pointer rounded-xl border border-[var(--color-border)] bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="admin-mark-attendance-form"
                disabled={isSaving}
                className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold transition disabled:cursor-wait disabled:opacity-60"
              >
                {isSaving && <LoaderCircle size={15} className="animate-spin" />}
                {isSaving ? "Saving…" : "Save Attendance"}
              </button>
            </>
          )}
        >
          <form className="space-y-4" id="admin-mark-attendance-form" onSubmit={handleSave}>
            {formError && (
              <p className="superadmin-badge-danger rounded-xl border px-3.5 py-2.5 text-xs font-semibold" role="alert">
                {formError}
              </p>
            )}

            <label className="superadmin-profile-label block text-xs font-bold">
              Employee<span className="ml-1 text-[var(--color-primary-dark)]">*</span>
              <span className="relative mt-1.5 block">
                <CustomSelect
                  className="superadmin-profile-input min-h-11 w-full cursor-pointer appearance-none rounded-xl border pl-3.5 pr-9 text-sm font-medium outline-none transition"
                  onChange={(event) => setForm((current) => ({ ...current, employee_id: event.target.value }))}
                  required
                  value={form.employee_id}
                >
                  <option value="">Select employee</option>
                  {summaryRows.map((emp) => (
                    <option key={emp.employee_id} value={emp.employee_id}>
                      {emp.employee_name} ({formatRoleLabel(emp.employee_role)})
                    </option>
                  ))}
                </CustomSelect>
                <ChevronDown
                  size={15}
                  aria-hidden="true"
                  className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                />
              </span>
            </label>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <label className="superadmin-profile-label block text-xs font-bold">
                Date<span className="ml-1 text-[var(--color-primary-dark)]">*</span>
                <input
                  className="superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3 text-sm font-medium outline-none transition"
                  onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))}
                  required
                  type="date"
                  value={form.date}
                />
              </label>

              <label className="superadmin-profile-label block text-xs font-bold">
                Status
                <span className="relative mt-1.5 block">
                  <CustomSelect
                    className="superadmin-profile-input min-h-11 w-full cursor-pointer appearance-none rounded-xl border pl-3.5 pr-9 text-sm font-medium outline-none transition"
                    onChange={(event) => setForm((current) => ({ ...current, attendance_status: event.target.value }))}
                    value={form.attendance_status}
                  >
                    {ATTENDANCE_STATUSES.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </CustomSelect>
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                  />
                </span>
              </label>
            </div>

            <div className="superadmin-shop-info-card grid gap-3.5 rounded-2xl border p-4 sm:grid-cols-2">
              {[
                ["check_in_time", "Check In Time"],
                ["break_start_time", "Break Start"],
                ["break_end_time", "Break End"],
                ["check_out_time", "Check Out Time"],
              ].map(([field, label]) => (
                <label className="superadmin-profile-label block text-xs font-bold" key={field}>
                  <span className="flex items-center justify-between">
                    <span>{label}</span>
                    <button
                      className="superadmin-dashboard-link cursor-pointer text-[10px] font-extrabold uppercase tracking-wide hover:underline"
                      onClick={() => setForm((current) => ({ ...current, [field]: getCurrentTimeStr() }))}
                      type="button"
                    >
                      Now
                    </button>
                  </span>
                  <input
                    className="superadmin-profile-input mt-1.5 min-h-10 w-full rounded-xl border px-3 text-sm font-medium outline-none transition"
                    onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))}
                    type="time"
                    value={form[field]}
                  />
                </label>
              ))}
            </div>

            <label className="superadmin-profile-label block text-xs font-bold">
              Location
              <span className="relative mt-1.5 block">
                <MapPin
                  size={15}
                  aria-hidden="true"
                  className="superadmin-icon-muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
                />
                <input
                  className="superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm font-medium outline-none transition"
                  onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))}
                  placeholder="Optional location"
                  value={form.location}
                />
              </span>
            </label>

            <label className="superadmin-profile-label block text-xs font-bold">
              Notes
              <textarea
                className="superadmin-profile-input mt-1.5 min-h-20 w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition"
                onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                placeholder="Optional remarks"
                value={form.notes}
              />
            </label>
          </form>
        </Modal>
      )}

      {/* Employee Full History Modal */}
      {historyEmployee && (
        <Modal
          className="h-[85vh] max-w-5xl"
          icon={History}
          kicker="Full Attendance History"
          title={historyEmployee.employee_name}
          subtitle={`${formatRoleLabel(historyEmployee.employee_role)} · ${historyEmployee.employee_code || "Staff"} · ${formatDisplayDate(historyDateRange.startDate)} to ${formatDisplayDate(historyDateRange.endDate)}`}
          onClose={() => setHistoryEmployee(null)}
          footer={(
            <button
              type="button"
              onClick={() => setHistoryEmployee(null)}
              className="superadmin-action-pill cursor-pointer rounded-xl border px-5 py-2.5 text-xs font-bold transition"
            >
              Close
            </button>
          )}
        >
          <div className="flex min-h-full flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {HISTORY_FILTERS.map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setHistoryFilter(filter)}
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      historyFilter === filter
                        ? "superadmin-shop-view-active border-transparent"
                        : "superadmin-action-pill"
                    }`}
                  >
                    {filter}
                  </button>
                ))}
                {historyFilter === "Custom Date" && (
                  <input
                    aria-label="History custom date"
                    type="date"
                    value={historyCustomDate}
                    onChange={(event) => setHistoryCustomDate(event.target.value)}
                    className="superadmin-profile-input h-9 rounded-xl border px-3 text-xs font-semibold outline-none transition"
                  />
                )}
              </div>

              <div className="superadmin-text-muted flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--color-success)]" />
                  Present
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--color-warning)]" />
                  Half Day
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--color-danger)]" />
                  Absent
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-slate-400" />
                  Upcoming
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="superadmin-stat-card-emerald rounded-xl border p-3 text-center">
                <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Present</p>
                <p className="mt-1 text-xl font-black text-[#0F7A4F] tabular-nums">{historySummary.present}</p>
              </div>
              <div className="superadmin-stat-card-amber rounded-xl border p-3 text-center">
                <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Half Day</p>
                <p className="mt-1 text-xl font-black text-[#92400E] tabular-nums">{historySummary.halfDay}</p>
              </div>
              <div className="superadmin-stat-card-rose rounded-xl border p-3 text-center">
                <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Absent</p>
                <p className="mt-1 text-xl font-black text-[#BE123C] tabular-nums">{historySummary.absent}</p>
              </div>
              <div className="superadmin-shop-info-card rounded-xl border p-3 text-center">
                <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Late</p>
                <p className="mt-1 text-xl font-black text-[var(--color-accent-dark)] tabular-nums">{historySummary.late}</p>
              </div>
              <div className="superadmin-stat-card-purple col-span-2 rounded-xl border p-3 text-center sm:col-span-1">
                <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Total Hrs</p>
                <p className="superadmin-heading mt-1 text-xl font-black tabular-nums">{historySummary.totalHours}</p>
              </div>
            </div>

            {historyError && (
              <p className="superadmin-badge-danger rounded-xl border px-3.5 py-2.5 text-xs font-semibold" role="alert">
                {historyError}
              </p>
            )}

            {historyLoading ? (
              <div className="flex flex-1 flex-col justify-center gap-2.5 py-4" aria-label="Loading history" role="status">
                {[1, 2, 3, 4].map((item) => (
                  <div key={item} className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="superadmin-table-wrapper overflow-hidden rounded-2xl border">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[920px] border-separate border-spacing-0 text-left text-sm">
                    <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                      <tr>
                        {["Date", "Check In", "Check Out", "Break", "Working Hours", "Late Entry", "Early Exit", "Overtime", "Status"].map((col) => (
                          <th className="whitespace-nowrap px-4 py-3.5" key={col}>
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {historyCalendarRows.map(({ dateStr, displayDate, record, status }) => (
                        <tr className="superadmin-table-row transition-colors" key={dateStr}>
                          <td className="superadmin-heading whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3 font-mono text-xs font-bold">
                            {displayDate}
                          </td>
                          <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3 text-xs font-bold text-[#00877F] tabular-nums">
                            {record?.check_in_time || "—"}
                          </td>
                          <td className="superadmin-heading whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3 text-xs font-bold tabular-nums">
                            {record?.check_out_time || "—"}
                          </td>
                          <td className="superadmin-text-muted whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3 text-xs tabular-nums">
                            {record?.break_start_time ? `${record.break_start_time} – ${record.break_end_time || "Active"}` : "—"}
                          </td>
                          <td className="superadmin-heading whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3 text-xs font-extrabold tabular-nums">
                            {record?.working_hours || "—"}
                          </td>
                          <td className="superadmin-text-body whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3 text-xs">
                            {record?.late_entry || "—"}
                          </td>
                          <td className="superadmin-text-body whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3 text-xs">
                            {record?.early_exit || "—"}
                          </td>
                          <td className="superadmin-text-body whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3 text-xs">
                            {record?.overtime || "—"}
                          </td>
                          <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3">
                            <StatusBadge status={status} />
                          </td>
                        </tr>
                      ))}
                      {!historyCalendarRows.length && (
                        <tr>
                          <td className="superadmin-text-muted px-4 py-10 text-center text-xs" colSpan={9}>
                            {historyError ? "Attendance history is unavailable." : "No records found for this date range."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </main>
  );
}
