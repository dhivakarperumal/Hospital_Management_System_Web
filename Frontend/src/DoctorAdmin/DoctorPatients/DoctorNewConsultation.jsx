import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  LayoutGrid,
  List,
  LoaderCircle,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Stethoscope,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import CustomSelect from "../../Components/CustomSelect.jsx";
import api from "../../api.js";

const PATIENT_STATUSES = [
  "Registered",
  "Waiting",
  "In Consultation",
  "Diagnosis Completed",
  "Lab Test Requested",
  "Lab Results Received",
  "Treatment Started",
  "Under Observation",
  "Referred",
  "Follow-up Required",
  "Discharged",
  "Cancelled",
];

const APPOINTMENT_STATUS_BADGES = {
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

const ACTIVE_CLINICAL_STATUSES = new Set([
  "In Consultation",
  "Diagnosis Completed",
  "Treatment Started",
  "Lab Results Received",
  "Discharged",
]);

function formatDate(value) {
  if (!value) return "Today";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? "Today"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function getPatientName(appointment) {
  return [appointment?.firstName, appointment?.lastName].filter(Boolean).join(" ").trim() || "Patient";
}

function getInitials(value) {
  return String(value || "PT")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "PT";
}

function AppointmentBadge({ status }) {
  const label = status || "Booked";
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        APPOINTMENT_STATUS_BADGES[label] || "superadmin-badge-muted"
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

export default function DoctorNewConsultation() {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState("table");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");
  const [savingStatusIds, setSavingStatusIds] = useState(() => new Set());

  useEffect(() => {
    const controller = new AbortController();
    api.get("/doctor/treatments/today-appointments", { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.appointments)) {
          throw new TypeError("Today's appointment response is invalid.");
        }
        setAppointments(data.appointments);
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setAppointments([]);
        setError(requestError.response?.data?.message || "Could not load today's assigned appointments.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => controller.abort();
  }, [refreshKey]);

  const summary = useMemo(() => {
    let waiting = 0;
    let activeOrDone = 0;
    let cancelled = 0;
    for (const appt of appointments) {
      const apptStatus = appt.status || "Booked";
      const clinical = appt.clinicalStatus || "Registered";
      if (["Cancelled", "No-Show"].includes(apptStatus) || ["Cancelled", "Referred"].includes(clinical)) {
        cancelled += 1;
      } else if (["Completed", "In Consultation"].includes(apptStatus) || ACTIVE_CLINICAL_STATUSES.has(clinical)) {
        activeOrDone += 1;
      } else {
        waiting += 1;
      }
    }
    return { total: appointments.length, waiting, activeOrDone, cancelled };
  }, [appointments]);

  const visibleAppointments = useMemo(() => {
    const query = search.trim().toLowerCase();
    return appointments.filter((appointment) => {
      const matchesStatus = statusFilter === "all" || (appointment.clinicalStatus || "Registered") === statusFilter;
      const matchesQuery = !query || [
        appointment.firstName,
        appointment.lastName,
        appointment.patientCode,
        appointment.mobileNumber,
        appointment.appointmentCode,
        appointment.reasonForVisit,
      ].some((value) => String(value || "").toLowerCase().includes(query));
      return matchesStatus && matchesQuery;
    });
  }, [appointments, search, statusFilter]);

  const hasFilters = Boolean(search.trim()) || statusFilter !== "all";
  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
  };

  const handleRefresh = () => {
    setRefreshing(true);
    setRefreshKey((current) => current + 1);
  };

  const openConsultation = (appointment) => {
    const query = new URLSearchParams({ newConsultation: "1" });
    if (appointment.id) query.set("appointmentId", appointment.id);
    navigate(`/doctor/patients/${encodeURIComponent(appointment.patientId)}/treatment?${query.toString()}`);
  };

  const updatePatientStatus = async (appointment, newStatus) => {
    const patientId = appointment.patientId;
    if (!patientId || savingStatusIds.has(patientId)) return;

    setSavingStatusIds((current) => new Set(current).add(patientId));
    try {
      await api.put(`/doctor/patients/${encodeURIComponent(patientId)}/status`, { newStatus });
      setAppointments((current) => current.map((item) => (
        item.patientId === patientId ? { ...item, clinicalStatus: newStatus } : item
      )));
      toast.success("Patient status updated.");
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not update patient status.";
      toast.error(message);
    } finally {
      setSavingStatusIds((current) => {
        const next = new Set(current);
        next.delete(patientId);
        return next;
      });
    }
  };

  const renderStatusSelect = (appointment) => {
    const name = getPatientName(appointment);
    const isSaving = savingStatusIds.has(appointment.patientId);
    return (
      <div className="relative min-w-[155px]">
        <CustomSelect
          value={appointment.clinicalStatus || "Registered"}
          onChange={(event) => updatePatientStatus(appointment, event.target.value)}
          disabled={isSaving}
          aria-label={`Update patient status for ${name}`}
          className="superadmin-profile-input min-h-9 w-full cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition disabled:cursor-wait disabled:opacity-60"
        >
          {PATIENT_STATUSES.map((status) => (
            <option key={status} value={status}>{status}</option>
          ))}
        </CustomSelect>
        {isSaving ? (
          <LoaderCircle size={13} className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin" />
        ) : (
          <ChevronDown size={13} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
        )}
      </div>
    );
  };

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
              <Stethoscope size={23} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Doctor Consultation · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                New Consultation
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                Today’s assigned appointments ready to start consultation, update status, and launch treatment.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur">
              <CalendarDays size={13} aria-hidden="true" className="superadmin-dashboard-accent" />
              {formatDate(appointments[0]?.appointmentDate)}
            </span>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing || loading}
              className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold backdrop-blur transition disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
              {refreshing ? "Refreshing" : "Refresh"}
            </button>
          </div>
        </div>
      </section>

      {/* Summary Stat Cards */}
      <section aria-label="Today's consultation summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Today"
          value={summary.total}
          note="Assigned appointments"
          icon={CalendarDays}
          theme="teal"
        />
        <StatCard
          label="Waiting / Booked"
          value={summary.waiting}
          note="Ready to start"
          icon={Clock3}
          theme="amber"
        />
        <StatCard
          label="Active / Completed"
          value={summary.activeOrDone}
          note="In care or finished"
          icon={CheckCircle2}
          theme="emerald"
        />
        <StatCard
          label="Cancelled / Referred"
          value={summary.cancelled}
          note="No-show or referred"
          icon={ShieldAlert}
          theme="rose"
        />
      </section>

      {/* Search & Filters Bar */}
      <section aria-label="Consultation search and filters" className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search today's assigned patients</span>
            <Search className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by patient name, ID, appointment code, mobile, or reason..."
              className={`superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 text-sm outline-none transition ${search ? "pr-9" : "pr-3.5"}`}
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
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
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter by patient status"
                className="superadmin-profile-input min-h-10 min-w-[165px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
              >
                <option value="all">All statuses</option>
                {PATIENT_STATUSES.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </CustomSelect>
              <ChevronDown size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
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

      {/* Appointments Table / Grid Container */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        {loading ? (
          <div role="status" aria-label="Loading today's appointments" className="space-y-3 p-5">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />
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
              onClick={handleRefresh}
              className="superadmin-profile-primary-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition"
            >
              Try again
            </button>
          </div>
        ) : !visibleAppointments.length ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
              <Stethoscope size={25} aria-hidden="true" />
            </span>
            <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
              {hasFilters ? "No consultations match these filters" : "No consultations scheduled today"}
            </h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
              {hasFilters
                ? "Try changing your search term or status filter."
                : "No patients are assigned to you for consultation today."}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="superadmin-action-pill mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Clear filters
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleAppointments.map((appointment) => {
              const name = getPatientName(appointment);
              return (
                <article
                  key={appointment.id || appointment.patientId}
                  className="superadmin-shop-grid-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="superadmin-metric-forest flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-black tracking-wide">
                          {getInitials(name)}
                        </span>
                        <div className="min-w-0">
                          <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black tracking-wide">
                            {appointment.patientCode || appointment.patientId}
                          </span>
                          <h3 className="superadmin-heading mt-1 truncate font-bold">{name}</h3>
                          <p className="superadmin-text-muted truncate text-xs">
                            {appointment.appointmentCode || "Walk-in / Today"}
                          </p>
                        </div>
                      </div>
                      <AppointmentBadge status={appointment.status} />
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Time</dt>
                        <dd className="superadmin-heading mt-1 flex items-center gap-1 font-semibold">
                          <Clock3 size={12} className="superadmin-icon-muted" aria-hidden="true" />
                          {appointment.appointmentTime || "Not set"}
                        </dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Mobile</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{appointment.mobileNumber || "—"}</dd>
                      </div>
                      {appointment.consultationType && (
                        <div className="superadmin-shop-info-card col-span-2 rounded-xl border p-3">
                          <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Type</dt>
                          <dd className="superadmin-heading mt-1 font-semibold">{appointment.consultationType}</dd>
                        </div>
                      )}
                      {appointment.reasonForVisit && (
                        <div className="superadmin-shop-info-card col-span-2 rounded-xl border p-3">
                          <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Reason for Visit</dt>
                          <dd className="superadmin-text-body mt-1 line-clamp-2 font-medium">{appointment.reasonForVisit}</dd>
                        </div>
                      )}
                    </dl>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Patient status</span>
                      {renderStatusSelect(appointment)}
                    </div>
                  </div>

                  <div className="superadmin-divider mt-4 border-t pt-3">
                    <button
                      type="button"
                      onClick={() => openConsultation(appointment)}
                      className="superadmin-dashboard-accent-button inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition hover:-translate-y-0.5"
                    >
                      <Stethoscope size={14} aria-hidden="true" /> Start Consultation
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[1000px] table-auto border-separate border-spacing-0 text-left text-sm">
              <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Patient ID</th>
                  <th scope="col" className="px-4 py-4">Patient</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Appointment</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Time / Type</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Mobile</th>
                  <th scope="col" className="px-4 py-4">Reason</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Patient Status</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleAppointments.map((appointment) => {
                  const name = getPatientName(appointment);
                  return (
                    <tr key={appointment.id || appointment.patientId} className="superadmin-table-row group/row transition-colors">
                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-1 font-mono text-[11px] font-black">
                          {appointment.patientCode || appointment.patientId}
                        </span>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-black tracking-wide">
                            {getInitials(name)}
                          </span>
                          <div className="min-w-0">
                            <p className="superadmin-heading truncate font-extrabold uppercase tracking-tight">{name}</p>
                            <p className="superadmin-text-muted mt-0.5 truncate text-xs font-mono">
                              {appointment.appointmentCode || "Today's queue"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <AppointmentBadge status={appointment.status} />
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <p className="superadmin-heading inline-flex items-center gap-1.5 text-xs font-bold tabular-nums">
                          <Clock3 size={13} className="superadmin-icon-muted" aria-hidden="true" />
                          {appointment.appointmentTime || "Not set"}
                        </p>
                        {appointment.consultationType && (
                          <p className="superadmin-text-muted mt-0.5 text-[11px] font-medium">
                            {appointment.consultationType}
                          </p>
                        )}
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        {appointment.mobileNumber ? (
                          <a
                            href={`tel:${appointment.mobileNumber}`}
                            className="inline-flex items-center gap-2 hover:text-[var(--color-primary-dark)]"
                          >
                            <span className="superadmin-table-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-full border">
                              <Phone size={13} aria-hidden="true" />
                            </span>
                            <span className="superadmin-text-body text-xs font-semibold">{appointment.mobileNumber}</span>
                          </a>
                        ) : (
                          <span className="superadmin-text-muted text-xs">—</span>
                        )}
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <p
                          className="superadmin-text-body max-w-[200px] truncate text-xs"
                          title={appointment.reasonForVisit || ""}
                        >
                          {appointment.reasonForVisit || "—"}
                        </p>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        {renderStatusSelect(appointment)}
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <button
                          type="button"
                          onClick={() => openConsultation(appointment)}
                          className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition hover:-translate-y-0.5"
                        >
                          <Stethoscope size={14} aria-hidden="true" /> Start
                        </button>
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
            Showing <span className="superadmin-heading font-bold">{visibleAppointments.length}</span> of{" "}
            <span className="superadmin-heading font-bold">{appointments.length}</span> today’s{" "}
            {appointments.length === 1 ? "consultation" : "consultations"}
          </p>
          <span className="superadmin-text-muted inline-flex items-center gap-1.5 text-xs font-semibold">
            <CalendarDays size={13} aria-hidden="true" />
            {formatDate(appointments[0]?.appointmentDate)}
          </span>
        </footer>
      </section>
    </main>
  );
}
