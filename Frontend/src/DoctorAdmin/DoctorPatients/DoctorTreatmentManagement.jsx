import { useEffect, useState } from "react";
import { CalendarDays, ClipboardList, Eye, FlaskConical, Pill, Search, Stethoscope, UserRound, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import LabTestAssignmentModal from "./LabTestAssignmentModal";
import MedicationPrescriptionModal from "./MedicationPrescriptionModal";

const PAGE_SIZE = 12;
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
  if (!value) return "—";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function DoctorTreatmentManagement() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [prescriptionPatient, setPrescriptionPatient] = useState(null);
  const [assigningPatient, setAssigningPatient] = useState(null);
  const [editingPatient, setEditingPatient] = useState(null);
  const [newStatus, setNewStatus] = useState("Registered");
  const [doctorNotes, setDoctorNotes] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [requestState, setRequestState] = useState({
    key: "",
    patients: [],
    pagination: { total: 0, totalPages: 1 },
    loading: true,
    error: "",
  });
  const requestKey = `${page}:${search.trim()}:${refreshKey}`;

  useEffect(() => {
    const controller = new AbortController();
    const params = { page, pageSize: PAGE_SIZE };
    if (search.trim()) params.q = search.trim();
    api.get("/doctor/patients", { params, signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.patients) || !data?.pagination) {
          throw new TypeError("Assigned patient response is invalid.");
        }
        setRequestState({
          key: requestKey,
          patients: data.patients,
          pagination: data.pagination,
          loading: false,
          error: "",
        });
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setRequestState({
          key: requestKey,
          patients: [],
          pagination: { total: 0, totalPages: 1 },
          loading: false,
          error: requestError.response?.data?.message || "Could not load assigned patients.",
        });
      });
    return () => controller.abort();
  }, [page, requestKey, refreshKey, search]);

  const isCurrentRequest = requestState.key === requestKey;
  const loading = !isCurrentRequest || requestState.loading;
  const error = isCurrentRequest ? requestState.error : "";
  const patients = isCurrentRequest ? requestState.patients : [];
  const pagination = isCurrentRequest ? requestState.pagination : { total: 0, totalPages: 1 };

  const openStatusEditor = (patient) => {
    setEditingPatient(patient);
    setNewStatus(patient.status || "Registered");
    setDoctorNotes(patient.doctorNotes || "");
    setFollowUpDate(patient.followUpDate || "");
    setStatusError("");
  };

  const saveStatus = async (event) => {
    event.preventDefault();
    if (!editingPatient) return;
    setSavingStatus(true);
    setStatusError("");
    try {
      const { data } = await api.put(`/doctor/patients/${editingPatient.id}/status`, {
        newStatus,
        doctorNotes,
        followUpDate,
      });
      setRequestState((current) => ({
        ...current,
        patients: current.patients.map((patient) => (
          patient.id === editingPatient.id ? { ...patient, ...data.patient } : patient
        )),
      }));
      setEditingPatient(null);
      toast.success(data.message || "Patient status updated.");
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not update patient status.";
      setStatusError(message);
      toast.error(message);
    } finally {
      setSavingStatus(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-5 pb-8">
      <header className="superadmin-dashboard-hero flex flex-wrap items-center justify-between gap-5 rounded-3xl border px-6 py-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">Doctor consultation</p>
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">Treatment Management</h1>
          <p className="mt-2 text-sm text-white/75">Open a treatment workspace or create a prescription for an assigned patient.</p>
        </div>
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white">
          <Stethoscope size={25} aria-hidden="true" />
        </span>
      </header>

      <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] p-5">
          <div>
            <h2 className="superadmin-heading text-sm font-black">My assigned patients</h2>
            <p className="superadmin-text-muted mt-1 text-xs">Only patients assigned to your doctor account are listed.</p>
          </div>
          <label className="relative block w-full sm:max-w-sm">
            <Search size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search patient name, ID, or mobile"
              aria-label="Search assigned patients for treatment"
              className="superadmin-profile-input w-full rounded-xl border py-2.5 pl-9 pr-3 text-xs"
            />
          </label>
        </div>

        {error && <p role="alert" className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">{error}</p>}

        {loading ? (
          <div role="status" aria-label="Loading assigned patients" className="grid gap-3 p-5 md:grid-cols-2">
            {[1, 2, 3, 4].map((item) => <div key={item} className="superadmin-skeleton h-32 animate-pulse rounded-2xl" />)}
          </div>
        ) : !error && patients.length ? (
          <div className="grid gap-3 p-5 md:grid-cols-2">
            {patients.map((patient) => (
              <article key={patient.id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                      <UserRound size={17} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="superadmin-heading truncate text-sm font-bold">
                        {[patient.firstName, patient.lastName].filter(Boolean).join(" ") || "Patient"}
                      </h3>
                      <p className="superadmin-text-muted mt-1 truncate text-[10px]">
                        {patient.patientCode || patient.id}{patient.department ? ` · ${patient.department}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[9px] font-bold text-blue-800">
                    {patient.status || "Registered"}
                  </span>
                </div>
                <div className="superadmin-text-muted mt-4 flex flex-wrap items-center justify-between gap-3 text-[10px]">
                  <span>{patient.mobileNumber || "No phone number"}</span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays size={12} aria-hidden="true" /> {formatDate(patient.statusUpdatedAt)}
                  </span>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/doctor/patients/${encodeURIComponent(patient.id)}`)}
                    className="superadmin-action-pill inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold"
                  >
                    <Eye size={14} aria-hidden="true" /> View patient
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/doctor/patients/${encodeURIComponent(patient.id)}/treatment`)}
                    className="superadmin-profile-primary-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold"
                  >
                    <Stethoscope size={14} aria-hidden="true" /> Open treatment
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrescriptionPatient(patient)}
                    className="superadmin-action-pill inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold"
                  >
                    <Pill size={14} aria-hidden="true" /> Create prescription
                  </button>
                  <button
                    type="button"
                    onClick={() => openStatusEditor(patient)}
                    className="superadmin-action-pill inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold"
                  >
                    <ClipboardList size={14} aria-hidden="true" /> Update status
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssigningPatient(patient)}
                    className="superadmin-action-pill inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold"
                  >
                    <FlaskConical size={14} aria-hidden="true" /> Assign lab test
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : !error ? (
          <p className="superadmin-text-muted px-5 py-12 text-center text-sm">
            {search ? "No assigned patients match your search." : "No patients are currently assigned to you."}
          </p>
        ) : null}

        {!loading && !error && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[var(--color-border)] px-5 py-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="superadmin-action-pill rounded-lg border px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <span className="superadmin-text-muted text-xs">Page {page} of {pagination.totalPages} · {pagination.total} patients</span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
              className="superadmin-action-pill rounded-lg border px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </section>
      {prescriptionPatient && (
        <MedicationPrescriptionModal
          initialPatient={prescriptionPatient}
          onClose={() => setPrescriptionPatient(null)}
        />
      )}
      {assigningPatient && (
        <LabTestAssignmentModal
          patient={assigningPatient}
          onClose={() => setAssigningPatient(null)}
          onAssigned={() => setRefreshKey((current) => current + 1)}
        />
      )}
      {editingPatient && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-[#031326]/70 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="treatment-patient-status-title"
            className="superadmin-dashboard-panel my-auto w-full max-w-xl rounded-3xl border p-5 shadow-2xl sm:p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Patient status</p>
                <h2 id="treatment-patient-status-title" className="superadmin-heading mt-1 text-xl font-black">
                  Update {[editingPatient.firstName, editingPatient.lastName].filter(Boolean).join(" ")}
                </h2>
                <p className="superadmin-text-muted mt-1 text-xs">{editingPatient.patientCode || "Patient record"}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPatient(null)}
                aria-label="Close status update"
                className="superadmin-action-pill rounded-lg border p-2"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <p className="superadmin-text-muted mb-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 py-3 text-xs">
              Current status: <strong className="superadmin-heading">{editingPatient.status || "Registered"}</strong>
            </p>
            {statusError && (
              <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {statusError}
              </p>
            )}
            <form onSubmit={saveStatus} className="space-y-4">
              <label className="block">
                <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">New status</span>
                <select
                  required
                  value={newStatus}
                  onChange={(event) => setNewStatus(event.target.value)}
                  className="superadmin-profile-input w-full rounded-xl border px-3 py-3 text-sm"
                >
                  {PATIENT_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Doctor notes</span>
                <textarea
                  value={doctorNotes}
                  onChange={(event) => setDoctorNotes(event.target.value)}
                  maxLength={5000}
                  rows={4}
                  placeholder="Add clinical notes for this status update"
                  className="superadmin-profile-input w-full resize-y rounded-xl border px-3 py-3 text-sm"
                />
              </label>
              <label className="block">
                <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Follow-up date</span>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(event) => setFollowUpDate(event.target.value)}
                  className="superadmin-profile-input w-full rounded-xl border px-3 py-3 text-sm"
                />
              </label>
              <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                <button
                  type="button"
                  disabled={savingStatus}
                  onClick={() => setEditingPatient(null)}
                  className="superadmin-action-pill rounded-xl border px-4 py-2.5 text-xs font-bold disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStatus}
                  className="superadmin-profile-primary-btn rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-50"
                >
                  {savingStatus ? "Saving..." : "Save status"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
