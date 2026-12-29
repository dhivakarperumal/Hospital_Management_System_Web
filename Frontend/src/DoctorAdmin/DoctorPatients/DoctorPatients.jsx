import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  ClipboardList,
  Eye,
  FileClock,
  FileText,
  FlaskConical,
  History,
  Pill,
  Phone,
  RefreshCw,
  Search,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import LabTestAssignmentModal from "./LabTestAssignmentModal";
import LabRequestedPatientModal from "./LabRequestedPatientModal";
import MedicationPrescriptionModal from "./MedicationPrescriptionModal";
import { getLabTestDisplayStatus, getLabTestStatusClass } from "./labTestDisplay";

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
const PAGE_SIZE = 25;
const PATIENT_LIST_MODE_STATUSES = {
  pending: ["Registered", "Waiting"],
  discharged: ["Discharged"],
};
const NO_PRESET_STATUSES = [];

const STATUS_BADGES = {
  Registered: "border-slate-200 bg-slate-50 text-slate-700",
  Waiting: "border-amber-200 bg-amber-50 text-amber-800",
  "In Consultation": "border-blue-200 bg-blue-50 text-blue-800",
  "Diagnosis Completed": "border-cyan-200 bg-cyan-50 text-cyan-800",
  "Lab Test Requested": "border-violet-200 bg-violet-50 text-violet-800",
  "Lab Results Received": "border-indigo-200 bg-indigo-50 text-indigo-800",
  "Treatment Started": "border-teal-200 bg-teal-50 text-teal-800",
  "Under Observation": "border-orange-200 bg-orange-50 text-orange-800",
  Referred: "border-rose-200 bg-rose-50 text-rose-800",
  "Follow-up Required": "border-yellow-200 bg-yellow-50 text-yellow-800",
  Discharged: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Cancelled: "border-red-200 bg-red-50 text-red-800",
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

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function StatusBadge({ status }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold ${STATUS_BADGES[status] || STATUS_BADGES.Registered}`}>
      {status || "Registered"}
    </span>
  );
}

function groupLabAssignmentsByTechnician(assignments = []) {
  const grouped = new Map();
  for (const assignment of assignments) {
    const key = String(assignment.employeeId || assignment.employeeName || assignment.itemId);
    if (!grouped.has(key)) {
      grouped.set(key, {
        employeeName: assignment.employeeName,
        statuses: [],
      });
    }
    const group = grouped.get(key);
    const status = assignment.status || "Unknown";
    const label = getLabTestDisplayStatus(status);
    if (!group.statuses.some((item) => item.label === label)) {
      group.statuses.push({ label, status });
    }
  }
  return Array.from(grouped.values());
}

export default function DoctorPatients({ treatmentManagement = false, patientListMode = "all" }) {
  const navigate = useNavigate();
  const presetStatuses = PATIENT_LIST_MODE_STATUSES[patientListMode] || NO_PRESET_STATUSES;
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [editingPatient, setEditingPatient] = useState(null);
  const [newStatus, setNewStatus] = useState("");
  const [doctorNotes, setDoctorNotes] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [historyPatient, setHistoryPatient] = useState(null);
  const [statusHistory, setStatusHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [selectingLabPatient, setSelectingLabPatient] = useState(false);
  const [assigningPatient, setAssigningPatient] = useState(null);
  const [creatingPrescription, setCreatingPrescription] = useState(false);
  const [prescriptionPatient, setPrescriptionPatient] = useState(null);

  const refreshPatients = useCallback(async () => {
    setRefreshing(true);
    setRefreshKey((current) => current + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = { page, pageSize: PAGE_SIZE };
    if (search.trim()) params.q = search.trim();
    if (presetStatuses.length) params.statuses = presetStatuses.join(",");
    else if (statusFilter) params.status = statusFilter;
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    api.get("/doctor/patients", { params, signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.patients) || !data?.pagination) {
          throw new TypeError("Patient status list response is invalid.");
        }
        setPatients(data.patients);
        setPagination(data.pagination);
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load assigned patients:", requestError);
        setError(requestError.response?.data?.message || "Could not load your assigned patients.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => controller.abort();
  }, [fromDate, page, presetStatuses, refreshKey, search, statusFilter, toDate]);

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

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
      await api.put(`/doctor/patients/${editingPatient.id}/status`, {
        newStatus,
        doctorNotes,
        followUpDate,
      });
      setEditingPatient(null);
      setPage(1);
      setRefreshKey((current) => current + 1);
      toast.success("Patient status updated.");
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not update patient status.";
      setStatusError(message);
      toast.error(message);
    } finally {
      setSavingStatus(false);
    }
  };

  const openHistory = async (patient) => {
    setHistoryPatient(patient);
    setStatusHistory([]);
    setHistoryError("");
    setHistoryLoading(true);
    try {
      const { data } = await api.get(`/doctor/patients/${patient.id}/status-history`);
      if (!Array.isArray(data?.history)) throw new TypeError("Patient status history response is invalid.");
      setStatusHistory(data.history);
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not load patient status history.";
      setHistoryError(message);
      toast.error(message);
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <section className="superadmin-dashboard-hero flex flex-wrap items-center justify-between gap-5 rounded-3xl border px-6 py-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">Doctor portal</p>
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">
            {treatmentManagement
              ? "Treatment Management"
              : patientListMode === "pending"
                ? "Pending Patients"
                : patientListMode === "discharged"
                  ? "Discharge Patients"
                  : "My Assigned Patients"}
          </h1>
          <p className="mt-2 text-sm text-white/75">
            {treatmentManagement
              ? "View assigned patients, update their treatment status, and open patient care actions."
              : patientListMode === "pending"
                ? "Patients with Registered or Waiting status assigned to your doctor account."
                : patientListMode === "discharged"
                  ? "Patients with Discharged status assigned to your doctor account."
                  : "Only patients assigned to your doctor account are listed."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectingLabPatient(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-800"
          >
            <FlaskConical size={14} aria-hidden="true" />
            Assign Lab Test
          </button>
          <button
            type="button"
            onClick={() => {
              setPrescriptionPatient(null);
              setCreatingPrescription(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-800"
          >
            <Pill size={14} aria-hidden="true" />
            Medication Prescription
          </button>
          <button
            type="button"
            onClick={() => void refreshPatients()}
            disabled={refreshing || loading}
            className="superadmin-hero-secondary-button inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Refreshing" : "Refresh"}
          </button>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border">
        <div className="space-y-4 border-b border-[var(--color-border)] px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
            <span className="superadmin-metric-forest flex h-10 w-10 items-center justify-center rounded-xl">
              <Users size={18} />
            </span>
            <div>
              <h2 className="superadmin-heading text-base font-black">
                {patientListMode === "pending"
                  ? "Pending patient list"
                  : patientListMode === "discharged"
                    ? "Discharged patient list"
                    : "Assigned patient list"}
              </h2>
              <p className="superadmin-text-muted mt-1 text-xs">
                {pagination.total} {patientListMode === "pending" ? "pending" : patientListMode === "discharged" ? "discharged" : "assigned"} patients
              </p>
            </div>
          </div>
            <span className="superadmin-text-muted text-[11px]">
              Showing page {pagination.page} of {pagination.totalPages}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="relative block sm:col-span-2">
              <Search size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search name, patient ID, or mobile"
                aria-label="Search assigned patients"
                className="superadmin-profile-input w-full rounded-xl border py-2.5 pl-9 pr-3 text-xs"
              />
            </label>
            {presetStatuses.length ? (
              <div>
                <span className="superadmin-text-subtle mb-1 block text-[10px] font-bold uppercase tracking-wider">Patient status</span>
                <p className="superadmin-text-muted rounded-xl border border-[var(--color-border)] px-3 py-2.5 text-xs">
                  {presetStatuses.join(" + ")}
                </p>
              </div>
            ) : (
              <label className="block">
                <span className="superadmin-text-subtle mb-1 block text-[10px] font-bold uppercase tracking-wider">Patient status</span>
                <select
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value);
                    setPage(1);
                  }}
                  className="superadmin-profile-input w-full rounded-xl border px-3 py-2.5 text-xs"
                >
                  <option value="">All statuses</option>
                  {PATIENT_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-2 sm:col-span-2 xl:col-span-1">
              <label className="block">
                <span className="superadmin-text-subtle mb-1 block text-[10px] font-bold uppercase tracking-wider">Updated from</span>
                <input
                  type="date"
                  value={fromDate}
                  max={toDate || undefined}
                  onChange={(event) => {
                    setFromDate(event.target.value);
                    setPage(1);
                  }}
                  className="superadmin-profile-input w-full rounded-xl border px-2.5 py-2.5 text-xs"
                />
              </label>
              <label className="block">
                <span className="superadmin-text-subtle mb-1 block text-[10px] font-bold uppercase tracking-wider">Updated to</span>
                <input
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(event) => {
                    setToDate(event.target.value);
                    setPage(1);
                  }}
                  className="superadmin-profile-input w-full rounded-xl border px-2.5 py-2.5 text-xs"
                />
              </label>
            </div>
            {(search || statusFilter || fromDate || toDate) && (
              <button
                type="button"
                onClick={clearFilters}
                className="superadmin-action-pill rounded-xl border px-3 py-2 text-xs font-bold sm:col-span-2 xl:col-span-4"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 p-5" role="status" aria-label="Loading patients">
            <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
            <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
            <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
          </div>
        ) : patients.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1500px] text-left text-xs">
              <thead className="superadmin-text-subtle bg-[var(--color-background)] text-[10px] font-bold uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-5 py-3">Patient</th>
                  <th scope="col" className="px-4 py-3">Patient ID</th>
                  <th scope="col" className="px-4 py-3">Department</th>
                  <th scope="col" className="px-4 py-3">Mobile</th>
                  <th scope="col" className="px-4 py-3">Visit date</th>
                  <th scope="col" className="px-4 py-3">Patient status</th>
                  <th scope="col" className="px-4 py-3">Lab tests</th>
                  <th scope="col" className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {patients.map((patient) => (
                  <tr key={patient.id} className="superadmin-table-row">
                    <td className="px-5 py-3">
                      <span className="superadmin-heading font-bold">
                        {[patient.firstName, patient.lastName].filter(Boolean).join(" ") || "Patient"}
                      </span>
                    </td>
                    <td className="superadmin-text-muted px-4 py-3">{patient.patientCode || "—"}</td>
                    <td className="superadmin-text-muted px-4 py-3">{patient.department || "—"}</td>
                    <td className="px-4 py-3">
                      {patient.mobileNumber ? (
                        <a className="superadmin-text-muted inline-flex items-center gap-1.5 hover:text-[var(--color-primary)]" href={`tel:${patient.mobileNumber}`}>
                          <Phone size={12} aria-hidden="true" />
                          {patient.mobileNumber}
                        </a>
                      ) : "—"}
                    </td>
                    <td className="superadmin-text-muted px-4 py-3">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays size={12} aria-hidden="true" />
                        {formatDate(patient.statusUpdatedAt)}
                      </span>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={patient.status} /></td>
                    <td className="px-4 py-3">
                      {patient.labAssignments?.length ? (
                        <div className="min-w-52 space-y-2">
                          {groupLabAssignmentsByTechnician(patient.labAssignments).map((technician, index) => (
                            <div key={`${technician.employeeName || "lab-technician"}-${index}`} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] p-2.5">
                              <p className="superadmin-text-subtle text-[9px] font-bold uppercase tracking-wide">Lab technician</p>
                              <p className="superadmin-heading mt-0.5 text-[11px] font-bold">
                                {technician.employeeName || "Name unavailable"}
                              </p>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {technician.statuses.map(({ label, status }) => (
                                  <span key={label} className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[9px] font-bold ${getLabTestStatusClass(status)}`}>
                                    {label}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="superadmin-text-muted text-[10px]">No lab tests assigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/doctor/patients/${encodeURIComponent(patient.id)}`)}
                          className="superadmin-action-pill inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-bold"
                        >
                          <Eye size={12} aria-hidden="true" /> View Patient
                        </button>
                        <button
                          type="button"
                          onClick={() => openStatusEditor(patient)}
                          className="superadmin-profile-primary-btn inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[10px] font-bold"
                        >
                          <ClipboardList size={12} aria-hidden="true" /> Update Status
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPrescriptionPatient(patient);
                            setCreatingPrescription(true);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-2.5 py-2 text-[10px] font-bold text-white transition hover:bg-indigo-800"
                        >
                          <Pill size={12} aria-hidden="true" /> Prescription
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/doctor/patients/${encodeURIComponent(patient.id)}/treatment`)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-700 px-2.5 py-2 text-[10px] font-bold text-white transition hover:bg-cyan-800"
                        >
                          <Stethoscope size={12} aria-hidden="true" /> Treatment
                        </button>
                        <button
                          type="button"
                          onClick={() => setAssigningPatient(patient)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-2.5 py-2 text-[10px] font-bold text-white transition hover:bg-teal-800"
                        >
                          <FlaskConical size={12} aria-hidden="true" /> Assign Lab Test
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/doctor/lab-reports?patientId=${encodeURIComponent(patient.id)}`)}
                          className="superadmin-action-pill inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-bold"
                        >
                          <FileText size={12} aria-hidden="true" /> View Lab Reports
                        </button>
                        <button
                          type="button"
                          onClick={() => void openHistory(patient)}
                          aria-label={`View status history for ${patient.firstName} ${patient.lastName}`}
                          className="superadmin-action-pill inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-bold"
                        >
                          <History size={12} aria-hidden="true" /> History
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="superadmin-text-muted px-5 py-10 text-center text-sm">
            {patientListMode === "pending"
              ? search || fromDate || toDate
                ? "No pending patients match these filters."
                : "No Registered or Waiting patients are currently assigned to you."
              : patientListMode === "discharged"
                ? search || fromDate || toDate
                  ? "No discharged patients match these filters."
                  : "No discharged patients are currently assigned to you."
                : search || statusFilter || fromDate || toDate
                  ? "No assigned patients match these filters."
                  : "No patients are currently assigned to you."}
          </p>
        )}
        {!loading && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[var(--color-border)] px-5 py-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="superadmin-action-pill rounded-lg border px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <span className="superadmin-text-muted text-xs">Page {page} of {pagination.totalPages}</span>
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

      {selectingLabPatient && (
        <LabRequestedPatientModal
          onClose={() => setSelectingLabPatient(false)}
          onSelect={(patient) => {
            setSelectingLabPatient(false);
            setAssigningPatient(patient);
          }}
        />
      )}
      {creatingPrescription && (
        <MedicationPrescriptionModal
          initialPatient={prescriptionPatient}
          onClose={() => {
            setCreatingPrescription(false);
            setPrescriptionPatient(null);
          }}
        />
      )}
      {assigningPatient && (
        <LabTestAssignmentModal
          patient={assigningPatient}
          onClose={() => setAssigningPatient(null)}
          onAssigned={() => {
            setPage(1);
            setRefreshKey((current) => current + 1);
          }}
        />
      )}

      {editingPatient && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-[#031326]/70 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="patient-status-dialog-title"
            className="superadmin-dashboard-panel my-auto w-full max-w-xl rounded-3xl border p-5 shadow-2xl sm:p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Patient status</p>
                <h2 id="patient-status-dialog-title" className="superadmin-heading mt-1 text-xl font-black">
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
            <div className="mb-4 flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 py-3">
              <span className="superadmin-text-muted text-xs font-semibold">Current status</span>
              <StatusBadge status={editingPatient.status} />
            </div>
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
                <span className="superadmin-text-muted mt-1 block text-right text-[10px]">{doctorNotes.length}/5000</span>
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
                  className="superadmin-action-pill rounded-xl border px-4 py-2.5 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStatus}
                  className="superadmin-profile-primary-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold disabled:cursor-wait disabled:opacity-60"
                >
                  <ClipboardList size={14} aria-hidden="true" />
                  {savingStatus ? "Saving..." : "Save status"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {historyPatient && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-[#031326]/70 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="patient-history-dialog-title"
            className="superadmin-dashboard-panel my-auto max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-3xl border shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] p-5">
              <div>
                <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Audit timeline</p>
                <h2 id="patient-history-dialog-title" className="superadmin-heading mt-1 text-xl font-black">
                  Status history
                </h2>
                <p className="superadmin-text-muted mt-1 text-xs">
                  {[historyPatient.firstName, historyPatient.lastName].filter(Boolean).join(" ")}
                  {historyPatient.patientCode ? ` · ${historyPatient.patientCode}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryPatient(null)}
                aria-label="Close status history"
                className="superadmin-action-pill rounded-lg border p-2"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            {historyError && <p role="alert" className="m-4 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{historyError}</p>}
            <div className="max-h-[65vh] space-y-3 overflow-y-auto p-5">
              {historyLoading ? (
                <div className="space-y-3" role="status" aria-label="Loading status history">
                  <div className="superadmin-skeleton h-20 animate-pulse rounded-xl" />
                  <div className="superadmin-skeleton h-20 animate-pulse rounded-xl" />
                </div>
              ) : statusHistory.length ? statusHistory.map((entry, index) => (
                <article key={`${entry.createdAt}-${index}`} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {entry.oldStatus ? <StatusBadge status={entry.oldStatus} /> : <span className="superadmin-text-muted text-xs">Initial status</span>}
                      <span className="superadmin-text-muted">→</span>
                      <StatusBadge status={entry.newStatus} />
                    </div>
                    <span className="superadmin-text-muted inline-flex items-center gap-1.5 text-[10px]">
                      <FileClock size={12} aria-hidden="true" /> {formatDateTime(entry.createdAt)}
                    </span>
                  </div>
                  {entry.doctorNotes && <p className="superadmin-text-muted mt-3 whitespace-pre-wrap text-xs">{entry.doctorNotes}</p>}
                  <div className="superadmin-text-subtle mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px]">
                    <span>Updated by: {entry.updatedByRole} ({entry.updatedBy})</span>
                    {entry.followUpDate && <span>Follow-up: {formatDate(entry.followUpDate)}</span>}
                  </div>
                </article>
              )) : !historyError && (
                <p className="superadmin-text-muted py-8 text-center text-sm">No status updates have been recorded.</p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
