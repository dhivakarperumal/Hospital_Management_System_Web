import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  LayoutGrid,
  List,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  UserPlus,
  UserCheck,
  Users,
} from "lucide-react";
import CustomSelect from "../../Components/CustomSelect.jsx";
import PatientBarcodeScanner from "../../Components/PatientBarcodeScanner.jsx";
import api from "../../api.js";
import { formatCurrency } from "../../utils/currency.js";
import { resolveMediaUrl } from "../../utils/media.js";
import AssignDoctorModal from "./AssignDoctorModal.jsx";

const PAGE_SIZE = 10;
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
];
const getStatusesFromCurrent = (currentStatus) => {
  const currentIndex = PATIENT_STATUSES.indexOf(currentStatus);
  return currentIndex < 0 ? [] : PATIENT_STATUSES.slice(currentIndex);
};
const PATIENT_LIST_CLINICAL_STATUSES = {
  pending: ["Registered", "Waiting"],
  discharged: ["Discharged"],
};
const NO_CLINICAL_STATUSES = [];

const getPatientName = (patient) =>
  [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim()
  || "Unnamed Patient";

const getInitials = (value) =>
  String(value || "PT")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "PT";

const formatShortDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const formatVisitShort = (visitType) => {
  const raw = String(visitType || "").trim();
  if (!raw) return "—";
  const match = raw.match(/^([A-Za-z]+)\s*\(/);
  return match ? match[1] : raw;
};

function PatientAvatar({ patient }) {
  const [imageError, setImageError] = useState(false);
  const name = getPatientName(patient);
  const rawImage = patient?.patientPhotoUrl || patient?.patientDocuments?.patientPhoto;
  const imageUrl = !imageError ? resolveMediaUrl(rawImage) : "";

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name}
        onError={() => setImageError(true)}
        className="h-10 w-10 shrink-0 rounded-xl border border-[var(--color-border)] object-cover shadow-sm"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-black tracking-wide"
    >
      {getInitials(name)}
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

export default function AllPatient({ patientListMode = "all" }) {
  const navigate = useNavigate();
  const clinicalStatuses = PATIENT_LIST_CLINICAL_STATUSES[patientListMode] || NO_CLINICAL_STATUSES;
  const pageTitle = patientListMode === "pending"
    ? "Pending Patients"
    : patientListMode === "discharged"
      ? "Discharge Patients"
      : "All Patients";
  const [patients, setPatients] = useState([]);
  const [summary, setSummary] = useState({ total: 0, newPatients: 0, active: 0, inactive: 0 });
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [patientType, setPatientType] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState("table");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [assignDoctorOpen, setAssignDoctorOpen] = useState(false);
  const [savingStatusIds, setSavingStatusIds] = useState(() => new Set());

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const params = {
          q: search.trim(),
          patientType,
          status: statusFilter,
          page,
          pageSize: PAGE_SIZE,
        };
        if (clinicalStatuses.length) params.clinicalStatuses = clinicalStatuses.join(",");
        const { data } = await api.get("/admin/patients", {
          params,
          signal: controller.signal,
        });
        const rows = Array.isArray(data?.patients) ? data.patients : [];
        setPatients(rows);
        if (data?.summary) {
          setSummary({
            total: Number(data.summary.total || 0),
            newPatients: Number(data.summary.newPatients || 0),
            active: Number(data.summary.active || 0),
            inactive: Number(data.summary.inactive || 0),
          });
        } else {
          const total = Number(data?.pagination?.total || rows.length);
          const inactive = rows.filter(
            (row) => String(row.patientStatus || "active").toLowerCase() === "inactive",
          ).length;
          setSummary({
            total,
            newPatients: rows.filter((row) => row.patientType === "New Patient").length,
            active: Math.max(0, rows.length - inactive),
            inactive,
          });
        }
        setPagination(data?.pagination || { page: 1, total: rows.length, totalPages: 1 });
        setError("");
      } catch (requestError) {
        if (controller.signal.aborted) return;
        console.error("Could not load patients:", requestError);
        setPatients([]);
        setError(requestError.response?.data?.message || "Could not load patient records.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [search, patientType, statusFilter, page, refreshKey, patientListMode, clinicalStatuses]);

  const triggerReload = () => {
    setLoading(true);
    setError("");
    setRefreshKey((current) => current + 1);
  };

  const updateClinicalStatus = async (patient, newStatus) => {
    const patientKey = String(patient.id);
    if (savingStatusIds.has(patientKey) || newStatus === patient.clinicalStatus) return;
    setSavingStatusIds((current) => new Set(current).add(patientKey));
    try {
      await api.put(`/admin/patients/${patient.id}/status`, { newStatus });
      setPatients((current) => current.map((row) => (
        row.id === patient.id ? { ...row, clinicalStatus: newStatus } : row
      )));
      setRefreshKey((current) => current + 1);
      toast.success("Patient status updated.");
    } catch (requestError) {
      console.error("Could not update patient status:", requestError);
      toast.error(requestError.response?.data?.message || "Could not update patient status.");
    } finally {
      setSavingStatusIds((current) => {
        const next = new Set(current);
        next.delete(patientKey);
        return next;
      });
    }
  };

  const updateSearch = (event) => {
    setLoading(true);
    setError("");
    setPage(1);
    setSearch(event.target.value);
  };

  const updatePatientType = (event) => {
    setLoading(true);
    setError("");
    setPage(1);
    setPatientType(event.target.value);
  };

  const updateStatus = (event) => {
    setLoading(true);
    setError("");
    setPage(1);
    setStatusFilter(event.target.value);
  };

  const clearFilters = () => {
    setLoading(true);
    setError("");
    setSearch("");
    setPatientType("");
    setStatusFilter("");
    setPage(1);
  };

  const hasFilters = Boolean(search.trim()) || Boolean(patientType) || Boolean(statusFilter);
  const totalPages = Math.max(Number(pagination.totalPages || 1), 1);
  const firstResult = patients.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastResult = patients.length ? firstResult + patients.length - 1 : 0;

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
              <Users size={23} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Reception · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                {pageTitle}
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                {patientListMode === "pending"
                  ? "Patients currently registered or waiting for care."
                  : patientListMode === "discharged"
                    ? "Patients whose clinical status is discharged."
                    : "Manage registered patient records, visits, departments, and payment status from one place."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur">
              <span aria-hidden="true" className="superadmin-dashboard-accent-bg h-2 w-2 animate-pulse rounded-full" />
              {patientListMode === "pending"
                ? "Pending patient list"
                : patientListMode === "discharged"
                  ? "Discharged patient list"
                  : "Patient directory"}
            </span>
            {patientListMode === "all" && (
              <button
                type="button"
                onClick={() => setAssignDoctorOpen(true)}
                className="superadmin-action-pill inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
              >
                <UserCheck size={16} aria-hidden="true" /> Assign Doctor
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate("/receptionist/patients/add")}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
            >
              <Plus size={17} aria-hidden="true" /> Register Patient
            </button>
          </div>
        </div>
      </section>

      {/* Summary Stat Cards */}
      {patientListMode === "all" && (
      <section aria-label="Patient summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Patients"
          value={summary.total}
          note="All registered patients"
          icon={Users}
          theme="teal"
        />
        <StatCard
          label="New Patients"
          value={summary.newPatients}
          note="First-time registrations"
          icon={UserPlus}
          theme="amber"
        />
        <StatCard
          label="Active"
          value={summary.active}
          note="Active patient records"
          icon={CheckCircle2}
          theme="emerald"
        />
        <StatCard
          label="Inactive"
          value={summary.inactive}
          note="Inactive patient records"
          icon={ShieldAlert}
          theme="rose"
        />
      </section>
      )}

      {/* Search & Filters Bar */}
      <section aria-label="Patient search and filters" className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row lg:w-auto">
            <label className="relative w-full min-w-0 lg:max-w-sm">
              <span className="sr-only">Search patients</span>
              <Search className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={updateSearch}
                className="superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none transition"
                placeholder="Search ID, name, mobile, or email..."
              />
            </label>
            <PatientBarcodeScanner />
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:ml-auto lg:justify-end">
            <span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-1 text-[11px] font-bold uppercase tracking-wide">
              <SlidersHorizontal size={14} aria-hidden="true" /> Filters
            </span>

            <div className="relative">
              <CustomSelect
                value={patientType}
                onChange={updatePatientType}
                aria-label="Filter by patient type"
                className="superadmin-profile-input min-h-10 min-w-[155px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
              >
                <option value="">All patient types</option>
                <option value="New Patient">New Patient</option>
                <option value="Existing Patient">Existing Patient</option>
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
                onChange={updateStatus}
                aria-label="Filter by patient status"
                className="superadmin-profile-input min-h-10 min-w-[135px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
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

            <button
              type="button"
              onClick={triggerReload}
              aria-label="Refresh patients"
              title="Refresh patients"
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
      </section>

      {/* Table / Grid Container */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        {loading ? (
          <div className="space-y-3 p-5" aria-label="Loading patients" role="status">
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
              onClick={triggerReload}
              className="superadmin-profile-primary-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition"
            >
              Try again
            </button>
          </div>
        ) : patients.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
              <Users size={25} aria-hidden="true" />
            </span>
            <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
              {hasFilters
                ? "No patients match these filters"
                : patientListMode === "pending"
                  ? "No pending patients"
                  : patientListMode === "discharged"
                    ? "No discharged patients"
                    : "No patients yet"}
            </h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
              {hasFilters
                ? "Try changing the search or filters to find the patient you’re looking for."
                : patientListMode === "all"
                  ? "Register your first patient to begin building the hospital’s patient records."
                  : "There are no patients in this status for your hospital right now."}
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="superadmin-action-pill mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Clear filters
              </button>
            ) : patientListMode === "all" ? (
              <button
                type="button"
                onClick={() => navigate("/receptionist/patients/add")}
                className="superadmin-dashboard-accent-button mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <Plus size={15} aria-hidden="true" /> Register Patient
              </button>
            ) : null}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {patients.map((patient) => {
              const name = getPatientName(patient);
              const clinicalStatus = patient.clinicalStatus || "Registered";
              const availableStatuses = getStatusesFromCurrent(clinicalStatus);
              const subtitle = patient.email
                || [patient.gender, patient.age != null ? `${patient.age} yrs` : ""].filter(Boolean).join(" · ")
                || "No email";
              const totalAmount = Number(patient.totalAmount || 0);

              return (
                <article
                  key={patient.id}
                  className="superadmin-shop-grid-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <PatientAvatar patient={patient} />
                        <div className="min-w-0">
                          <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black tracking-wide">
                            {patient.patientId || "—"}
                          </span>
                          <h3 className="superadmin-heading mt-1 truncate font-bold uppercase">{name}</h3>
                          <p className="superadmin-text-muted truncate text-xs">{subtitle}</p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        {availableStatuses.length ? (
                          <>
                            <label className="sr-only" htmlFor={`clinical-status-${patient.id}`}>
                              Clinical status for {name}
                            </label>
                            <select
                              id={`clinical-status-${patient.id}`}
                              value={clinicalStatus}
                              disabled={savingStatusIds.has(String(patient.id))}
                              onChange={(event) => updateClinicalStatus(patient, event.target.value)}
                              className="superadmin-profile-input max-w-[190px] rounded-xl border px-2 py-1.5 text-xs font-bold"
                            >
                              {availableStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                            </select>
                          </>
                        ) : (
                          <span className="superadmin-text-muted text-xs font-bold">{clinicalStatus}</span>
                        )}
                        <p className="superadmin-text-muted mt-1 text-[10px] font-semibold">
                          Payment: {patient.paymentStatus || "Pending"}
                        </p>
                        {patientListMode === "all" && (
                          <p className="superadmin-text-muted mt-1 text-[10px] font-semibold">
                            Patient status: {patient.patientStatus || "Active"}
                          </p>
                        )}
                      </div>
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Department</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{patient.department || "—"}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Doctor</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{patient.doctorName || "—"}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Mobile</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{patient.mobileNumber || "—"}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Visit</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{formatVisitShort(patient.visitType)}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Type</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{patient.patientType || "—"}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Registered</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{formatShortDate(patient.registeredAt)}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="superadmin-divider mt-4 flex items-center justify-between gap-2 border-t pt-3">
                    <span className="superadmin-heading truncate text-xs font-extrabold tabular-nums">
                      {totalAmount > 0 ? formatCurrency(totalAmount) : patient.receiptNumber || "Patient record"}
                    </span>
                    <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                      <button
                        type="button"
                        onClick={() => navigate(`/receptionist/patients/${patient.id}`)}
                        title="View patient details"
                        aria-label={`View details for ${name}`}
                        className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
                      >
                        <Eye size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/receptionist/patients/${patient.id}/edit`)}
                        title="Edit patient"
                        aria-label={`Edit ${name}`}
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
            <table className="w-full min-w-[920px] table-auto border-separate border-spacing-0 text-left text-sm">
              <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Patient ID</th>
                  <th scope="col" className="px-4 py-4">Patient</th>
                  <th scope="col" className="px-4 py-4">Department</th>
                  <th scope="col" className="px-4 py-4">Contact</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Type</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Current / payment status</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((patient) => {
                  const name = getPatientName(patient);
                  const subtitle = patient.email
                    || [patient.gender, patient.age != null ? `${patient.age} yrs` : ""].filter(Boolean).join(" · ")
                    || "No email";
                  const patientStatus = String(patient.patientStatus || "Active").toLowerCase();
                  const isActive = patientStatus !== "inactive";
                  const clinicalStatus = patient.clinicalStatus || "Registered";
                  const availableStatuses = getStatusesFromCurrent(clinicalStatus);
                  const totalAmount = Number(patient.totalAmount || 0);

                  return (
                    <tr key={patient.id} className="superadmin-table-row group/row transition-colors">
                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-1 font-mono text-[11px] font-black">
                          {patient.patientId || "—"}
                        </span>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="flex min-w-0 items-center gap-3">
                          <PatientAvatar patient={patient} />
                          <div className="min-w-0">
                            <p className="superadmin-heading truncate font-extrabold uppercase tracking-tight">
                              {name}
                            </p>
                            <p className="superadmin-text-muted mt-0.5 truncate text-xs">{subtitle}</p>
                            <p
                              className={`mt-1 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${
                                isActive ? "superadmin-stat-note-emerald" : "superadmin-status-neutral"
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`h-1.5 w-1.5 rounded-full ${
                                  isActive ? "superadmin-metric-dot-gold" : "superadmin-status-dot-neutral"
                                }`}
                              />
                              Patient {patientStatus}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <p className="superadmin-heading whitespace-nowrap font-semibold">
                          {patient.department || "—"}
                        </p>
                        <p className="superadmin-text-muted mt-0.5 whitespace-nowrap text-xs">
                          {patient.doctorName || "No doctor assigned"}
                        </p>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="flex items-center gap-2.5">
                          <span className="superadmin-table-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-full border">
                            <Phone size={13} aria-hidden="true" />
                          </span>
                          <div>
                            <p className="superadmin-text-body whitespace-nowrap font-semibold">
                              {patient.mobileNumber || "—"}
                            </p>
                            <p className="superadmin-text-muted mt-0.5 whitespace-nowrap text-xs">
                              {patient.registeredAt ? `Reg. ${formatShortDate(patient.registeredAt)}` : "—"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <span className="superadmin-table-pill inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold">
                          {patient.patientType || "Patient"}
                        </span>
                        {patient.visitType && (
                          <p className="superadmin-text-muted mt-1 whitespace-nowrap text-[11px] font-medium">
                            {formatVisitShort(patient.visitType)}
                          </p>
                        )}
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        {availableStatuses.length ? (
                          <>
                            <label className="sr-only" htmlFor={`clinical-status-${patient.id}`}>
                              Clinical status for {name}
                            </label>
                            <select
                              id={`clinical-status-${patient.id}`}
                              value={clinicalStatus}
                              disabled={savingStatusIds.has(String(patient.id))}
                              onChange={(event) => updateClinicalStatus(patient, event.target.value)}
                              className="superadmin-profile-input w-full min-w-[160px] max-w-[210px] rounded-xl border px-2 py-1.5 text-xs font-bold"
                            >
                              {availableStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                            </select>
                          </>
                        ) : (
                          <span className="superadmin-text-muted text-xs font-bold">{clinicalStatus}</span>
                        )}
                        <p className="superadmin-text-muted mt-1 whitespace-nowrap text-[10px] font-semibold">
                          Payment: {patient.paymentStatus || "Pending"}
                        </p>
                        {totalAmount > 0 && (
                          <p className="superadmin-heading mt-1 whitespace-nowrap text-[11px] font-bold tabular-nums">
                            {formatCurrency(totalAmount)}
                          </p>
                        )}
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                          <button
                            type="button"
                            title="View patient details"
                            aria-label={`View patient details for ${name}`}
                            onClick={() => navigate(`/receptionist/patients/${patient.id}`)}
                            className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            type="button"
                            title="Edit patient"
                            aria-label={`Edit ${name}`}
                            onClick={() => navigate(`/receptionist/patients/${patient.id}/edit`)}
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
            Showing <span className="superadmin-heading font-bold">{firstResult}–{lastResult}</span> of{" "}
            <span className="superadmin-heading font-bold">{Number(pagination.total || 0).toLocaleString("en-IN")}</span>{" "}
            {Number(pagination.total || 0) === 1 ? "patient" : "patients"}
          </p>
          <div className="flex items-center gap-2">
            <span className="superadmin-text-muted mr-1 text-xs font-semibold">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              aria-label="Previous page"
              disabled={page <= 1 || loading}
              onClick={() => {
                setLoading(true);
                setError("");
                setPage((current) => Math.max(1, current - 1));
              }}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={page >= totalPages || loading}
              onClick={() => {
                setLoading(true);
                setError("");
                setPage((current) => Math.min(totalPages, current + 1));
              }}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
      </section>
      {assignDoctorOpen && (
        <AssignDoctorModal
          onClose={() => setAssignDoctorOpen(false)}
          onAssigned={triggerReload}
        />
      )}
    </main>
  );
}
