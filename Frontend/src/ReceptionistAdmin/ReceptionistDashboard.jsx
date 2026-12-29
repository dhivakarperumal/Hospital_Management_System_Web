import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CalendarCheck2,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  RefreshCw,
  UserCheck,
  UserPlus,
  UsersRound,
} from "lucide-react";
import { toast } from "react-hot-toast";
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

const SUMMARY_CARDS = [
  { key: "today", label: "Today's Appointments", icon: CalendarCheck2, tone: "teal" },
  { key: "registeredPatients", label: "Registered Patients", icon: UsersRound, tone: "slate" },
  { key: "upcoming", label: "Upcoming", icon: CalendarClock, tone: "blue" },
  { key: "newPatients", label: "New Patient Records", icon: UserPlus, tone: "purple" },
  { key: "confirmed", label: "Confirmed", icon: CheckCircle2, tone: "green" },
  { key: "waiting", label: "Waiting Patients", icon: UsersRound, tone: "amber" },
  { key: "completed", label: "Completed", icon: CheckCircle2, tone: "purple" },
  { key: "activePatients", label: "Active Patients", icon: UserCheck, tone: "green" },
  { key: "total", label: "Total Appointments", icon: CalendarClock, tone: "slate" },
];

const CARD_TONES = {
  teal: "bg-teal-50 text-teal-700 ring-teal-100",
  blue: "bg-sky-50 text-sky-700 ring-sky-100",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  amber: "bg-amber-50 text-amber-700 ring-amber-100",
  purple: "bg-violet-50 text-violet-700 ring-violet-100",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
};

function formatTime(value) {
  if (!value) return "—";
  const [hour, minute] = String(value).slice(0, 5).split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return String(value);
  return new Date(2000, 0, 1, hour, minute).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function statusClass(status) {
  switch (String(status || "").toLowerCase()) {
    case "confirmed":
    case "completed":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "checked-in":
    case "waiting":
    case "in consultation":
      return "bg-amber-50 text-amber-700 ring-amber-200";
    case "cancelled":
    case "no-show":
      return "bg-rose-50 text-rose-700 ring-rose-200";
    default:
      return "bg-sky-50 text-sky-700 ring-sky-200";
  }
}

export default function ReceptionistDashboard() {
  const [summary, setSummary] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [branchName, setBranchName] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [todayLabel] = useState(() => new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }));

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

      setSummary({
        ...EMPTY_SUMMARY,
        ...nextSummary,
        registeredPatients: Number(patientSummary.total || 0),
        newPatients: Number(patientSummary.newPatients || 0),
        activePatients: Number(patientSummary.active || 0),
      });
      setAppointments(todayList);
      setBranchName(contextResponse.data?.branch?.name || "");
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
        <div className="h-48 animate-pulse rounded-3xl bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {SUMMARY_CARDS.map((card) => (
            <div key={card.key} className="h-28 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#082B59] via-[#0b4972] to-[#009F96] px-5 py-7 text-white shadow-lg sm:px-8 sm:py-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border-[35px] border-white/10" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-teal-100">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-300" />
              Receptionist Dashboard{branchName ? ` · ${branchName}` : ""}
            </p>
            <h2 className="mt-4 text-2xl font-black tracking-tight sm:text-4xl">Welcome to your front desk</h2>
            <p className="mt-2 text-sm text-blue-50/90">{todayLabel} · Manage appointments and patient arrivals.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/receptionist/patients/add"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/20"
            >
              <UserPlus size={17} aria-hidden="true" />
              Register Patient
            </Link>
            <Link
              to="/receptionist/appointments/add"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-[#082B59] shadow-md transition hover:-translate-y-0.5 hover:bg-teal-50"
            >
              <CalendarPlus size={17} aria-hidden="true" />
              Book Appointment
            </Link>
            <button
              type="button"
              onClick={() => void loadDashboard(true)}
              disabled={refreshing}
              aria-label="Refresh dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/20 disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <span className="inline-flex items-center gap-2 font-semibold">
            <AlertCircle size={18} aria-hidden="true" />
            {error}
          </span>
          <button type="button" onClick={() => void loadDashboard(true)} className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-rose-700 ring-1 ring-rose-200">
            Try again
          </button>
        </div>
      )}

      <TodayAttendanceCard summaryPath="/receptionist/attendance/summary" />

      {summary && (
        <>
          <section aria-label="Appointment summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {SUMMARY_CARDS.map(({ key, label, icon: Icon, tone }) => (
              <article key={key} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-500">{label}</p>
                    <p className="mt-2 text-3xl font-black tracking-tight text-[#082B59]">
                      {Number(summary[key] || 0).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${CARD_TONES[tone]}`}>
                    <Icon size={20} aria-hidden="true" />
                  </span>
                </div>
              </article>
            ))}
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h3 className="text-base font-extrabold text-[#082B59]">Today’s appointments</h3>
                <p className="mt-1 text-xs text-slate-500">Patients scheduled at your authorized branch.</p>
              </div>
              <Link to="/receptionist/appointments" className="text-sm font-bold text-[#00877F] hover:text-[#006f68]">
                View all appointments
              </Link>
            </div>

            {appointments.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Time</th>
                      <th className="px-5 py-3">Patient</th>
                      <th className="px-5 py-3">Doctor</th>
                      <th className="px-5 py-3">Appointment ID</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {appointments.slice(0, 8).map((appointment) => (
                      <tr key={appointment.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-5 py-3.5 font-bold text-[#082B59]">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock3 size={14} className="text-slate-400" aria-hidden="true" />
                            {formatTime(appointment.appointment_time)}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-bold text-slate-800">{appointment.patient_name || "Patient"}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{appointment.patient_mobile || "—"}</p>
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">{appointment.doctor_name || "—"}</td>
                        <td className="px-5 py-3.5 font-semibold text-slate-600">{appointment.appointment_code || "—"}</td>
                        <td className="px-5 py-3.5">
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${statusClass(appointment.status)}`}>
                            {appointment.status || "Booked"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="px-5 py-12 text-center">
                <CalendarClock size={30} className="mx-auto text-slate-300" aria-hidden="true" />
                <p className="mt-3 text-sm font-bold text-slate-700">No appointments scheduled for today.</p>
                <p className="mt-1 text-xs text-slate-500">New bookings will appear here as they are created.</p>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
