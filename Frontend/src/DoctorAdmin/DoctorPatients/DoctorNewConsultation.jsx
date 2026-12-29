import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Clock3,
  Phone,
  RefreshCw,
  Search,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api";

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

function formatDate(value) {
  if (!value) return "Today";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? "Today"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function DoctorNewConsultation() {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [search, setSearch] = useState("");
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

  const visibleAppointments = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return appointments;
    return appointments.filter((appointment) => [
      appointment.firstName,
      appointment.lastName,
      appointment.patientCode,
      appointment.mobileNumber,
      appointment.appointmentCode,
      appointment.reasonForVisit,
    ].some((value) => String(value || "").toLowerCase().includes(query)));
  }, [appointments, search]);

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

  return (
    <main className="mx-auto max-w-7xl space-y-5 pb-8">
      <header className="superadmin-dashboard-hero flex flex-wrap items-center justify-between gap-5 rounded-3xl border px-6 py-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">Doctor consultation</p>
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">New Consultation</h1>
          <p className="mt-2 text-sm text-white/75">Today’s appointments assigned to you.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white">
            <CalendarDays size={15} aria-hidden="true" />
            {formatDate(appointments[0]?.appointmentDate)}
          </span>
          <button
            type="button"
            onClick={() => {
              setRefreshing(true);
              setRefreshKey((current) => current + 1);
            }}
            disabled={refreshing}
            className="superadmin-hero-secondary-button inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </header>

      <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] p-5">
          <div>
            <h2 className="superadmin-heading text-sm font-black">Today’s assigned patients</h2>
            <p className="superadmin-text-muted mt-1 text-xs">
              {appointments.length} consultation{appointments.length === 1 ? "" : "s"} assigned for today
            </p>
          </div>
          <label className="relative block w-full sm:max-w-sm">
            <Search size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search patient, ID, or mobile"
              aria-label="Search today's assigned patients"
              className="superadmin-profile-input w-full rounded-xl border py-2.5 pl-9 pr-3 text-xs"
            />
          </label>
        </div>

        {error && (
          <p role="alert" className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}

        {loading ? (
          <div role="status" aria-label="Loading today's appointments" className="grid gap-3 p-5 md:grid-cols-2">
            {[1, 2, 3, 4].map((item) => <div key={item} className="superadmin-skeleton h-36 animate-pulse rounded-2xl" />)}
          </div>
        ) : !error && visibleAppointments.length ? (
          <div className="grid gap-3 p-5 md:grid-cols-2">
            {visibleAppointments.map((appointment) => (
              <article key={appointment.id || appointment.patientId} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                      <UserRound size={17} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="superadmin-heading truncate text-sm font-bold">
                        {[appointment.firstName, appointment.lastName].filter(Boolean).join(" ") || "Patient"}
                      </h3>
                      <p className="superadmin-text-muted mt-1 truncate text-[10px]">
                        {appointment.patientCode || appointment.patientId}
                        {appointment.appointmentCode ? ` · ${appointment.appointmentCode}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[9px] font-bold text-blue-800">
                    {appointment.status || "Booked"}
                  </span>
                </div>
                <div className="superadmin-text-muted mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px]">
                  <span className="inline-flex items-center gap-1">
                    <Clock3 size={12} aria-hidden="true" /> {appointment.appointmentTime || "Time not set"}
                  </span>
                  {appointment.mobileNumber && (
                    <span className="inline-flex items-center gap-1">
                      <Phone size={12} aria-hidden="true" /> {appointment.mobileNumber}
                    </span>
                  )}
                  {appointment.consultationType && <span>{appointment.consultationType}</span>}
                </div>
                <label className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <span className="superadmin-text-muted font-semibold">Patient status</span>
                  <select
                    value={appointment.clinicalStatus || "Registered"}
                    onChange={(event) => updatePatientStatus(appointment, event.target.value)}
                    disabled={savingStatusIds.has(appointment.patientId)}
                    aria-label={`Update patient status for ${[appointment.firstName, appointment.lastName].filter(Boolean).join(" ") || "patient"}`}
                    className="superadmin-profile-input rounded-lg border px-2.5 py-1.5 text-[10px] disabled:cursor-wait disabled:opacity-60"
                  >
                    {PATIENT_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
                {appointment.reasonForVisit && (
                  <p className="superadmin-text-muted mt-3 line-clamp-2 text-xs">{appointment.reasonForVisit}</p>
                )}
                <button
                  type="button"
                  onClick={() => openConsultation(appointment)}
                  className="superadmin-profile-primary-btn mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold"
                >
                  <Stethoscope size={14} aria-hidden="true" /> Start consultation
                </button>
              </article>
            ))}
          </div>
        ) : !error ? (
          <p className="superadmin-text-muted px-5 py-12 text-center text-sm">
            {search ? "No patients match your search." : "No patients are assigned to you for consultation today."}
          </p>
        ) : null}
      </section>
    </main>
  );
}
