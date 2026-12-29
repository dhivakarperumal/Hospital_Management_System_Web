import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  ExternalLink,
  FileText,
  Files,
  HeartPulse,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShieldAlert,
  ShieldPlus,
  Stethoscope,
  UserRound,
  UsersRound,
} from "lucide-react";
import api from "../../api.js";
import { formatCurrency } from "../../utils/currency.js";
import { resolveMediaUrl } from "../../utils/media.js";

const TABS = [
  { id: "overview", label: "Overview & Contact", icon: UserRound },
  { id: "visit", label: "Visit Details", icon: Stethoscope },
  { id: "medical", label: "Medical History", icon: HeartPulse },
  { id: "insurance", label: "Insurance & Guardian", icon: ShieldPlus },
  { id: "billing", label: "Payment & Consent", icon: CreditCard },
  { id: "documents", label: "Documents", icon: Files },
];

const getPatientName = (patient) =>
  [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim() || "Unnamed patient";

const getInitials = (value) =>
  String(value || "PT")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "PT";

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value).replace("T", " ")
    : date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
};

const maskAadhaar = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.length >= 4 ? `•••• •••• ${digits.slice(-4)}` : "—";
};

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
    (sum, files) => sum + (Array.isArray(files) ? files.filter(Boolean).length : files ? 1 : 0),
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

function DocumentList({ patient }) {
  const documents = patient.patientDocuments || {};
  const entries = [
    ["Patient Photo", patient.patientPhotoUrl || documents.patientPhoto],
    ["Aadhaar Card", documents.aadhaarCard],
    ["Previous Medical Reports", documents.previousMedicalReports],
    ["Previous Prescription", documents.previousPrescription],
    ["Insurance Card", patient.insuranceCardUrl || documents.insuranceCard],
    ["Referral Letter", documents.referralLetter],
    ["Guardian ID Proof", patient.guardianIdProofUrl],
    ["Other Documents", documents.otherDocuments],
  ];
  const available = entries.flatMap(([label, files]) => {
    const list = (Array.isArray(files) ? files : [files]).filter(Boolean);
    return list.map((url, index) => ({ label, url, index }));
  });

  if (available.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)]/60 p-10 text-center">
        <span className="superadmin-empty-icon flex h-12 w-12 items-center justify-center rounded-2xl">
          <Files size={21} aria-hidden="true" />
        </span>
        <p className="superadmin-heading mt-3 text-sm font-bold">No documents uploaded</p>
        <p className="superadmin-text-muted mt-1 text-xs">Patient ID proofs, reports, and insurance cards will appear here.</p>
      </div>
    );
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {available.map(({ label, url, index }) => (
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

export default function PatientDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const [requestState, setRequestState] = useState({ id: null, patient: null, loading: true, error: "" });

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/admin/patients/${id}`, { signal: controller.signal })
      .then(({ data }) => {
        setRequestState({ id, patient: data?.patient || null, loading: false, error: "" });
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load patient details:", requestError);
        setRequestState({
          id,
          patient: null,
          loading: false,
          error: requestError.response?.data?.message || "Could not load patient details.",
        });
      });
    return () => controller.abort();
  }, [id]);

  const isCurrentRequest = requestState.id === id;
  const loading = !isCurrentRequest || requestState.loading;
  const error = isCurrentRequest ? requestState.error : "";
  const patient = isCurrentRequest ? requestState.patient : null;

  if (loading) {
    return (
      <main className="space-y-5 pb-6" role="status" aria-label="Loading patient details">
        <div className="superadmin-skeleton h-36 animate-pulse rounded-3xl" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="superadmin-skeleton h-32 animate-pulse rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-[270px_minmax(0,1fr)]">
          <div className="superadmin-skeleton h-80 animate-pulse rounded-3xl" />
          <div className="superadmin-skeleton h-96 animate-pulse rounded-3xl" />
        </div>
      </main>
    );
  }

  if (error || !patient) {
    return (
      <main className="space-y-4 pb-6">
        <button
          type="button"
          onClick={() => navigate("/admin/patients")}
          className="superadmin-action-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition"
        >
          <ArrowLeft size={14} /> Back to patients
        </button>
        <section role="alert" className="superadmin-dashboard-section flex flex-col items-center gap-3 rounded-2xl border p-10 text-center">
          <span className="superadmin-profile-error-icon flex h-12 w-12 items-center justify-center rounded-2xl">
            <ShieldAlert size={22} aria-hidden="true" />
          </span>
          <p className="superadmin-profile-error-text max-w-md text-sm font-semibold">
            {error || "Patient not found."}
          </p>
        </section>
      </main>
    );
  }

  const fullName = getPatientName(patient);
  const photoUrl = resolveMediaUrl(patient.patientPhotoUrl || patient.patientDocuments?.patientPhoto);
  const docCount = countPatientDocuments(patient);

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
              onClick={() => navigate("/admin/patients")}
              className="superadmin-hero-chip inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold backdrop-blur transition hover:bg-white/20"
            >
              <ArrowLeft size={13} aria-hidden="true" /> Back to patients
            </button>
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
          </div>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={fullName}
                  className="h-14 w-14 shrink-0 rounded-2xl border-2 border-white/30 object-cover shadow-lg"
                />
              ) : (
                <span className="superadmin-profile-code-icon flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-base font-black shadow-inner">
                  {getInitials(fullName)}
                </span>
              )}
              <div className="min-w-0">
                <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                  Admin · Q Techx Hospital · Patient Record
                </p>
                <h1 className="superadmin-profile-hero-name mt-1 truncate text-xl font-black tracking-tight sm:text-2xl">
                  {fullName}
                </h1>
                <p className="superadmin-profile-hero-email mt-1 text-xs leading-5 sm:text-sm">
                  {patient.patientId || "—"} · {patient.patientType || "Patient"}
                  {patient.gender ? ` · ${patient.gender}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
              <button
                type="button"
                onClick={() => navigate(`/admin/patients/${patient.id}/edit`)}
                className="superadmin-hero-secondary-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold backdrop-blur transition"
              >
                <Pencil size={15} aria-hidden="true" /> Edit Patient
              </button>
              <button
                type="button"
                onClick={() => navigate("/admin/patients/add")}
                className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <Plus size={16} aria-hidden="true" /> Register Patient
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Summary Stat Cards */}
      <section aria-label="Patient summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
          note={patient.doctorName || "Assigned doctor"}
          icon={Building2}
          theme="amber"
        />
        <StatCard
          label="Total Amount"
          value={formatCurrency(patient.totalAmount)}
          note={patient.paymentStatus || "Payment pending"}
          icon={CreditCard}
          theme="emerald"
        />
        <StatCard
          label="Documents"
          value={docCount.toLocaleString("en-IN")}
          note={patient.patientStatus || "Active"}
          icon={Files}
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
              const count = tabId === "documents" ? docCount : null;
              return (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  id={`admin-patient-tab-${tabId}`}
                  aria-selected={isActive}
                  aria-controls={`admin-patient-panel-${tabId}`}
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
          id={`admin-patient-panel-${activeTab}`}
          aria-labelledby={`admin-patient-tab-${activeTab}`}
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

              <SubSection title="Patient Basic Information" icon={UserRound}>
                <Detail label="Patient ID" value={patient.patientId} mono />
                <Detail label="Patient Type" value={patient.patientType} />
                <Detail label="Registration Date & Time" value={formatDateTime(patient.registrationDateTime || patient.registeredAt)} />
                <Detail label="Gender" value={patient.gender} />
                <Detail label="Date of Birth" value={formatDate(patient.dateOfBirth)} />
                <Detail label="Age" value={patient.age != null ? `${patient.age} years` : "—"} />
                <Detail label="Blood Group" value={patient.bloodGroup} />
                <Detail label="Marital Status" value={patient.maritalStatus} />
                <Detail label="Nationality" value={patient.nationality} />
                <Detail label="Religion" value={patient.religion} />
                <Detail label="Occupation" value={patient.occupation} />
                <Detail label="Aadhaar Number" value={maskAadhaar(patient.aadhaarNumber)} mono />
              </SubSection>

              <SubSection title="Patient Contact Details" icon={MapPin}>
                <Detail label="Mobile Number" value={patient.mobileNumber} />
                <Detail label="Alternative Mobile" value={patient.alternateMobileNumber} />
                <Detail label="Email Address" value={patient.email} />
                <Detail label="WhatsApp Number" value={patient.whatsappNumber} />
                <Detail label="Door Number" value={patient.doorNumber} />
                <Detail label="Street Name" value={patient.streetName} />
                <Detail label="Area / Locality" value={patient.areaLocality} />
                <Detail label="City" value={patient.city} />
                <Detail label="District" value={patient.district} />
                <Detail label="State" value={patient.state} />
                <Detail label="Country" value={patient.country} />
                <Detail label="Pincode" value={patient.pincode} mono />
                <Detail label="Full Address" value={patient.fullAddress} wide />
              </SubSection>

              <SubSection title="Emergency Contact Details" icon={Phone}>
                <Detail label="Contact Person" value={patient.emergencyContactPerson} />
                <Detail label="Relationship" value={patient.emergencyRelationship} />
                <Detail label="Emergency Mobile" value={patient.emergencyMobileNumber} />
                <Detail label="Alternative Contact" value={patient.emergencyAlternateNumber} />
                <Detail label="Emergency Address" value={patient.emergencyContactAddress} wide />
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
                <Detail label="Visit Type" value={patient.visitType} />
                <Detail label="Department" value={patient.department} />
                <Detail label="Doctor Name" value={patient.doctorName} />
                <Detail label="Appointment Date" value={formatDate(patient.appointmentDate)} />
                <Detail label="Appointment Time" value={patient.appointmentTime} />
                <Detail label="Visit Date & Time" value={formatDateTime(patient.visitDateTime)} />
                <Detail label="Referral Type" value={patient.referralType} />
                <Detail label="Referred By" value={patient.referredBy} />
                <Detail label="Chief Complaint" value={patient.chiefComplaint} wide />
              </dl>
            </div>
          )}

          {activeTab === "medical" && (
            <div className="space-y-6">
              <SectionHeading
                icon={HeartPulse}
                title="Medical Information"
                description="Known allergies, chronic conditions, surgical history, and current medications."
                tone="superadmin-metric-rust"
              />
              <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <Detail label="Known Allergies" value={patient.knownAllergies} highlight />
                <Detail label="Existing Medical Conditions" value={patient.existingMedicalConditions} />
                <Detail label="Diabetes" value={patient.diabetes} />
                <Detail label="Blood Pressure" value={patient.bloodPressure} />
                <Detail label="Heart Disease" value={patient.heartDisease} />
                <Detail label="Asthma" value={patient.asthma} />
                <Detail label="Previous Surgeries" value={patient.previousSurgeries} />
                <Detail label="Current Medications" value={patient.currentMedications} />
                <Detail label="Previous Hospital Treatment" value={patient.previousHospitalTreatment} />
                <Detail label="Family Medical History" value={patient.familyMedicalHistory} />
                <Detail label="Additional Medical Notes" value={patient.additionalMedicalNotes} wide />
              </dl>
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
                <Detail label="Insurance Available" value={patient.insuranceAvailable} />
                <Detail label="Insurance Company" value={patient.insuranceCompany} />
                <Detail label="Policy Number" value={patient.policyNumber} mono />
                <Detail label="Policy Holder" value={patient.policyHolderName} />
                <Detail label="Policy Type" value={patient.policyType} />
                <Detail label="Policy Start Date" value={formatDate(patient.policyStartDate)} />
                <Detail label="Policy Expiry Date" value={formatDate(patient.policyExpiryDate)} />
                <Detail label="TPA Name" value={patient.tpaName} />
                <Detail label="Approval Status" value={patient.insuranceApprovalStatus} />
              </SubSection>

              <SubSection title="Patient Guardian Details" icon={UsersRound}>
                <Detail label="Guardian Name" value={patient.guardianName} />
                <Detail label="Relationship" value={patient.guardianRelationship} />
                <Detail label="Guardian Mobile" value={patient.guardianMobileNumber} />
                <Detail label="Guardian Email" value={patient.guardianEmail} />
                <Detail label="Guardian Address" value={patient.guardianAddress} wide />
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

              <SubSection title="Registration & Payment Details" icon={CreditCard}>
                <Detail label="Registration Fee" value={formatCurrency(patient.registrationFee)} />
                <Detail label="Consultation Fee" value={formatCurrency(patient.consultationFee)} />
                <Detail label="Discount" value={formatCurrency(patient.discount)} />
                <Detail label="Tax / GST" value={formatCurrency(patient.taxAmount)} />
                <Detail label="Total Amount" value={formatCurrency(patient.totalAmount)} />
                <Detail label="Payment Method" value={patient.paymentMethod} />
                <Detail label="Payment Status" value={patient.paymentStatus} />
                <Detail label="Transaction ID" value={patient.transactionId} mono />
                <Detail label="Receipt Number" value={patient.receiptNumber} mono />
              </SubSection>

              <SubSection title="Additional Information" icon={ClipboardCheck}>
                <Detail label="Patient Status" value={patient.patientStatus} />
                <Detail label="Registered By" value={patient.registeredByName || patient.registeredBy} />
                <Detail label="Created By User ID" value={patient.createdBy || patient.registeredBy} mono />
                <Detail label="Updated By User ID" value={patient.updatedBy || patient.registeredBy} mono />
                <Detail label="Hospital ID" value={patient.hospitalId} mono />
                <Detail label="Treatment Consent" value={patient.consentForTreatment ? "Yes" : "No"} />
                <Detail label="Privacy Consent" value={patient.privacyConsent ? "Yes" : "No"} />
                <Detail label="Registration Notes" value={patient.registrationNotes} wide />
              </SubSection>
            </div>
          )}

          {activeTab === "documents" && (
            <div className="space-y-5">
              <SectionHeading
                icon={Files}
                title="Patient Documents"
                description="Uploaded identification, medical reports, prescriptions, and insurance documents."
                tone="superadmin-metric-indigo"
                action={(
                  <span className="superadmin-dashboard-badge-primary rounded-full border px-3 py-1 text-[11px] font-bold">
                    {docCount} {docCount === 1 ? "file" : "files"}
                  </span>
                )}
              />
              <DocumentList patient={patient} />
            </div>
          )}

          <footer className="superadmin-divider flex flex-wrap items-center gap-2 border-t pt-4 text-xs">
            <Building2 size={14} className="superadmin-icon-muted" aria-hidden="true" />
            <span className="superadmin-text-muted">Patient data is scoped to the hospital associated with the signed-in account.</span>
            <span className="superadmin-text-muted ml-auto inline-flex items-center gap-1.5">
              <CalendarClock size={14} aria-hidden="true" /> Registered
            </span>
            <span className="superadmin-heading font-bold">{formatDateTime(patient.registeredAt)}</span>
            <CheckCircle2 size={15} className="text-[var(--color-success)]" aria-hidden="true" />
          </footer>
        </section>
      </div>
    </main>
  );
}
