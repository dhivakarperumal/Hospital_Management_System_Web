import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Barcode,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  FileText,
  FlaskConical,
  HeartPulse,
  History,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  Pill,
  Plus,
  Printer,
  Save,
  ShieldAlert,
  Stethoscope,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import CustomSelect from "../../Components/CustomSelect.jsx";
import api from "../../api.js";
import { resolveMediaUrl } from "../../utils/media.js";

const TREATMENT_STATUSES = [
  "Waiting",
  "Under Consultation",
  "Treatment Started",
  "Lab Test Assigned",
  "Lab Report Pending",
  "Lab Report Completed",
  "Treatment Ongoing",
  "Follow-up Required",
  "Recovered",
  "Referred",
  "Admitted",
  "Discharged",
];
const FREQUENCIES = [
  ["morning", "Morning"],
  ["afternoon", "Afternoon"],
  ["evening", "Evening"],
  ["night", "Night"],
];
const VITAL_FIELDS = [
  ["systolicPressure", "Systolic BP", "mmHg"],
  ["diastolicPressure", "Diastolic BP", "mmHg"],
  ["pulse", "Pulse", "bpm"],
  ["temperatureC", "Temperature", "°C"],
  ["respiratoryRate", "Respiratory rate", "/min"],
  ["oxygenSaturation", "Oxygen saturation", "%"],
  ["heightCm", "Height", "cm"],
  ["weightKg", "Weight", "kg"],
];

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function newMedicine() {
  return {
    key: `${Date.now()}-${Math.random()}`,
    medicineId: "",
    medicineQuery: "",
    strength: "",
    dosage: "",
    route: "",
    frequency: [],
    foodTiming: "",
    durationDays: "",
    startDate: today(),
    endDate: "",
    quantity: "",
    quantityManual: false,
    endDateManual: false,
    instructions: "",
  };
}

function emptyForm(patient, appointment) {
  return {
    appointmentId: appointment?.id ? String(appointment.id) : "",
    chiefComplaints: appointment?.reasonForVisit || "",
    symptoms: appointment?.symptoms || "",
    medicalHistory: patient?.medicalHistory || appointment?.medicalHistory || "",
    allergies: patient?.allergies || "",
    examinationFindings: "",
    treatmentPlan: "",
    instructions: appointment?.additionalNotes || "",
    status: "Under Consultation",
    vitals: Object.fromEntries(VITAL_FIELDS.map(([key]) => [key, ""])),
    primaryDiagnosis: { name: "", code: "", notes: "" },
    secondaryDiagnoses: [],
    followUpDate: "",
    followUpInstructions: "",
    prescriptionDate: today(),
    prescriptionNotes: "",
    medicines: [],
    prescriptionTouched: false,
  };
}

function formatDate(value) {
  if (!value) return "Not set";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function ageLabel(patient) {
  if (patient?.age !== null && patient?.age !== undefined) return `${patient.age} years`;
  return patient?.dateOfBirth ? formatDate(patient.dateOfBirth) : "—";
}

function getInitials(value) {
  return String(value || "PT")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "PT";
}

function qualificationLabel(education) {
  if (Array.isArray(education)) {
    return education.map((item) => {
      if (typeof item === "string") return item;
      return item?.qualification || item?.degree || item?.name || "";
    }).filter(Boolean).join(", ");
  }
  if (typeof education === "string") return education;
  if (education && typeof education === "object") {
    return Object.values(education).filter((item) => typeof item === "string").join(", ");
  }
  return "";
}

function normalizeHistoryMedicine(medicine, index) {
  const frequency = Array.isArray(medicine.frequency)
    ? medicine.frequency
    : String(medicine.frequency || "").split(",").filter(Boolean);
  return {
    ...newMedicine(),
    key: `${medicine.medicineId || medicine.medicineName || "history"}-${index}`,
    medicineId: medicine.medicineId || "",
    medicineQuery: medicine.medicineName || medicine.name || "",
    medicineName: medicine.medicineName || medicine.name || "",
    genericName: medicine.genericName || "",
    category: medicine.category || "",
    strength: medicine.strength || "",
    dosage: medicine.dosage || "",
    route: medicine.route || "",
    frequency,
    foodTiming: medicine.foodTiming || "",
    durationDays: medicine.durationDays || "",
    startDate: medicine.startDate ? String(medicine.startDate).slice(0, 10) : "",
    endDate: medicine.endDate ? String(medicine.endDate).slice(0, 10) : "",
    quantity: medicine.quantity || "",
    instructions: medicine.instructions || "",
  };
}

function statusBadgeClass(status) {
  if (status === "Recovered" || status === "Discharged") return "superadmin-badge-success";
  if (status === "Referred" || status === "Admitted" || status === "Cancelled") return "superadmin-badge-danger";
  if (status === "Lab Report Pending" || status === "Follow-up Required" || status === "Waiting") return "superadmin-badge-warning";
  if (status === "Under Consultation" || status === "In Consultation") return "border-sky-200 bg-sky-50 text-sky-700";
  if (status === "Lab Test Assigned") return "border-violet-200 bg-violet-50 text-violet-700";
  if (status === "Lab Report Completed") return "border-indigo-200 bg-indigo-50 text-indigo-700";
  return "superadmin-table-cell-accent";
}

function StatusPill({ status, suffix = "" }) {
  const label = status || "Registered";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusBadgeClass(label)}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {label}{suffix}
    </span>
  );
}

function InfoStatCard({ label, value, note, icon: Icon, theme, mono = false }) {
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
          <p className={`superadmin-heading mt-2 break-words text-base font-black leading-snug tracking-tight sm:text-lg ${mono ? "font-mono" : ""}`}>
            {value || "—"}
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

function SectionHeading({ icon: Icon, title, subtitle, action, tone = "teal" }) {
  const iconTone = tone === "indigo"
    ? "superadmin-metric-slate"
    : tone === "emerald"
      ? "superadmin-metric-gold"
      : tone === "amber"
        ? "superadmin-metric-blue"
        : "superadmin-metric-forest";
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconTone}`}>
          <Icon size={18} strokeWidth={2} aria-hidden="true" />
        </span>
        <div>
          <h2 className="superadmin-heading text-base font-black tracking-tight">{title}</h2>
          {subtitle && <p className="superadmin-text-muted mt-0.5 text-xs">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export default function DoctorTreatmentPage() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const appointmentId = searchParams.get("appointmentId") || "";
  const isNewConsultation = searchParams.get("newConsultation") === "1";
  const [context, setContext] = useState(null);
  const [medicinesCatalog, setMedicinesCatalog] = useState([]);
  const [form, setForm] = useState(null);
  const [treatmentId, setTreatmentId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);

  const loadPage = useCallback(async (signal) => {
    const [contextResponse, medicineResponse] = await Promise.all([
      api.get(`/doctor/treatments/${encodeURIComponent(patientId)}`, { signal }),
      api.get("/doctor/prescriptions/medicines", { signal }),
    ]);
    if (!contextResponse.data?.patient || !Array.isArray(contextResponse.data?.treatments) ||
        !Array.isArray(medicineResponse.data?.medicines)) {
      throw new TypeError("Treatment workspace response is invalid.");
    }
    const appointments = contextResponse.data.appointments || [];
    const appointment = appointmentId
      ? appointments.find((item) => String(item.id) === appointmentId)
      : isNewConsultation
        ? null
        : contextResponse.data.appointment;
    if (appointmentId && !appointment) {
      throw new Error("The selected appointment is not assigned to this patient and doctor.");
    }
    return {
      context: { ...contextResponse.data, appointment },
      medicines: medicineResponse.data.medicines,
    };
  }, [appointmentId, isNewConsultation, patientId]);

  useEffect(() => {
    const controller = new AbortController();
    loadPage(controller.signal)
      .then(({ context: nextContext, medicines }) => {
        setContext(nextContext);
        setMedicinesCatalog(medicines);
        setForm(emptyForm(nextContext.patient, nextContext.appointment));
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        const message = requestError.response?.data?.message || "Could not load the treatment workspace.";
        setError(message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [loadPage]);

  useEffect(() => {
    if (!previewOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setPreviewOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [previewOpen]);

  const selectedPrescription = useMemo(
    () => context?.prescriptions?.find((item) => String(item.treatmentId) === String(treatmentId)),
    [context, treatmentId],
  );
  const historyEvents = useMemo(() => {
    if (!context) return [];
    return [
      ...context.treatments.map((item) => ({
        type: "consultation",
        key: `treatment-${item.id}`,
        time: new Date(item.createdAt).getTime() || 0,
        item,
      })),
      ...context.prescriptions.map((item) => ({
        type: "prescription",
        key: `prescription-${item.id}`,
        time: new Date(item.createdAt || `${item.date}T00:00:00`).getTime() || 0,
        item,
      })),
      ...context.labReports.map((item) => ({
        type: "lab",
        key: `lab-${item.id}`,
        time: new Date(item.uploadedAt).getTime() || 0,
        item,
      })),
      ...context.appointments.map((item) => ({
        type: "appointment",
        key: `appointment-${item.id}`,
        time: new Date(`${String(item.appointmentDate).slice(0, 10)}T${String(item.appointmentTime || "00:00:00").slice(0, 8)}`).getTime() || 0,
        item,
      })),
      ...context.treatments.flatMap((treatment) => (treatment.followups || []).map((item) => ({
        type: "followup",
        key: `followup-${item.id}`,
        time: new Date(`${item.followUpDate}T12:00:00`).getTime() || 0,
        item,
      }))),
    ].sort((first, second) => second.time - first.time);
  }, [context]);

  const inputClass = "superadmin-profile-input w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition";
  const panelClass = "superadmin-dashboard-section rounded-2xl border p-5 sm:p-6";

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  };

  const editTreatment = (treatment, sourceContext = context) => {
    const prescription = sourceContext.prescriptions.find((item) => String(item.treatmentId) === String(treatment.id));
    setTreatmentId(String(treatment.id));
    setForm({
      ...emptyForm(sourceContext.patient, sourceContext.appointment),
      appointmentId: treatment.appointmentId ? String(treatment.appointmentId) : "",
      chiefComplaints: treatment.chiefComplaints || "",
      symptoms: treatment.symptoms || "",
      medicalHistory: treatment.medicalHistory || "",
      allergies: treatment.allergies || "",
      examinationFindings: treatment.examinationFindings || "",
      treatmentPlan: treatment.treatmentPlan || "",
      instructions: treatment.instructions || "",
      status: treatment.status || "Under Consultation",
      vitals: Object.fromEntries(VITAL_FIELDS.map(([key]) => [key, treatment.vitals?.[key] ?? ""])),
      primaryDiagnosis: treatment.diagnoses?.find((item) => item.type === "primary")
        ? { ...treatment.diagnoses.find((item) => item.type === "primary") }
        : { name: "", code: "", notes: "" },
      secondaryDiagnoses: (treatment.diagnoses || [])
        .filter((item) => item.type === "secondary")
        .map((item) => ({ name: item.name, code: item.code || "", notes: item.notes || "" })),
      followUpDate: treatment.followups?.find((item) => item.status === "scheduled")?.followUpDate || "",
      followUpInstructions: treatment.followups?.find((item) => item.status === "scheduled")?.instructions || "",
      prescriptionDate: prescription?.date || today(),
      prescriptionNotes: prescription?.notes || "",
      medicines: (prescription?.medicines || []).map(normalizeHistoryMedicine),
      prescriptionTouched: Boolean(prescription),
    });
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const startNewTreatment = () => {
    setTreatmentId("");
    setForm(emptyForm(context.patient, context.appointment));
    setError("");
  };

  const updateVital = (key, value) => {
    setForm((current) => ({
      ...current,
      vitals: { ...current.vitals, [key]: value },
    }));
  };

  const updateDiagnosis = (index, key, value) => {
    setForm((current) => ({
      ...current,
      secondaryDiagnoses: current.secondaryDiagnoses.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item),
    }));
  };

  const updateMedicine = (key, updates) => {
    setForm((current) => ({
      ...current,
      prescriptionTouched: true,
      medicines: current.medicines.map((item) => {
        if (item.key !== key) return item;
        const next = { ...item, ...updates };
        if (updates.durationDays !== undefined || updates.startDate !== undefined ||
            updates.frequency !== undefined) {
          const duration = Number(next.durationDays);
          if (duration > 0) {
            if (!next.endDateManual) {
              const end = new Date(`${next.startDate || today()}T00:00:00`);
              end.setDate(end.getDate() + duration - 1);
              next.endDate = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
            }
            if (!next.quantityManual && next.frequency.length) {
              next.quantity = String(duration * next.frequency.length);
            }
          }
        }
        return next;
      }),
    }));
    setError("");
  };

  const addMedicine = () => {
    setForm((current) => ({
      ...current,
      prescriptionTouched: true,
      medicines: [...current.medicines, newMedicine()],
    }));
  };

  const removeMedicine = (key) => {
    setForm((current) => ({
      ...current,
      prescriptionTouched: true,
      medicines: current.medicines.filter((item) => item.key !== key),
    }));
  };

  const saveTreatment = async (event, complete) => {
    event.preventDefault();
    if (!context || !form) return;
    const unfinishedMedicine = form.medicines.some((item) =>
      !item.medicineId || !item.dosage.trim() || !item.frequency.length ||
      !item.durationDays || !item.startDate || !item.endDate || !item.quantity);
    if (complete && unfinishedMedicine) {
      setError("Complete each medicine row or remove it before completing treatment.");
      return;
    }
    setSaving(true);
    setError("");
    const payload = {
      patientId: context.patient.id,
      appointmentId: form.appointmentId || null,
      chiefComplaints: form.chiefComplaints,
      symptoms: form.symptoms,
      medicalHistory: form.medicalHistory,
      allergies: form.allergies,
      examinationFindings: form.examinationFindings,
      treatmentPlan: form.treatmentPlan,
      instructions: form.instructions,
      status: complete
        ? (form.status === "Under Consultation" || form.status === "Waiting" ? "Treatment Started" : form.status)
        : form.status,
      isDraft: !complete,
      vitals: form.vitals,
      diagnoses: {
        primary: form.primaryDiagnosis,
        secondary: form.secondaryDiagnoses,
      },
      followUp: {
        date: form.followUpDate || null,
        instructions: form.followUpInstructions,
      },
      prescription: form.prescriptionTouched ? {
        date: form.prescriptionDate,
        notes: form.prescriptionNotes,
        medicines: form.medicines.map((item) => ({
          medicineId: item.medicineId,
          medicineName: item.medicineQuery,
          strength: item.strength,
          dosage: item.dosage,
          route: item.route,
          frequency: item.frequency,
          foodTiming: item.foodTiming,
          durationDays: item.durationDays ? Number(item.durationDays) : null,
          startDate: item.startDate,
          endDate: item.endDate,
          quantity: item.quantity ? Number(item.quantity) : null,
          instructions: item.instructions,
        })),
      } : null,
    };
    try {
      const request = treatmentId
        ? api.put(`/doctor/treatments/${encodeURIComponent(treatmentId)}`, payload)
        : api.post("/doctor/treatments", payload);
      const { data } = await request;
      setTreatmentId(String(data.treatment.id));
      toast.success(complete ? "Treatment completed and saved." : "Treatment draft saved.");
      const refreshed = await loadPage();
      setContext(refreshed.context);
      setMedicinesCatalog(refreshed.medicines);
      const updatedTreatment = refreshed.context.treatments.find((item) => String(item.id) === String(data.treatment.id));
      if (updatedTreatment) editTreatment(updatedTreatment, refreshed.context);
      else setForm(emptyForm(refreshed.context.patient, refreshed.context.appointment));
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not save this treatment.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const previewMedicineRows = form?.medicines || [];
  const hospital = context?.hospital || {};
  const doctorQualifications = qualificationLabel(context?.doctor?.education);
  const doctorCredentials = [
    context?.doctor?.designation,
    context?.doctor?.specialization,
    doctorQualifications,
  ].filter(Boolean).join(" · ");
  const prescriptionAdvice = [
    form?.prescriptionNotes,
    form?.instructions,
    form?.followUpInstructions,
  ].map((item) => String(item || "").trim()).filter(Boolean);

  if (loading) {
    return (
      <main className="space-y-5 pb-6" role="status" aria-label="Loading treatment workspace">
        <div className="superadmin-skeleton h-36 animate-pulse rounded-3xl" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="superadmin-skeleton h-32 animate-pulse rounded-2xl" />
          ))}
        </div>
        <div className="superadmin-skeleton h-80 animate-pulse rounded-2xl" />
      </main>
    );
  }

  if (error && !context) {
    return (
      <main className="space-y-4 pb-6">
        <button
          type="button"
          onClick={() => navigate("/doctor/patients")}
          className="superadmin-action-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition"
        >
          <ArrowLeft size={14} /> Assigned patients
        </button>
        <section role="alert" className="superadmin-dashboard-section flex flex-col items-center gap-3 rounded-2xl border p-10 text-center">
          <span className="superadmin-profile-error-icon flex h-12 w-12 items-center justify-center rounded-2xl">
            <ShieldAlert size={22} aria-hidden="true" />
          </span>
          <p className="superadmin-profile-error-text max-w-md text-sm font-semibold">{error}</p>
        </section>
      </main>
    );
  }

  if (!context || !form) return null;

  const patientFullName = [context.patient.firstName, context.patient.lastName].filter(Boolean).join(" ") || "Patient";

  return (
    <main className="space-y-5 pb-8">
      <style>{`
        @page { size: A4 portrait; margin: 0; }
        @media print {
          html, body, #root { width: 210mm !important; min-width: 210mm !important; margin: 0 !important; padding: 0 !important; background: #fff !important; }
          body * { visibility: hidden !important; }
          #doctor-prescription-print, #doctor-prescription-print * { visibility: visible !important; }
          #doctor-prescription-print { position: absolute !important; left: 0 !important; top: 0 !important; z-index: 99999 !important; width: 210mm !important; min-height: 297mm !important; margin: 0 !important; padding: 9mm !important; overflow: visible !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; background: white !important; color: #111827 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          #doctor-prescription-print .prescription-footer { break-inside: avoid; }
          #doctor-prescription-print .prescription-advice { break-inside: avoid; }
        }
      `}</style>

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
              <ArrowLeft size={13} aria-hidden="true" /> My assigned patients
            </button>
            <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold backdrop-blur">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${treatmentId ? "bg-amber-300" : "superadmin-dashboard-accent-bg animate-pulse"}`}
              />
              {treatmentId ? "Editing consultation" : "New consultation"}
            </span>
          </div>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <span className="superadmin-profile-code-icon flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-base font-black shadow-inner">
                {getInitials(patientFullName)}
              </span>
              <div className="min-w-0">
                <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                  Doctor Portal · Treatment Workspace
                </p>
                <h1 className="superadmin-profile-hero-name mt-1 break-words text-xl font-black tracking-tight sm:text-2xl">
                  {patientFullName}
                </h1>
                <p className="superadmin-profile-hero-email mt-1 text-xs leading-5 sm:text-sm">
                  {context.patient.patientCode || context.patient.id} · {ageLabel(context.patient)} · {context.patient.gender || "Gender not recorded"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                disabled={!form.medicines.length}
                className="superadmin-hero-secondary-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold backdrop-blur transition disabled:cursor-not-allowed disabled:opacity-45"
              >
                <FileText size={15} aria-hidden="true" /> Preview Prescription
              </button>
              <button
                type="button"
                onClick={startNewTreatment}
                className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <Plus size={16} aria-hidden="true" /> New Consultation
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Summary Stat Cards */}
      <section aria-label="Patient context summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <InfoStatCard
          label="Patient ID"
          value={context.patient.patientCode || context.patient.id}
          note="UHID / Patient record"
          icon={Barcode}
          theme="teal"
          mono
        />
        <InfoStatCard
          label="Hospital"
          value={context.patient.hospitalName || hospital.name || "—"}
          note="Active branch"
          icon={Building2}
          theme="amber"
        />
        <InfoStatCard
          label="Assigned Doctor"
          value={context.doctor.name}
          note={context.doctor.specialization || "Consulting physician"}
          icon={Stethoscope}
          theme="emerald"
        />
        <InfoStatCard
          label="Current Status"
          value={context.patient.status || "—"}
          note={`${context.treatments.length} consultation${context.treatments.length === 1 ? "" : "s"}`}
          icon={Activity}
          theme="rose"
        />
      </section>

      {/* Latest Appointment Strip */}
      {context.appointment && (
        <section className="superadmin-dashboard-section flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <span className="superadmin-table-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border">
              <CalendarDays size={16} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Linked Appointment</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="superadmin-table-cell-accent rounded-md border px-2 py-0.5 font-mono text-[10px] font-black">
                  {context.appointment.appointmentCode || context.appointment.id}
                </span>
                <span className="superadmin-heading font-bold">
                  {formatDate(context.appointment.appointmentDate)}
                  {context.appointment.appointmentTime ? ` · ${String(context.appointment.appointmentTime).slice(0, 5)}` : ""}
                </span>
                <span className="superadmin-text-muted">
                  {context.appointment.reasonForVisit || "No visit reason recorded"}
                </span>
              </div>
            </div>
          </div>
          <StatusPill status={context.appointment.status || "Booked"} />
        </section>
      )}

      {error && (
        <div role="alert" className="superadmin-badge-danger flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold sm:text-sm">
          <ShieldAlert size={18} className="shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Consultation Form */}
      <form className="space-y-5" onSubmit={(event) => void saveTreatment(event, false)}>
        {/* Clinical Consultation */}
        <section className={panelClass}>
          <SectionHeading
            icon={Stethoscope}
            title="Clinical Consultation"
            subtitle="Appointment and patient context are loaded from your hospital records."
            tone="teal"
          />
          <div className="grid gap-4 md:grid-cols-2">
            {[
              { key: "chiefComplaints", label: "Chief Complaints", span: false, rows: 3 },
              { key: "symptoms", label: "Symptoms", span: false, rows: 3 },
              { key: "medicalHistory", label: "Medical History", span: false, rows: 3 },
              { key: "allergies", label: "Allergies", span: false, rows: 3, highlight: true },
              { key: "examinationFindings", label: "Clinical Examination Findings", span: true, rows: 3 },
              { key: "treatmentPlan", label: "Treatment Plan", span: false, rows: 3 },
              { key: "instructions", label: "Patient Instructions", span: false, rows: 3 },
            ].map(({ key, label, span, rows, highlight }) => (
              <label key={key} className={span ? "md:col-span-2" : ""}>
                <span className={`mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider ${highlight ? "text-[#BE123C]" : "superadmin-profile-label"}`}>
                  {highlight && <AlertTriangle size={12} aria-hidden="true" />}
                  {label}
                </span>
                <textarea
                  value={form[key]}
                  onChange={(event) => updateForm(key, event.target.value)}
                  rows={rows}
                  className={`${inputClass} resize-y ${highlight && form[key] ? "border-rose-300 bg-rose-50/40" : ""}`}
                  placeholder={`Enter ${label.toLowerCase()}...`}
                />
              </label>
            ))}
          </div>
        </section>

        {/* Patient Vitals */}
        <section className={panelClass}>
          <SectionHeading
            icon={HeartPulse}
            title="Patient Vitals"
            subtitle="Optional measurements for this consultation. Temperature entered in °F is converted to °C when saved."
            tone="emerald"
          />
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {VITAL_FIELDS.map(([key, label, unit]) => (
              <label key={key} className="superadmin-shop-info-card block rounded-2xl border p-3.5 transition focus-within:border-[var(--color-primary)]">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">
                    {label}
                  </span>
                  <span className="superadmin-table-cell-accent rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-black">
                    {unit}
                  </span>
                </div>
                <input
                  type="number"
                  min="0"
                  step={key === "temperatureC" || key === "oxygenSaturation" || key === "heightCm" || key === "weightKg" ? "0.1" : "1"}
                  value={form.vitals[key]}
                  onChange={(event) => updateVital(key, event.target.value)}
                  placeholder="—"
                  className="superadmin-profile-input w-full rounded-xl border px-3 py-2 text-sm font-bold tabular-nums outline-none transition"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Diagnosis */}
        <section className={panelClass}>
          <SectionHeading
            icon={ClipboardList}
            title="Diagnosis"
            subtitle="Record the primary diagnosis and any secondary diagnoses."
            tone="amber"
            action={(
              <button
                type="button"
                onClick={() => updateForm("secondaryDiagnoses", [...form.secondaryDiagnoses, { name: "", code: "", notes: "" }])}
                className="superadmin-action-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition"
              >
                <Plus size={14} aria-hidden="true" /> Add Secondary Diagnosis
              </button>
            )}
          />

          <div className="superadmin-shop-accent-box rounded-2xl border p-4">
            <p className="superadmin-dashboard-link mb-3 text-[10px] font-black uppercase tracking-[0.16em]">
              Primary Diagnosis
            </p>
            <div className="grid gap-3.5 md:grid-cols-3">
              <label>
                <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Diagnosis Name</span>
                <input
                  value={form.primaryDiagnosis.name}
                  onChange={(event) => updateForm("primaryDiagnosis", { ...form.primaryDiagnosis, name: event.target.value })}
                  className={inputClass}
                  placeholder="e.g. Viral fever"
                />
              </label>
              <label>
                <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Diagnosis Code</span>
                <input
                  value={form.primaryDiagnosis.code}
                  onChange={(event) => updateForm("primaryDiagnosis", { ...form.primaryDiagnosis, code: event.target.value })}
                  className={`${inputClass} font-mono`}
                  placeholder="Optional ICD code"
                />
              </label>
              <label>
                <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Notes</span>
                <input
                  value={form.primaryDiagnosis.notes}
                  onChange={(event) => updateForm("primaryDiagnosis", { ...form.primaryDiagnosis, notes: event.target.value })}
                  className={inputClass}
                  placeholder="Optional notes"
                />
              </label>
            </div>
          </div>

          {form.secondaryDiagnoses.length > 0 && (
            <div className="mt-4 space-y-3">
              {form.secondaryDiagnoses.map((item, index) => (
                <div
                  key={`diagnosis-${index}`}
                  className="superadmin-shop-info-card grid gap-2.5 rounded-2xl border p-3.5 sm:grid-cols-[1fr_160px_1fr_auto]"
                >
                  <input
                    aria-label={`Secondary diagnosis ${index + 1}`}
                    value={item.name}
                    onChange={(event) => updateDiagnosis(index, "name", event.target.value)}
                    className={inputClass}
                    placeholder={`Secondary diagnosis ${index + 1}`}
                  />
                  <input
                    aria-label={`Secondary diagnosis ${index + 1} code`}
                    value={item.code}
                    onChange={(event) => updateDiagnosis(index, "code", event.target.value)}
                    className={`${inputClass} font-mono`}
                    placeholder="Code"
                  />
                  <input
                    aria-label={`Secondary diagnosis ${index + 1} notes`}
                    value={item.notes}
                    onChange={(event) => updateDiagnosis(index, "notes", event.target.value)}
                    className={inputClass}
                    placeholder="Notes"
                  />
                  <button
                    type="button"
                    onClick={() => updateForm("secondaryDiagnoses", form.secondaryDiagnoses.filter((_, itemIndex) => itemIndex !== index))}
                    aria-label={`Remove secondary diagnosis ${index + 1}`}
                    title="Remove diagnosis"
                    className="superadmin-shop-icon-btn-rose flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl transition"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Prescription Medicines */}
        <section className={panelClass}>
          <SectionHeading
            icon={Pill}
            title="Prescription Medicines"
            subtitle="Choose active hospital medicines. Drafts preserve unfinished rows; dose count and end date are auto-calculated and editable."
            tone="indigo"
            action={(
              <button
                type="button"
                onClick={addMedicine}
                className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <Plus size={14} aria-hidden="true" /> Add Medicine
              </button>
            )}
          />

          <div className="superadmin-shop-info-card mb-4 grid gap-3.5 rounded-2xl border p-4 sm:grid-cols-2">
            <label>
              <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Prescription Date</span>
              <input
                type="date"
                value={form.prescriptionDate}
                onChange={(event) => {
                  updateForm("prescriptionDate", event.target.value);
                  updateForm("prescriptionTouched", true);
                }}
                className={inputClass}
              />
            </label>
            <label>
              <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Prescription Notes</span>
              <input
                value={form.prescriptionNotes}
                onChange={(event) => {
                  updateForm("prescriptionNotes", event.target.value);
                  updateForm("prescriptionTouched", true);
                }}
                className={inputClass}
                placeholder="Optional notes for the patient"
              />
            </label>
          </div>

          {form.medicines.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)]/60 px-4 py-10 text-center">
              <span className="superadmin-empty-icon flex h-12 w-12 items-center justify-center rounded-2xl">
                <Pill size={21} aria-hidden="true" />
              </span>
              <p className="superadmin-heading mt-3 text-sm font-bold">No medicines added yet</p>
              <p className="superadmin-text-muted mt-1 text-xs">Add active hospital medicines to generate a printable prescription.</p>
              <button
                type="button"
                onClick={addMedicine}
                className="superadmin-action-pill mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition"
              >
                <Plus size={14} aria-hidden="true" /> Add First Medicine
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {form.medicines.map((medicine, index) => {
                const catalogItem = medicinesCatalog.find((item) => item.id === medicine.medicineId);
                return (
                  <article key={medicine.key} className="superadmin-shop-grid-card rounded-2xl border p-4 sm:p-5">
                    <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="superadmin-metric-forest flex h-7 w-7 items-center justify-center rounded-lg text-xs font-black">
                          {index + 1}
                        </span>
                        <h3 className="superadmin-heading text-sm font-extrabold">
                          {catalogItem?.name || medicine.medicineName || `Medicine ${index + 1}`}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeMedicine(medicine.key)}
                        className="superadmin-shop-btn-reject inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition"
                      >
                        <Trash2 size={13} aria-hidden="true" /> Remove
                      </button>
                    </div>

                    <div className="grid gap-3.5 md:grid-cols-3">
                      <label className="md:col-span-2">
                        <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Medicine Name</span>
                        <input
                          list={`treatment-medicine-options-${index}`}
                          value={medicine.medicineQuery || catalogItem?.name || ""}
                          onChange={(event) => {
                            const selected = medicinesCatalog.find((item) =>
                              `${item.name} — ${item.genericName || item.brandName || item.id.slice(0, 8)}` === event.target.value);
                            updateMedicine(medicine.key, {
                              medicineQuery: event.target.value,
                              medicineId: selected?.id || "",
                              dosage: selected?.dosageInstruction || medicine.dosage,
                            });
                          }}
                          className={inputClass}
                          placeholder="Search active medicines..."
                        />
                        <datalist id={`treatment-medicine-options-${index}`}>
                          {medicinesCatalog.map((item) => (
                            <option key={item.id} value={`${item.name} — ${item.genericName || item.brandName || item.id.slice(0, 8)}`} />
                          ))}
                        </datalist>
                        {catalogItem && (
                          <span className="superadmin-table-cell-accent mt-1.5 inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold">
                            {catalogItem.genericName ? `Generic: ${catalogItem.genericName}` : ""}
                            {catalogItem.genericName && catalogItem.category ? " · " : ""}
                            {catalogItem.category ? `Category: ${catalogItem.category}` : ""}
                          </span>
                        )}
                      </label>

                      <label>
                        <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Strength</span>
                        <input
                          value={medicine.strength}
                          onChange={(event) => updateMedicine(medicine.key, { strength: event.target.value })}
                          className={inputClass}
                          placeholder="e.g. 500 mg"
                        />
                      </label>

                      <label>
                        <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Dosage</span>
                        <input
                          value={medicine.dosage}
                          onChange={(event) => updateMedicine(medicine.key, { dosage: event.target.value })}
                          className={inputClass}
                          placeholder="e.g. 1 tablet"
                        />
                      </label>

                      <label>
                        <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Route</span>
                        <span className="relative block">
                          <CustomSelect
                            value={medicine.route}
                            onChange={(event) => updateMedicine(medicine.key, { route: event.target.value })}
                            className={`${inputClass} cursor-pointer appearance-none pr-9`}
                          >
                            <option value="">Select route</option>
                            {["Oral", "Topical", "Intravenous", "Intramuscular", "Subcutaneous", "Inhalation", "Other"].map((item) => (
                              <option key={item}>{item}</option>
                            ))}
                          </CustomSelect>
                          <ChevronDown size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                        </span>
                      </label>

                      <label>
                        <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Food Timing</span>
                        <span className="relative block">
                          <CustomSelect
                            value={medicine.foodTiming}
                            onChange={(event) => updateMedicine(medicine.key, { foodTiming: event.target.value })}
                            className={`${inputClass} cursor-pointer appearance-none pr-9`}
                          >
                            <option value="">Not specified</option>
                            {["Before food", "After food", "With food", "Any time"].map((item) => (
                              <option key={item}>{item}</option>
                            ))}
                          </CustomSelect>
                          <ChevronDown size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                        </span>
                      </label>
                    </div>

                    <div className="mt-4">
                      <span className="superadmin-profile-label mb-2 block text-[10px] font-extrabold uppercase tracking-wider">Daily Schedule</span>
                      <div className="flex flex-wrap gap-2">
                        {FREQUENCIES.map(([key, label]) => {
                          const active = medicine.frequency.includes(key);
                          return (
                            <label
                              key={key}
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                                active
                                  ? "superadmin-shop-view-active border-transparent"
                                  : "superadmin-action-pill"
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="sr-only"
                                checked={active}
                                onChange={() => updateMedicine(medicine.key, {
                                  frequency: active
                                    ? medicine.frequency.filter((item) => item !== key)
                                    : [...medicine.frequency, key],
                                })}
                              />
                              {active && <Check size={13} strokeWidth={2.5} aria-hidden="true" />}
                              {label}
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="superadmin-shop-info-card mt-4 grid gap-3 rounded-xl border p-3.5 sm:grid-cols-2 lg:grid-cols-4">
                      <label>
                        <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Duration (days)</span>
                        <input
                          type="number"
                          min="1"
                          max="3650"
                          value={medicine.durationDays}
                          onChange={(event) => updateMedicine(medicine.key, { durationDays: event.target.value })}
                          className={inputClass}
                          placeholder="e.g. 5"
                        />
                      </label>
                      <label>
                        <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Start Date</span>
                        <input
                          type="date"
                          value={medicine.startDate}
                          onChange={(event) => updateMedicine(medicine.key, { startDate: event.target.value })}
                          className={inputClass}
                        />
                      </label>
                      <label>
                        <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">End Date</span>
                        <input
                          type="date"
                          min={medicine.startDate || undefined}
                          value={medicine.endDate}
                          onChange={(event) => updateMedicine(medicine.key, { endDate: event.target.value, endDateManual: true })}
                          className={inputClass}
                        />
                      </label>
                      <label>
                        <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Quantity</span>
                        <input
                          type="number"
                          min="1"
                          value={medicine.quantity}
                          onChange={(event) => updateMedicine(medicine.key, { quantity: event.target.value, quantityManual: true })}
                          className={inputClass}
                          placeholder="Auto"
                        />
                      </label>
                    </div>

                    <label className="mt-3.5 block">
                      <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Special Instructions</span>
                      <input
                        value={medicine.instructions}
                        onChange={(event) => updateMedicine(medicine.key, { instructions: event.target.value })}
                        className={inputClass}
                        placeholder="Optional medicine instructions..."
                      />
                    </label>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Treatment Status & Follow-up */}
        <section className={panelClass}>
          <SectionHeading
            icon={CalendarDays}
            title="Treatment Status & Follow-up"
            subtitle="Status changes are recorded with the doctor account and timestamp."
            tone="teal"
            action={<StatusPill status={form.status} />}
          />
          <div className="grid gap-4 md:grid-cols-3">
            <label>
              <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Treatment Status</span>
              <span className="relative block">
                <CustomSelect
                  value={form.status}
                  onChange={(event) => updateForm("status", event.target.value)}
                  className={`${inputClass} cursor-pointer appearance-none pr-9`}
                >
                  {TREATMENT_STATUSES.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </CustomSelect>
                <ChevronDown size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
              </span>
            </label>
            <label>
              <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Follow-up Date</span>
              <input
                type="date"
                min={today()}
                value={form.followUpDate}
                onChange={(event) => updateForm("followUpDate", event.target.value)}
                className={inputClass}
              />
            </label>
            <label>
              <span className="superadmin-profile-label mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider">Follow-up Instructions</span>
              <input
                value={form.followUpInstructions}
                onChange={(event) => updateForm("followUpInstructions", event.target.value)}
                className={inputClass}
                placeholder="Optional follow-up remarks"
              />
            </label>
          </div>
        </section>

        {/* Action Bar */}
        <div className="superadmin-dashboard-section sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 shadow-[0_14px_34px_-16px_rgba(5,27,58,0.3)] backdrop-blur-md sm:px-5">
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-full ${treatmentId ? "bg-[var(--color-warning)]" : "bg-[var(--color-primary)]"}`}
            />
            <span className="superadmin-text-muted">
              {treatmentId ? (
                <>Editing consultation · <span className="superadmin-heading font-mono font-bold">{String(treatmentId).slice(0, 8).toUpperCase()}</span></>
              ) : (
                "New consultation record"
              )}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="superadmin-action-pill inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition disabled:cursor-wait disabled:opacity-60"
            >
              {saving ? <LoaderCircle size={14} className="animate-spin" /> : <Save size={14} aria-hidden="true" />}
              {saving ? "Saving…" : "Save Draft"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={(event) => void saveTreatment(event, true)}
              className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60"
            >
              {saving ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} aria-hidden="true" />}
              {saving ? "Saving…" : "Complete Treatment"}
            </button>
          </div>
        </div>
      </form>

      {/* Patient Treatment History Timeline */}
      <section className={panelClass}>
        <SectionHeading
          icon={History}
          title="Patient Treatment History"
          subtitle="Previous consultations, prescriptions, lab reports, and follow-ups for this hospital patient."
          tone="indigo"
          action={(
            <span className="superadmin-dashboard-badge-primary rounded-full border px-3 py-1 text-[11px] font-bold">
              {historyEvents.length} {historyEvents.length === 1 ? "event" : "events"}
            </span>
          )}
        />

        {!historyEvents.length ? (
          <div className="rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)]/60 p-10 text-center">
            <History className="superadmin-icon-muted mx-auto mb-2 h-7 w-7 opacity-55" aria-hidden="true" />
            <p className="superadmin-text-muted text-xs font-medium">No previous treatment history is recorded.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {historyEvents.map(({ type, key, item }) => {
              if (type === "consultation") {
                return (
                  <article key={key} className="superadmin-shop-grid-card rounded-2xl border p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                          <Stethoscope size={17} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusPill status={item.status} suffix={item.isDraft ? " · Draft" : ""} />
                            <span className="superadmin-table-pill rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                              Consultation
                            </span>
                            <time className="superadmin-text-muted text-[11px] font-medium">{formatDateTime(item.createdAt)}</time>
                          </div>
                          <p className="superadmin-heading mt-2 text-sm font-extrabold">{item.chiefComplaints || "Consultation"}</p>
                          <p className="superadmin-text-muted mt-1 text-xs">
                            <span className="superadmin-heading font-semibold">Diagnosis:</span>{" "}
                            {item.diagnoses?.map((diagnosis) => diagnosis.name).join(", ") || "Not recorded"}
                          </p>
                          {item.treatmentPlan && (
                            <p className="superadmin-text-muted mt-1 text-xs">
                              <span className="superadmin-heading font-semibold">Plan:</span> {item.treatmentPlan}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => editTreatment(item)}
                        className="superadmin-action-pill cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-bold transition"
                      >
                        Edit Consultation
                      </button>
                    </div>
                    {item.vitals && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {[
                          item.vitals.systolicPressure && item.vitals.diastolicPressure ? `BP ${item.vitals.systolicPressure}/${item.vitals.diastolicPressure}` : "",
                          item.vitals.pulse ? `Pulse ${item.vitals.pulse} bpm` : "",
                          item.vitals.temperatureC ? `Temp ${item.vitals.temperatureC}°C` : "",
                          item.vitals.oxygenSaturation ? `SpO₂ ${item.vitals.oxygenSaturation}%` : "",
                        ].filter(Boolean).map((vital) => (
                          <span key={vital} className="superadmin-table-cell-accent rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold">
                            {vital}
                          </span>
                        ))}
                      </div>
                    )}
                    {!!item.statusHistory?.length && (
                      <div className="superadmin-divider mt-3 border-t pt-3">
                        <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Status Timeline</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {item.statusHistory.map((entry) => (
                            <span
                              key={`${entry.createdAt}-${entry.newStatus}`}
                              title={entry.notes || undefined}
                              className="superadmin-shop-info-card superadmin-text-body rounded-lg border px-2.5 py-1 text-[10px] font-semibold"
                            >
                              {entry.oldStatus ? `${entry.oldStatus} → ` : ""}{entry.newStatus} · {formatDateTime(entry.createdAt)}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                );
              }
              if (type === "prescription") {
                return (
                  <article key={key} className="superadmin-shop-info-card flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="superadmin-metric-slate flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                        <Pill size={17} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="superadmin-table-cell-accent rounded-md border px-2 py-0.5 font-mono text-[10px] font-black">
                            {item.prescriptionCode}
                          </span>
                          <span className="superadmin-heading text-xs font-extrabold">Prescription</span>
                          <span className="superadmin-text-muted text-[11px]">{formatDate(item.date)}</span>
                        </div>
                        <p className="superadmin-text-body mt-1.5 text-xs">
                          {item.medicines?.map((medicine) => `${medicine.medicineName || medicine.medicine_name || medicine.name || "Medicine"} ${medicine.dosage || ""}`.trim()).join(" · ") || "No medicine details recorded"}
                        </p>
                        {item.notes && <p className="superadmin-text-muted mt-1 text-[11px]">{item.notes}</p>}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className="superadmin-table-pill rounded-full border px-2.5 py-0.5 text-[10px] font-bold capitalize">
                        {item.status || "finalized"}
                      </span>
                      {item.treatmentId && context.treatments.some((treatment) => String(treatment.id) === String(item.treatmentId)) && (
                        <button
                          type="button"
                          onClick={() => editTreatment(context.treatments.find((treatment) => String(treatment.id) === String(item.treatmentId)))}
                          className="superadmin-action-pill cursor-pointer rounded-lg border px-3 py-1.5 text-[11px] font-bold transition"
                        >
                          Edit Treatment
                        </button>
                      )}
                    </div>
                  </article>
                );
              }
              if (type === "lab") {
                return (
                  <article key={key} className="superadmin-shop-info-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="superadmin-metric-burgundy flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                        <FlaskConical size={17} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="superadmin-heading text-xs font-extrabold">{item.testName} · {item.department}</p>
                        <p className="superadmin-text-muted mt-0.5 text-[11px]">Lab report · {formatDateTime(item.uploadedAt)} · {item.reviewStatus}</p>
                        {item.resultSummary && <p className="superadmin-text-body mt-1 text-xs">{item.resultSummary}</p>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/doctor/lab-reports?patientId=${encodeURIComponent(context.patient.id)}`)}
                      className="superadmin-action-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition"
                    >
                      <FileText size={13} aria-hidden="true" /> View Report
                    </button>
                  </article>
                );
              }
              if (type === "followup") {
                return (
                  <article key={key} className="superadmin-shop-info-card flex items-start gap-3 rounded-2xl border p-4">
                    <span className="superadmin-metric-blue flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                      <CalendarDays size={17} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="superadmin-heading text-xs font-extrabold">Follow-up · {formatDate(item.followUpDate)}</p>
                      <p className="superadmin-text-muted mt-0.5 text-xs capitalize">
                        {item.status}{item.instructions ? ` · ${item.instructions}` : ""}
                      </p>
                    </div>
                  </article>
                );
              }
              return (
                <article key={key} className="superadmin-shop-info-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4">
                  <div className="flex items-start gap-3">
                    <span className="superadmin-table-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
                      <CalendarDays size={17} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="superadmin-heading text-xs font-extrabold">Appointment · {formatDate(item.appointmentDate)}</p>
                      <p className="superadmin-text-muted mt-0.5 text-xs">{item.reasonForVisit || "No visit reason recorded"}</p>
                    </div>
                  </div>
                  <StatusPill status={item.status || "Booked"} />
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Printable Prescription Preview Modal */}
      {previewOpen && createPortal(
        <div
          className="superadmin-modal-backdrop fixed inset-0 z-[120] flex h-screen items-center justify-center overflow-hidden p-0 backdrop-blur-sm sm:p-4 [height:100dvh]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreviewOpen(false);
          }}
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Prescription preview"
            className="superadmin-modal-shell flex max-h-screen min-h-0 w-full max-w-5xl flex-col overflow-hidden rounded-none sm:max-h-[92vh] sm:rounded-3xl"
          >
            <header className="superadmin-modal-header flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/12 text-[#8FF3E7]">
                  <FileText size={19} aria-hidden="true" />
                </span>
                <div>
                  <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.18em]">A4 Printable Document</p>
                  <h2 className="text-lg font-extrabold text-white">Prescription Preview</h2>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition"
                >
                  <Printer size={14} aria-hidden="true" /> Print / Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  aria-label="Close prescription preview"
                  className="superadmin-modal-close cursor-pointer rounded-full p-2 transition"
                >
                  <X size={19} />
                </button>
              </div>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto bg-slate-100 p-3 sm:p-6">
              <div id="doctor-prescription-print" className="relative mx-auto flex min-h-[1120px] w-full max-w-[794px] flex-col overflow-hidden bg-white text-slate-900 shadow-xl">
                <header className="relative overflow-hidden bg-gradient-to-r from-[#062c58] via-[#075b83] to-[#0795a0] px-5 pb-8 pt-6 text-white sm:px-8 sm:pt-7">
                  <div className="relative z-10 flex items-center gap-4">
                    <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/30 bg-white/10 p-2">
                      {hospital.logo ? (
                        <img src={resolveMediaUrl(hospital.logo)} alt={`${hospital.name || "Hospital"} logo`} className="max-h-full max-w-full object-contain" />
                      ) : (
                        <HeartPulse size={44} strokeWidth={2.2} aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-cyan-100">Hospital · Patient care</p>
                      <h3 className="mt-1 text-xl font-black leading-tight sm:text-3xl">{hospital.name || context.patient.hospitalName || "Hospital"}</h3>
                      <p className="mt-1 text-[10px] font-semibold italic tracking-wide text-cyan-50 sm:text-xs">Your health. Our priority.</p>
                    </div>
                    <div className="hidden h-14 w-14 items-center justify-center rounded-full border border-white/30 bg-white/10 sm:flex">
                      <HeartPulse size={30} aria-hidden="true" />
                    </div>
                  </div>
                  <div className="absolute -right-10 -top-20 h-56 w-56 rounded-full border-[18px] border-white/10" aria-hidden="true" />
                  <div className="absolute bottom-0 left-0 h-2 w-full bg-cyan-300" aria-hidden="true" />
                  <div className="absolute bottom-2 left-0 h-2 w-full bg-white/80" style={{ clipPath: "polygon(0 100%, 0 35%, 28% 100%, 58% 20%, 76% 75%, 100% 10%, 100% 100%)" }} aria-hidden="true" />
                </header>

                <main className="flex-1 px-5 pb-6 pt-5 sm:px-8 sm:pt-7">
                  <section className="grid grid-cols-2 overflow-hidden rounded-xl border border-sky-200 bg-sky-50 sm:grid-cols-4">
                    {[
                      { label: "Date", value: formatDate(form.prescriptionDate), Icon: CalendarDays },
                      { label: "Patient name", value: patientFullName, Icon: UserRound },
                      { label: "Age / Gender", value: `${ageLabel(context.patient)} / ${context.patient.gender || "—"}`, Icon: UserRound },
                      { label: "UHID No.", value: context.patient.patientCode || context.patient.id, Icon: Barcode },
                    ].map(({ label, value, Icon }, index) => (
                      <div key={label} className={`flex min-h-[64px] items-center gap-2.5 px-3 py-2.5 ${index % 2 ? "border-l border-sky-200" : ""} ${index > 1 ? "border-t border-sky-200 sm:border-t-0" : ""} ${index === 2 ? "sm:border-l" : ""}`}>
                        <Icon className="shrink-0 text-[#075b83]" size={20} aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
                          <p className="mt-0.5 break-words text-[11px] font-extrabold text-[#082c52]">{value || "—"}</p>
                        </div>
                      </div>
                    ))}
                  </section>

                  <div className="my-5 flex items-center justify-center gap-3">
                    <span className="h-px flex-1 bg-teal-700" />
                    <h2 className="rounded-full bg-[#07386a] px-7 py-2 text-lg font-black tracking-wider text-white sm:text-2xl">PRESCRIPTION</h2>
                    <span className="h-px flex-1 bg-teal-700" />
                  </div>

                  <section className="mb-4 flex flex-wrap items-end gap-x-3 gap-y-1 border-b-2 border-slate-400 pb-2">
                    <h3 className="text-sm font-black text-[#082f5c] sm:text-base">Diagnosis:</h3>
                    <p className="flex-1 text-sm font-semibold text-slate-800 sm:text-base">
                      {form.primaryDiagnosis.name || form.chiefComplaints || "Not recorded"}
                      {form.secondaryDiagnoses.map((item) => item.name).filter(Boolean).length > 0 && (
                        <span className="ml-2 text-xs font-medium text-slate-600">
                          ({form.secondaryDiagnoses.map((item) => item.name).filter(Boolean).join(", ")})
                        </span>
                      )}
                    </p>
                  </section>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] border-collapse text-left text-[11px] sm:text-xs">
                      <thead>
                        <tr className="bg-gradient-to-r from-[#087f8c] to-[#075b83] text-white">
                          <th className="w-[8%] border border-[#075b83] px-2 py-2.5 text-center font-black">S.No</th>
                          <th className="w-[34%] border border-[#075b83] px-2.5 py-2.5 font-black">Medicine name</th>
                          <th className="w-[38%] border border-[#075b83] px-2.5 py-2.5 font-black">Dosage</th>
                          <th className="w-[20%] border border-[#075b83] px-2.5 py-2.5 font-black">Duration / Qty</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewMedicineRows.map((item, index) => {
                          const catalog = medicinesCatalog.find((med) => med.id === item.medicineId);
                          const schedule = item.frequency.map((value) => value[0].toUpperCase() + value.slice(1)).join(" · ");
                          return (
                            <tr key={item.key} className={index % 2 ? "bg-sky-50/50" : "bg-white"}>
                              <td className="border border-slate-400 px-2 py-2.5 text-center font-bold">{index + 1}</td>
                              <td className="border border-slate-400 px-2.5 py-2.5">
                                <p className="font-bold">{catalog?.name || item.medicineName || "Medicine"}{item.strength ? ` ${item.strength}` : ""}</p>
                                {catalog?.genericName && <p className="mt-0.5 text-[9px] text-slate-500">{catalog.genericName}</p>}
                              </td>
                              <td className="border border-slate-400 px-2.5 py-2.5">
                                <p>{item.dosage || "—"}{schedule ? ` · ${schedule}` : ""}</p>
                                {item.foodTiming && <p className="mt-0.5 text-[9px] font-semibold text-teal-800">{item.foodTiming}</p>}
                                {item.instructions && <p className="mt-0.5 text-[9px] text-slate-600">{item.instructions}</p>}
                              </td>
                              <td className="border border-slate-400 px-2.5 py-2.5">
                                <p>{item.durationDays ? `${item.durationDays} ${Number(item.durationDays) === 1 ? "day" : "days"}` : "—"}</p>
                                {item.quantity && <p className="mt-0.5 text-[9px] font-semibold text-slate-600">Qty: {item.quantity}</p>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-7 grid gap-6 sm:grid-cols-[1.1fr_0.9fr]">
                    <section className="prescription-advice relative rounded-2xl border border-cyan-200 bg-cyan-50 px-4 pb-4 pt-6">
                      <h3 className="absolute -top-3 left-4 rounded-full bg-[#07386a] px-4 py-1 text-xs font-black text-white">Doctor's Advice</h3>
                      {prescriptionAdvice.length ? (
                        <ul className="space-y-2 pt-1">
                          {prescriptionAdvice.map((advice, index) => (
                            <li key={`${index}-${advice}`} className="flex items-start gap-2 text-[10px] leading-relaxed text-slate-800 sm:text-[11px]">
                              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-teal-700 text-[9px] font-black text-white">✓</span>
                              <span className="whitespace-pre-wrap">{advice}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="pt-1 text-[10px] text-slate-600">No additional advice recorded.</p>
                      )}
                      {form.followUpDate && (
                        <p className="mt-3 border-t border-cyan-200 pt-2 text-[10px] font-bold text-[#07386a]">
                          Follow-up: {formatDate(form.followUpDate)}
                        </p>
                      )}
                    </section>
                    <section className="prescription-footer flex min-h-32 flex-col items-center justify-end text-center sm:items-end sm:text-right">
                      <div className="mb-2 flex h-9 w-40 items-end justify-center border-b border-slate-500 text-[10px] italic text-slate-400 sm:justify-end">
                        Sign here
                      </div>
                      <p className="text-sm font-black text-[#082f5c]">{context.doctor.name}</p>
                      {doctorCredentials && <p className="mt-1 max-w-xs text-[9px] font-semibold text-slate-600">{doctorCredentials}</p>}
                      {context.doctor.registrationNumber && <p className="mt-0.5 text-[9px] text-slate-500">Reg. No. {context.doctor.registrationNumber}</p>}
                      <p className="mt-1 text-[9px] font-bold text-slate-500">Consulting physician</p>
                    </section>
                  </div>
                </main>

                <footer className="prescription-footer relative mt-auto overflow-hidden bg-[#062c58] px-5 pb-5 pt-7 text-white sm:px-8">
                  <div className="absolute left-0 top-0 h-2 w-full bg-gradient-to-r from-teal-500 via-cyan-300 to-teal-500" aria-hidden="true" />
                  <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
                    <div className="max-w-[65%] space-y-1.5">
                      {hospital.address && <p className="flex items-start gap-1.5 text-[9px] leading-relaxed text-blue-100"><MapPin size={12} className="mt-0.5 shrink-0" />{hospital.address}</p>}
                      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                        {hospital.mobile && <p className="flex items-center gap-1.5 text-[9px] font-semibold text-blue-100"><Phone size={11} />{hospital.mobile}</p>}
                        {hospital.email && <p className="flex items-center gap-1.5 text-[9px] font-semibold text-blue-100"><Mail size={11} />{hospital.email}</p>}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[9px] font-black uppercase tracking-[0.18em] text-cyan-200">Patient care · Better health</p>
                      {selectedPrescription?.prescriptionCode && <p className="mt-1 text-[8px] text-blue-200">Prescription ID: {selectedPrescription.prescriptionCode}</p>}
                    </div>
                  </div>
                  <div className="absolute -bottom-16 right-10 h-40 w-40 rounded-full border-[16px] border-white/5" aria-hidden="true" />
                </footer>
              </div>
            </div>
          </section>
        </div>,
        document.body,
      )}
    </main>
  );
}
