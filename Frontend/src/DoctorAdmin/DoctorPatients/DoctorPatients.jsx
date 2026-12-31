import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock3,
  Eye,
  FileClock,
  FileText,
  FlaskConical,
  History,
  LayoutGrid,
  List,
  LoaderCircle,
  Pencil,
  Phone,
  Pill,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Stethoscope,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import CustomSelect from "../../Components/CustomSelect.jsx";
import api from "../../api.js";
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

const WAITING_STATUSES = new Set(["Registered", "Waiting"]);
const ATTENTION_STATUSES = new Set(["Follow-up Required", "Referred", "Cancelled"]);

const STATUS_BADGES = {
  Registered: "superadmin-badge-muted",
  Waiting: "superadmin-badge-warning",
  "In Consultation": "border-sky-200 bg-sky-50 text-sky-700",
  "Diagnosis Completed": "border-cyan-200 bg-cyan-50 text-cyan-700",
  "Lab Test Requested": "border-violet-200 bg-violet-50 text-violet-700",
  "Lab Results Received": "border-indigo-200 bg-indigo-50 text-indigo-700",
  "Treatment Started": "superadmin-table-cell-accent",
  "Under Observation": "superadmin-badge-orange",
  Referred: "superadmin-badge-danger",
  "Follow-up Required": "superadmin-badge-warning",
  Discharged: "superadmin-badge-success",
  Cancelled: "superadmin-badge-danger",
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

function getLocalDateKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function normalizeDateInput(value) {
  const date = String(value ?? "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "";
}

function normalizeDoctorNotes(value) {
  const notes = String(value ?? "");
  return notes.trim().toLowerCase() === "null" ? "" : notes;
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function formatVisitShort(visitType) {
  const raw = String(visitType || "").trim();
  if (!raw) return "—";
  const match = raw.match(/^([A-Za-z]+)\s*\(/);
  return match ? match[1] : raw;
}

function getPatientName(patient) {
  return [patient?.firstName, patient?.lastName].filter(Boolean).join(" ").trim() || "Patient";
}

function getInitials(value) {
  return String(value || "PT")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "PT";
}

function StatusBadge({ status }) {
  const label = status || "Registered";
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        STATUS_BADGES[label] || STATUS_BADGES.Registered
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

function Modal({
  title,
  subtitle,
  kicker,
  icon: Icon,
  onClose,
  children,
  footer,
  className = "max-w-xl",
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
  const [viewMode, setViewMode] = useState("table");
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
  const [minimumFollowUpDate] = useState(getLocalDateKey);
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
  const [deletingPatientId, setDeletingPatientId] = useState(null);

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

  const summary = useMemo(() => {
    let waiting = 0;
    let activeCare = 0;
    let attention = 0;
    for (const patient of patients) {
      const status = patient.status || "Registered";
      if (WAITING_STATUSES.has(status)) waiting += 1;
      else if (ATTENTION_STATUSES.has(status)) attention += 1;
      else activeCare += 1;
    }
    return {
      total: Number(pagination.total || 0),
      waiting: patientListMode === "pending" ? Number(pagination.total || 0) : waiting,
      activeCare: patientListMode === "discharged" ? Number(pagination.total || 0) : activeCare,
      attention,
    };
  }, [pagination.total, patientListMode, patients]);

  const hasFilters = Boolean(search.trim() || statusFilter || fromDate || toDate);

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  const openStatusEditor = (patient, initialStatus = patient.status || "Registered") => {
    setEditingPatient(patient);
    setNewStatus(initialStatus);
    setDoctorNotes(normalizeDoctorNotes(patient.doctorNotes));
    setFollowUpDate(
      initialStatus === "Follow-up Required"
        ? normalizeDateInput(patient.followUpDate)
        : "",
    );
    setStatusError("");
  };

  const saveStatus = async (event) => {
    event.preventDefault();
    if (!editingPatient) return;
    if (newStatus === "Follow-up Required" && !followUpDate) {
      setStatusError("Please select the next follow-up date.");
      toast.error("Please select the next follow-up date.");
      return;
    }
    if (followUpDate && followUpDate < getLocalDateKey()) {
      setStatusError("Follow-up date cannot be in the past.");
      toast.error("Follow-up date cannot be in the past.");
      return;
    }
    setSavingStatus(true);
    setStatusError("");
    try {
      const { data } = await api.put(`/doctor/patients/${editingPatient.id}/status`, {
        newStatus,
        doctorNotes,
        followUpDate,
      });
      setEditingPatient(null);
      setPage(1);
      setRefreshKey((current) => current + 1);
      toast.success(data.message || "Patient status updated.");
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not update patient status.";
      setStatusError(message);
      toast.error(message);
    } finally {
      setSavingStatus(false);
    }
  };

  const updatePatientStatus = async (patient, nextStatus) => {
    if (!nextStatus || nextStatus === patient.status) return;
    if (nextStatus === "Follow-up Required") {
      openStatusEditor(patient, nextStatus);
      return;
    }
    try {
      await api.put(`/doctor/patients/${encodeURIComponent(patient.id)}/status`, {
        newStatus: nextStatus,
        doctorNotes: normalizeDoctorNotes(patient.doctorNotes),
        followUpDate: "",
      });
      setRefreshKey((current) => current + 1);
      toast.success("Patient status updated.");
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Could not update patient status.");
    }
  };

  const deletePatient = async (patient) => {
    const name = getPatientName(patient);
    if (!window.confirm(`Permanently delete ${name} (${patient.patientCode || "patient record"})? This cannot be undone.`)) {
      return;
    }
    setDeletingPatientId(patient.id);
    try {
      const { data } = await api.delete(`/doctor/patients/${encodeURIComponent(patient.id)}`);
      toast.success(data.message || "Patient deleted successfully.");
      if (patients.length === 1 && page > 1) {
        setPage((current) => Math.max(current - 1, 1));
      } else {
        setRefreshKey((current) => current + 1);
      }
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Could not delete patient.");
    } finally {
      setDeletingPatientId(null);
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

  const pageTitle = treatmentManagement
    ? "Treatment Management"
    : patientListMode === "pending"
      ? "Pending Patients"
      : patientListMode === "discharged"
        ? "Discharge Patients"
        : "My Assigned Patients";

  const pageSubtitle = treatmentManagement
    ? "View assigned patients, update their treatment status, and open patient care actions."
    : patientListMode === "pending"
      ? "Patients with Registered or Waiting status assigned to your doctor account."
      : patientListMode === "discharged"
        ? "Patients with Discharged status assigned to your doctor account."
        : "Only patients assigned to your doctor account are listed.";

  const totalItems = Number(pagination.total || 0);
  const firstVisible = patients.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastVisible = patients.length ? firstVisible + patients.length - 1 : 0;

  const renderActionButtons = (patient, compact = false) => {
    const name = getPatientName(patient);
    return (
      <div className="superadmin-shop-view-shell inline-flex flex-wrap items-center gap-0.5 rounded-xl border p-1">
        <button
          type="button"
          title="View patient"
          aria-label={`View patient ${name}`}
          onClick={() => navigate(`/doctor/patients/${encodeURIComponent(patient.id)}`)}
          className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
        >
          <Eye size={15} />
        </button>
        <button
          type="button"
          title="Edit patient"
          aria-label={`Edit patient ${name}`}
          onClick={() => navigate(`/doctor/patients/${encodeURIComponent(patient.id)}/edit`)}
          className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-2 transition"
        >
          <Pencil size={15} />
        </button>
        <button
          type="button"
          title="Delete patient"
          aria-label={`Delete patient ${name}`}
          disabled={deletingPatientId === patient.id}
          onClick={() => void deletePatient(patient)}
          className="superadmin-table-action-danger cursor-pointer rounded-lg border p-2 transition disabled:cursor-wait disabled:opacity-50"
        >
          {deletingPatientId === patient.id ? <LoaderCircle size={15} className="animate-spin" /> : <Trash2 size={15} />}
        </button>
        {!compact && (
          <>
            <button
              type="button"
              title="Update status notes"
              aria-label={`Update status notes for ${name}`}
              onClick={() => openStatusEditor(patient)}
              className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
            >
              <ClipboardList size={15} />
            </button>
            <button
              type="button"
              title="Medication prescription"
              aria-label={`Create prescription for ${name}`}
              onClick={() => {
                setPrescriptionPatient(patient);
                setCreatingPrescription(true);
              }}
              className="superadmin-shop-icon-btn-emerald cursor-pointer rounded-lg p-2 transition"
            >
              <Pill size={15} />
            </button>
            <button
              type="button"
              title="Treatment"
              aria-label={`Open treatment for ${name}`}
              onClick={() => navigate(`/doctor/patients/${encodeURIComponent(patient.id)}/treatment`)}
              className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
            >
              <Stethoscope size={15} />
            </button>
            <button
              type="button"
              title="Assign lab test"
              aria-label={`Assign lab test for ${name}`}
              onClick={() => setAssigningPatient(patient)}
              className="superadmin-shop-icon-btn-emerald cursor-pointer rounded-lg p-2 transition"
            >
              <FlaskConical size={15} />
            </button>
            <button
              type="button"
              title="View lab reports"
              aria-label={`View lab reports for ${name}`}
              onClick={() => navigate(`/doctor/lab-reports?patientId=${encodeURIComponent(patient.id)}`)}
              className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-2 transition"
            >
              <FileText size={15} />
            </button>
            <button
              type="button"
              title="Status history"
              aria-label={`View status history for ${name}`}
              onClick={() => void openHistory(patient)}
              className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
            >
              <History size={15} />
            </button>
          </>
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
        <div className="relative flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-start gap-4">
            <span className="superadmin-profile-code-icon mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner">
              {treatmentManagement ? <Stethoscope size={23} aria-hidden="true" /> : <Users size={23} aria-hidden="true" />}
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Doctor Portal · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                {pageTitle}
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                {pageSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 xl:justify-end">
            {!treatmentManagement && patientListMode === "all" && (
              <button
                type="button"
                onClick={() => navigate("/doctor/patients/add")}
                className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <UserPlus size={15} aria-hidden="true" />
                Add New Patient
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectingLabPatient(true)}
              className="superadmin-hero-secondary-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold backdrop-blur transition"
            >
              <FlaskConical size={15} aria-hidden="true" />
              Assign Lab Test
            </button>
            <button
              type="button"
              onClick={() => {
                setPrescriptionPatient(null);
                setCreatingPrescription(true);
              }}
              className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition hover:-translate-y-0.5"
            >
              <Pill size={15} aria-hidden="true" />
              Medication Prescription
            </button>
            <button
              type="button"
              onClick={() => void refreshPatients()}
              disabled={refreshing || loading}
              className="superadmin-hero-secondary-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold backdrop-blur transition disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
              {refreshing ? "Refreshing" : "Refresh"}
            </button>
          </div>
        </div>
      </section>

      {/* Summary Stat Cards */}
      <section aria-label="Patient summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Patients"
          value={summary.total}
          note={
            patientListMode === "pending"
              ? "Pending assigned"
              : patientListMode === "discharged"
                ? "Discharged records"
                : "Assigned patients"
          }
          icon={Users}
          theme="teal"
        />
        <StatCard
          label="Awaiting Care"
          value={summary.waiting}
          note={patientListMode === "pending" ? "Registered & waiting" : "On current page"}
          icon={Clock3}
          theme="amber"
        />
        <StatCard
          label={patientListMode === "discharged" ? "Discharged" : "Active / Treated"}
          value={summary.activeCare}
          note={patientListMode === "discharged" ? "Discharged patients" : "On current page"}
          icon={CheckCircle2}
          theme="emerald"
        />
        <StatCard
          label="Follow-up / Alert"
          value={summary.attention}
          note="Referred / cancelled (page)"
          icon={ShieldAlert}
          theme="rose"
        />
      </section>

      {/* Search & Filters Bar */}
      <section aria-label="Patient search and filters" className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <div className="space-y-3">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search assigned patients</span>
              <Search className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search by patient name, patient ID, or mobile..."
                className={`superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 text-sm outline-none transition ${search ? "pr-9" : "pr-3.5"}`}
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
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

              {presetStatuses.length ? (
                <span className="superadmin-table-cell-accent inline-flex min-h-10 items-center rounded-xl border px-3 text-xs font-bold">
                  {presetStatuses.join(" + ")}
                </span>
              ) : (
                <div className="relative">
                  <CustomSelect
                    value={statusFilter}
                    onChange={(event) => {
                      setStatusFilter(event.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter by patient status"
                    className="superadmin-profile-input min-h-10 min-w-[165px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                  >
                    <option value="">All statuses</option>
                    {PATIENT_STATUSES.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </CustomSelect>
                  <ChevronDown size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
              )}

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

          <div className="superadmin-divider flex flex-wrap items-center justify-between gap-3 border-t pt-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="superadmin-text-subtle inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide">
                Updated from
                <input
                  type="date"
                  value={fromDate}
                  max={toDate || undefined}
                  onChange={(event) => {
                    setFromDate(event.target.value);
                    setPage(1);
                  }}
                  className="superadmin-profile-input h-9 rounded-xl border px-2.5 text-xs font-semibold normal-case tracking-normal outline-none transition"
                />
              </label>
              <label className="superadmin-text-subtle inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide">
                To
                <input
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(event) => {
                    setToDate(event.target.value);
                    setPage(1);
                  }}
                  className="superadmin-profile-input h-9 rounded-xl border px-2.5 text-xs font-semibold normal-case tracking-normal outline-none transition"
                />
              </label>
            </div>
            <p className="superadmin-text-muted text-xs font-semibold">
              <span className="superadmin-heading font-bold">{totalItems.toLocaleString("en-IN")}</span>{" "}
              {patientListMode === "pending" ? "pending" : patientListMode === "discharged" ? "discharged" : "assigned"}{" "}
              {totalItems === 1 ? "patient" : "patients"}
            </p>
          </div>
        </div>
      </section>

      {/* Patient Table / Grid Container */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        {loading ? (
          <div className="space-y-3 p-5" role="status" aria-label="Loading patients">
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
              onClick={() => void refreshPatients()}
              className="superadmin-profile-primary-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition"
            >
              Try again
            </button>
          </div>
        ) : !patients.length ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
              <Users size={25} aria-hidden="true" />
            </span>
            <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
              {hasFilters ? "No patients match these filters" : "No patients assigned yet"}
            </h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
              {patientListMode === "pending"
                ? hasFilters
                  ? "No pending patients match these filters."
                  : "No Registered or Waiting patients are currently assigned to you."
                : patientListMode === "discharged"
                  ? hasFilters
                    ? "No discharged patients match these filters."
                    : "No discharged patients are currently assigned to you."
                  : hasFilters
                    ? "No assigned patients match these filters."
                    : "No patients are currently assigned to you."}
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
            {patients.map((patient) => {
              const name = getPatientName(patient);
              return (
                <article
                  key={patient.id}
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
                            {patient.patientCode || "—"}
                          </span>
                          <h3 className="superadmin-heading mt-1 truncate font-bold">{name}</h3>
                          <p className="superadmin-text-muted truncate text-xs">{patient.department || "General"}</p>
                        </div>
                      </div>
                      <StatusBadge status={patient.status} />
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Mobile</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">
                          {patient.mobileNumber ? (
                            <a href={`tel:${patient.mobileNumber}`} className="hover:text-[var(--color-primary-dark)] hover:underline">
                              {patient.mobileNumber}
                            </a>
                          ) : "—"}
                        </dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Visit Date</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{formatDate(patient.statusUpdatedAt)}</dd>
                      </div>
                      <div className="superadmin-shop-info-card col-span-2 rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Lab Tests</dt>
                        <dd className="mt-1.5">
                          {patient.labAssignments?.length ? (
                            <div className="space-y-1.5">
                              {groupLabAssignmentsByTechnician(patient.labAssignments).map((technician, index) => (
                                <div key={`${technician.employeeName || "lab"}-${index}`} className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="superadmin-heading text-[11px] font-bold">
                                    {technician.employeeName || "Name unavailable"}
                                  </span>
                                  <div className="flex flex-wrap gap-1">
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
                            <span className="superadmin-text-muted text-[11px]">No lab tests assigned</span>
                          )}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="superadmin-divider mt-4 flex items-center justify-between gap-2 border-t pt-3">
                    {renderActionButtons(patient)}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[1180px] table-auto border-separate border-spacing-0 text-left text-sm">
              <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Patient ID</th>
                  <th scope="col" className="px-4 py-4">Patient</th>
                  <th scope="col" className="px-4 py-4">Department</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Contact</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Type</th>
                  <th scope="col" className="px-4 py-4">Current / Payment Status</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((patient) => {
                  const name = getPatientName(patient);
                  return (
                    <tr key={patient.id} className="superadmin-table-row group/row transition-colors">
                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-1 font-mono text-[11px] font-black">
                          {patient.patientCode || "—"}
                        </span>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-black tracking-wide">
                            {getInitials(name)}
                          </span>
                          <div className="min-w-0">
                            <p className="superadmin-heading truncate font-extrabold uppercase tracking-tight">{name}</p>
                            <p className="superadmin-text-muted mt-0.5 truncate text-xs">
                              {[patient.gender, patient.age ? `${patient.age} yrs` : ""].filter(Boolean).join(" · ") || "—"}
                            </p>
                            <span className="superadmin-badge-success mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold">
                              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
                              Patient {patient.patientStatus || "Active"}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <p className="superadmin-heading text-xs font-bold">{patient.department || "—"}</p>
                        <p className="superadmin-text-muted mt-1 text-xs">{patient.doctorName || "—"}</p>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        {patient.mobileNumber ? (
                          <div>
                            <a
                              href={`tel:${patient.mobileNumber}`}
                              className="superadmin-heading inline-flex items-center gap-2 text-xs font-semibold hover:text-[var(--color-primary-dark)]"
                            >
                              <span className="superadmin-table-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-full border">
                                <Phone size={13} aria-hidden="true" />
                              </span>
                              {patient.mobileNumber}
                            </a>
                            <p className="superadmin-text-muted mt-1 pl-10 text-xs">
                              Reg. {formatDate(patient.registeredAt)}
                            </p>
                          </div>
                        ) : (
                          <span className="superadmin-text-muted text-xs">—</span>
                        )}
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <span className="superadmin-shop-view-shell inline-flex rounded-full border px-3 py-1.5 text-xs font-bold">
                          {patient.patientType || "—"}
                        </span>
                        <p className="superadmin-text-muted mt-1.5 text-xs">{formatVisitShort(patient.visitType)}</p>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <label className="sr-only" htmlFor={`patient-status-${patient.id}`}>
                          Current status for {name}
                        </label>
                        <CustomSelect
                          id={`patient-status-${patient.id}`}
                          value={patient.status || "Registered"}
                          onChange={(event) => void updatePatientStatus(patient, event.target.value)}
                          className="superadmin-profile-input min-h-10 w-full min-w-52 cursor-pointer rounded-xl border px-3 text-xs font-bold outline-none transition"
                        >
                          {PATIENT_STATUSES.map((status) => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </CustomSelect>
                        <p className="superadmin-text-muted mt-1.5 text-xs">
                          Payment: {patient.paymentStatus || "Pending"}
                        </p>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        {renderActionButtons(patient, true)}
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
            Showing <span className="superadmin-heading font-bold">{firstVisible}–{lastVisible}</span> of{" "}
            <span className="superadmin-heading font-bold">{totalItems.toLocaleString("en-IN")}</span>{" "}
            {totalItems === 1 ? "patient" : "patients"}
          </p>
          <div className="flex items-center gap-2">
            <span className="superadmin-text-muted mr-1 text-xs font-semibold">
              Page {pagination.page} of {Math.max(Number(pagination.totalPages || 1), 1)}
            </span>
            <button
              type="button"
              aria-label="Previous page"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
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

      {/* Update Patient Status Modal */}
      {editingPatient && (
        <Modal
          className="max-w-xl"
          disabled={savingStatus}
          icon={ClipboardList}
          kicker="Patient Status"
          title={`Update ${getPatientName(editingPatient)}`}
          subtitle={editingPatient.patientCode || "Patient record"}
          onClose={() => {
            if (!savingStatus) setEditingPatient(null);
          }}
          footer={(
            <>
              <button
                type="button"
                disabled={savingStatus}
                onClick={() => setEditingPatient(null)}
                className="cursor-pointer rounded-xl border border-[var(--color-border)] bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="doctor-patient-status-form"
                disabled={savingStatus}
                className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold transition disabled:cursor-wait disabled:opacity-60"
              >
                {savingStatus ? <LoaderCircle size={15} className="animate-spin" /> : <ClipboardList size={14} aria-hidden="true" />}
                {savingStatus ? "Saving…" : "Save Status"}
              </button>
            </>
          )}
        >
          <div className="space-y-4">
            <div className="superadmin-shop-info-card flex items-center justify-between rounded-xl border px-4 py-3">
              <span className="superadmin-text-muted text-xs font-semibold">Current status</span>
              <StatusBadge status={editingPatient.status} />
            </div>

            {statusError && (
              <p role="alert" className="superadmin-badge-danger rounded-xl border px-3.5 py-2.5 text-xs font-semibold">
                {statusError}
              </p>
            )}

            <form id="doctor-patient-status-form" onSubmit={saveStatus} className="space-y-4">
              <label className="superadmin-profile-label block text-xs font-bold">
                New Status<span className="ml-1 text-[var(--color-primary-dark)]">*</span>
                <span className="relative mt-1.5 block">
                  <CustomSelect
                    required
                    value={newStatus}
                    onChange={(event) => {
                      const nextStatus = event.target.value;
                      setNewStatus(nextStatus);
                      if (nextStatus !== "Follow-up Required") setFollowUpDate("");
                      setStatusError("");
                    }}
                    className="superadmin-profile-input min-h-11 w-full cursor-pointer appearance-none rounded-xl border pl-3.5 pr-9 text-sm font-medium outline-none transition"
                  >
                    {PATIENT_STATUSES.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </CustomSelect>
                  <ChevronDown size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                </span>
              </label>

              <label className="superadmin-profile-label block text-xs font-bold">
                Doctor Notes
                <textarea
                  value={doctorNotes}
                  onChange={(event) => setDoctorNotes(event.target.value)}
                  maxLength={5000}
                  rows={4}
                  placeholder="Enter doctor notes"
                  className="superadmin-profile-input mt-1.5 w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition"
                />
                <span className="superadmin-text-muted mt-1 block text-right text-[10px] font-normal">
                  {doctorNotes.length}/5000
                </span>
              </label>

              <label className="superadmin-profile-label block text-xs font-bold">
                Follow-up Date
                {newStatus === "Follow-up Required" && (
                  <span className="ml-1 text-[var(--color-primary-dark)]">*</span>
                )}
                <input
                  type="date"
                  required={newStatus === "Follow-up Required"}
                  min={newStatus === "Follow-up Required" ? minimumFollowUpDate : undefined}
                  value={followUpDate}
                  onChange={(event) => {
                    setFollowUpDate(event.target.value);
                    setStatusError("");
                  }}
                  onInvalid={(event) => {
                    event.preventDefault();
                    const message = followUpDate && followUpDate < getLocalDateKey()
                      ? "Follow-up date cannot be in the past."
                      : "Please select the next follow-up date.";
                    setStatusError(message);
                    toast.error(message);
                  }}
                  className="superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 text-sm font-medium outline-none transition"
                />
              </label>
            </form>
          </div>
        </Modal>
      )}

      {/* Status History Modal */}
      {historyPatient && (
        <Modal
          className="max-w-2xl"
          icon={History}
          kicker="Audit Timeline"
          title="Status History"
          subtitle={`${getPatientName(historyPatient)}${historyPatient.patientCode ? ` · ${historyPatient.patientCode}` : ""}`}
          onClose={() => setHistoryPatient(null)}
          footer={(
            <button
              type="button"
              onClick={() => setHistoryPatient(null)}
              className="superadmin-action-pill cursor-pointer rounded-xl border px-5 py-2.5 text-xs font-bold transition"
            >
              Close
            </button>
          )}
        >
          <div className="space-y-3">
            {historyError && (
              <p role="alert" className="superadmin-badge-danger rounded-xl border px-3.5 py-2.5 text-xs font-semibold">
                {historyError}
              </p>
            )}
            {historyLoading ? (
              <div className="space-y-3" role="status" aria-label="Loading status history">
                <div className="superadmin-skeleton h-20 animate-pulse rounded-xl" />
                <div className="superadmin-skeleton h-20 animate-pulse rounded-xl" />
              </div>
            ) : statusHistory.length ? statusHistory.map((entry, index) => (
              <article key={`${entry.createdAt}-${index}`} className="superadmin-shop-info-card rounded-2xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {entry.oldStatus ? (
                      <StatusBadge status={entry.oldStatus} />
                    ) : (
                      <span className="superadmin-text-muted text-xs font-semibold">Initial status</span>
                    )}
                    <span className="superadmin-text-muted">→</span>
                    <StatusBadge status={entry.newStatus} />
                  </div>
                  <span className="superadmin-text-muted inline-flex items-center gap-1.5 text-[11px] font-semibold">
                    <FileClock size={12} aria-hidden="true" /> {formatDateTime(entry.createdAt)}
                  </span>
                </div>
                {entry.doctorNotes && (
                  <p className="superadmin-text-body mt-3 whitespace-pre-wrap text-xs leading-5">{entry.doctorNotes}</p>
                )}
                <div className="superadmin-text-subtle mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold">
                  <span>Updated by: {entry.updatedByRole} ({entry.updatedBy})</span>
                  {entry.followUpDate && <span>Follow-up: {formatDate(entry.followUpDate)}</span>}
                </div>
              </article>
            )) : !historyError && (
              <div className="superadmin-shop-info-card rounded-2xl border px-4 py-10 text-center">
                <History className="superadmin-icon-muted mx-auto mb-2 h-6 w-6 opacity-60" aria-hidden="true" />
                <p className="superadmin-text-muted text-xs font-medium">No status updates have been recorded.</p>
              </div>
            )}
          </div>
        </Modal>
      )}
    </main>
  );
}
