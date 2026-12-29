import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ClipboardList,
  FileText,
  History,
  Plus,
  Printer,
  Save,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../../api";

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
    appointmentId: appointment?.id || "",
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

function statusColor(status) {
  if (status === "Recovered" || status === "Discharged") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (status === "Referred" || status === "Admitted") return "border-rose-200 bg-rose-50 text-rose-800";
  if (status === "Lab Report Pending" || status === "Follow-up Required") return "border-amber-200 bg-amber-50 text-amber-800";
  if (status === "Under Consultation") return "border-blue-200 bg-blue-50 text-blue-800";
  return "border-teal-200 bg-teal-50 text-teal-800";
}

export default function DoctorTreatmentPage() {
  const { patientId } = useParams();
  const navigate = useNavigate();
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
    return {
      context: contextResponse.data,
      medicines: medicineResponse.data.medicines,
    };
  }, [patientId]);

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

  const selectedPrescription = useMemo(
    () => context?.prescriptions?.find((item) => item.treatmentId === treatmentId),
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
  const inputClass = "superadmin-profile-input w-full rounded-xl border px-3 py-2.5 text-xs";
  const panelClass = "superadmin-dashboard-panel rounded-2xl border p-4 sm:p-5";

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  };

  const editTreatment = (treatment, sourceContext = context) => {
    const prescription = sourceContext.prescriptions.find((item) => item.treatmentId === treatment.id);
    setTreatmentId(treatment.id);
    setForm({
      ...emptyForm(sourceContext.patient, sourceContext.appointment),
      appointmentId: treatment.appointmentId || "",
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
      setTreatmentId(data.treatment.id);
      toast.success(complete ? "Treatment completed and saved." : "Treatment draft saved.");
      const refreshed = await loadPage();
      setContext(refreshed.context);
      setMedicinesCatalog(refreshed.medicines);
      const updatedTreatment = refreshed.context.treatments.find((item) => item.id === data.treatment.id);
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

  if (loading) {
    return (
      <div className="space-y-4 p-5" role="status" aria-label="Loading treatment workspace">
        <div className="superadmin-skeleton h-24 animate-pulse rounded-3xl" />
        <div className="superadmin-skeleton h-64 animate-pulse rounded-3xl" />
      </div>
    );
  }

  if (error && !context) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => navigate("/doctor/patients")} className="superadmin-action-pill inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold">
          <ArrowLeft size={14} /> Assigned patients
        </button>
        <div role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
      </div>
    );
  }

  if (!context || !form) return null;

  return (
    <div className="space-y-5 pb-10">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #doctor-prescription-print, #doctor-prescription-print * { visibility: visible !important; }
          #doctor-prescription-print { position: fixed; inset: 0; z-index: 99999; overflow: visible; width: 100%; background: white; padding: 32px; color: #111827; }
        }
      `}</style>
      <section className="superadmin-dashboard-hero flex flex-wrap items-center justify-between gap-4 rounded-3xl border px-5 py-6 sm:px-6">
        <div>
          <button type="button" onClick={() => navigate("/doctor/patients")} className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-white/80 hover:text-white">
            <ArrowLeft size={14} /> My assigned patients
          </button>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">Doctor portal · Treatment management</p>
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">
            {[context.patient.firstName, context.patient.lastName].filter(Boolean).join(" ")}
          </h1>
          <p className="mt-1 text-sm text-white/75">
            {context.patient.patientCode || context.patient.id} · {ageLabel(context.patient)} · {context.patient.gender || "Gender not recorded"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setPreviewOpen(true)} disabled={!form.medicines.length} className="superadmin-hero-secondary-button inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold disabled:opacity-50">
            <FileText size={14} /> Preview prescription
          </button>
          <button type="button" onClick={startNewTreatment} className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800">
            <Plus size={14} /> New consultation
          </button>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Patient ID", context.patient.patientCode || context.patient.id],
          ["Hospital", context.patient.hospitalName || "—"],
          ["Assigned doctor", context.doctor.name],
          ["Current patient status", context.patient.status || "—"],
        ].map(([label, value]) => (
          <div key={label} className="superadmin-dashboard-panel rounded-2xl border p-4">
            <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">{label}</p>
            <p className="superadmin-heading mt-1.5 break-words text-sm font-bold">{value}</p>
          </div>
        ))}
      </section>

      {context.appointment && (
        <section className="superadmin-dashboard-panel flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border px-4 py-3 text-xs">
          <span className="superadmin-heading inline-flex items-center gap-2 font-bold"><CalendarDays size={14} /> Latest appointment</span>
          <span className="superadmin-text-muted">{context.appointment.appointmentCode || context.appointment.id}</span>
          <span className="superadmin-text-muted">{formatDate(context.appointment.appointmentDate)} · {String(context.appointment.appointmentTime || "").slice(0, 5)}</span>
          <span className="superadmin-text-muted">{context.appointment.status}</span>
          <span className="superadmin-text-muted">{context.appointment.reasonForVisit || "No visit reason recorded"}</span>
        </section>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">{error}</div>
      )}

      <form className="space-y-5" onSubmit={(event) => void saveTreatment(event, false)}>
        <section className={panelClass}>
          <div className="mb-4 flex items-center gap-2">
            <Stethoscope className="text-teal-700" size={18} />
            <div>
              <h2 className="superadmin-heading text-base font-black">Clinical consultation</h2>
              <p className="superadmin-text-muted mt-0.5 text-xs">Appointment and patient context are loaded from your hospital records.</p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {[
              ["chiefComplaints", "Chief complaints"],
              ["symptoms", "Symptoms"],
              ["medicalHistory", "Medical history"],
              ["allergies", "Allergies"],
              ["examinationFindings", "Clinical examination findings"],
              ["treatmentPlan", "Treatment plan"],
              ["instructions", "Instructions"],
            ].map(([key, label]) => (
              <label key={key} className={key === "medicalHistory" || key === "allergies" ? "" : "md:col-span-2"}>
                <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">{label}</span>
                <textarea
                  value={form[key]}
                  onChange={(event) => updateForm(key, event.target.value)}
                  rows={key === "allergies" ? 2 : 3}
                  className={`${inputClass} resize-y`}
                  placeholder={`Enter ${label.toLowerCase()}`}
                />
              </label>
            ))}
          </div>
        </section>

        <section className={panelClass}>
          <div className="mb-4 flex items-center gap-2">
            <ClipboardList className="text-teal-700" size={18} />
            <div>
              <h2 className="superadmin-heading text-base font-black">Patient vitals</h2>
              <p className="superadmin-text-muted mt-0.5 text-xs">Optional measurements for this consultation. Temperature entered in °F is converted to °C when saved.</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {VITAL_FIELDS.map(([key, label, unit]) => (
              <label key={key}>
                <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">{label} <span className="normal-case">({unit})</span></span>
                <input type="number" min="0" step={key === "temperatureC" || key === "oxygenSaturation" || key === "heightCm" || key === "weightKg" ? "0.1" : "1"} value={form.vitals[key]} onChange={(event) => updateVital(key, event.target.value)} className={inputClass} />
              </label>
            ))}
          </div>
        </section>

        <section className={panelClass}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="superadmin-heading text-base font-black">Diagnosis</h2>
              <p className="superadmin-text-muted mt-0.5 text-xs">Record the primary diagnosis and any secondary diagnoses.</p>
            </div>
            <button type="button" onClick={() => updateForm("secondaryDiagnoses", [...form.secondaryDiagnoses, { name: "", code: "", notes: "" }])} className="superadmin-action-pill inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold">
              <Plus size={13} /> Add secondary diagnosis
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <label>
              <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Primary diagnosis</span>
              <input value={form.primaryDiagnosis.name} onChange={(event) => updateForm("primaryDiagnosis", { ...form.primaryDiagnosis, name: event.target.value })} className={inputClass} placeholder="Diagnosis name" />
            </label>
            <label>
              <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Diagnosis code</span>
              <input value={form.primaryDiagnosis.code} onChange={(event) => updateForm("primaryDiagnosis", { ...form.primaryDiagnosis, code: event.target.value })} className={inputClass} placeholder="Optional code" />
            </label>
            <label>
              <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Notes</span>
              <input value={form.primaryDiagnosis.notes} onChange={(event) => updateForm("primaryDiagnosis", { ...form.primaryDiagnosis, notes: event.target.value })} className={inputClass} placeholder="Optional notes" />
            </label>
          </div>
          {form.secondaryDiagnoses.map((item, index) => (
            <div key={`diagnosis-${index}`} className="mt-3 grid gap-2 rounded-xl border border-[var(--color-border)] p-3 sm:grid-cols-[1fr_150px_1fr_auto]">
              <input aria-label={`Secondary diagnosis ${index + 1}`} value={item.name} onChange={(event) => updateDiagnosis(index, "name", event.target.value)} className={inputClass} placeholder="Secondary diagnosis" />
              <input aria-label={`Secondary diagnosis ${index + 1} code`} value={item.code} onChange={(event) => updateDiagnosis(index, "code", event.target.value)} className={inputClass} placeholder="Code" />
              <input aria-label={`Secondary diagnosis ${index + 1} notes`} value={item.notes} onChange={(event) => updateDiagnosis(index, "notes", event.target.value)} className={inputClass} placeholder="Notes" />
              <button type="button" onClick={() => updateForm("secondaryDiagnoses", form.secondaryDiagnoses.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove secondary diagnosis ${index + 1}`} className="superadmin-action-pill flex items-center justify-center rounded-xl border px-3 text-rose-700"><Trash2 size={15} /></button>
            </div>
          ))}
        </section>

        <section className={panelClass}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="superadmin-heading text-base font-black">Prescription medicines</h2>
              <p className="superadmin-text-muted mt-0.5 text-xs">Choose active hospital medicines. Drafts preserve unfinished rows; complete each row before completing treatment. Dose count and end date are calculated and editable.</p>
            </div>
            <button type="button" onClick={addMedicine} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-800">
              <Plus size={13} /> Add medicine
            </button>
          </div>
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <label>
              <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Prescription date</span>
              <input type="date" value={form.prescriptionDate} onChange={(event) => { updateForm("prescriptionDate", event.target.value); updateForm("prescriptionTouched", true); }} className={inputClass} />
            </label>
            <label>
              <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Prescription notes</span>
              <input value={form.prescriptionNotes} onChange={(event) => { updateForm("prescriptionNotes", event.target.value); updateForm("prescriptionTouched", true); }} className={inputClass} placeholder="Optional notes for the patient" />
            </label>
          </div>
          {form.medicines.length === 0 && (
            <div className="rounded-xl border border-dashed border-[var(--color-border)] px-4 py-7 text-center">
              <p className="superadmin-text-muted text-xs">No medicines added to this consultation.</p>
            </div>
          )}
          <div className="space-y-4">
            {form.medicines.map((medicine, index) => {
              const catalogItem = medicinesCatalog.find((item) => item.id === medicine.medicineId);
              return (
                <article key={medicine.key} className="rounded-2xl border border-[var(--color-border)] p-3 sm:p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="superadmin-heading text-xs font-black">Medicine {index + 1}</h3>
                    <button type="button" onClick={() => removeMedicine(medicine.key)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold text-rose-700 hover:bg-rose-50">
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>
                  <div className="grid gap-3 md:grid-cols-3">
                    <label className="md:col-span-2">
                      <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Medicine name</span>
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
                        placeholder="Search active medicines"
                      />
                      <datalist id={`treatment-medicine-options-${index}`}>
                        {medicinesCatalog.map((item) => (
                          <option key={item.id} value={`${item.name} — ${item.genericName || item.brandName || item.id.slice(0, 8)}`} />
                        ))}
                      </datalist>
                      {catalogItem && (
                        <span className="superadmin-text-muted mt-1 block text-[10px]">
                          {catalogItem.genericName ? `Generic: ${catalogItem.genericName}` : ""}
                          {catalogItem.genericName && catalogItem.category ? " · " : ""}
                          {catalogItem.category ? `Category: ${catalogItem.category}` : ""}
                        </span>
                      )}
                    </label>
                    <label>
                      <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Strength</span>
                      <input value={medicine.strength} onChange={(event) => updateMedicine(medicine.key, { strength: event.target.value })} className={inputClass} placeholder="e.g. 500 mg" />
                    </label>
                    <label>
                      <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Dosage</span>
                      <input value={medicine.dosage} onChange={(event) => updateMedicine(medicine.key, { dosage: event.target.value })} className={inputClass} placeholder="e.g. 1 tablet" />
                    </label>
                    <label>
                      <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Route</span>
                      <select value={medicine.route} onChange={(event) => updateMedicine(medicine.key, { route: event.target.value })} className={inputClass}>
                        <option value="">Select route</option>
                        {["Oral", "Topical", "Intravenous", "Intramuscular", "Subcutaneous", "Inhalation", "Other"].map((item) => <option key={item}>{item}</option>)}
                      </select>
                    </label>
                    <label>
                      <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Food timing</span>
                      <select value={medicine.foodTiming} onChange={(event) => updateMedicine(medicine.key, { foodTiming: event.target.value })} className={inputClass}>
                        <option value="">Not specified</option>
                        {["Before food", "After food", "With food", "Any time"].map((item) => <option key={item}>{item}</option>)}
                      </select>
                    </label>
                  </div>
                  <div className="mt-3">
                    <span className="superadmin-text-subtle mb-2 block text-[10px] font-bold uppercase tracking-wider">Daily schedule</span>
                    <div className="flex flex-wrap gap-2">
                      {FREQUENCIES.map(([key, label]) => (
                        <label key={key} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-[10px] font-bold ${medicine.frequency.includes(key) ? "border-indigo-300 bg-indigo-50 text-indigo-800" : "superadmin-text-muted"}`}>
                          <input
                            type="checkbox"
                            checked={medicine.frequency.includes(key)}
                            onChange={() => updateMedicine(medicine.key, {
                              frequency: medicine.frequency.includes(key)
                                ? medicine.frequency.filter((item) => item !== key)
                                : [...medicine.frequency, key],
                            })}
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label>
                      <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Duration (days)</span>
                      <input type="number" min="1" max="3650" value={medicine.durationDays} onChange={(event) => updateMedicine(medicine.key, { durationDays: event.target.value })} className={inputClass} />
                    </label>
                    <label>
                      <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Start date</span>
                      <input type="date" value={medicine.startDate} onChange={(event) => updateMedicine(medicine.key, { startDate: event.target.value })} className={inputClass} />
                    </label>
                    <label>
                      <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">End date</span>
                      <input type="date" min={medicine.startDate || undefined} value={medicine.endDate} onChange={(event) => updateMedicine(medicine.key, { endDate: event.target.value, endDateManual: true })} className={inputClass} />
                    </label>
                    <label>
                      <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Quantity</span>
                      <input type="number" min="1" value={medicine.quantity} onChange={(event) => updateMedicine(medicine.key, { quantity: event.target.value, quantityManual: true })} className={inputClass} />
                    </label>
                  </div>
                  <label className="mt-3 block">
                    <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Special instructions</span>
                    <input value={medicine.instructions} onChange={(event) => updateMedicine(medicine.key, { instructions: event.target.value })} className={inputClass} placeholder="Optional medicine instructions" />
                  </label>
                </article>
              );
            })}
          </div>
        </section>

        <section className={panelClass}>
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays className="text-teal-700" size={17} />
            <div>
              <h2 className="superadmin-heading text-base font-black">Treatment status and follow-up</h2>
              <p className="superadmin-text-muted mt-0.5 text-xs">Status changes are recorded with the doctor account and timestamp.</p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <label>
              <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Treatment status</span>
              <select value={form.status} onChange={(event) => updateForm("status", event.target.value)} className={inputClass}>
                {TREATMENT_STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
            <label>
              <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Follow-up date</span>
              <input type="date" min={today()} value={form.followUpDate} onChange={(event) => updateForm("followUpDate", event.target.value)} className={inputClass} />
            </label>
            <label>
              <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Follow-up instructions</span>
              <input value={form.followUpInstructions} onChange={(event) => updateForm("followUpInstructions", event.target.value)} className={inputClass} placeholder="Optional instructions" />
            </label>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="superadmin-text-muted text-[11px]">{treatmentId ? `Editing consultation · ${treatmentId}` : "New consultation"}</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className="superadmin-action-pill inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold disabled:opacity-60">
              <Save size={14} /> {saving ? "Saving…" : "Save Draft"}
            </button>
            <button type="button" disabled={saving} onClick={(event) => void saveTreatment(event, true)} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60">
              <Check size={14} /> {saving ? "Saving…" : "Complete Treatment"}
            </button>
          </div>
        </div>
      </form>

      <section className={panelClass}>
        <div className="mb-4 flex items-center gap-2">
          <History className="text-teal-700" size={18} />
          <div>
            <h2 className="superadmin-heading text-base font-black">Patient treatment history</h2>
            <p className="superadmin-text-muted mt-0.5 text-xs">Previous consultations, prescriptions, lab reports, and follow-ups for this hospital patient.</p>
          </div>
        </div>
        {!historyEvents.length ? (
          <p className="superadmin-text-muted rounded-xl border border-dashed border-[var(--color-border)] p-5 text-center text-xs">No previous treatment history is recorded.</p>
        ) : (
          <div className="space-y-3">
            {historyEvents.map(({ type, key, item }) => {
              if (type === "consultation") {
                return (
                  <article key={key} className="rounded-xl border border-[var(--color-border)] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusColor(item.status)}`}>{item.status}{item.isDraft ? " · Draft" : ""}</span>
                          <span className="superadmin-text-subtle text-[9px] font-bold uppercase tracking-wider">Consultation</span>
                          <time className="superadmin-text-muted text-[10px]">{formatDateTime(item.createdAt)}</time>
                        </div>
                        <p className="superadmin-heading mt-2 text-xs font-bold">{item.chiefComplaints || "Consultation"}</p>
                        <p className="superadmin-text-muted mt-1 text-[11px]">Diagnosis: {item.diagnoses?.map((diagnosis) => diagnosis.name).join(", ") || "Not recorded"}</p>
                        {item.treatmentPlan && <p className="superadmin-text-muted mt-1 text-[11px]">Plan: {item.treatmentPlan}</p>}
                      </div>
                      <button type="button" onClick={() => editTreatment(item)} className="superadmin-action-pill rounded-lg border px-3 py-2 text-[10px] font-bold">Edit consultation</button>
                    </div>
                    {item.vitals && (
                      <p className="superadmin-text-muted mt-3 text-[10px]">
                        Vitals: {[
                          item.vitals.systolicPressure && item.vitals.diastolicPressure ? `BP ${item.vitals.systolicPressure}/${item.vitals.diastolicPressure}` : "",
                          item.vitals.pulse ? `Pulse ${item.vitals.pulse}` : "",
                          item.vitals.temperatureC ? `Temp ${item.vitals.temperatureC}°C` : "",
                          item.vitals.oxygenSaturation ? `SpO₂ ${item.vitals.oxygenSaturation}%` : "",
                        ].filter(Boolean).join(" · ") || "Recorded"}
                      </p>
                    )}
                    {!!item.statusHistory?.length && (
                      <div className="mt-3 border-t border-[var(--color-border)] pt-3">
                        <p className="superadmin-text-subtle text-[9px] font-bold uppercase tracking-wider">Status timeline</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {item.statusHistory.map((entry) => (
                            <span key={`${entry.createdAt}-${entry.newStatus}`} title={entry.notes || undefined} className="superadmin-text-muted rounded-lg bg-[var(--color-background)] px-2.5 py-1.5 text-[9px]">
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
                  <article key={key} className="rounded-xl border border-[var(--color-border)] p-3">
                    <div className="flex flex-wrap justify-between gap-2">
                      <p className="superadmin-heading text-[11px] font-bold">{item.prescriptionCode} · Prescription · {formatDate(item.date)}</p>
                      <span className="superadmin-text-muted text-[10px]">{item.status || "finalized"}</span>
                    </div>
                    <p className="superadmin-text-muted mt-1 text-[10px]">
                      {item.medicines?.map((medicine) => `${medicine.medicineName || medicine.medicine_name || medicine.name || "Medicine"} ${medicine.dosage || ""}`.trim()).join(" · ") || "No medicine details recorded"}
                    </p>
                    {item.notes && <p className="superadmin-text-muted mt-1 text-[10px]">{item.notes}</p>}
                    {item.treatmentId && context.treatments.some((treatment) => treatment.id === item.treatmentId) && (
                      <button type="button" onClick={() => editTreatment(context.treatments.find((treatment) => treatment.id === item.treatmentId))} className="superadmin-action-pill mt-2 rounded-lg border px-2.5 py-1.5 text-[9px] font-bold">Edit associated treatment</button>
                    )}
                  </article>
                );
              }
              if (type === "lab") {
                return (
                  <article key={key} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] p-3">
                    <div>
                      <p className="superadmin-heading text-[11px] font-bold">{item.testName} · {item.department} · Lab report</p>
                      <p className="superadmin-text-muted mt-1 text-[10px]">{formatDateTime(item.uploadedAt)} · {item.reviewStatus}</p>
                      {item.resultSummary && <p className="superadmin-text-muted mt-1 text-[10px]">{item.resultSummary}</p>}
                    </div>
                    <button type="button" onClick={() => navigate(`/doctor/lab-reports?patientId=${encodeURIComponent(context.patient.id)}`)} className="superadmin-action-pill inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[10px] font-bold">
                      <FileText size={12} /> View report
                    </button>
                  </article>
                );
              }
              if (type === "followup") {
                return (
                  <article key={key} className="rounded-xl border border-[var(--color-border)] p-3">
                    <p className="superadmin-heading text-[11px] font-bold">Follow-up · {formatDate(item.followUpDate)}</p>
                    <p className="superadmin-text-muted mt-1 text-[10px]">{item.status}{item.instructions ? ` · ${item.instructions}` : ""}</p>
                  </article>
                );
              }
              return (
                <article key={key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] p-3">
                  <div>
                    <p className="superadmin-heading text-[11px] font-bold">Appointment · {formatDate(item.appointmentDate)}</p>
                    <p className="superadmin-text-muted mt-1 text-[10px]">{item.reasonForVisit || "No visit reason recorded"}</p>
                  </div>
                  <span className="superadmin-text-muted text-[10px]">{item.status}</span>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {previewOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#031326]/70 p-3 backdrop-blur-sm sm:p-5">
          <section className="w-full max-w-3xl rounded-3xl bg-white p-5 shadow-2xl sm:p-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-black text-slate-900">Prescription preview</h2>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-3 py-2 text-xs font-bold text-white">
                  <Printer size={14} /> Print / Download PDF
                </button>
                <button type="button" onClick={() => setPreviewOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700">Close</button>
              </div>
            </div>
            <div id="doctor-prescription-print" className="rounded-2xl border border-slate-200 p-5 text-slate-900 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700">{context.patient.hospitalName || "Hospital"}</p>
                  <h3 className="mt-1 text-xl font-black">Medication prescription</h3>
                </div>
                <div className="text-right text-xs">
                  <p><strong>Date:</strong> {formatDate(form.prescriptionDate)}</p>
                  <p className="mt-1"><strong>Prescription ID:</strong> {selectedPrescription?.prescriptionCode || "Pending save"}</p>
                </div>
              </div>
              <div className="grid gap-2 border-b border-slate-200 py-4 text-xs sm:grid-cols-2">
                <p><strong>Patient:</strong> {[context.patient.firstName, context.patient.lastName].filter(Boolean).join(" ")}</p>
                <p><strong>Patient ID:</strong> {context.patient.patientCode || context.patient.id}</p>
                <p><strong>Age / Gender:</strong> {ageLabel(context.patient)} / {context.patient.gender || "—"}</p>
                <p><strong>Doctor:</strong> {context.doctor.name}</p>
              </div>
              <div className="overflow-x-auto py-4">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead><tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Medicine</th><th className="py-2 pr-3">Dose & schedule</th><th className="py-2 pr-3">Duration</th><th className="py-2 pr-3">Quantity</th><th className="py-2">Instructions</th>
                  </tr></thead>
                  <tbody>{previewMedicineRows.map((item) => {
                    const catalog = medicinesCatalog.find((med) => med.id === item.medicineId);
                    return <tr key={item.key} className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-3 font-semibold">{catalog?.name || item.medicineName || "Medicine"} {item.strength}</td>
                      <td className="py-2 pr-3">{item.dosage} · {item.frequency.map((value) => value[0].toUpperCase() + value.slice(1)).join(", ")}{item.foodTiming ? ` · ${item.foodTiming}` : ""}</td>
                      <td className="py-2 pr-3">{item.durationDays} days<br />{formatDate(item.startDate)} – {formatDate(item.endDate)}</td>
                      <td className="py-2 pr-3">{item.quantity}</td>
                      <td className="py-2">{item.instructions || "—"}</td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
              {form.prescriptionNotes && <p className="border-t border-slate-200 pt-3 text-xs"><strong>Notes:</strong> {form.prescriptionNotes}</p>}
              <div className="mt-10 flex justify-end">
                <div className="min-w-48 border-t border-slate-400 pt-2 text-right text-xs">
                  <p className="font-bold">{context.doctor.name}</p>
                  <p className="mt-1 text-slate-500">Doctor signature</p>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
