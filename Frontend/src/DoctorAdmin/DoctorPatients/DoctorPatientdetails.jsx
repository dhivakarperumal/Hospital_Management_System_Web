import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarClock,
  ClipboardCheck,
  CreditCard,
  ExternalLink,
  FileText,
  FlaskConical,
  HeartPulse,
  MapPin,
  Phone,
  Pill,
  ShieldAlert,
  ShieldPlus,
  Stethoscope,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api.js";
import { resolveMediaUrl } from "../../utils/media.js";
import { getLabTestDisplayStatus, getLabTestStatusClass } from "./labTestDisplay";

const TABS = [
  { id: "overview", label: "Overview & Contact", icon: UserRound },
  { id: "visit", label: "Visit Details", icon: Stethoscope },
  { id: "medical", label: "Medical History", icon: HeartPulse },
  { id: "prescriptions", label: "Prescriptions", icon: Pill },
  { id: "labs", label: "Lab Tests", icon: FlaskConical },
  { id: "insurance", label: "Insurance & Guardian", icon: ShieldPlus },
  { id: "billing", label: "Payment & Consent", icon: CreditCard },
  { id: "documents", label: "Documents", icon: FileText },
];

function formatDate(value) {
  if (!value) return "—";
  const raw = String(value);
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00` : raw);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value).replace("T", " ")
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount)
    : "—";
}

function formatFrequency(value) {
  const frequency = Array.isArray(value)
    ? value
    : String(value || "").split(/[,\s]+/).filter(Boolean);
  const labels = {
    morning: "Morning",
    afternoon: "Afternoon",
    evening: "Evening",
    night: "Night",
  };
  return frequency.map((item) => labels[item] || item).join(", ") || "—";
}

function formatFoodTiming(value) {
  return String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase()) || "—";
}

function getInitials(value) {
  return String(value || "PT")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "PT";
}

function countPatientDocuments(patient) {
  if (!patient) return 0;
  const documents = patient.patientDocuments || {};
  const entries = [
    patient.patientPhotoUrl || documents.patientPhoto,
    documents.aadhaarCard,
    documents.previousMedicalReports,
    documents.previousPrescription,
    patient.insuranceCardUrl || documents.insuranceCard,
    documents.referralLetter,
    patient.guardianIdProofUrl,
    documents.otherDocuments,
  ];
  return entries.reduce(
    (sum, value) => sum + (Array.isArray(value) ? value.filter(Boolean).length : value ? 1 : 0),
    0,
  );
}

function Detail({ label, value, wide = false, highlight = false, mono = false }) {
  const displayValue = value === null || value === undefined || String(value).trim() === ""
    ? "—"
    : String(value);
  const isHighlighted = highlight && displayValue !== "—";
  return (
    <div
      className={`rounded-xl border p-3.5 ${
        isHighlighted
          ? "border-rose-200 bg-rose-50/60"
          : "superadmin-shop-info-card"
      } ${wide ? "sm:col-span-2 xl:col-span-3" : ""}`}
    >
      <dt
        className={`flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider ${
          isHighlighted ? "text-[#BE123C]" : "superadmin-text-subtle"
        }`}
      >
        {isHighlighted && <AlertTriangle size={11} aria-hidden="true" />}
        {label}
      </dt>
      <dd
        className={`mt-1 whitespace-pre-wrap break-words text-xs font-bold leading-5 ${
          isHighlighted ? "text-[#9F1239]" : "superadmin-heading"
        } ${mono ? "font-mono text-[11px]" : ""}`}
      >
        {displayValue}
      </dd>
    </div>
  );
}

function SectionHeading({ icon: Icon, title, description, tone = "superadmin-metric-forest", action }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
          <Icon size={18} strokeWidth={2} aria-hidden="true" />
        </span>
        <div>
          <h3 className="superadmin-heading text-base font-black tracking-tight">{title}</h3>
          {description && <p className="superadmin-text-muted mt-0.5 text-xs">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

function SubSection({ title, icon: Icon, children }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="superadmin-table-icon flex h-8 w-8 items-center justify-center rounded-lg border">
          <Icon size={14} aria-hidden="true" />
        </span>
        <h4 className="superadmin-heading text-sm font-extrabold">{title}</h4>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{children}</dl>
    </div>
  );
}

function StatCard({ label, value, note, icon: Icon, theme, mono = false }) {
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
      className={`group relative isolate flex min-h-32 flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-5 ${colors.card}`}
    >
      <span
        aria-hidden="true"
        className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="superadmin-text-subtle truncate text-[10px] font-extrabold uppercase tracking-[0.12em]">
            {label}
          </p>
          <p className={`superadmin-heading mt-2 break-words text-xl font-black leading-snug tracking-tight tabular-nums sm:text-2xl ${mono ? "font-mono text-base sm:text-lg" : ""}`}>
            {value}
          </p>
        </div>
        <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
          <Icon size={20} strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
      <div className="relative mt-3 flex items-center justify-between gap-2">
        <p className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${colors.note}`}>
          <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
          <span className="truncate">{note}</span>
        </p>
        <span className="flex shrink-0 items-end gap-0.5 opacity-65" aria-hidden="true">
          <span className={`h-2 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-3 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-2.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-3.5 w-1 rounded-full ${colors.bar}`} />
        </span>
      </div>
    </article>
  );
}

function PatientDocuments({ patient }) {
  const documents = patient.patientDocuments || {};
  const entries = [
    ["Patient photo", patient.patientPhotoUrl || documents.patientPhoto],
    ["Aadhaar card", documents.aadhaarCard],
    ["Previous medical reports", documents.previousMedicalReports],
    ["Previous prescription", documents.previousPrescription],
    ["Insurance card", patient.insuranceCardUrl || documents.insuranceCard],
    ["Referral letter", documents.referralLetter],
    ["Guardian ID proof", patient.guardianIdProofUrl],
    ["Other documents", documents.otherDocuments],
  ];
  const files = entries.flatMap(([label, value]) => (
    (Array.isArray(value) ? value : [value])
      .filter(Boolean)
      .map((url, index) => ({ label, url, index }))
  ));

  if (!files.length) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)]/60 p-10 text-center">
        <span className="superadmin-empty-icon flex h-12 w-12 items-center justify-center rounded-2xl">
          <FileText size={21} aria-hidden="true" />
        </span>
        <p className="superadmin-heading mt-3 text-sm font-bold">No documents uploaded</p>
        <p className="superadmin-text-muted mt-1 text-xs">Patient ID proofs, reports, and insurance cards will appear here.</p>
      </div>
    );
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {files.map(({ label, url, index }) => (
        <li
          key={`${label}-${url}-${index}`}
          className="superadmin-shop-info-card flex min-w-0 items-center justify-between gap-3 rounded-2xl border p-4 transition hover:border-[color-mix(in_srgb,var(--color-primary)_40%,transparent)]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="superadmin-table-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border">
              <FileText size={16} aria-hidden="true" />
            </span>
            <span className="superadmin-heading min-w-0 truncate text-xs font-extrabold">
              {label}{index ? ` ${index + 1}` : ""}
            </span>
          </div>
          <a
            href={resolveMediaUrl(url)}
            target="_blank"
            rel="noreferrer"
            className="superadmin-action-pill inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition"
          >
            Open <ExternalLink size={12} aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function DoctorPatientdetails() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const [requestState, setRequestState] = useState({
    patientId: null,
    patient: null,
    assignments: [],
    error: "",
    loading: true,
  });
  const [prescriptionState, setPrescriptionState] = useState({
    patientId: null,
    prescriptions: [],
    error: "",
    loading: true,
  });

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/lab-tests/doctor/patients/${encodeURIComponent(patientId)}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!data?.patient || !Array.isArray(data.assignments)) {
          throw new TypeError("Patient details response is invalid.");
        }
        setRequestState({
          patientId,
          patient: data.patient,
          assignments: data.assignments,
          error: "",
          loading: false,
        });
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setRequestState({
          patientId,
          patient: null,
          assignments: [],
          error: requestError.response?.data?.message || "Could not load patient information.",
          loading: false,
        });
      });
    return () => controller.abort();
  }, [patientId]);

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/doctor/treatments/${encodeURIComponent(patientId)}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.prescriptions)) {
          throw new TypeError("Patient prescription response is invalid.");
        }
        setPrescriptionState({
          patientId,
          prescriptions: data.prescriptions,
          error: "",
          loading: false,
        });
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setPrescriptionState({
          patientId,
          prescriptions: [],
          error: requestError.response?.data?.message || "Could not load patient prescriptions.",
          loading: false,
        });
      });
    return () => controller.abort();
  }, [patientId]);

  const isCurrentRequest = requestState.patientId === patientId;
  const patient = isCurrentRequest ? requestState.patient : null;
  const assignments = isCurrentRequest ? requestState.assignments : [];
  const loading = !isCurrentRequest || requestState.loading;
  const error = isCurrentRequest ? requestState.error : "";
  const isCurrentPrescriptionRequest = prescriptionState.patientId === patientId;
  const prescriptions = isCurrentPrescriptionRequest ? prescriptionState.prescriptions : [];
  const prescriptionsLoading = !isCurrentPrescriptionRequest || prescriptionState.loading;
  const prescriptionsError = isCurrentPrescriptionRequest ? prescriptionState.error : "";
  const patientName = patient?.name || "Patient details";
  const photoUrl = patient?.patientPhotoUrl || patient?.patientDocuments?.patientPhoto;
  const docCount = countPatientDocuments(patient);

  const tabCounts = {
    prescriptions: prescriptions.length,
    labs: assignments.length,
    documents: docCount,
  };

  return (
    <main className="space-y-5 pb-8">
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
        <div className="relative space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate("/doctor/patients")}
              className="superadmin-hero-chip inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold backdrop-blur transition hover:bg-white/20"
            >
              <ArrowLeft size={13} aria-hidden="true" /> Back to assigned patients
            </button>
            {patient && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold backdrop-blur">
                  <span aria-hidden="true" className="superadmin-dashboard-accent-bg h-2 w-2 rounded-full" />
                  {patient.patientStatus || "Active"}
                </span>
                {patient.visitType && (
                  <span className="superadmin-hero-chip inline-flex items-center rounded-full border px-3 py-1.5 text-[11px] font-bold backdrop-blur">
                    {patient.visitType}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              {photoUrl ? (
                <img
                  src={resolveMediaUrl(photoUrl)}
                  alt={patientName}
                  className="h-14 w-14 shrink-0 rounded-2xl border-2 border-white/30 object-cover shadow-lg"
                />
              ) : (
                <span className="superadmin-profile-code-icon flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-base font-black shadow-inner">
                  {patient ? getInitials(patientName) : <UserRound size={22} aria-hidden="true" />}
                </span>
              )}
              <div className="min-w-0">
                <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                  Doctor Portal · Assigned Patient Record
                </p>
                <h1 className="superadmin-profile-hero-name mt-1 truncate text-xl font-black tracking-tight sm:text-2xl">
                  {patientName}
                </h1>
                <p className="superadmin-profile-hero-email mt-1 text-xs leading-5 sm:text-sm">
                  {patient?.patientId || "Loading patient ID…"}
                  {patient?.gender ? ` · ${patient.gender}` : ""}
                  {patient?.age != null ? ` · ${patient.age} years` : ""}
                </p>
              </div>
            </div>

            {patient && (
              <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
                <button
                  type="button"
                  onClick={() => navigate(`/doctor/lab-reports?patientId=${encodeURIComponent(patientId)}`)}
                  className="superadmin-hero-secondary-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold backdrop-blur transition"
                >
                  <FileText size={15} aria-hidden="true" /> Lab Reports
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/doctor/patients/${encodeURIComponent(patientId)}/treatment`)}
                  className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
                >
                  <Stethoscope size={15} aria-hidden="true" /> Treatment Workspace
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {loading && (
        <div role="status" aria-label="Loading patient details" className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="superadmin-skeleton h-32 animate-pulse rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-[270px_minmax(0,1fr)]">
            <div className="superadmin-skeleton h-96 animate-pulse rounded-3xl" />
            <div className="superadmin-skeleton h-96 animate-pulse rounded-3xl" />
          </div>
        </div>
      )}

      {error && (
        <section role="alert" className="superadmin-dashboard-section flex flex-col items-center gap-3 rounded-2xl border p-10 text-center">
          <span className="superadmin-profile-error-icon flex h-12 w-12 items-center justify-center rounded-2xl">
            <ShieldAlert size={22} aria-hidden="true" />
          </span>
          <p className="superadmin-profile-error-text max-w-md text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={() => navigate("/doctor/patients")}
            className="superadmin-action-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition"
          >
            <ArrowLeft size={14} aria-hidden="true" /> Back to assigned patients
          </button>
        </section>
      )}

      {patient && (
        <>
          {/* Summary Stat Cards */}
          <section aria-label="Patient record summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Patient ID"
              value={patient.patientId || "—"}
              note={patient.patientType || "Registered patient"}
              icon={UserRound}
              theme="teal"
              mono
            />
            <StatCard
              label="Department"
              value={patient.department || "—"}
              note={patient.assignedDoctor || patient.doctorName || "Assigned doctor"}
              icon={Building2}
              theme="amber"
            />
            <StatCard
              label="Prescriptions"
              value={prescriptions.length.toLocaleString("en-IN")}
              note="Saved prescriptions"
              icon={Pill}
              theme="emerald"
            />
            <StatCard
              label="Lab Tests"
              value={assignments.length.toLocaleString("en-IN")}
              note={`${docCount} document${docCount === 1 ? "" : "s"} uploaded`}
              icon={FlaskConical}
              theme="rose"
            />
          </section>

          {/* Tab Rail + Content Panel */}
          <div className="grid gap-5 lg:grid-cols-[270px_minmax(0,1fr)]">
            <aside className="superadmin-profile-surface rounded-3xl border p-3 sm:p-4 lg:sticky lg:top-6 lg:self-start">
              <div className="px-2 pb-3">
                <p className="superadmin-profile-rail-kicker text-[10px] font-black uppercase tracking-[0.18em]">
                  Patient Record
                </p>
                <h2 className="superadmin-heading mt-0.5 text-sm font-extrabold">Sections</h2>
              </div>
              <div
                role="tablist"
                aria-label="Patient detail sections"
                className="superadmin-divider flex gap-1.5 overflow-x-auto border-t pt-2.5 lg:flex-col"
              >
                {TABS.map(({ id: tabId, label, icon: Icon }) => {
                  const isActive = activeTab === tabId;
                  const count = tabCounts[tabId];
                  return (
                    <button
                      key={tabId}
                      type="button"
                      role="tab"
                      id={`doctor-patient-tab-${tabId}`}
                      aria-selected={isActive}
                      aria-controls={`doctor-patient-panel-${tabId}`}
                      onClick={() => setActiveTab(tabId)}
                      className={`group inline-flex min-w-max cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-xs font-bold transition lg:w-full ${
                        isActive ? "superadmin-profile-tab-active" : "superadmin-profile-tab-idle"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition ${
                          isActive ? "superadmin-profile-tab-icon-active" : "superadmin-profile-tab-icon-idle"
                        }`}
                      >
                        <Icon size={15} aria-hidden="true" />
                      </span>
                      <span className="truncate">{label}</span>
                      {typeof count === "number" && count > 0 ? (
                        <span className="superadmin-table-cell-accent ml-auto inline-flex min-w-5 items-center justify-center rounded-full border px-1.5 py-0.5 text-[10px] font-black tabular-nums">
                          {count}
                        </span>
                      ) : isActive ? (
                        <span className="superadmin-profile-tab-dot ml-auto hidden h-2 w-2 rounded-full lg:block" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </aside>

            <section
              role="tabpanel"
              id={`doctor-patient-panel-${activeTab}`}
              aria-labelledby={`doctor-patient-tab-${activeTab}`}
              className="superadmin-profile-surface min-w-0 space-y-6 rounded-3xl border p-5 sm:p-7"
            >
              {activeTab === "overview" && (
                <div className="space-y-6">
                  <SectionHeading
                    icon={UserRound}
                    title="Patient Overview & Contact"
                    description="Identity details, home address, and emergency contact information."
                    tone="superadmin-metric-forest"
                    action={(
                      <span className="superadmin-dashboard-badge-primary rounded-full border px-3 py-1 text-[11px] font-bold">
                        Receipt: {patient.receiptNumber || "—"}
                      </span>
                    )}
                  />

                  <SubSection title="Basic Information" icon={UserRound}>
                    <Detail label="Patient ID" value={patient.patientId} mono />
                    <Detail label="Patient type" value={patient.patientType} />
                    <Detail label="Registration date & time" value={formatDateTime(patient.registrationDateTime || patient.registeredAt)} />
                    <Detail label="Gender" value={patient.gender} />
                    <Detail label="Date of birth" value={formatDate(patient.dateOfBirth)} />
                    <Detail label="Age" value={patient.age != null ? `${patient.age} years` : "—"} />
                    <Detail label="Blood group" value={patient.bloodGroup} />
                    <Detail label="Marital status" value={patient.maritalStatus} />
                    <Detail label="Nationality" value={patient.nationality} />
                    <Detail label="Religion" value={patient.religion} />
                    <Detail label="Occupation" value={patient.occupation} />
                    <Detail label="Aadhaar number" value={patient.aadhaarNumber} mono />
                  </SubSection>

                  <SubSection title="Contact Details" icon={MapPin}>
                    <Detail label="Mobile number" value={patient.mobileNumber} />
                    <Detail label="Alternative mobile" value={patient.alternateMobileNumber} />
                    <Detail label="Email address" value={patient.email} />
                    <Detail label="WhatsApp number" value={patient.whatsappNumber} />
                    <Detail label="Door number" value={patient.doorNumber} />
                    <Detail label="Street name" value={patient.streetName} />
                    <Detail label="Area / locality" value={patient.areaLocality} />
                    <Detail label="City" value={patient.city} />
                    <Detail label="District" value={patient.district} />
                    <Detail label="State" value={patient.state} />
                    <Detail label="Country" value={patient.country} />
                    <Detail label="Pincode" value={patient.pincode} mono />
                    <Detail label="Full address" value={patient.fullAddress} wide />
                  </SubSection>

                  <SubSection title="Emergency Contact" icon={Phone}>
                    <Detail label="Contact person" value={patient.emergencyContactPerson} />
                    <Detail label="Relationship" value={patient.emergencyRelationship} />
                    <Detail label="Emergency mobile" value={patient.emergencyMobileNumber} />
                    <Detail label="Alternative contact" value={patient.emergencyAlternateNumber} />
                    <Detail label="Emergency address" value={patient.emergencyContactAddress} wide />
                  </SubSection>
                </div>
              )}

              {activeTab === "visit" && (
                <div className="space-y-6">
                  <SectionHeading
                    icon={Stethoscope}
                    title="Hospital Visit Details"
                    description="Department assignment, appointment schedule, referral, and chief complaint."
                    tone="superadmin-metric-slate"
                  />
                  <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <Detail label="Visit type" value={patient.visitType} />
                    <Detail label="Department" value={patient.department} />
                    <Detail label="Assigned doctor" value={patient.assignedDoctor || patient.doctorName} />
                    <Detail label="Appointment date" value={formatDate(patient.appointmentDate)} />
                    <Detail label="Appointment time" value={patient.appointmentTime} />
                    <Detail label="Visit date & time" value={formatDateTime(patient.visitDateTime)} />
                    <Detail label="Referral type" value={patient.referralType} />
                    <Detail label="Referred by" value={patient.referredBy} />
                    <Detail label="Clinical status" value={patient.status} />
                    <Detail label="Chief complaint" value={patient.chiefComplaint} wide />
                  </dl>
                </div>
              )}

              {activeTab === "medical" && (
                <div className="space-y-6">
                  <SectionHeading
                    icon={HeartPulse}
                    title="Medical History & Conditions"
                    description="Allergies, chronic conditions, surgical history, and current medications."
                    tone="superadmin-metric-rust"
                  />
                  <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <Detail label="Known allergies" value={patient.knownAllergies} highlight />
                    <Detail label="Existing medical conditions" value={patient.existingMedicalConditions} />
                    <Detail label="Diabetes" value={patient.diabetes} />
                    <Detail label="Blood pressure" value={patient.bloodPressure} />
                    <Detail label="Heart disease" value={patient.heartDisease} />
                    <Detail label="Asthma" value={patient.asthma} />
                    <Detail label="Previous surgeries" value={patient.previousSurgeries} />
                    <Detail label="Current medications" value={patient.currentMedications} />
                    <Detail label="Previous hospital treatment" value={patient.previousHospitalTreatment} />
                    <Detail label="Family medical history" value={patient.familyMedicalHistory} />
                    <Detail label="Additional medical notes" value={patient.additionalMedicalNotes} wide />
                  </dl>
                </div>
              )}

              {activeTab === "prescriptions" && (
                <div className="space-y-5">
                  <SectionHeading
                    icon={Pill}
                    title="Prescription Details"
                    description="Saved prescriptions and medication schedules for this patient."
                    tone="superadmin-metric-gold"
                    action={(
                      <span className="superadmin-dashboard-badge-primary rounded-full border px-3 py-1 text-[11px] font-bold">
                        {prescriptions.length} {prescriptions.length === 1 ? "prescription" : "prescriptions"}
                      </span>
                    )}
                  />
                  {prescriptionsLoading ? (
                    <div role="status" aria-label="Loading prescription history" className="space-y-3">
                      <div className="superadmin-skeleton h-28 animate-pulse rounded-2xl" />
                      <div className="superadmin-skeleton h-28 animate-pulse rounded-2xl" />
                    </div>
                  ) : prescriptionsError ? (
                    <p role="alert" className="superadmin-badge-danger rounded-xl border px-4 py-3 text-xs font-semibold">
                      {prescriptionsError}
                    </p>
                  ) : prescriptions.length ? (
                    <div className="space-y-4">
                      {prescriptions.map((prescription) => (
                        <article key={prescription.id} className="superadmin-shop-grid-card rounded-2xl border p-4 sm:p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-3">
                            <div>
                              <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[11px] font-black">
                                {prescription.prescriptionCode || "Prescription"}
                              </span>
                              <p className="superadmin-text-muted mt-1.5 text-xs">
                                Prescribed {formatDate(prescription.date)}
                                {prescription.signatureName ? ` · ${prescription.signatureName}` : ""}
                              </p>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                                prescription.status === "draft" ? "superadmin-badge-warning" : "superadmin-badge-success"
                              }`}
                            >
                              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                              {prescription.status === "draft" ? "Draft" : "Finalized"}
                            </span>
                          </div>
                          {prescription.notes && (
                            <p className="superadmin-shop-info-card superadmin-text-body mt-3 whitespace-pre-wrap rounded-xl border p-3 text-xs">
                              <strong className="superadmin-heading">Prescription notes:</strong> {prescription.notes}
                            </p>
                          )}
                          {prescription.medicines?.length ? (
                            <div className="mt-4 grid gap-3 lg:grid-cols-2">
                              {prescription.medicines.map((medicine, index) => (
                                <div
                                  key={`${prescription.id}-${medicine.medicineId || medicine.medicineName || index}`}
                                  className="superadmin-shop-info-card rounded-2xl border p-4"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--color-border)] pb-2.5">
                                    <div>
                                      <p className="superadmin-heading text-xs font-extrabold">{medicine.medicineName || "Medicine"}</p>
                                      {medicine.genericName && (
                                        <p className="superadmin-text-muted mt-0.5 text-[11px]">{medicine.genericName}</p>
                                      )}
                                    </div>
                                    {medicine.quantity != null && (
                                      <span className="superadmin-table-cell-accent rounded-full border px-2.5 py-0.5 text-[10px] font-black">
                                        Qty {medicine.quantity}
                                      </span>
                                    )}
                                  </div>
                                  <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                                    <Detail label="Strength" value={medicine.strength} />
                                    <Detail label="Dosage" value={medicine.dosage} />
                                    <Detail label="Route" value={medicine.route} />
                                    <Detail label="Food timing" value={formatFoodTiming(medicine.foodTiming)} />
                                    <Detail label="Daily schedule" value={formatFrequency(medicine.frequency)} />
                                    <Detail label="Duration" value={medicine.durationDays ? `${medicine.durationDays} days` : ""} />
                                    <Detail label="Start date" value={formatDate(medicine.startDate)} />
                                    <Detail label="End date" value={formatDate(medicine.endDate)} />
                                    <Detail label="Special instructions" value={medicine.instructions} wide />
                                  </dl>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="superadmin-shop-info-card superadmin-text-muted mt-3 rounded-xl border p-4 text-xs">
                              No medicine details are saved on this prescription.
                            </p>
                          )}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)]/60 p-10 text-center">
                      <span className="superadmin-empty-icon flex h-12 w-12 items-center justify-center rounded-2xl">
                        <Pill size={21} aria-hidden="true" />
                      </span>
                      <p className="superadmin-heading mt-3 text-sm font-bold">No prescriptions recorded</p>
                      <p className="superadmin-text-muted mt-1 text-xs">Prescriptions created in the treatment workspace will appear here.</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === "labs" && (
                <div className="space-y-5">
                  <SectionHeading
                    icon={FlaskConical}
                    title="Lab Test Assignments"
                    description="Assigned diagnostic tests, technicians, and result summaries."
                    tone="superadmin-metric-burgundy"
                    action={(
                      <button
                        type="button"
                        onClick={() => navigate(`/doctor/lab-reports?patientId=${encodeURIComponent(patientId)}`)}
                        className="superadmin-action-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition"
                      >
                        <FileText size={13} aria-hidden="true" /> Open Lab Reports
                      </button>
                    )}
                  />
                  {assignments.length ? (
                    <div className="grid gap-4 lg:grid-cols-2">
                      {assignments.map((item) => (
                        <article key={item.itemId} className="superadmin-shop-grid-card rounded-2xl border p-4 sm:p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-3">
                            <div>
                              <p className="superadmin-heading text-sm font-extrabold">{item.testName || "Lab test"}</p>
                              <p className="superadmin-text-muted mt-0.5 text-xs">{item.department || "Department unavailable"}</p>
                            </div>
                            <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold ${getLabTestStatusClass(item.status)}`}>
                              {getLabTestDisplayStatus(item.status)}
                            </span>
                          </div>
                          <dl className="mt-3 grid gap-2.5 sm:grid-cols-2">
                            <Detail label="Lab technician" value={item.employeeName} />
                            <Detail label="Due date" value={formatDate(item.dueDate)} />
                            <Detail label="Priority" value={item.priority} />
                            <Detail label="Sample type" value={item.sampleType} />
                            <Detail label="Result summary" value={item.resultSummary} wide />
                            <Detail label="Doctor comments" value={item.doctorComments} wide />
                          </dl>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)]/60 p-10 text-center">
                      <span className="superadmin-empty-icon flex h-12 w-12 items-center justify-center rounded-2xl">
                        <FlaskConical size={21} aria-hidden="true" />
                      </span>
                      <p className="superadmin-heading mt-3 text-sm font-bold">No lab tests assigned</p>
                      <p className="superadmin-text-muted mt-1 text-xs">Assigned lab tests for this patient will appear here.</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === "insurance" && (
                <div className="space-y-6">
                  <SectionHeading
                    icon={ShieldPlus}
                    title="Insurance & Guardian"
                    description="Policy coverage, TPA approval status, and guardian contact details."
                    tone="superadmin-metric-blue"
                  />

                  <SubSection title="Insurance Details" icon={ShieldPlus}>
                    <Detail label="Insurance available" value={patient.insuranceAvailable} />
                    <Detail label="Insurance company" value={patient.insuranceCompany} />
                    <Detail label="Policy number" value={patient.policyNumber} mono />
                    <Detail label="Policy holder" value={patient.policyHolderName} />
                    <Detail label="Policy type" value={patient.policyType} />
                    <Detail label="Policy start date" value={formatDate(patient.policyStartDate)} />
                    <Detail label="Policy expiry date" value={formatDate(patient.policyExpiryDate)} />
                    <Detail label="TPA name" value={patient.tpaName} />
                    <Detail label="Approval status" value={patient.insuranceApprovalStatus} />
                  </SubSection>

                  <SubSection title="Guardian Details" icon={UsersRound}>
                    <Detail label="Guardian required" value={patient.guardianRequired} />
                    <Detail label="Guardian name" value={patient.guardianName} />
                    <Detail label="Relationship" value={patient.guardianRelationship} />
                    <Detail label="Guardian mobile" value={patient.guardianMobileNumber} />
                    <Detail label="Guardian email" value={patient.guardianEmail} />
                    <Detail label="Guardian address" value={patient.guardianAddress} wide />
                  </SubSection>
                </div>
              )}

              {activeTab === "billing" && (
                <div className="space-y-6">
                  <SectionHeading
                    icon={CreditCard}
                    title="Payment & Consent"
                    description="Registration fees, payment details, audit metadata, and patient consent."
                    tone="superadmin-metric-teal"
                  />

                  <SubSection title="Registration & Payment" icon={CreditCard}>
                    <Detail label="Registration fee" value={formatCurrency(patient.registrationFee)} />
                    <Detail label="Consultation fee" value={formatCurrency(patient.consultationFee)} />
                    <Detail label="Discount" value={formatCurrency(patient.discount)} />
                    <Detail label="Tax / GST" value={formatCurrency(patient.taxAmount)} />
                    <Detail label="Total amount" value={formatCurrency(patient.totalAmount)} />
                    <Detail label="Payment method" value={patient.paymentMethod} />
                    <Detail label="Payment status" value={patient.paymentStatus} />
                    <Detail label="Transaction ID" value={patient.transactionId} mono />
                    <Detail label="Receipt number" value={patient.receiptNumber} mono />
                  </SubSection>

                  <SubSection title="Registration & Consent" icon={ClipboardCheck}>
                    <Detail label="Patient status" value={patient.patientStatus} />
                    <Detail label="Registered by" value={patient.registeredBy} />
                    <Detail label="Created by" value={patient.createdBy} mono />
                    <Detail label="Updated by" value={patient.updatedBy} mono />
                    <Detail label="Hospital ID" value={patient.hospitalId} mono />
                    <Detail label="Treatment consent" value={patient.consentForTreatment ? "Yes" : "No"} />
                    <Detail label="Privacy consent" value={patient.privacyConsent ? "Yes" : "No"} />
                    <Detail label="Registration notes" value={patient.registrationNotes} wide />
                  </SubSection>
                </div>
              )}

              {activeTab === "documents" && (
                <div className="space-y-5">
                  <SectionHeading
                    icon={FileText}
                    title="Patient Documents"
                    description="Uploaded identification, medical reports, prescriptions, and insurance documents."
                    tone="superadmin-metric-indigo"
                    action={(
                      <span className="superadmin-dashboard-badge-primary rounded-full border px-3 py-1 text-[11px] font-bold">
                        {docCount} {docCount === 1 ? "file" : "files"}
                      </span>
                    )}
                  />
                  <PatientDocuments patient={patient} />
                </div>
              )}

              <footer className="superadmin-divider flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs">
                <span className="inline-flex items-center gap-2">
                  <CalendarClock size={14} className="superadmin-icon-muted" aria-hidden="true" />
                  <span className="superadmin-text-muted">Registered</span>
                  <span className="superadmin-heading font-bold">{formatDateTime(patient.registeredAt)}</span>
                </span>
                <span className="superadmin-text-muted">
                  Receipt: <strong className="superadmin-heading font-mono">{patient.receiptNumber || "—"}</strong>
                </span>
              </footer>
            </section>
          </div>
        </>
      )}
    </main>
  );
}
