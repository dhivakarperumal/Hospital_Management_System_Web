import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Files,
  HeartPulse,
  LoaderCircle,
  MapPin,
  Pencil,
  Phone,
  ShieldPlus,
  Stethoscope,
  UserRound,
  UsersRound,
} from "lucide-react";
import api from "../../api.js";
import { formatCurrency } from "../../utils/currency.js";
import { resolveMediaUrl } from "../../utils/media.js";

const getPatientName = (patient) =>
  [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim() || "Unnamed patient";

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

function DetailSection({ title, icon: Icon, children }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="superadmin-table-icon flex h-8 w-8 items-center justify-center rounded-lg border">
          <Icon size={15} aria-hidden="true" />
        </span>
        <h2 className="superadmin-heading text-sm font-extrabold">{title}</h2>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{children}</dl>
    </section>
  );
}

function Detail({ label, value, wide = false }) {
  return (
    <div className={`superadmin-shop-info-card rounded-xl border p-3.5 ${wide ? "sm:col-span-2 xl:col-span-3" : ""}`}>
      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">{label}</dt>
      <dd className="superadmin-heading mt-1 whitespace-pre-wrap break-words text-sm font-semibold">{value || "—"}</dd>
    </div>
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
    return <p className="superadmin-text-muted rounded-xl border border-dashed p-5 text-sm sm:col-span-2 xl:col-span-3">No patient documents were uploaded.</p>;
  }
  return (
    <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3 sm:col-span-2 xl:col-span-3">
      {available.map(({ label, url, index }) => (
        <li key={`${label}-${url}-${index}`} className="superadmin-shop-info-card flex min-w-0 items-center justify-between gap-3 rounded-xl border p-3">
          <span className="superadmin-heading min-w-0 truncate text-xs font-bold">{label}{index ? ` ${index + 1}` : ""}</span>
          <a href={resolveMediaUrl(url)} target="_blank" rel="noreferrer" className="shrink-0 rounded-lg border px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-50">
            Open
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function PatientDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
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
      <main className="flex min-h-64 items-center justify-center">
        <p role="status" className="superadmin-text-muted inline-flex items-center gap-2 text-sm font-semibold">
          <LoaderCircle size={18} className="animate-spin" /> Loading patient details...
        </p>
      </main>
    );
  }
  if (error || !patient) {
    return (
      <main className="space-y-4 pb-6">
        <p role="alert" className="superadmin-profile-error-text rounded-2xl border p-5 text-sm font-semibold">{error || "Patient not found."}</p>
        <button type="button" onClick={() => navigate("/receptionist/patients")} className="superadmin-dashboard-accent-button inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold">
          <ArrowLeft size={16} /> Back to patients
        </button>
      </main>
    );
  }

  const fullName = getPatientName(patient);
  const photoUrl = resolveMediaUrl(patient.patientPhotoUrl || patient.patientDocuments?.patientPhoto);

  return (
    <main className="mx-auto max-w-7xl space-y-5 pb-8">
      <header className="superadmin-profile-hero flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-5 sm:p-6">
        <div className="flex min-w-0 items-center gap-4">
          {photoUrl ? (
            <img src={photoUrl} alt={fullName} className="h-16 w-16 shrink-0 rounded-2xl border border-white/20 object-cover" />
          ) : (
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-xl font-black text-white">
              {fullName.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#5FE3D4]">Patient Record</p>
            <h1 className="superadmin-profile-hero-name mt-1 truncate text-xl font-black sm:text-2xl">{fullName}</h1>
            <p className="superadmin-profile-hero-email mt-1 text-xs">{patient.patientId || "—"} · {patient.patientType || "Patient"}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => navigate("/receptionist/patients")} className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/10">
            <ArrowLeft size={16} /> Patients
          </button>
          <button type="button" onClick={() => navigate(`/receptionist/patients/${patient.id}/edit`)} className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/10">
            <Pencil size={15} /> Edit Patient
          </button>
          <button type="button" onClick={() => navigate("/receptionist/patients/add")} className="superadmin-dashboard-accent-button inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold">
            Register Patient
          </button>
        </div>
      </header>

      <section className="superadmin-dashboard-panel space-y-7 rounded-3xl border p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="superadmin-badge-success rounded-full border px-3 py-1 text-[11px] font-bold">{patient.patientStatus || "Active"}</span>
          <span className="superadmin-table-pill rounded-full border px-3 py-1 text-[11px] font-bold">{patient.visitType || "Visit not set"}</span>
          <span className="superadmin-text-muted ml-auto text-xs">Receipt: <strong className="superadmin-heading">{patient.receiptNumber || "—"}</strong></span>
        </div>

        <DetailSection title="Patient Basic Information" icon={UserRound}>
          <Detail label="Patient ID" value={patient.patientId} />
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
          <Detail label="Aadhaar Number" value={maskAadhaar(patient.aadhaarNumber)} />
        </DetailSection>

        <DetailSection title="Patient Contact Details" icon={MapPin}>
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
          <Detail label="Pincode" value={patient.pincode} />
          <Detail label="Full Address" value={patient.fullAddress} wide />
        </DetailSection>

        <DetailSection title="Emergency Contact Details" icon={Phone}>
          <Detail label="Contact Person" value={patient.emergencyContactPerson} />
          <Detail label="Relationship" value={patient.emergencyRelationship} />
          <Detail label="Emergency Mobile" value={patient.emergencyMobileNumber} />
          <Detail label="Alternative Contact" value={patient.emergencyAlternateNumber} />
          <Detail label="Emergency Address" value={patient.emergencyContactAddress} wide />
        </DetailSection>

        <DetailSection title="Hospital Visit Details" icon={Stethoscope}>
          <Detail label="Visit Type" value={patient.visitType} />
          <Detail label="Department" value={patient.department} />
          <Detail label="Doctor Name" value={patient.doctorName} />
          <Detail label="Appointment Date" value={formatDate(patient.appointmentDate)} />
          <Detail label="Appointment Time" value={patient.appointmentTime} />
          <Detail label="Visit Date & Time" value={formatDateTime(patient.visitDateTime)} />
          <Detail label="Referral Type" value={patient.referralType} />
          <Detail label="Referred By" value={patient.referredBy} />
          <Detail label="Chief Complaint" value={patient.chiefComplaint} wide />
        </DetailSection>

        <DetailSection title="Medical Information" icon={HeartPulse}>
          <Detail label="Known Allergies" value={patient.knownAllergies} />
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
        </DetailSection>

        <DetailSection title="Insurance Details" icon={ShieldPlus}>
          <Detail label="Insurance Available" value={patient.insuranceAvailable} />
          <Detail label="Insurance Company" value={patient.insuranceCompany} />
          <Detail label="Policy Number" value={patient.policyNumber} />
          <Detail label="Policy Holder" value={patient.policyHolderName} />
          <Detail label="Policy Type" value={patient.policyType} />
          <Detail label="Policy Start Date" value={formatDate(patient.policyStartDate)} />
          <Detail label="Policy Expiry Date" value={formatDate(patient.policyExpiryDate)} />
          <Detail label="TPA Name" value={patient.tpaName} />
          <Detail label="Approval Status" value={patient.insuranceApprovalStatus} />
        </DetailSection>

        <DetailSection title="Patient Guardian Details" icon={UsersRound}>
          <Detail label="Guardian Name" value={patient.guardianName} />
          <Detail label="Relationship" value={patient.guardianRelationship} />
          <Detail label="Guardian Mobile" value={patient.guardianMobileNumber} />
          <Detail label="Guardian Email" value={patient.guardianEmail} />
          <Detail label="Guardian Address" value={patient.guardianAddress} wide />
        </DetailSection>

        <DetailSection title="Patient Documents" icon={Files}>
          <DocumentList patient={patient} />
        </DetailSection>

        <DetailSection title="Registration & Payment Details" icon={CreditCard}>
          <Detail label="Registration Fee" value={formatCurrency(patient.registrationFee)} />
          <Detail label="Consultation Fee" value={formatCurrency(patient.consultationFee)} />
          <Detail label="Discount" value={formatCurrency(patient.discount)} />
          <Detail label="Tax / GST" value={formatCurrency(patient.taxAmount)} />
          <Detail label="Total Amount" value={formatCurrency(patient.totalAmount)} />
          <Detail label="Payment Method" value={patient.paymentMethod} />
          <Detail label="Payment Status" value={patient.paymentStatus} />
          <Detail label="Transaction ID" value={patient.transactionId} />
          <Detail label="Receipt Number" value={patient.receiptNumber} />
        </DetailSection>

        <DetailSection title="Additional Information" icon={ClipboardCheck}>
          <Detail label="Patient Status" value={patient.patientStatus} />
          <Detail label="Registered By" value={patient.registeredByName || patient.registeredBy} />
          <Detail label="Created By User ID" value={patient.createdBy || patient.registeredBy} />
          <Detail label="Updated By User ID" value={patient.updatedBy || patient.registeredBy} />
          <Detail label="Hospital ID" value={patient.hospitalId} />
          <Detail label="Treatment Consent" value={patient.consentForTreatment ? "Yes" : "No"} />
          <Detail label="Privacy Consent" value={patient.privacyConsent ? "Yes" : "No"} />
          <Detail label="Registration Notes" value={patient.registrationNotes} wide />
        </DetailSection>

        <div className="superadmin-divider flex items-center gap-2 border-t pt-4 text-xs">
          <Building2 size={15} className="superadmin-icon-muted" />
          <span className="superadmin-text-muted">Patient data is scoped to the hospital associated with the signed-in account.</span>
          <span className="superadmin-text-muted ml-auto inline-flex items-center gap-1">
            <CalendarClock size={14} /> Registered
          </span>
          <span className="superadmin-heading font-semibold">{formatDateTime(patient.registeredAt)}</span>
          <CheckCircle2 size={15} className="text-emerald-600" />
        </div>
      </section>
    </main>
  );
}