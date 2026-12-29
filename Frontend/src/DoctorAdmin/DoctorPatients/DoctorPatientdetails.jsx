import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  ClipboardCheck,
  CreditCard,
  FileText,
  HeartPulse,
  MapPin,
  Phone,
  Pill,
  ShieldPlus,
  Stethoscope,
  UserRound,
  UsersRound,
} from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { getLabTestDisplayStatus, getLabTestStatusClass } from "./labTestDisplay";
import { useNavigate, useParams } from "react-router-dom";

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

function Detail({ label, value, wide = false }) {
  const displayValue = value === null || value === undefined || String(value).trim() === ""
    ? "—"
    : String(value);
  return (
    <div className={`rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3 ${wide ? "sm:col-span-2 xl:col-span-3" : ""}`}>
      <dt className="superadmin-text-subtle text-[9px] font-bold uppercase tracking-wider">{label}</dt>
      <dd className="superadmin-heading mt-1 whitespace-pre-wrap break-words text-xs font-semibold">{displayValue}</dd>
    </div>
  );
}

function DetailSection({ title, icon: Icon, children }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="superadmin-table-icon flex h-8 w-8 items-center justify-center rounded-lg border">
          <Icon size={15} aria-hidden="true" />
        </span>
        <h3 className="superadmin-heading text-sm font-extrabold">{title}</h3>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{children}</dl>
    </section>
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
    return <p className="superadmin-text-muted rounded-xl border border-dashed p-4 text-xs sm:col-span-2 xl:col-span-3">No patient documents were uploaded.</p>;
  }
  return (
    <ul className="grid gap-2 sm:col-span-2 sm:grid-cols-2 xl:col-span-3 xl:grid-cols-3">
      {files.map(({ label, url, index }) => (
        <li key={`${label}-${url}-${index}`} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] p-3">
          <span className="superadmin-heading min-w-0 truncate text-xs font-bold">{label}{index ? ` ${index + 1}` : ""}</span>
          <a href={resolveMediaUrl(url)} target="_blank" rel="noreferrer" className="shrink-0 rounded-lg border px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-50">
            Open
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function DoctorPatientdetails() {
  const { patientId } = useParams();
  const navigate = useNavigate();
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
      })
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

  return (
    <main className="mx-auto max-w-7xl space-y-5 pb-8">
      <header className="superadmin-dashboard-hero flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-5 sm:p-6">
        <div className="flex min-w-0 items-center gap-4">
          <div className="min-w-0">
            <button type="button" onClick={() => navigate("/doctor/patients")} className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-white/80 hover:text-white">
              <ArrowLeft size={14} aria-hidden="true" /> Back to assigned patients
            </button>
            <div className="flex min-w-0 items-center gap-3">
            {photoUrl ? (
                <img src={resolveMediaUrl(photoUrl)} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
            ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-lg font-black text-white">
                  <UserRound size={20} aria-hidden="true" />
              </span>
            )}
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/75">Assigned patient record</p>
                <h1 className="mt-1 truncate text-lg font-black text-white sm:text-2xl">{patientName}</h1>
                <p className="mt-1 text-xs text-white/75">{patient?.patientId || "Loading patient ID..."}</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {loading && (
        <div role="status" aria-label="Loading patient details" className="space-y-3">
          <div className="superadmin-skeleton h-24 animate-pulse rounded-2xl" />
          <div className="superadmin-skeleton h-24 animate-pulse rounded-2xl" />
          <div className="superadmin-skeleton h-24 animate-pulse rounded-2xl" />
        </div>
      )}
      {error && (
        <section className="space-y-4">
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">{error}</p>
          <button type="button" onClick={() => navigate("/doctor/patients")} className="superadmin-action-pill inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold">
            <ArrowLeft size={14} aria-hidden="true" /> Back to assigned patients
          </button>
        </section>
      )}
      {patient && (
        <section className="superadmin-dashboard-panel space-y-7 rounded-3xl border p-4 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="superadmin-badge-success rounded-full border px-3 py-1 text-[10px] font-bold">{patient.patientStatus || "Active"}</span>
                <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[10px] font-bold text-blue-800">{patient.visitType || "Visit not set"}</span>
                <span className="superadmin-text-muted ml-auto text-xs">Receipt: <strong className="superadmin-heading">{patient.receiptNumber || "—"}</strong></span>
              </div>

              <DetailSection title="Patient basic information" icon={UserRound}>
                <Detail label="Patient ID" value={patient.patientId} />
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
                <Detail label="Aadhaar number" value={patient.aadhaarNumber} />
              </DetailSection>

              <DetailSection title="Contact details" icon={MapPin}>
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
                <Detail label="Pincode" value={patient.pincode} />
                <Detail label="Full address" value={patient.fullAddress} wide />
              </DetailSection>

              <DetailSection title="Emergency contact" icon={Phone}>
                <Detail label="Contact person" value={patient.emergencyContactPerson} />
                <Detail label="Relationship" value={patient.emergencyRelationship} />
                <Detail label="Emergency mobile" value={patient.emergencyMobileNumber} />
                <Detail label="Alternative contact" value={patient.emergencyAlternateNumber} />
                <Detail label="Emergency address" value={patient.emergencyContactAddress} wide />
              </DetailSection>

              <DetailSection title="Hospital visit details" icon={Stethoscope}>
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
              </DetailSection>

              <DetailSection title="Medical information" icon={HeartPulse}>
                <Detail label="Known allergies" value={patient.knownAllergies} />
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
              </DetailSection>

              <DetailSection title="Insurance details" icon={ShieldPlus}>
                <Detail label="Insurance available" value={patient.insuranceAvailable} />
                <Detail label="Insurance company" value={patient.insuranceCompany} />
                <Detail label="Policy number" value={patient.policyNumber} />
                <Detail label="Policy holder" value={patient.policyHolderName} />
                <Detail label="Policy type" value={patient.policyType} />
                <Detail label="Policy start date" value={formatDate(patient.policyStartDate)} />
                <Detail label="Policy expiry date" value={formatDate(patient.policyExpiryDate)} />
                <Detail label="TPA name" value={patient.tpaName} />
                <Detail label="Approval status" value={patient.insuranceApprovalStatus} />
              </DetailSection>

              <DetailSection title="Guardian details" icon={UsersRound}>
                <Detail label="Guardian required" value={patient.guardianRequired} />
                <Detail label="Guardian name" value={patient.guardianName} />
                <Detail label="Relationship" value={patient.guardianRelationship} />
                <Detail label="Guardian mobile" value={patient.guardianMobileNumber} />
                <Detail label="Guardian email" value={patient.guardianEmail} />
                <Detail label="Guardian address" value={patient.guardianAddress} wide />
              </DetailSection>

              <DetailSection title="Patient documents" icon={FileText}>
                <PatientDocuments patient={patient} />
              </DetailSection>

              <DetailSection title="Registration and payment" icon={CreditCard}>
                <Detail label="Registration fee" value={formatCurrency(patient.registrationFee)} />
                <Detail label="Consultation fee" value={formatCurrency(patient.consultationFee)} />
                <Detail label="Discount" value={formatCurrency(patient.discount)} />
                <Detail label="Tax / GST" value={formatCurrency(patient.taxAmount)} />
                <Detail label="Total amount" value={formatCurrency(patient.totalAmount)} />
                <Detail label="Payment method" value={patient.paymentMethod} />
                <Detail label="Payment status" value={patient.paymentStatus} />
                <Detail label="Transaction ID" value={patient.transactionId} />
              </DetailSection>

              <DetailSection title="Registration and consent" icon={ClipboardCheck}>
                <Detail label="Patient status" value={patient.patientStatus} />
                <Detail label="Registered by" value={patient.registeredBy} />
                <Detail label="Created by" value={patient.createdBy} />
                <Detail label="Updated by" value={patient.updatedBy} />
                <Detail label="Hospital ID" value={patient.hospitalId} />
                <Detail label="Treatment consent" value={patient.consentForTreatment ? "Yes" : "No"} />
                <Detail label="Privacy consent" value={patient.privacyConsent ? "Yes" : "No"} />
                <Detail label="Registration notes" value={patient.registrationNotes} wide />
              </DetailSection>

              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="superadmin-table-icon flex h-8 w-8 items-center justify-center rounded-lg border">
                    <Pill size={15} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="superadmin-heading text-sm font-extrabold">Prescription details</h3>
                    <p className="superadmin-text-muted mt-0.5 text-[10px]">Saved prescriptions for this patient.</p>
                  </div>
                </div>
                {prescriptionsLoading ? (
                  <div role="status" aria-label="Loading prescription history" className="superadmin-skeleton h-24 animate-pulse rounded-2xl" />
                ) : prescriptionsError ? (
                  <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">{prescriptionsError}</p>
                ) : prescriptions.length ? (
                  <div className="space-y-3">
                    {prescriptions.map((prescription) => (
                      <article key={prescription.id} className="rounded-2xl border border-[var(--color-border)] p-4 sm:p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h4 className="superadmin-heading text-sm font-black">{prescription.prescriptionCode || "Prescription"}</h4>
                            <p className="superadmin-text-muted mt-1 text-[10px]">
                              Prescribed {formatDate(prescription.date)}
                              {prescription.signatureName ? ` · ${prescription.signatureName}` : ""}
                            </p>
                          </div>
                          <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                            prescription.status === "draft"
                              ? "border-amber-200 bg-amber-50 text-amber-800"
                              : "border-emerald-200 bg-emerald-50 text-emerald-800"
                          }`}>
                            {prescription.status === "draft" ? "Draft" : "Finalized"}
                          </span>
                        </div>
                        {prescription.notes && (
                          <p className="superadmin-text-muted mt-3 whitespace-pre-wrap rounded-xl bg-[var(--color-background)] p-3 text-xs">
                            <strong className="superadmin-heading">Prescription notes:</strong> {prescription.notes}
                          </p>
                        )}
                        {prescription.medicines?.length ? (
                          <div className="mt-3 grid gap-3 lg:grid-cols-2">
                            {prescription.medicines.map((medicine, index) => (
                              <div key={`${prescription.id}-${medicine.medicineId || medicine.medicineName || index}`} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div>
                                    <p className="superadmin-heading text-xs font-bold">{medicine.medicineName || "Medicine"}</p>
                                    {medicine.genericName && <p className="superadmin-text-muted mt-0.5 text-[10px]">{medicine.genericName}</p>}
                                  </div>
                                  {medicine.quantity != null && (
                                    <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-1 text-[9px] font-bold text-blue-800">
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
                          <p className="superadmin-text-muted mt-3 rounded-xl bg-[var(--color-background)] p-3 text-xs">No medicine details are saved on this prescription.</p>
                        )}
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="superadmin-text-muted rounded-xl bg-[var(--color-background)] p-4 text-xs">No prescriptions have been recorded for this patient.</p>
                )}
              </section>

              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="superadmin-table-icon flex h-8 w-8 items-center justify-center rounded-lg border">
                    <Building2 size={15} aria-hidden="true" />
                  </span>
                  <h3 className="superadmin-heading text-sm font-extrabold">Lab test assignments</h3>
                </div>
                {assignments.length ? (
                  <div className="grid gap-3 lg:grid-cols-2">
                    {assignments.map((item) => (
                      <article key={item.itemId} className="rounded-xl border border-[var(--color-border)] p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="superadmin-heading text-xs font-bold">{item.testName || "Lab test"}</p>
                            <p className="superadmin-text-muted mt-1 text-[10px]">{item.department || "Department unavailable"}</p>
                          </div>
                          <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${getLabTestStatusClass(item.status)}`}>
                            {getLabTestDisplayStatus(item.status)}
                          </span>
                        </div>
                        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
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
                  <p className="superadmin-text-muted rounded-xl bg-[var(--color-background)] p-4 text-xs">No lab tests have been assigned to this patient.</p>
                )}
              </section>

              <div className="superadmin-divider flex flex-wrap items-center gap-2 border-t pt-4 text-xs">
                <CalendarClock size={14} className="superadmin-icon-muted" aria-hidden="true" />
                <span className="superadmin-text-muted">Registered</span>
                <span className="superadmin-heading font-semibold">{formatDateTime(patient.registeredAt)}</span>
              </div>
        </section>
      )}
    </main>
  );
}