import { useCallback, useEffect, useMemo, useState } from "react";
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
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Clock3,
  History,
  Plus,
  Search,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../api";
import FormModal from "../../Pharmacist/FormModal";
import {
  CustomFilterSelect,
  GlassMetric,
  PageSizePicker,
} from "../../Pharmacist/Medicine/CatalogueUI";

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

const glassCardStyle = {
  boxShadow:
    "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
};

function formatDateLocal(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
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
  const styles =
    normalized === "Present"
      ? "bg-[#e0f7ee] text-[#0f7a4f]"
      : normalized === "Half Day" || normalized === "On Leave"
        ? "bg-[#e3f5fc] text-[#087EBD]"
        : normalized === "Holiday"
          ? "bg-[#e6f0ff] text-[#082B59]"
          : "bg-[#eaf1fa] text-[#082B59]";
  const dot =
    normalized === "Present"
      ? "bg-[#00A99D]"
      : normalized === "Half Day" || normalized === "On Leave"
        ? "bg-[#087EBD]"
        : "bg-[#082B59]";

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold ${styles}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {normalized}
    </span>
  );
}

export default function AttendancePage() {
  const todayStr = formatDateLocal(new Date());

  const [dateFilter, setDateFilter] = useState("Today");
  const [customDate, setCustomDate] = useState(todayStr);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [summaryRows, setSummaryRows] = useState([]);
  const [trendData, setTrendData] = useState([]);
  const [departmentData, setDepartmentData] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [hospitalLocation, setHospitalLocation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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
      { value: "all", label: "All Roles" },
      ...[...unique].sort().map((role) => ({ value: role, label: formatRoleLabel(role) })),
    ];
  }, [summaryRows]);

  const filteredRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return summaryRows.filter((row) => {
      const matchesRole = roleFilter === "all" || String(row.employee_role || "").toLowerCase() === roleFilter;
      const matchesQuery = !normalized || [
        row.employee_name,
        row.employee_code,
        row.employee_role,
        row.designation,
      ].some((value) => String(value || "").toLowerCase().includes(normalized));
      return matchesRole && matchesQuery;
    });
  }, [query, roleFilter, summaryRows]);

  const kpis = useMemo(() => {
    const total = summaryRows.length;
    const present = summaryRows.filter((row) => ["Present", "Half Day"].includes(row.today_status) || row.present_days > 0).length;
    const absent = summaryRows.filter((row) => row.today_status === "Absent").length;
    const late = summaryRows.filter((row) => row.late_days > 0 || (row.late_entry && row.late_entry !== "No")).length;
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
          pointRadius: 4,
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
          backgroundColor: departmentData.length ? departmentData.map((d) => d.color) : ["#cbd5e1"],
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

  const handleSave = async (event) => {
    event.preventDefault();
    if (!form.employee_id) {
      setFormError("Please select an employee.");
      return;
    }
    setIsSaving(true);
    setFormError("");
    setNotice("");
    try {
      const { data } = await api.post("/attendance", form);
      setIsMarkOpen(false);
      setNotice(data.message || "Attendance saved.");
      await loadSummary();
    } catch (requestError) {
      setFormError(requestError.response?.data?.message || "Could not save attendance.");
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
    const late = historyCalendarRows.filter((row) => row.record?.late_entry && row.record.late_entry !== "No").length;
    const totalMinutes = historyRecords.reduce((sum, item) => sum + parseHoursToMinutes(item.working_hours), 0);
    return { present, halfDay, absent, late, totalHours: formatDuration(totalMinutes) };
  }, [historyCalendarRows, historyRecords]);

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredRows.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredRows.length);

  return (
    <div className="animate-in fade-in space-y-5">
      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric icon={Users} label="Total Staff" tone="blue" trend="Under your hospital" value={kpis.total} />
        <GlassMetric icon={UserCheck} label="Present" tone="teal" trend={`${activeRange.startDate}`} value={kpis.present} />
        <GlassMetric direction={kpis.absent > 0 ? "down" : "up"} icon={UserX} label="Absent" tone="cyan" trend="Unmarked or absent" value={kpis.absent} />
        <GlassMetric direction={kpis.late > 0 ? "down" : "up"} icon={Clock3} label="Late Entries" tone="navyTeal" trend="After 09:30 AM" value={kpis.late} />
      </section>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">
          <span>{error}</span>
          <button aria-label="Dismiss error" className="cursor-pointer" onClick={() => setError("")} type="button">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#00877F]/25 bg-[#e5f6f3] px-4 py-3 text-xs font-medium text-[#006660]" role="status">
          <span>{notice}</span>
          <button aria-label="Dismiss notice" className="cursor-pointer" onClick={() => setNotice("")} type="button">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Date Filters & Action Bar */}
      <section
        className="relative z-20 rounded-[20px] border border-white/90 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-5"
        style={{
          background: "linear-gradient(135deg, rgba(232,241,252,0.48) 0%, rgba(255,255,255,0.97) 50%, rgba(215,245,240,0.58) 100%)",
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -10px rgba(0, 135, 127, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {DATE_FILTERS.map((filter) => (
                <button
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    dateFilter === filter
                      ? "bg-[#082B59] text-white shadow-sm"
                      : "border border-slate-200/80 bg-white/90 text-slate-600 hover:border-[#00877F]/50 hover:text-[#082B59]"
                  }`}
                  key={filter}
                  onClick={() => {
                    setDateFilter(filter);
                    setCurrentPage(1);
                  }}
                  type="button"
                >
                  {filter}
                </button>
              ))}
              {dateFilter === "Custom Date" && (
                <input
                  aria-label="Custom date"
                  className="h-9 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#082B59] outline-none focus:border-[#00877F]"
                  onChange={(event) => setCustomDate(event.target.value)}
                  type="date"
                  value={customDate}
                />
              )}
            </div>

            <button
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
              onClick={() => openMarkModal(null)}
              type="button"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              Mark Attendance
            </button>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3.5">
              <label className="flex h-10 w-full min-w-[220px] items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/95 px-4 sm:w-72">
                <Search className="h-4 w-4 shrink-0 text-[#00877F]" />
                <input
                  aria-label="Search staff attendance"
                  className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search staff name, code, role..."
                  value={query}
                />
                {query && (
                  <button aria-label="Clear search" className="cursor-pointer text-slate-400" onClick={() => setQuery("")} type="button">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </label>

              <CustomFilterSelect
                icon={Users}
                label="Role"
                onChange={(nextValue) => {
                  setRoleFilter(nextValue);
                  setCurrentPage(1);
                }}
                options={roleOptions}
                value={roleFilter}
              />
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#087EBD]/20 bg-[#e9f5fc] px-3.5 py-2 text-[11px] font-semibold text-[#082B59]">
              <CalendarDays className="h-3.5 w-3.5 text-[#087EBD]" />
              {hospitalLocation?.geofenceConfigured
                ? `Geofence active (${hospitalLocation.allowedRadiusMeters}m)`
                : "Set GPS in Settings → Location for geofence"}
            </span>
          </div>
        </div>
      </section>

      {/* Charts & Recent Activity */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-[20px] border border-white/90 bg-white/95 p-5 ring-1 ring-[#00877F]/15" style={glassCardStyle}>
          <h3 className="text-sm font-bold text-[#082B59]">Attendance Trend</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">Present staff across selected dates</p>
          <div className="mt-4 h-48">
            <Line
              data={lineChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
              }}
            />
          </div>
        </div>

        <div className="rounded-[20px] border border-white/90 bg-white/95 p-5 ring-1 ring-[#00877F]/15" style={glassCardStyle}>
          <h3 className="text-sm font-bold text-[#082B59]">Role Breakdown</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">Staff presence by role</p>
          <div className="mt-4 h-48">
            <Doughnut
              data={doughnutData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } } },
              }}
            />
          </div>
        </div>

        <div className="rounded-[20px] border border-white/90 bg-white/95 p-5 ring-1 ring-[#00877F]/15" style={glassCardStyle}>
          <h3 className="text-sm font-bold text-[#082B59]">Recent Activity</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">Latest check-ins & updates</p>
          <div className="mt-4 space-y-2.5">
            {recentActivity.length ? recentActivity.map((item, index) => (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-[#f6fafd] px-3 py-2 text-xs" key={`${item.employee_name}-${index}`}>
                <div className="min-w-0">
                  <p className="truncate font-bold text-[#082B59]">{item.employee_name}</p>
                  <p className="truncate text-[10px] text-slate-500">
                    {formatRoleLabel(item.employee_role)}{item.check_in_time ? ` · In ${item.check_in_time}` : ""}
                  </p>
                </div>
                <StatusBadge status={item.status} />
              </div>
            )) : (
              <p className="py-10 text-center text-xs text-slate-400">No recent activity for this period.</p>
            )}
          </div>
        </div>
      </section>

      {/* Staff Attendance Summary Table */}
      <section className="rounded-[20px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15" style={glassCardStyle}>
        <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73]">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-[15px] font-bold text-[#082B59]">Staff Attendance Summary</h3>
              <p className="text-xs text-slate-500">{filteredRows.length} employees · {activeRange.startDate} to {activeRange.endDate}</p>
            </div>
          </div>
        </div>

        {isLoading ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading attendance…</p>
        ) : (
          <div className="px-4 pb-4 sm:px-5">
            <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] border-separate border-spacing-0 text-left">
                  <thead className="bg-[#082B59]">
                    <tr>
                      {[
                        { label: "Employee", sortable: true },
                        { label: "Role", sortable: false },
                        { label: "Check In", sortable: false },
                        { label: "Break", sortable: false },
                        { label: "Check Out", sortable: false },
                        { label: "Hours", sortable: false },
                        { label: "Late / OT", sortable: false },
                        { label: "Status", sortable: false },
                        { label: "Actions", sortable: false },
                      ].map(({ label, sortable }) => (
                        <th
                          className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.07em] text-white first:rounded-tl-2xl last:rounded-tr-2xl sm:px-5"
                          key={label}
                        >
                          <span className="inline-flex items-center gap-1">
                            {label}
                            {sortable && <ChevronsUpDown className="h-3 w-3 text-[#5FE3D4]" />}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((row) => (
                      <tr className="group transition hover:bg-[#f2f6fb]" key={row.employee_id}>
                        <td className="border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <p className="text-xs font-bold text-[#082B59]">{row.employee_name}</p>
                          <p className="font-mono text-[10px] text-[#00877F]">{row.employee_code || "—"}</p>
                          <button
                            className="mt-1 cursor-pointer text-[11px] font-semibold text-[#087EBD] transition hover:text-[#00877F] hover:underline"
                            onClick={() => {
                              setHistoryFilter("This Month");
                              setHistoryEmployee(row);
                            }}
                            type="button"
                          >
                            View full history
                          </button>
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-slate-700 group-last:border-b-0 sm:px-5">
                          {formatRoleLabel(row.employee_role)}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-[#00877F] group-last:border-b-0 sm:px-5">
                          {row.check_in_time || "—"}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600 group-last:border-b-0 sm:px-5">
                          {row.break_start_time ? `${row.break_start_time} – ${row.break_end_time || "Active"}` : "—"}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-[#082B59] group-last:border-b-0 sm:px-5">
                          {row.check_out_time || "—"}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-bold text-[#082B59] group-last:border-b-0 sm:px-5">
                          {row.working_hours || "0h 0m"}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-[11px] group-last:border-b-0 sm:px-5">
                          <div className="flex flex-wrap gap-1">
                            {row.late_entry && row.late_entry !== "No" && (
                              <span className="rounded-full bg-[#e3f5fc] px-2 py-0.5 font-semibold text-[#087EBD]">Late {row.late_entry}</span>
                            )}
                            {row.overtime && row.overtime !== "No" && (
                              <span className="rounded-full bg-[#e0f7ee] px-2 py-0.5 font-semibold text-[#0f7a4f]">OT {row.overtime}</span>
                            )}
                            {(!row.late_entry || row.late_entry === "No") && (!row.overtime || row.overtime === "No") && (
                              <span className="text-slate-400">—</span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <StatusBadge status={row.today_status} />
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <div className="flex items-center gap-1.5">
                            <button
                              aria-label={`History for ${row.employee_name}`}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-[#00877F] text-white transition hover:bg-white hover:text-[#00877F]"
                              onClick={() => {
                                setHistoryEmployee(row);
                                setHistoryFilter("This Month");
                              }}
                              title="View History"
                              type="button"
                            >
                              <History className="h-3.5 w-3.5" />
                            </button>
                            <button
                              aria-label={`Mark attendance for ${row.employee_name}`}
                              className="inline-flex h-8 cursor-pointer items-center rounded-full border border-[#00877F] bg-white px-3 text-[11px] font-semibold text-[#00877F] transition hover:bg-[#00877F] hover:text-white"
                              onClick={() => openMarkModal(row)}
                              type="button"
                            >
                              Mark
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!pageRows.length && (
                      <tr>
                        <td className="px-5 py-14 text-center text-sm text-slate-500" colSpan={9}>
                          No employees found under your hospital account.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="font-medium">
            Showing {firstRecord}–{lastRecord} of {filteredRows.length} staff
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label="Previous page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:opacity-40"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              type="button"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#00877F] to-[#00A99D] px-2.5 text-xs font-bold text-white">
              {safePage}
            </span>
            <span>of {pageCount}</span>
            <button
              aria-label="Next page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:opacity-40"
              disabled={safePage >= pageCount}
              onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
              type="button"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <PageSizePicker
              onChange={(nextSize) => {
                setPageSize(nextSize);
                setCurrentPage(1);
              }}
              value={pageSize}
            />
          </div>
        </div>
      </section>

      {/* Mark / Edit Attendance Modal */}
      {isMarkOpen && (
        <FormModal
          className="max-w-lg"
          footer={(
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                disabled={isSaving}
                onClick={() => setIsMarkOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="h-10 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-md transition hover:from-[#00736C] hover:to-[#009389] disabled:opacity-60"
                disabled={isSaving}
                form="admin-mark-attendance-form"
                type="submit"
              >
                {isSaving ? "Saving…" : "Save Attendance"}
              </button>
            </div>
          )}
          icon={Clock3}
          kicker="Admin Attendance"
          onClose={() => {
            if (!isSaving) setIsMarkOpen(false);
          }}
          subtitle="Select an employee and date — existing records auto-prefill."
          title="Mark / Update Attendance"
        >
          <form className="space-y-4 p-5 sm:p-6" id="admin-mark-attendance-form" onSubmit={handleSave}>
            {formError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
                {formError}
              </p>
            )}

            <label className="block text-xs font-semibold text-[#082B59]">
              Employee<span className="ml-1 text-[#00877F]">*</span>
              <span className="relative mt-1.5 block">
                <select
                  className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-9 text-sm outline-none focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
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
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#082B59]/70" />
              </span>
            </label>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#082B59]">
                Date<span className="ml-1 text-[#00877F]">*</span>
                <input
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#00877F]"
                  onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))}
                  required
                  type="date"
                  value={form.date}
                />
              </label>

              <label className="block text-xs font-semibold text-[#082B59]">
                Status
                <span className="relative mt-1.5 block">
                  <select
                    className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-9 text-sm outline-none focus:border-[#00877F]"
                    onChange={(event) => setForm((current) => ({ ...current, attendance_status: event.target.value }))}
                    value={form.attendance_status}
                  >
                    {ATTENDANCE_STATUSES.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#082B59]/70" />
                </span>
              </label>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {[
                ["check_in_time", "Check In Time"],
                ["check_out_time", "Check Out Time"],
                ["break_start_time", "Break Start"],
                ["break_end_time", "Break End"],
              ].map(([field, label]) => (
                <label className="block text-xs font-semibold text-[#082B59]" key={field}>
                  <span className="flex items-center justify-between">
                    <span>{label}</span>
                    <button
                      className="cursor-pointer text-[10px] font-bold text-[#00877F] hover:underline"
                      onClick={() => setForm((current) => ({ ...current, [field]: getCurrentTimeStr() }))}
                      type="button"
                    >
                      Now
                    </button>
                  </span>
                  <input
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#00877F]"
                    onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))}
                    type="time"
                    value={form[field]}
                  />
                </label>
              ))}
            </div>

            <label className="block text-xs font-semibold text-[#082B59]">
              Location
              <input
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm outline-none focus:border-[#00877F]"
                onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))}
                placeholder="Optional location"
                value={form.location}
              />
            </label>

            <label className="block text-xs font-semibold text-[#082B59]">
              Notes
              <textarea
                className="mt-1.5 min-h-20 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#00877F]"
                onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                placeholder="Optional remarks"
                value={form.notes}
              />
            </label>
          </form>
        </FormModal>
      )}

      {/* Employee Full History Modal */}
      {historyEmployee && (
        <FormModal
          className="max-w-5xl"
          footer={(
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[#00877F] bg-white px-4 text-xs font-semibold text-[#00877F] transition hover:bg-[#00877F] hover:text-white"
                onClick={() => setHistoryEmployee(null)}
                to={`/admin/attendance/view/${encodeURIComponent(historyEmployee.employee_id)}`}
              >
                <History className="h-3.5 w-3.5" />
                Open Full Page
              </Link>
              <button
                className="h-10 cursor-pointer rounded-full border border-[#082B59]/25 bg-white px-5 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
                onClick={() => setHistoryEmployee(null)}
                type="button"
              >
                Close
              </button>
            </div>
          )}
          icon={History}
          kicker="Full Attendance History"
          onClose={() => setHistoryEmployee(null)}
          subtitle={`${formatRoleLabel(historyEmployee.employee_role)} · ${historyEmployee.employee_code || "Staff"} · ${historyDateRange.startDate} to ${historyDateRange.endDate}`}
          title={historyEmployee.employee_name}
        >
          <div className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {HISTORY_FILTERS.map((filter) => (
                  <button
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                      historyFilter === filter
                        ? "bg-[#082B59] text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:text-[#082B59]"
                    }`}
                    key={filter}
                    onClick={() => setHistoryFilter(filter)}
                    type="button"
                  >
                    {filter}
                  </button>
                ))}
                {historyFilter === "Custom Date" && (
                  <input
                    className="h-8 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#082B59]"
                    onChange={(event) => setHistoryCustomDate(event.target.value)}
                    type="date"
                    value={historyCustomDate}
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#00A99D]" />
                  Present
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#087EBD]" />
                  Half Day / Leave
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#082B59]" />
                  Absent
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                  Upcoming
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-[#00877F]/15 bg-[#e5f6f3]/70 p-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Present</p>
                <p className="mt-1 text-lg font-extrabold text-[#007a73]">{historySummary.present}</p>
              </div>
              <div className="rounded-xl border border-[#087EBD]/15 bg-[#e3f5fc]/70 p-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Half Day</p>
                <p className="mt-1 text-lg font-extrabold text-[#087EBD]">{historySummary.halfDay}</p>
              </div>
              <div className="rounded-xl border border-[#082B59]/12 bg-[#eaf1fa]/80 p-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Absent</p>
                <p className="mt-1 text-lg font-extrabold text-[#082B59]">{historySummary.absent}</p>
              </div>
              <div className="rounded-xl border border-[#087EBD]/15 bg-white p-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Late</p>
                <p className="mt-1 text-lg font-extrabold text-[#087EBD]">{historySummary.late}</p>
              </div>
              <div className="col-span-2 rounded-xl border border-[#00877F]/15 bg-white p-3 text-center sm:col-span-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Hrs</p>
                <p className="mt-1 text-lg font-extrabold text-[#082B59]">{historySummary.totalHours}</p>
              </div>
            </div>

            {historyError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
                {historyError}
              </p>
            )}

            {historyLoading ? (
              <p className="py-10 text-center text-sm text-slate-500">Loading attendance history…</p>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[920px] border-separate border-spacing-0 text-left">
                    <thead className="bg-[#082B59]">
                      <tr>
                        {["Date", "Check In", "Check Out", "Break", "Working Hours", "Late Entry", "Early Exit", "Overtime", "Status"].map((col) => (
                          <th className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-3.5 py-3 text-[10px] font-bold uppercase tracking-wider text-white" key={col}>
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {historyCalendarRows.map(({ dateStr, displayDate, record, status }) => (
                        <tr className="transition hover:bg-[#f2f6fb]" key={dateStr}>
                          <td className="whitespace-nowrap border-b border-slate-100 px-3.5 py-2.5 font-mono text-xs font-bold text-[#082B59]">
                            {displayDate}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-3.5 py-2.5 text-xs font-semibold text-[#00877F]">
                            {record?.check_in_time || "—"}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-3.5 py-2.5 text-xs font-semibold text-[#082B59]">
                            {record?.check_out_time || "—"}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-3.5 py-2.5 text-xs text-slate-600">
                            {record?.break_start_time ? `${record.break_start_time} – ${record.break_end_time || "Active"}` : "—"}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-3.5 py-2.5 text-xs font-bold text-[#082B59]">
                            {record?.working_hours || "—"}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-3.5 py-2.5 text-xs text-slate-600">
                            {record?.late_entry || "—"}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-3.5 py-2.5 text-xs text-slate-600">
                            {record?.early_exit || "—"}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-3.5 py-2.5 text-xs text-slate-600">
                            {record?.overtime || "—"}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-3.5 py-2.5">
                            {status === "Upcoming" ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-500">
                                <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                                Upcoming
                              </span>
                            ) : (
                              <StatusBadge status={status} />
                            )}
                          </td>
                        </tr>
                      ))}
                      {!historyCalendarRows.length && (
                        <tr>
                          <td className="px-4 py-10 text-center text-xs text-slate-500" colSpan={9}>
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
        </FormModal>
      )}
    </div>
  );
}
