import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  Ban,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  CreditCard,
  Eye,
  LayoutGrid,
  List,
  LoaderCircle,
  Pencil,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Stethoscope,
  UserRound,
  X,
} from "lucide-react";
import CustomSelect from "../../Components/CustomSelect.jsx";
import api from "../../api.js";
import { formatCurrency } from "../../utils/currency.js";

const PAGE_SIZE = 10;
const STATUSES = [
  "Booked",
  "Confirmed",
  "Checked-In",
  "Waiting",
  "In Consultation",
  "Completed",
  "Cancelled",
  "No-Show",
  "Rescheduled",
];
const BOOKING_SOURCES = ["Reception", "Website", "Mobile App", "Phone Call", "Walk-in"];
const PAYMENT_STATUSES = ["Paid", "Pending", "Partial"];

const STATUS_BADGE_STYLES = {
  Booked: "border-sky-200 bg-sky-50 text-sky-700",
  Confirmed: "border-blue-200 bg-blue-50 text-blue-700",
  "Checked-In": "border-violet-200 bg-violet-50 text-violet-700",
  Waiting: "superadmin-badge-warning",
  "In Consultation": "border-indigo-200 bg-indigo-50 text-indigo-700",
  Completed: "superadmin-badge-success",
  Cancelled: "superadmin-badge-danger",
  "No-Show": "superadmin-badge-muted",
  Rescheduled: "superadmin-badge-orange",
};

const PAYMENT_BADGE_STYLES = {
  Paid: "superadmin-badge-success",
  Pending: "superadmin-badge-warning",
  Partial: "superadmin-badge-orange",
};

function dateLabel(value) {
  if (!value) return "—";
  const raw = value instanceof Date
    ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`
    : String(value).slice(0, 10);
  const date = new Date(`${raw}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? raw
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function timeLabel(value) {
  return String(value || "").slice(0, 5) || "—";
}

function getInitials(value) {
  return String(value || "PT")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "PT";
}

function formatDoctorName(name) {
  const clean = String(name || "").trim();
  if (!clean) return "No doctor assigned";
  return /^Dr\.?\s/i.test(clean) ? clean : `Dr. ${clean}`;
}

function StatusBadge({ value, styles = STATUS_BADGE_STYLES }) {
  const label = value || "—";
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        styles[label] || "superadmin-badge-muted"
      }`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {label}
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
    orange: {
      card: "border-[color-mix(in_srgb,var(--color-metric-orange)_26%,transparent)] bg-gradient-to-br from-[var(--color-surface)] to-[color-mix(in_srgb,var(--color-metric-orange)_9%,#FFFFFF)]",
      icon: "superadmin-metric-teal",
      note: "border-[color-mix(in_srgb,var(--color-metric-orange)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-metric-orange)_10%,transparent)] text-[#C2410C]",
      dot: "superadmin-metric-dot-teal",
      glow: "superadmin-metric-glow-teal",
      bar: "bg-[var(--color-metric-orange)]",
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

const DEFAULT_FILTERS = {
  department: "",
  doctor: "",
  date: "",
  status: "",
  paymentStatus: "",
  bookingSource: "",
};

const selectClass =
  "superadmin-profile-input min-h-10 cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition disabled:cursor-not-allowed disabled:opacity-60";

export default function AllAppointment({ basePath = "/admin/appointments" } = {}) {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [summary, setSummary] = useState({});
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [branch, setBranch] = useState(null);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [viewMode, setViewMode] = useState("table");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1, pageSize: PAGE_SIZE });
  const [loadedQuery, setLoadedQuery] = useState("");
  const [busyId, setBusyId] = useState("");
  const [details, setDetails] = useState(null);
  const [showReschedule, setShowReschedule] = useState(null);
  const [rescheduleConfirmation, setRescheduleConfirmation] = useState(false);
  const [scheduleModal, setScheduleModal] = useState(false);
  const [scheduleDoctors, setScheduleDoctors] = useState([]);
  const [scheduleDoctor, setScheduleDoctor] = useState("");
  const [weeklySchedule, setWeeklySchedule] = useState([]);
  const [savingSchedule, setSavingSchedule] = useState(false);

  const query = useMemo(
    () => ({ ...filters, search: searchText.trim(), page, pageSize: PAGE_SIZE }),
    [filters, searchText, page],
  );
  const queryKey = JSON.stringify(query);
  const loading = loadedQuery !== queryKey;

  const loadData = useCallback(async () => {
    try {
      const [list, dashboard] = await Promise.all([
        api.get("/appointments", { params: query }),
        api.get("/appointments/dashboard"),
      ]);
      setAppointments(list.data.appointments || []);
      setPagination(list.data.pagination || { total: 0, totalPages: 1, pageSize: PAGE_SIZE });
      setSummary(dashboard.data.summary || {});
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to load appointments.");
    } finally {
      setLoadedQuery(JSON.stringify(query));
    }
  }, [query]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadData(); }, searchText ? 220 : 0);
    return () => window.clearTimeout(timer);
  }, [loadData, searchText]);

  useEffect(() => {
    Promise.all([api.get("/departments"), api.get("/appointments/context")])
      .then(([deptResponse, contextResponse]) => {
        setDepartments(deptResponse.data.departments || []);
        setBranch(contextResponse.data.branch);
      })
      .catch((error) => toast.error(error.response?.data?.message || "Unable to load appointment filters."));
  }, []);

  useEffect(() => {
    let active = true;
    if (!filters.department) return () => { active = false; };
    api.get("/doctors/by-department", { params: { departmentId: filters.department } })
      .then(({ data }) => { if (active) setDoctors(data.doctors || []); })
      .catch((error) => { if (active) toast.error(error.response?.data?.message || "Unable to load doctors."); });
    return () => { active = false; };
  }, [filters.department]);

  useEffect(() => {
    if (!details && !scheduleModal && !rescheduleConfirmation) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (rescheduleConfirmation) {
        setRescheduleConfirmation(false);
      } else if (details) {
        setDetails(null);
      } else if (scheduleModal) {
        setScheduleModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [details, rescheduleConfirmation, scheduleModal]);

  function setFilter(key, value) {
    setPage(1);
    if (key === "department") setDoctors([]);
    setFilters((current) => ({
      ...current,
      [key]: value,
      ...(key === "department" ? { doctor: "" } : {}),
    }));
  }

  function clearFilters() {
    setSearchText("");
    setDoctors([]);
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  }

  async function changeStatus(appointment, status, notes = "") {
    if (busyId) return;
    if (status === "Cancelled" && !window.confirm(`Cancel ${appointment.appointment_code}? Its reserved time will be released.`)) return;
    if (status === "No-Show" && !window.confirm(`Mark ${appointment.appointment_code} as a no-show?`)) return;
    setBusyId(appointment.id);
    try {
      const { data } = await api.put(`/appointments/${appointment.id}/status`, { status, notes });
      toast.success(`Appointment marked ${status.toLowerCase()}.`);
      if (details?.id === appointment.id && data?.appointment) {
        setDetails(data.appointment);
      }
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to update appointment status.");
    } finally {
      setBusyId("");
    }
  }

  async function openDetails(appointment) {
    try {
      const { data } = await api.get(`/appointments/${appointment.id}`);
      setDetails(data.appointment);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to load appointment details.");
    }
  }

  function printReceipt(item) {
    const printWindow = window.open("", "_blank", "width=720,height=760");
    if (!printWindow) return toast.error("Allow pop-ups to print the appointment receipt.");
    const doc = printWindow.document;
    doc.title = `Appointment receipt ${item.appointment_code}`;
    const style = doc.createElement("style");
    style.textContent = "body{font:15px Arial,sans-serif;color:#14212b;margin:40px}h1{color:#087f78}h2{font-size:15px;margin-top:28px;border-bottom:1px solid #dbe4e8;padding-bottom:8px}.row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #eef2f4}.muted{color:#60717d;font-size:12px}";
    doc.head.appendChild(style);
    const heading = doc.createElement("h1");
    heading.textContent = "Appointment receipt";
    doc.body.appendChild(heading);
    const branchName = doc.createElement("p");
    branchName.textContent = item.branch_name || branch?.name || "Hospital";
    doc.body.appendChild(branchName);
    const addSection = (title, pairs) => {
      const headingNode = doc.createElement("h2");
      headingNode.textContent = title;
      doc.body.appendChild(headingNode);
      pairs.forEach(([label, value]) => {
        const row = doc.createElement("div");
        row.className = "row";
        const name = doc.createElement("span");
        name.className = "muted";
        name.textContent = label;
        const content = doc.createElement("strong");
        content.textContent = String(value || "—");
        row.append(name, content);
        doc.body.appendChild(row);
      });
    };
    addSection("Appointment", [["Appointment ID", item.appointment_code], ["Date", dateLabel(item.appointment_date)], ["Time", timeLabel(item.appointment_time)], ["Status", item.status]]);
    addSection("Patient & care team", [["Patient", item.patient_name], ["Patient mobile", item.patient_mobile], ["Department", item.department_id], ["Doctor", item.doctor_name]]);
    addSection("Payment", [["Consultation fee", formatCurrency(item.consultation_fee)], ["Total", formatCurrency(item.total_amount)], ["Payment status", item.payment_status]]);
    printWindow.focus();
    printWindow.print();
  }

  function openReschedule(appointment) {
    setShowReschedule(appointment);
    setRescheduleConfirmation(true);
  }

  async function openScheduleSettings() {
    try {
      const { data } = await api.get("/doctors/by-department");
      setScheduleDoctors(data.doctors || []);
      setScheduleDoctor("");
      setWeeklySchedule(
        ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((day, weekday) => ({
          day,
          weekday,
          enabled: weekday >= 1 && weekday <= 6,
          startsAt: "09:00",
          endsAt: "17:00",
          slotDuration: 30,
        })),
      );
      setScheduleModal(true);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to load doctors.");
    }
  }

  async function selectScheduleDoctor(doctorId) {
    setScheduleDoctor(doctorId);
    if (!doctorId) return;
    try {
      const { data } = await api.get("/appointments/schedules", { params: { doctorId } });
      if (data.schedules?.length) {
        const byDay = new Map(data.schedules.map((schedule) => [Number(schedule.weekday), schedule]));
        setWeeklySchedule((current) =>
          current.map((item) => {
            const schedule = byDay.get(item.weekday);
            return schedule
              ? {
                  ...item,
                  enabled: true,
                  startsAt: String(schedule.starts_at).slice(0, 5),
                  endsAt: String(schedule.ends_at).slice(0, 5),
                  slotDuration: Number(schedule.slot_duration),
                }
              : { ...item, enabled: false };
          }),
        );
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to load doctor availability.");
    }
  }

  async function saveScheduleSettings(event) {
    event.preventDefault();
    const schedules = weeklySchedule
      .filter((item) => item.enabled)
      .map(({ weekday, startsAt, endsAt, slotDuration }) => ({
        weekday,
        startsAt,
        endsAt,
        slotDuration: Number(slotDuration),
      }));
    setSavingSchedule(true);
    try {
      await api.put("/appointments/schedules", { doctorId: scheduleDoctor, schedules });
      toast.success("Doctor availability saved.");
      setScheduleModal(false);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to save doctor availability.");
    } finally {
      setSavingSchedule(false);
    }
  }

  function confirmReschedule() {
    if (!showReschedule) return;
    setRescheduleConfirmation(false);
    navigate(`${basePath}/${showReschedule.id}/edit`);
  }

  const renderStatusActionButtons = (item) => {
    if (["Completed", "Cancelled"].includes(item.status)) return null;
    const actionBtn = (label, status, Icon, tone = "superadmin-action-pill") => (
      <button
        key={label}
        type="button"
        disabled={busyId === item.id}
        onClick={() => changeStatus(item, status)}
        className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition disabled:cursor-wait disabled:opacity-50 ${tone}`}
      >
        <Icon size={13} aria-hidden="true" />
        {label}
      </button>
    );

    return (
      <div className="flex flex-wrap gap-2">
        {["Booked", "Rescheduled"].includes(item.status) && actionBtn("Confirm", "Confirmed", Check)}
        {["Booked", "Confirmed"].includes(item.status) && actionBtn("Check-in", "Checked-In", UserRound)}
        {["Booked", "Confirmed", "Checked-In"].includes(item.status) && actionBtn("Waiting", "Waiting", Clock3)}
        {["Checked-In", "Waiting"].includes(item.status) && actionBtn("In consult", "In Consultation", Stethoscope)}
        {["In Consultation", "Waiting", "Checked-In"].includes(item.status) && actionBtn("Complete", "Completed", CircleCheck, "superadmin-shop-btn-approve")}
        {["Booked", "Confirmed", "Rescheduled"].includes(item.status) && actionBtn("No-show", "No-Show", X)}
        <button
          type="button"
          onClick={() => openReschedule(item)}
          className="superadmin-dashboard-badge-primary inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition hover:brightness-95"
        >
          <RefreshCw size={13} aria-hidden="true" /> Reschedule
        </button>
        <button
          type="button"
          disabled={busyId === item.id}
          onClick={() => changeStatus(item, "Cancelled")}
          className="superadmin-shop-btn-reject inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition disabled:cursor-wait disabled:opacity-50"
        >
          <Ban size={13} aria-hidden="true" /> Cancel
        </button>
      </div>
    );
  };

  const extraFilterCount = [
    filters.doctor,
    filters.date,
    filters.paymentStatus,
    filters.bookingSource,
  ].filter(Boolean).length;
  const hasFilters = Boolean(searchText.trim()) || Object.values(filters).some(Boolean);
  const totalPages = Math.max(Number(pagination.totalPages || 1), 1);
  const firstResult = appointments.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastResult = appointments.length ? firstResult + appointments.length - 1 : 0;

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
              <CalendarDays size={23} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Admin · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                All Appointments
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                {branch?.name || "Your authorized hospital branch"} · Manage patient scheduling, doctor availability, and visit status from one place.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <button
              type="button"
              onClick={openScheduleSettings}
              className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition"
            >
              <Clock3 size={16} aria-hidden="true" /> Doctor Schedules
            </button>
            <button
              type="button"
              onClick={() => navigate(`${basePath}/add`)}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
            >
              <CalendarPlus size={17} aria-hidden="true" /> Book Appointment
            </button>
          </div>
        </div>
      </section>

      {/* Summary Stat Cards (2 rows x 4 cards) */}
      <section aria-label="Appointment summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Appointments"
          value={summary.total}
          note="All scheduled records"
          icon={CalendarDays}
          theme="teal"
        />
        <StatCard
          label="Upcoming"
          value={summary.upcoming}
          note="Future booked visits"
          icon={Clock3}
          theme="amber"
        />
        <StatCard
          label="Completed"
          value={summary.completed}
          note="Finished consultations"
          icon={CheckCircle2}
          theme="emerald"
        />
        <StatCard
          label="Cancelled"
          value={summary.cancelled}
          note="Cancelled bookings"
          icon={Ban}
          theme="rose"
        />
        <StatCard
          label="Today"
          value={summary.today}
          note="Scheduled for today"
          icon={CalendarCheck}
          theme="blue"
        />
        <StatCard
          label="Confirmed"
          value={summary.confirmed}
          note="Confirmed appointments"
          icon={CircleCheck}
          theme="indigo"
        />
        <StatCard
          label="Waiting"
          value={summary.waiting}
          note="Checked-in or in consult"
          icon={UserRound}
          theme="orange"
        />
        <StatCard
          label="No-Show"
          value={summary.no_show}
          note="Missed appointments"
          icon={ShieldAlert}
          theme="violet"
        />
      </section>

      {/* Search & Filters Bar */}
      <section aria-label="Appointment search and filters" className="superadmin-dashboard-section space-y-3 rounded-2xl border p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative w-full min-w-0 lg:max-w-sm">
            <span className="sr-only">Search appointments</span>
            <Search className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchText}
              onChange={(event) => {
                setSearchText(event.target.value);
                setPage(1);
              }}
              className="superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none transition"
              placeholder="Search ID, patient, or mobile..."
            />
          </label>

          <div className="flex flex-wrap items-center gap-2 lg:ml-auto lg:justify-end">
            <span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-1 text-[11px] font-bold uppercase tracking-wide">
              <SlidersHorizontal size={14} aria-hidden="true" /> Filters
            </span>

            <div className="relative">
              <CustomSelect
                value={filters.department}
                onChange={(event) => setFilter("department", event.target.value)}
                aria-label="Filter by department"
                className={`${selectClass} min-w-[150px]`}
              >
                <option value="">All departments</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>{dept.name}</option>
                ))}
              </CustomSelect>
              <ChevronDown size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>

            <div className="relative">
              <CustomSelect
                value={filters.status}
                onChange={(event) => setFilter("status", event.target.value)}
                aria-label="Filter by status"
                className={`${selectClass} min-w-[138px]`}
              >
                <option value="">All statuses</option>
                {STATUSES.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </CustomSelect>
              <ChevronDown size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>

            <button
              type="button"
              aria-expanded={showMoreFilters}
              onClick={() => setShowMoreFilters((current) => !current)}
              className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                showMoreFilters || extraFilterCount > 0
                  ? "superadmin-dashboard-badge-primary"
                  : "superadmin-action-pill"
              }`}
            >
              More
              {extraFilterCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[10px] font-black text-white">
                  {extraFilterCount}
                </span>
              )}
              <ChevronDown
                size={13}
                aria-hidden="true"
                className={`transition-transform duration-200 ${showMoreFilters ? "rotate-180" : ""}`}
              />
            </button>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Reset
              </button>
            )}

            <button
              type="button"
              onClick={loadData}
              aria-label="Refresh appointments"
              title="Refresh appointments"
              className="superadmin-table-action inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border transition"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />
            </button>

            <div className="superadmin-shop-view-shell ml-auto inline-flex rounded-xl border p-1 lg:ml-0">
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

        {showMoreFilters && (
          <div className="superadmin-divider grid gap-3 border-t pt-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <CustomSelect
                value={filters.doctor}
                onChange={(event) => setFilter("doctor", event.target.value)}
                disabled={!filters.department}
                aria-label="Filter by doctor"
                className={`${selectClass} w-full`}
              >
                <option value="">{filters.department ? "All doctors" : "Select department first"}</option>
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>{doctor.name}</option>
                ))}
              </CustomSelect>
              <ChevronDown size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>

            <input
              aria-label="Filter by appointment date"
              type="date"
              value={filters.date}
              onChange={(event) => setFilter("date", event.target.value)}
              className="superadmin-profile-input min-h-10 w-full rounded-xl border px-3 text-xs font-semibold outline-none transition"
            />

            <div className="relative">
              <CustomSelect
                value={filters.paymentStatus}
                onChange={(event) => setFilter("paymentStatus", event.target.value)}
                aria-label="Filter by payment status"
                className={`${selectClass} w-full`}
              >
                <option value="">All payments</option>
                {PAYMENT_STATUSES.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </CustomSelect>
              <ChevronDown size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>

            <div className="relative">
              <CustomSelect
                value={filters.bookingSource}
                onChange={(event) => setFilter("bookingSource", event.target.value)}
                aria-label="Filter by booking source"
                className={`${selectClass} w-full`}
              >
                <option value="">All sources</option>
                {BOOKING_SOURCES.map((source) => (
                  <option key={source}>{source}</option>
                ))}
              </CustomSelect>
              <ChevronDown size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>
        )}
      </section>

      {/* Table / Grid Container */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        {loading ? (
          <div className="space-y-3 p-5" aria-label="Loading appointments" role="status">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />
            ))}
          </div>
        ) : appointments.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
              <CalendarDays size={25} aria-hidden="true" />
            </span>
            <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
              {hasFilters ? "No appointments match these filters" : "No appointments yet"}
            </h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
              {hasFilters
                ? "Try changing your search or filters to find the appointment you’re looking for."
                : "Book your first patient appointment to start managing doctor schedules and visits."}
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
                onClick={() => navigate(`${basePath}/add`)}
                className="superadmin-dashboard-accent-button mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <CalendarPlus size={15} aria-hidden="true" /> Book Appointment
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {appointments.map((item) => {
              const isLocked = ["Completed", "Cancelled"].includes(item.status);
              return (
                <article
                  key={item.id}
                  className="superadmin-shop-grid-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-black tracking-wide">
                          {getInitials(item.patient_name)}
                        </span>
                        <div className="min-w-0">
                          <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black tracking-wide">
                            {item.appointment_code}
                          </span>
                          <h3 className="superadmin-heading mt-1 truncate font-bold uppercase">
                            {item.patient_name || "Unnamed Patient"}
                          </h3>
                          <p className="superadmin-text-muted truncate text-xs">{item.patient_mobile || "—"}</p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <StatusBadge value={item.status} />
                        <p className="superadmin-text-muted mt-1 text-[10px] font-bold">
                          {item.payment_status || "Pending"}
                        </p>
                      </div>
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Department</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{item.department_id || "—"}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Doctor</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{formatDoctorName(item.doctor_name)}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Date</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{dateLabel(item.appointment_date)}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Time</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold tabular-nums">{timeLabel(item.appointment_time)}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="superadmin-divider mt-4 flex items-center justify-between gap-2 border-t pt-3">
                    <span className="superadmin-heading truncate text-xs font-extrabold tabular-nums">
                      {formatCurrency(item.total_amount ?? item.consultation_fee)}
                    </span>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => openDetails(item)}
                          className="superadmin-action-pill inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-[11px] font-bold"
                        >
                          <CheckCircle2 size={14} aria-hidden="true" /> Update status
                        </button>
                      )}
                      <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                        <button
                          type="button"
                          title="View details"
                          aria-label={`View details for ${item.appointment_code}`}
                          onClick={() => openDetails(item)}
                          className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
                        >
                          <Eye size={15} />
                        </button>
                        <button
                          type="button"
                          title="Edit appointment"
                          aria-label={`Edit ${item.appointment_code}`}
                          onClick={() => navigate(`${basePath}/${item.id}/edit`)}
                          className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-2 transition"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          title="Print receipt"
                          aria-label={`Print receipt for ${item.appointment_code}`}
                          onClick={() => printReceipt(item)}
                          className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
                        >
                          <Printer size={15} />
                        </button>
                        {!isLocked && (
                          <button
                            type="button"
                            title="Cancel appointment"
                            aria-label={`Cancel ${item.appointment_code}`}
                            disabled={busyId === item.id}
                            onClick={() => changeStatus(item, "Cancelled")}
                            className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-2 transition disabled:opacity-40"
                          >
                            <Ban size={15} />
                          </button>
                        )}
                      </div>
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
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Appt. ID</th>
                  <th scope="col" className="px-4 py-4">Patient</th>
                  <th scope="col" className="px-4 py-4">Doctor / Dept</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Schedule</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Fee</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Status</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((item) => {
                  const isLocked = ["Completed", "Cancelled"].includes(item.status);
                  const paymentStyle = PAYMENT_BADGE_STYLES[item.payment_status] || "superadmin-badge-muted";
                  return (
                    <tr key={item.id} className="superadmin-table-row group/row transition-colors">
                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-1 font-mono text-[11px] font-black">
                          {item.appointment_code}
                        </span>
                        <p className="superadmin-text-muted mt-1 text-[10px] font-semibold">
                          {item.booking_source || "—"}
                        </p>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-black tracking-wide">
                            {getInitials(item.patient_name)}
                          </span>
                          <div className="min-w-0">
                            <p className="superadmin-heading truncate font-extrabold uppercase tracking-tight">
                              {item.patient_name || "Unnamed Patient"}
                            </p>
                            <p className="superadmin-text-muted mt-0.5 truncate text-xs">
                              {item.patient_mobile || "—"}
                            </p>
                            <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${paymentStyle}`}>
                              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                              {item.payment_status || "Pending"}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <p className="superadmin-heading whitespace-nowrap font-semibold">
                          {item.department_id || "—"}
                        </p>
                        <p className="superadmin-text-muted mt-0.5 whitespace-nowrap text-xs">
                          {formatDoctorName(item.doctor_name)}
                        </p>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="flex items-center gap-2.5">
                          <span className="superadmin-table-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-full border">
                            <Clock3 size={13} aria-hidden="true" />
                          </span>
                          <div>
                            <p className="superadmin-text-body font-semibold">{dateLabel(item.appointment_date)}</p>
                            <p className="superadmin-text-muted mt-0.5 text-xs tabular-nums">
                              {timeLabel(item.appointment_time)}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <p className="superadmin-heading font-extrabold tabular-nums">
                          {formatCurrency(item.total_amount ?? item.consultation_fee)}
                        </p>
                        <p className="superadmin-text-muted mt-0.5 text-[11px] font-medium">
                          {item.payment_method || "—"}
                        </p>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="flex flex-col items-start gap-2">
                          <StatusBadge value={item.status} />
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => openDetails(item)}
                              className="superadmin-dashboard-link inline-flex items-center gap-1 text-[10px] font-bold"
                            >
                              <CheckCircle2 size={12} aria-hidden="true" /> Update status
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                          <button
                            type="button"
                            title="View details & update status"
                            aria-label={`View details for ${item.appointment_code}`}
                            onClick={() => openDetails(item)}
                            className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            type="button"
                            title="Edit appointment"
                            aria-label={`Edit ${item.appointment_code}`}
                            onClick={() => navigate(`${basePath}/${item.id}/edit`)}
                            className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-2 transition"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            title="Print receipt"
                            aria-label={`Print receipt for ${item.appointment_code}`}
                            onClick={() => printReceipt(item)}
                            className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
                          >
                            <Printer size={16} />
                          </button>
                          <button
                            type="button"
                            title={isLocked ? `Cannot reschedule ${item.status.toLowerCase()} appointment` : "Reschedule appointment"}
                            aria-label={`Reschedule ${item.appointment_code}`}
                            disabled={isLocked}
                            onClick={() => openReschedule(item)}
                            className="superadmin-shop-icon-btn-emerald cursor-pointer rounded-lg p-2 transition disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <RefreshCw size={16} />
                          </button>
                          <button
                            type="button"
                            title={isLocked ? `Cannot cancel ${item.status.toLowerCase()} appointment` : "Cancel appointment"}
                            aria-label={`Cancel ${item.appointment_code}`}
                            disabled={isLocked || busyId === item.id}
                            onClick={() => changeStatus(item, "Cancelled")}
                            className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-2 transition disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Ban size={16} />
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
            Showing <span className="superadmin-heading font-bold">{firstResult}–{lastResult}</span> of{" "}
            <span className="superadmin-heading font-bold">{Number(pagination.total || 0).toLocaleString("en-IN")}</span>{" "}
            {Number(pagination.total || 0) === 1 ? "appointment" : "appointments"}
          </p>
          <div className="flex items-center gap-2">
            <span className="superadmin-text-muted mr-1 text-xs font-semibold">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              aria-label="Previous page"
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
      </section>

      {/* Appointment Details Modal (blurred) */}
      {details && (
        <div
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDetails(null);
          }}
          className="superadmin-modal-backdrop fixed inset-0 z-[130] flex items-center justify-center overflow-hidden p-2 backdrop-blur-md sm:p-4 [height:100dvh]"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Appointment details for ${details.appointment_code}`}
            className="superadmin-modal-shell flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl"
          >
            <header className="superadmin-modal-header flex shrink-0 items-center justify-between gap-4 px-5 py-4 sm:px-6">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#5FE3D4]">Appointment Details</p>
                <h2 className="mt-0.5 text-lg font-black text-white sm:text-xl">{details.appointment_code}</h2>
              </div>
              <button
                type="button"
                aria-label="Close details"
                onClick={() => setDetails(null)}
                className="superadmin-modal-close cursor-pointer rounded-full p-2 transition"
              >
                <X size={19} aria-hidden="true" />
              </button>
            </header>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
              <div className="superadmin-shop-accent-box flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="superadmin-metric-forest flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-black">
                    {getInitials(details.patient_name)}
                  </span>
                  <div className="min-w-0">
                    <p className="superadmin-heading truncate text-base font-extrabold">{details.patient_name || "—"}</p>
                    <p className="superadmin-text-muted mt-0.5 text-xs font-medium">
                      {details.patient_code || "—"} · {dateLabel(details.appointment_date)} at {timeLabel(details.appointment_time)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge value={details.status} />
                  <StatusBadge value={details.payment_status} styles={PAYMENT_BADGE_STYLES} />
                </div>
              </div>

              {renderStatusActionButtons(details) && (
                <div className="superadmin-shop-info-card rounded-2xl border p-4">
                  <p className="superadmin-profile-rail-kicker mb-2.5 text-[10px] font-black uppercase tracking-[0.18em]">
                    Quick Status Actions
                  </p>
                  {renderStatusActionButtons(details)}
                </div>
              )}

              <div className="grid gap-5 lg:grid-cols-2">
                <div className="space-y-3">
                  <h3 className="superadmin-heading flex items-center gap-2 text-sm font-extrabold">
                    <span className="superadmin-table-icon flex h-7 w-7 items-center justify-center rounded-lg border">
                      <UserRound size={14} aria-hidden="true" />
                    </span>
                    Patient &amp; Visit
                  </h3>
                  <dl className="grid gap-2.5 sm:grid-cols-2">
                    {[
                      ["Patient", details.patient_name],
                      ["Mobile", details.patient_mobile],
                      ["Patient ID", details.patient_code],
                      ["Branch", details.branch_name],
                      ["Department", details.department_id],
                      ["Doctor", formatDoctorName(details.doctor_name)],
                      ["Mode", details.appointment_type],
                      ["Source", details.booking_source],
                      ["Consultation", details.consultation_type],
                      ["Schedule", `${dateLabel(details.appointment_date)} · ${timeLabel(details.appointment_time)}`],
                    ].map(([label, value]) => (
                      <div key={label} className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">{label}</dt>
                        <dd className="superadmin-heading mt-0.5 break-words text-xs font-bold">{value || "—"}</dd>
                      </div>
                    ))}
                    {[
                      ["Reason for visit", details.reason_for_visit],
                      ["Symptoms", details.symptoms],
                      ["Medical history", details.medical_history],
                    ].map(([label, value]) => (
                      <div key={label} className="superadmin-shop-info-card rounded-xl border p-3 sm:col-span-2">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">{label}</dt>
                        <dd className="superadmin-heading mt-0.5 whitespace-pre-wrap text-xs font-semibold">{value || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="space-y-5">
                  <div className="space-y-3">
                    <h3 className="superadmin-heading flex items-center gap-2 text-sm font-extrabold">
                      <span className="superadmin-table-icon flex h-7 w-7 items-center justify-center rounded-lg border">
                        <CreditCard size={14} aria-hidden="true" />
                      </span>
                      Payment Summary
                    </h3>
                    <div className="superadmin-shop-info-card grid grid-cols-2 gap-3 rounded-xl border p-3.5 text-xs">
                      <div>
                        <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Consultation Fee</p>
                        <p className="superadmin-heading mt-0.5 font-bold tabular-nums">{formatCurrency(details.consultation_fee)}</p>
                      </div>
                      <div>
                        <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Total Payable</p>
                        <p className="superadmin-heading mt-0.5 font-black tabular-nums">{formatCurrency(details.total_amount)}</p>
                      </div>
                      <div>
                        <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Method</p>
                        <p className="superadmin-heading mt-0.5 font-bold">{details.payment_method || "—"}</p>
                      </div>
                      <div>
                        <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Status</p>
                        <p className="mt-1"><StatusBadge value={details.payment_status} styles={PAYMENT_BADGE_STYLES} /></p>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Payment History</p>
                      {(details.payments || []).length ? (
                        details.payments.map((payment) => (
                          <article key={payment.id} className="superadmin-shop-info-card rounded-xl border p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="superadmin-heading text-xs font-extrabold tabular-nums">
                                {formatCurrency(payment.amount)}
                              </span>
                              <StatusBadge value={payment.payment_status} styles={PAYMENT_BADGE_STYLES} />
                            </div>
                            <p className="superadmin-text-muted mt-1 text-[11px]">
                              {payment.payment_method || "—"} · {new Date(payment.created_at).toLocaleString("en-IN")}
                            </p>
                            {payment.transaction_reference && (
                              <p className="superadmin-text-muted mt-1 break-all text-[11px]">
                                Reference: {payment.transaction_reference}
                              </p>
                            )}
                          </article>
                        ))
                      ) : (
                        <p className="superadmin-text-muted rounded-xl border border-dashed p-3 text-xs">No payment records.</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="superadmin-heading flex items-center gap-2 text-sm font-extrabold">
                      <span className="superadmin-table-icon flex h-7 w-7 items-center justify-center rounded-lg border">
                        <CalendarCheck size={14} aria-hidden="true" />
                      </span>
                      Appointment Slot
                    </h3>
                    <div className="superadmin-shop-info-card rounded-xl border p-3.5 text-xs">
                      {details.slot ? (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="superadmin-heading font-bold">
                            {dateLabel(details.slot.booking_date)} · {timeLabel(details.slot.start_time)}
                          </span>
                          <StatusBadge value={details.slot.status} />
                        </div>
                      ) : (
                        <p className="superadmin-text-muted">No active slot record is linked to this appointment.</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="superadmin-heading flex items-center gap-2 text-sm font-extrabold">
                      <span className="superadmin-table-icon flex h-7 w-7 items-center justify-center rounded-lg border">
                        <Clock3 size={14} aria-hidden="true" />
                      </span>
                      Status History
                    </h3>
                    <div className="space-y-2.5 border-l-2 border-[var(--color-primary)]/30 pl-4">
                      {(details.history || []).length ? (
                        details.history.map((entry, idx) => (
                          <div key={`${entry.status}-${entry.updated_at}-${idx}`} className="superadmin-shop-info-card rounded-xl border p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <StatusBadge value={entry.status} />
                              <span className="superadmin-text-muted text-[11px]">
                                {new Date(entry.updated_at).toLocaleString("en-IN")}
                              </span>
                            </div>
                            {entry.notes && <p className="superadmin-text-muted mt-1.5 text-xs">{entry.notes}</p>}
                          </div>
                        ))
                      ) : (
                        <p className="superadmin-text-muted text-xs">No status history recorded.</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Notifications</p>
                    {(details.notifications || []).length ? (
                      details.notifications.map((notification) => (
                        <article key={notification.id} className="superadmin-shop-info-card rounded-xl border p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="superadmin-heading text-xs font-bold capitalize">
                              {notification.notification_type} · {notification.channel}
                            </span>
                            <span className="superadmin-table-pill rounded-full border px-2.5 py-1 text-[10px] font-semibold capitalize">
                              {notification.delivery_status}
                            </span>
                          </div>
                          <p className="superadmin-text-muted mt-1 text-[11px]">
                            {notification.scheduled_for
                              ? `Scheduled: ${new Date(notification.scheduled_for).toLocaleString("en-IN")}`
                              : notification.sent_at
                                ? `Sent: ${new Date(notification.sent_at).toLocaleString("en-IN")}`
                                : "Not scheduled"}
                          </p>
                        </article>
                      ))
                    ) : (
                      <p className="superadmin-text-muted rounded-xl border border-dashed p-3 text-xs">No notification records.</p>
                    )}
                    </div>
                </div>
              </div>
            </div>

            <footer className="superadmin-modal-footer flex shrink-0 flex-wrap justify-end gap-2 px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => printReceipt(details)}
                className="superadmin-action-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition"
              >
                <Printer size={14} aria-hidden="true" /> Print Receipt
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = details.id;
                  setDetails(null);
                  navigate(`${basePath}/${targetId}/edit`);
                }}
                className="superadmin-profile-primary-btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition"
              >
                <Pencil size={14} aria-hidden="true" /> Edit
              </button>
              <button
                type="button"
                onClick={() => setDetails(null)}
                className="superadmin-dashboard-accent-button cursor-pointer rounded-xl px-5 py-2 text-xs font-extrabold transition"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* Doctor Weekly Schedule Modal (blurred) */}
      {scheduleModal && (
        <div
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setScheduleModal(false);
          }}
          className="superadmin-modal-backdrop fixed inset-0 z-[130] flex items-center justify-center overflow-hidden p-2 backdrop-blur-md sm:p-4 [height:100dvh]"
        >
          <form
            onSubmit={saveScheduleSettings}
            role="dialog"
            aria-modal="true"
            aria-label="Doctor weekly schedule"
            className="superadmin-modal-shell flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
          >
            <header className="superadmin-modal-header flex shrink-0 items-center justify-between gap-4 px-5 py-4 sm:px-6">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#5FE3D4]">Availability Setup</p>
                <h2 className="mt-0.5 text-lg font-black text-white sm:text-xl">Doctor Weekly Schedule</h2>
              </div>
              <button
                type="button"
                aria-label="Close schedule settings"
                onClick={() => setScheduleModal(false)}
                className="superadmin-modal-close cursor-pointer rounded-full p-2 transition"
              >
                <X size={19} aria-hidden="true" />
              </button>
            </header>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
              <p className="superadmin-text-muted text-xs font-medium">
                Saved hours override the branch default schedule for the selected doctor.
              </p>
              <label className="superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider">
                <span>Doctor</span>
                <span className="relative mt-1.5 block">
                  <select
                    required
                    className="superadmin-profile-input min-h-11 w-full cursor-pointer appearance-none rounded-xl border pl-3.5 pr-9 text-sm font-semibold outline-none transition"
                    value={scheduleDoctor}
                    onChange={(event) => selectScheduleDoctor(event.target.value)}
                  >
                    <option value="">Select doctor</option>
                    {scheduleDoctors.map((doctor) => (
                      <option key={doctor.id} value={doctor.id}>
                        {doctor.name} · {doctor.department}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                </span>
              </label>

              {!scheduleDoctors.length && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                  There are no active doctors available to configure.
                </p>
              )}

              <div className="space-y-2">
                {weeklySchedule.map((item, index) => (
                  <div
                    key={item.weekday}
                    className={`grid items-center gap-3 rounded-xl border p-3 transition sm:grid-cols-[125px_1fr_1fr_130px] ${
                      item.enabled
                        ? "border-[var(--color-primary)]/30 bg-[var(--color-light-teal)]/35"
                        : "superadmin-shop-info-card opacity-75"
                    }`}
                  >
                    <label className="superadmin-heading flex cursor-pointer items-center gap-2 text-sm font-bold">
                      <input
                        type="checkbox"
                        checked={item.enabled}
                        onChange={(event) =>
                          setWeeklySchedule((current) =>
                            current.map((day, dayIndex) =>
                              dayIndex === index ? { ...day, enabled: event.target.checked } : day,
                            ),
                          )
                        }
                        className="h-4 w-4 cursor-pointer accent-teal-700"
                      />
                      {item.day}
                    </label>
                    <label className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">
                      Start
                      <input
                        aria-label={`${item.day} starts at`}
                        type="time"
                        disabled={!item.enabled}
                        required={item.enabled}
                        value={item.startsAt}
                        onChange={(event) =>
                          setWeeklySchedule((current) =>
                            current.map((day, dayIndex) =>
                              dayIndex === index ? { ...day, startsAt: event.target.value } : day,
                            ),
                          )
                        }
                        className="superadmin-profile-input mt-1 block w-full rounded-lg border px-2.5 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:bg-[var(--color-background)]"
                      />
                    </label>
                    <label className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">
                      End
                      <input
                        aria-label={`${item.day} ends at`}
                        type="time"
                        disabled={!item.enabled}
                        required={item.enabled}
                        value={item.endsAt}
                        onChange={(event) =>
                          setWeeklySchedule((current) =>
                            current.map((day, dayIndex) =>
                              dayIndex === index ? { ...day, endsAt: event.target.value } : day,
                            ),
                          )
                        }
                        className="superadmin-profile-input mt-1 block w-full rounded-lg border px-2.5 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:bg-[var(--color-background)]"
                      />
                    </label>
                    <label className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">
                      Slot Minutes
                      <select
                        aria-label={`${item.day} slot duration`}
                        disabled={!item.enabled}
                        value={item.slotDuration}
                        onChange={(event) =>
                          setWeeklySchedule((current) =>
                            current.map((day, dayIndex) =>
                              dayIndex === index
                                ? { ...day, slotDuration: Number(event.target.value) }
                                : day,
                            ),
                          )
                        }
                        className="superadmin-profile-input mt-1 block w-full cursor-pointer rounded-lg border px-2.5 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:bg-[var(--color-background)]"
                      >
                        {[10, 15, 20, 30, 45, 60].map((minutes) => (
                          <option key={minutes} value={minutes}>{minutes} min</option>
                        ))}
                      </select>
                    </label>
                  </div>
                ))}
              </div>
            </div>

            <footer className="superadmin-modal-footer flex shrink-0 justify-end gap-2 px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => setScheduleModal(false)}
                className="superadmin-action-pill cursor-pointer rounded-xl border px-4 py-2 text-xs font-bold transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSchedule || !scheduleDoctor}
                className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingSchedule && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}
                Save Schedule
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Reschedule Confirmation Modal (blurred) */}
      {rescheduleConfirmation && showReschedule && (
        <div
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setRescheduleConfirmation(false);
          }}
          className="superadmin-modal-backdrop fixed inset-0 z-[140] flex items-center justify-center p-4 backdrop-blur-md"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reschedule-title"
            className="superadmin-modal-shell w-full max-w-md overflow-hidden rounded-3xl p-6"
          >
            <div className="superadmin-empty-icon mb-4 flex h-12 w-12 items-center justify-center rounded-2xl">
              <RefreshCw size={22} aria-hidden="true" />
            </div>
            <h2 id="reschedule-title" className="superadmin-heading text-lg font-extrabold">
              Reschedule appointment?
            </h2>
            <p className="superadmin-text-muted mt-2 text-sm leading-6">
              Continue to change the date, doctor, or available time slot for{" "}
              <strong className="superadmin-heading">{showReschedule.appointment_code}</strong>. The new slot is verified before saving.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleConfirmation(false)}
                className="superadmin-action-pill cursor-pointer rounded-xl border px-4 py-2 text-xs font-bold transition"
              >
                Keep Appointment
              </button>
              <button
                type="button"
                onClick={confirmReschedule}
                className="superadmin-dashboard-accent-button cursor-pointer rounded-xl px-5 py-2 text-xs font-extrabold transition"
              >
                Continue
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
