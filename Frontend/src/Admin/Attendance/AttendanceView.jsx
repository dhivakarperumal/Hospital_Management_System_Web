import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Loader2,
  MapPin,
  Timer,
  UserX,
} from "lucide-react";
import api from "../../api";
import {
  CustomFilterSelect,
  GlassMetric,
} from "../../Pharmacist/Medicine/CatalogueUI";

const FILTER_OPTIONS = [
  "Today",
  "Yesterday",
  "This Week",
  "Last Week",
  "This Month",
  "Last Month",
  "Custom Date",
];

const glassCardStyle = {
  boxShadow:
    "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
};

function formatDateLocal(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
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

function parseHoursToMinutes(hoursStr) {
  const match = String(hoursStr || "").match(/(\d+)h\s*(\d+)m/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

function formatDuration(totalMinutes) {
  const safe = Math.max(0, Math.round(totalMinutes));
  return `${Math.floor(safe / 60)}h ${safe % 60}m`;
}

function formatRoleLabel(role) {
  return String(role || "Staff")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function StatusBadge({ status }) {
  const normalized = String(status || "Absent");
  const styles =
    normalized === "Present"
      ? "bg-[#e0f7ee] text-[#0f7a4f]"
      : normalized === "Half Day" || normalized === "On Leave"
        ? "bg-[#e3f5fc] text-[#087EBD]"
        : normalized === "Upcoming"
          ? "bg-slate-100 text-slate-500"
          : "bg-[#eaf1fa] text-[#082B59]";
  const dot =
    normalized === "Present"
      ? "bg-[#00A99D]"
      : normalized === "Half Day" || normalized === "On Leave"
        ? "bg-[#087EBD]"
        : normalized === "Upcoming"
          ? "bg-slate-400"
          : "bg-[#082B59]";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold ${styles}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {normalized}
    </span>
  );
}

export default function AttendanceView() {
  const { id } = useParams();
  const [dateFilter, setDateFilter] = useState("This Month");
  const [customDate, setCustomDate] = useState(() => formatDateLocal(new Date()));
  const [employee, setEmployee] = useState(null);
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const range = useMemo(() => computeRange(dateFilter, customDate), [customDate, dateFilter]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    Promise.all([
      api.get(`/employees/${encodeURIComponent(id)}`).catch(() => ({ data: {} })),
      api.get(`/attendance/${encodeURIComponent(id)}?startDate=${range.startDate}&endDate=${range.endDate}`),
    ])
      .then(([empRes, attRes]) => {
        if (cancelled) return;
        const attEmp = attRes?.data?.employee;
        const fullEmp = empRes?.data?.employee;
        setEmployee(
          fullEmp
            ? {
                name: `${fullEmp.first_name || ""} ${fullEmp.last_name || ""}`.trim(),
                code: fullEmp.employee_code || "",
                role: fullEmp.role || fullEmp.login_role || "",
              }
            : attEmp
              ? {
                  name: attEmp.employee_name || "",
                  code: attEmp.employee_code || "",
                  role: attEmp.employee_role || "",
                }
              : null,
        );
        setAttendance(Array.isArray(attRes?.data?.data) ? attRes.data.data : []);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(requestError.response?.data?.message || "Could not load attendance details.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, range.endDate, range.startDate]);

  const calendarDays = useMemo(() => {
    const map = new Map();
    attendance.forEach((row) => {
      const key = String(row.attendance_date || "").slice(0, 10);
      if (key) map.set(key, row);
    });
    const todayStart = new Date(`${formatDateLocal(new Date())}T00:00:00`);
    const rows = [];
    const start = new Date(`${range.startDate}T00:00:00`);
    const end = new Date(`${range.endDate}T00:00:00`);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateStr = formatDateLocal(d);
      const record = map.get(dateStr) || null;
      const isFuture = d > todayStart;
      rows.push({
        dateStr,
        label: d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }),
        record,
        status: record?.attendance_status || (isFuture ? "Upcoming" : "Absent"),
      });
    }
    return rows.reverse();
  }, [attendance, range.endDate, range.startDate]);

  const metrics = useMemo(() => {
    const present = calendarDays.filter((item) => item.status === "Present").length;
    const absent = calendarDays.filter((item) => item.status === "Absent").length;
    const late = attendance.filter((item) => item.late_entry && item.late_entry !== "No").length;
    const totalMins = attendance.reduce((sum, item) => sum + parseHoursToMinutes(item.working_hours), 0);
    return { present, absent, late, totalHours: formatDuration(totalMins) };
  }, [attendance, calendarDays]);

  return (
    <div className="animate-in fade-in space-y-5">
      {/* Hero Header */}
      <section
        className="relative overflow-hidden rounded-[24px] border border-white/90 px-5 py-6 text-white ring-1 ring-[#00877F]/15 sm:px-7"
        style={{
          background: "linear-gradient(125deg, #082B59 0%, #0A5273 54%, #00877F 100%)",
          boxShadow: "0 18px 40px -22px rgba(8, 43, 89, 0.45), 0 8px 20px -12px rgba(0, 135, 127, 0.3)",
        }}
      >
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]">
              Full Attendance History
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight">
              {employee?.name || "Employee Attendance"}
            </h2>
            <p className="mt-1 text-xs text-white/80">
              {employee?.role ? `${formatRoleLabel(employee.role)} · ` : ""}
              {employee?.code ? `${employee.code} · ` : ""}
              {range.startDate === range.endDate ? range.startDate : `${range.startDate} to ${range.endDate}`}
            </p>
          </div>
          <Link
            className="inline-flex h-10 w-fit cursor-pointer items-center gap-2 rounded-full border border-white/30 bg-white/15 px-5 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/25"
            to="/admin/attendance"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Attendance
          </Link>
        </div>
      </section>

      {/* Filter Bar */}
      <section
        className="relative z-20 flex flex-wrap items-end justify-between gap-3 rounded-[20px] border border-white/90 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-5"
        style={{
          background: "linear-gradient(135deg, rgba(232,241,252,0.48) 0%, rgba(255,255,255,0.97) 50%, rgba(215,245,240,0.58) 100%)",
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -10px rgba(0, 135, 127, 0.18)",
        }}
      >
        <div className="flex flex-wrap items-end gap-3">
          <CustomFilterSelect
            icon={CalendarDays}
            label="Period"
            onChange={setDateFilter}
            options={FILTER_OPTIONS.map((option) => ({ value: option, label: option }))}
            value={dateFilter}
          />
          {dateFilter === "Custom Date" && (
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#082B59]">
              Date
              <input
                className="h-10 rounded-full border border-slate-200/90 bg-white px-4 text-xs font-semibold text-[#082B59] outline-none focus:border-[#00877F]"
                onChange={(event) => setCustomDate(event.target.value)}
                type="date"
                value={customDate}
              />
            </label>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#087EBD]/25 bg-[#e9f5fc] px-3.5 py-2 text-xs font-semibold text-[#082B59]">
          {attendance.length} recorded of {calendarDays.length} days
        </span>
      </section>

      {/* Metrics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric icon={CheckCircle2} label="Present Days" tone="teal" trend={dateFilter} value={metrics.present} />
        <GlassMetric direction={metrics.absent > 0 ? "down" : "up"} icon={UserX} label="Absent Days" tone="blue" trend="Unmarked past days" value={metrics.absent} />
        <GlassMetric direction={metrics.late > 0 ? "down" : "up"} icon={Clock3} label="Late Entries" tone="cyan" trend="After 09:30 AM" value={metrics.late} />
        <GlassMetric icon={Timer} label="Total Working Hours" tone="navyTeal" trend="Recorded duration" value={metrics.totalHours} />
      </section>

      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700" role="alert">
          {error}
        </p>
      )}

      {/* Detailed Day-by-Day Cards */}
      <section
        className="rounded-[20px] border border-white/90 bg-white/95 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
        style={glassCardStyle}
      >
        {loading ? (
          <div className="flex flex-col items-center gap-3 py-14 text-slate-500">
            <Loader2 className="h-7 w-7 animate-spin text-[#00877F]" />
            <p className="text-sm">Loading attendance details…</p>
          </div>
        ) : (
          <div className="space-y-3">
            {calendarDays.map(({ dateStr, label, record, status }) => (
              <article
                className="rounded-2xl border border-[#082B59]/10 bg-gradient-to-br from-white via-white to-[#f2f9fc]/70 p-4 transition hover:border-[#00877F]/30"
                key={dateStr}
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <p className="text-sm font-bold text-[#082B59]">{label}</p>
                      <StatusBadge status={status} />
                    </div>
                    {record?.location && (
                      <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#00877F]" />
                        <span className="truncate max-w-md">{record.location}</span>
                      </p>
                    )}
                    {record?.notes && (
                      <p className="mt-1 text-[11px] text-slate-600">Note: {record.notes}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4 lg:grid-cols-7 lg:gap-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Check In</p>
                      <p className="mt-0.5 font-semibold text-[#00877F]">{record?.check_in_time || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Check Out</p>
                      <p className="mt-0.5 font-semibold text-[#082B59]">{record?.check_out_time || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Break Start</p>
                      <p className="mt-0.5 font-medium text-slate-700">{record?.break_start_time || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Break End</p>
                      <p className="mt-0.5 font-medium text-slate-700">{record?.break_end_time || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Hours</p>
                      <p className="mt-0.5 font-bold text-[#082B59]">{record?.working_hours || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Late</p>
                      <p className="mt-0.5 font-semibold text-[#087EBD]">{record?.late_entry || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Overtime</p>
                      <p className="mt-0.5 font-semibold text-[#00877F]">{record?.overtime || "—"}</p>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
