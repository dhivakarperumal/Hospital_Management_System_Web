import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Files,
  HeartPulse,
  LoaderCircle,
  MapPin,
  ShieldPlus,
  Stethoscope,
  UserRound,
  UsersRound,
} from "lucide-react";
import api from "../../api.js";

const DEPARTMENTS = [
  "General Medicine",
  "Cardiology",
  "Neurology",
  "Orthopaedics",
  "Paediatrics",
  "Gynaecology",
  "Dermatology",
  "ENT",
  "Ophthalmology",
  "Dental",
  "Emergency",
  "Other",
];
const RELATIONSHIPS = [
  "Father",
  "Mother",
  "Husband",
  "Wife",
  "Son",
  "Daughter",
  "Brother",
  "Sister",
  "Friend",
  "Other",
];
const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Net Banking", "Insurance"];
const PAYMENT_STATUSES = ["Paid", "Pending", "Partially Paid", "Waived"];
const SECTIONS = [
  { id: "basic", label: "Basic Information", icon: UserRound },
  { id: "contact", label: "Contact Details", icon: MapPin },
  { id: "emergency", label: "Emergency Contact", icon: UsersRound },
  { id: "visit", label: "Hospital Visit", icon: Stethoscope },
  { id: "medical", label: "Medical Information", icon: HeartPulse },
  { id: "insurance", label: "Insurance", icon: ShieldPlus },
  { id: "guardian", label: "Guardian", icon: UsersRound },
  { id: "documents", label: "Documents", icon: Files },
  { id: "payment", label: "Registration & Payment", icon: CreditCard },
  { id: "additional", label: "Additional Information", icon: ClipboardCheck },
];

const localDateTimeValue = (date = new Date()) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

const INITIAL_FORM = {
  patientType: "New Patient",
  registrationDateTime: "",
  firstName: "",
  middleName: "",
  lastName: "",
  gender: "",
  dateOfBirth: "",
  bloodGroup: "",
  maritalStatus: "",
  nationality: "Indian",
  religion: "",
  occupation: "",
  aadhaarNumber: "",
  mobileNumber: "",
  alternateMobileNumber: "",
  email: "",
  whatsappNumber: "",
  doorNumber: "",
  streetName: "",
  areaLocality: "",
  city: "",
  district: "",
  state: "",
  country: "India",
  pincode: "",
  fullAddress: "",
  emergencyContactPerson: "",
  emergencyRelationship: "",
  emergencyMobileNumber: "",
  emergencyAlternateNumber: "",
  emergencyContactAddress: "",
  visitType: "OPD (Outpatient)",
  department: "",
  doctorName: "",
  appointmentDate: "",
  appointmentTime: "",
  visitDateTime: "",
  referralType: "Walk-in",
  referredBy: "",
  chiefComplaint: "",
  knownAllergies: "",
  existingMedicalConditions: "",
  diabetes: "No",
  bloodPressure: "No",
  heartDisease: "No",
  asthma: "No",
  previousSurgeries: "",
  currentMedications: "",
  previousHospitalTreatment: "",
  familyMedicalHistory: "",
  additionalMedicalNotes: "",
  insuranceAvailable: "No",
  insuranceCompany: "",
  policyNumber: "",
  policyHolderName: "",
  policyType: "",
  policyStartDate: "",
  policyExpiryDate: "",
  tpaName: "",
  insuranceApprovalStatus: "Not Submitted",
  guardianRequired: "No",
  guardianName: "",
  guardianRelationship: "",
  guardianMobileNumber: "",
  guardianEmail: "",
  guardianAddress: "",
  registrationFee: "0",
  consultationFee: "0",
  discount: "0",
  taxAmount: "0",
  paymentMethod: "Cash",
  paymentStatus: "Pending",
  transactionId: "",
  patientStatus: "Active",
  registrationNotes: "",
  consentForTreatment: false,
  privacyConsent: false,
};

const inputClass =
  "mt-1.5 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] outline-none transition focus:border-teal-600 focus:ring-4 focus:ring-teal-100";
const labelClass =
  "block text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]";

function Field({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder,
  required = false,
  readOnly = false,
  inputMode,
  maxLength,
  min,
  step,
  hint,
  error,
  className = "",
}) {
  return (
    <label className={`${labelClass} ${className}`}>
      <span>
        {label}
        {required && <span className="ml-1 text-rose-600">*</span>}
      </span>
      <input
        name={name}
        type={type}
        value={value ?? ""}
        onChange={onChange}
        placeholder={placeholder || `Enter ${label.toLowerCase()}`}
        required={required}
        readOnly={readOnly}
        inputMode={inputMode}
        maxLength={maxLength}
        min={min}
        step={step}
        aria-invalid={Boolean(error)}
        className={`${inputClass} ${readOnly ? "bg-slate-50 text-slate-500" : ""} ${error ? "border-rose-500" : ""}`}
      />
      {hint && <span className="superadmin-text-muted mt-1 block text-[11px] normal-case tracking-normal">{hint}</span>}
      {error && <span role="alert" className="mt-1 block text-[11px] font-medium normal-case tracking-normal text-rose-600">{error}</span>}
    </label>
  );
}

function SelectField({ label, name, value, onChange, options, required = false, error }) {
  return (
    <label className={labelClass}>
      <span>
        {label}
        {required && <span className="ml-1 text-rose-600">*</span>}
      </span>
      <select
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        aria-invalid={Boolean(error)}
        className={`${inputClass} cursor-pointer ${error ? "border-rose-500" : ""}`}
      >
        <option value="">Select {label.toLowerCase()}</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
      {error && <span role="alert" className="mt-1 block text-[11px] font-medium normal-case tracking-normal text-rose-600">{error}</span>}
    </label>
  );
}

function TextArea({ label, name, value, onChange, required = false, rows = 3, error }) {
  return (
    <label className={labelClass}>
      <span>
        {label}
        {required && <span className="ml-1 text-rose-600">*</span>}
      </span>
      <textarea
        name={name}
        value={value}
        onChange={onChange}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error)}
        placeholder={`Enter ${label.toLowerCase()}`}
        className={`${inputClass} resize-y ${error ? "border-rose-500" : ""}`}
      />
      {error && <span role="alert" className="mt-1 block text-[11px] font-medium normal-case tracking-normal text-rose-600">{error}</span>}
    </label>
  );
}

function FileField({ label, file, onChange, accept, multiple = false, hint }) {
  const selectedNames = multiple
    ? (file || []).map((item) => item.name).join(", ")
    : file?.name;
  return (
    <label className={labelClass}>
      <span>{label}</span>
      <span className="mt-1.5 flex min-h-12 items-center rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5">
        <input
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={onChange}
          className="w-full cursor-pointer text-xs normal-case tracking-normal file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:text-xs file:font-bold file:text-teal-800"
        />
      </span>
      <span className="superadmin-text-muted mt-1 block break-words text-[11px] font-medium normal-case tracking-normal">
        {selectedNames || hint || "No file selected"}
      </span>
    </label>
  );
}

const calculateAge = (dateOfBirth) => {
  if (!dateOfBirth) return "";
  const birthDate = new Date(`${dateOfBirth}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) return "";
  const now = new Date();
  let age = now.getFullYear() - birthDate.getFullYear();
  if (
    now.getMonth() < birthDate.getMonth()
    || (now.getMonth() === birthDate.getMonth() && now.getDate() < birthDate.getDate())
  ) age -= 1;
  return age >= 0 ? String(age) : "";
};

const requiredFields = {
  basic: ["patientType", "firstName", "lastName", "gender"],
  contact: ["mobileNumber", "fullAddress"],
  emergency: ["emergencyContactPerson", "emergencyRelationship", "emergencyMobileNumber"],
  visit: ["visitType", "department", "doctorName", "chiefComplaint"],
};

export default function AddPatient() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState("basic");
  const [form, setForm] = useState(() => ({
    ...INITIAL_FORM,
    registrationDateTime: localDateTimeValue(),
    visitDateTime: localDateTimeValue(),
  }));
  const [patientPhoto, setPatientPhoto] = useState(null);
  const [insuranceCard, setInsuranceCard] = useState(null);
  const [guardianIdProof, setGuardianIdProof] = useState(null);
  const [documents, setDocuments] = useState({
    aadhaarCard: null,
    previousMedicalReports: [],
    previousPrescription: null,
    referralLetter: null,
    otherDocuments: [],
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [savedPatient, setSavedPatient] = useState(null);

  const activeIndex = SECTIONS.findIndex((section) => section.id === activeSection);
  const age = useMemo(() => calculateAge(form.dateOfBirth), [form.dateOfBirth]);
  const totalAmount = Math.max(
    0,
    Number(form.registrationFee || 0)
      + Number(form.consultationFee || 0)
      + Number(form.taxAmount || 0)
      - Number(form.discount || 0),
  );
  const isMinor = age !== "" && Number(age) < 18;
  const requiresGuardian = isMinor || form.guardianRequired === "Yes";

  const handleChange = (event) => {
    const { name, type, checked, value } = event.target;
    const nextValue = type === "checkbox" ? checked : value;
    setForm((current) => ({ ...current, [name]: nextValue }));
    if (errors[name]) {
      setErrors((current) => {
        const next = { ...current };
        delete next[name];
        return next;
      });
    }
  };

  const handleSingleFile = (setter) => (event) => {
    setter(event.target.files?.[0] || null);
    event.target.value = "";
  };

  const handleDocumentFile = (field, multiple = false) => (event) => {
    const files = Array.from(event.target.files || []);
    setDocuments((current) => ({
      ...current,
      [field]: multiple ? [...(current[field] || []), ...files] : files[0] || null,
    }));
    event.target.value = "";
  };

  const removeDocumentFile = (field, index) => {
    setDocuments((current) => ({
      ...current,
      [field]: current[field].filter((_, fileIndex) => fileIndex !== index),
    }));
  };

  const validate = () => {
    const nextErrors = {};
    for (const fields of Object.values(requiredFields)) {
      for (const field of fields) {
        if (!String(form[field] || "").trim()) {
          nextErrors[field] = "This field is required.";
        }
      }
    }
    const digits = (value) => String(value || "").replace(/\D/g, "");
    if (digits(form.mobileNumber).length < 10) nextErrors.mobileNumber = "Enter a valid mobile number.";
    if (digits(form.emergencyMobileNumber).length < 10) nextErrors.emergencyMobileNumber = "Enter a valid emergency mobile number.";
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (form.guardianEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.guardianEmail.trim())) {
      nextErrors.guardianEmail = "Enter a valid email address.";
    }
    if (requiresGuardian) {
      for (const field of ["guardianName", "guardianRelationship", "guardianMobileNumber"]) {
        if (!String(form[field] || "").trim()) nextErrors[field] = "This field is required for a guardian.";
      }
      if (digits(form.guardianMobileNumber).length < 10) {
        nextErrors.guardianMobileNumber = "Enter a valid guardian mobile number.";
      }
    }
    const firstInvalidSection = SECTIONS.find((section) =>
      Object.keys(nextErrors).some((field) => {
        if (section.id === "guardian") return field.startsWith("guardian");
        return requiredFields[section.id]?.includes(field) || (
          section.id === "contact" && field === "email"
        );
      }),
    );
    if (firstInvalidSection) setActiveSection(firstInvalidSection.id);
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const uploadOne = async (file, endpoint = "/uploads/document", fieldName = "document") => {
    const data = new FormData();
    data.append(fieldName, file);
    const response = await api.post(endpoint, data);
    return response.data.url;
  };

  const uploadMany = async (files) => {
    if (!files.length) return [];
    const data = new FormData();
    files.forEach((file) => data.append("documents", file));
    const response = await api.post("/uploads/patient-documents", data);
    return response.data.urls;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!validate()) {
      toast.error("Complete the required patient and visit details.");
      return;
    }
    setSaving(true);
    try {
      const [patientPhotoUrl, insuranceCardUrl, guardianIdProofUrl, aadhaarCardUrl, previousPrescriptionUrl, referralLetterUrl, previousReportUrls, otherDocumentUrls] = await Promise.all([
        patientPhoto ? uploadOne(patientPhoto, "/uploads/image", "image") : null,
        insuranceCard ? uploadOne(insuranceCard) : null,
        guardianIdProof ? uploadOne(guardianIdProof) : null,
        documents.aadhaarCard ? uploadOne(documents.aadhaarCard) : null,
        documents.previousPrescription ? uploadOne(documents.previousPrescription) : null,
        documents.referralLetter ? uploadOne(documents.referralLetter) : null,
        uploadMany(documents.previousMedicalReports),
        uploadMany(documents.otherDocuments),
      ]);
      const payload = {
        ...form,
        age: age === "" ? null : Number(age),
        totalAmount: String(totalAmount),
        patientPhotoUrl,
        insuranceCardUrl,
        guardianIdProofUrl,
        patientDocuments: {
          patientPhoto: patientPhotoUrl,
          aadhaarCard: aadhaarCardUrl,
          previousMedicalReports: previousReportUrls,
          previousPrescription: previousPrescriptionUrl,
          insuranceCard: insuranceCardUrl,
          referralLetter: referralLetterUrl,
          otherDocuments: otherDocumentUrls,
        },
      };
      const { data } = await api.post("/admin/patients", payload);
      setSavedPatient(data.patient);
      toast.success(data.message || "Patient registered.");
    } catch (error) {
      console.error("Could not register patient:", error);
      toast.error(error.response?.data?.message || "Could not register patient. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleNext = (event) => {
    event.preventDefault();
    if (activeIndex < SECTIONS.length - 1) {
      setActiveSection(SECTIONS[activeIndex + 1].id);
      return;
    }
    void submit(event);
  };

  const field = (label, name, options = {}) => (
    <Field
      key={name}
      label={label}
      name={name}
      value={form[name]}
      onChange={handleChange}
      error={errors[name]}
      {...options}
    />
  );
  const select = (label, name, options, required = false) => (
    <SelectField
      key={name}
      label={label}
      name={name}
      value={form[name]}
      onChange={handleChange}
      options={options}
      required={required}
      error={errors[name]}
    />
  );

  if (savedPatient) {
    return (
      <main className="mx-auto max-w-4xl py-8">
        <section className="superadmin-dashboard-panel rounded-3xl border p-6 text-center shadow-sm sm:p-10">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 size={32} />
          </span>
          <p className="superadmin-text-subtle mt-5 text-xs font-black uppercase tracking-[0.18em]">Registration complete</p>
          <h1 className="superadmin-heading mt-2 text-2xl font-black sm:text-3xl">Patient registered successfully</h1>
          <p className="superadmin-text-muted mt-2 text-sm">The patient record is securely saved to your hospital.</p>
          <div className="mt-6 grid gap-3 text-left sm:grid-cols-2">
            {[["Patient ID", savedPatient.patientId], ["Receipt Number", savedPatient.receiptNumber], ["Hospital ID", savedPatient.hospitalId], ["Registered By", savedPatient.registeredByName || savedPatient.registeredBy]].map(([label, value]) => (
              <div key={label} className="superadmin-shop-info-card rounded-xl border p-4">
                <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">{label}</p>
                <p className="superadmin-heading mt-1 break-all font-bold">{value || "—"}</p>
              </div>
            ))}
          </div>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => navigate("/admin")} className="rounded-xl border border-[var(--color-border)] px-5 py-2.5 text-sm font-bold">
              Back to Dashboard
            </button>
            <button type="button" onClick={() => window.location.reload()} className="superadmin-dashboard-accent-button rounded-xl px-5 py-2.5 text-sm font-extrabold">
              Register Another Patient
            </button>
          </div>
        </section>
      </main>
    );
  }

  const sectionTitle = SECTIONS[activeIndex]?.label || "Patient Registration";
  const sectionIcon = SECTIONS[activeIndex]?.icon || UserRound;
  const SectionIcon = sectionIcon;

  return (
    <main className="mx-auto max-w-7xl space-y-5 pb-8">
      <header className="superadmin-profile-hero flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-5 sm:p-6">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#5FE3D4]">Hospital Patient Management</p>
          <h1 className="superadmin-profile-hero-name mt-1 text-2xl font-black tracking-tight sm:text-3xl">Register Patient</h1>
          <p className="superadmin-profile-hero-email mt-1 text-xs sm:text-sm">Create a secure patient record and capture visit details.</p>
        </div>
        <button type="button" onClick={() => navigate("/admin")} className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/10">
          <ArrowLeft size={16} /> Dashboard
        </button>
      </header>

      <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border shadow-sm">
        <nav aria-label="Patient registration sections" className="grid grid-cols-2 gap-2 border-b border-[var(--color-border)] p-3 sm:grid-cols-3 lg:grid-cols-5">
          {SECTIONS.map(({ id, label, icon: Icon }, index) => {
            const active = id === activeSection;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveSection(id)}
                aria-current={active ? "step" : undefined}
                className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                  active
                    ? "border-teal-600 bg-teal-700 text-white shadow-sm"
                    : "border-transparent text-[var(--color-text-secondary)] hover:border-[var(--color-border)] hover:bg-[var(--color-surface)]"
                }`}
              >
                <Icon size={16} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{index + 1}. {label}</span>
              </button>
            );
          })}
        </nav>

        <form onSubmit={handleNext} noValidate>
          <header className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <SectionIcon size={19} />
              </span>
              <div>
                <h2 className="superadmin-heading text-base font-extrabold">{sectionTitle}</h2>
                <p className="superadmin-text-muted text-xs">Step {activeIndex + 1} of {SECTIONS.length}</p>
              </div>
            </div>
            <span className="superadmin-table-pill rounded-full border px-3 py-1 text-[11px] font-bold">
              {Math.round(((activeIndex + 1) / SECTIONS.length) * 100)}%
            </span>
          </header>

          <div className="p-5 sm:p-6">
            {Object.keys(errors).length > 0 && (
              <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                Please complete the required fields before registering.
              </p>
            )}

            {activeSection === "basic" && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Field label="Patient ID" name="patientId" value="Generated on registration" readOnly />
                <Field label="Registration Date & Time" name="registrationDateTime" type="datetime-local" value={form.registrationDateTime} readOnly />
                {select("Patient Type", "patientType", ["New Patient", "Existing Patient"], true)}
                <FileField label="Patient Photo" file={patientPhoto} onChange={handleSingleFile(setPatientPhoto)} accept="image/png,image/jpeg,image/gif,image/webp" hint="JPG, PNG, GIF or WEBP (max 5 MB)" />
                {field("First Name", "firstName", { required: true })}
                {field("Middle Name", "middleName")}
                {field("Last Name", "lastName", { required: true })}
                {select("Gender", "gender", ["Male", "Female", "Other"], true)}
                {field("Date of Birth", "dateOfBirth", { type: "date" })}
                <Field label="Age (Auto Calculate)" name="age" value={age} readOnly placeholder="Calculated from date of birth" />
                {select("Blood Group", "bloodGroup", ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"])}
                {select("Marital Status", "maritalStatus", ["Single", "Married", "Divorced", "Widowed"])}
                {field("Nationality", "nationality")}
                {field("Religion (Optional)", "religion")}
                {field("Occupation", "occupation")}
                {field("Patient Aadhaar Number (Optional)", "aadhaarNumber", { inputMode: "numeric", maxLength: 12 })}
              </div>
            )}

            {activeSection === "contact" && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {field("Mobile Number", "mobileNumber", { type: "tel", required: true, inputMode: "tel", error: errors.mobileNumber })}
                {field("Alternative Mobile Number", "alternateMobileNumber", { type: "tel" })}
                {field("Email Address", "email", { type: "email", error: errors.email })}
                {field("WhatsApp Number", "whatsappNumber", { type: "tel" })}
                {field("Door Number", "doorNumber")}
                {field("Street Name", "streetName")}
                {field("Area / Locality", "areaLocality")}
                {field("City", "city")}
                {field("District", "district")}
                {field("State", "state")}
                {field("Country", "country")}
                {field("Pincode", "pincode", { inputMode: "numeric", maxLength: 10 })}
                <div className="sm:col-span-2 xl:col-span-3">
                  <TextArea label="Full Address" name="fullAddress" value={form.fullAddress} onChange={handleChange} required error={errors.fullAddress} rows={3} />
                </div>
              </div>
            )}

            {activeSection === "emergency" && (
              <div className="grid gap-4 sm:grid-cols-2">
                {field("Contact Person Name", "emergencyContactPerson", { required: true })}
                {select("Relationship", "emergencyRelationship", RELATIONSHIPS, true)}
                {field("Emergency Mobile Number", "emergencyMobileNumber", { type: "tel", required: true })}
                {field("Alternative Contact Number", "emergencyAlternateNumber", { type: "tel" })}
                <div className="sm:col-span-2">
                  <TextArea label="Emergency Contact Address" name="emergencyContactAddress" value={form.emergencyContactAddress} onChange={handleChange} rows={3} />
                </div>
              </div>
            )}

            {activeSection === "visit" && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {select("Visit Type", "visitType", ["OPD (Outpatient)", "IPD (Inpatient)", "Emergency", "Follow-up"], true)}
                {select("Department", "department", DEPARTMENTS, true)}
                {field("Doctor Name", "doctorName", { required: true })}
                {field("Appointment Date", "appointmentDate", { type: "date" })}
                {field("Appointment Time", "appointmentTime", { type: "time" })}
                <Field label="Visit Date & Time (Auto)" name="visitDateTime" type="datetime-local" value={form.visitDateTime} readOnly />
                {select("Referral Type", "referralType", ["Walk-in", "Doctor Referral", "Hospital Referral", "Online Booking", "Other"])}
                {field("Referred By", "referredBy")}
                <div className="sm:col-span-2 xl:col-span-3">
                  <TextArea label="Chief Complaint / Reason for Visit" name="chiefComplaint" value={form.chiefComplaint} onChange={handleChange} required error={errors.chiefComplaint} rows={4} />
                </div>
              </div>
            )}

            {activeSection === "medical" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <TextArea label="Known Allergies" name="knownAllergies" value={form.knownAllergies} onChange={handleChange} />
                <TextArea label="Existing Medical Conditions" name="existingMedicalConditions" value={form.existingMedicalConditions} onChange={handleChange} />
                {select("Diabetes", "diabetes", ["Yes", "No"])}
                {select("Blood Pressure", "bloodPressure", ["Yes", "No"])}
                {select("Heart Disease", "heartDisease", ["Yes", "No"])}
                {select("Asthma", "asthma", ["Yes", "No"])}
                <TextArea label="Previous Surgeries" name="previousSurgeries" value={form.previousSurgeries} onChange={handleChange} />
                <TextArea label="Current Medications" name="currentMedications" value={form.currentMedications} onChange={handleChange} />
                <TextArea label="Previous Hospital Treatment" name="previousHospitalTreatment" value={form.previousHospitalTreatment} onChange={handleChange} />
                <TextArea label="Family Medical History" name="familyMedicalHistory" value={form.familyMedicalHistory} onChange={handleChange} />
                <div className="sm:col-span-2">
                  <TextArea label="Additional Medical Notes" name="additionalMedicalNotes" value={form.additionalMedicalNotes} onChange={handleChange} rows={4} />
                </div>
              </div>
            )}

            {activeSection === "insurance" && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {select("Insurance Available", "insuranceAvailable", ["Yes", "No"])}
                {form.insuranceAvailable === "Yes" && (
                  <>
                    {field("Insurance Company", "insuranceCompany")}
                    {field("Policy Number", "policyNumber")}
                    {field("Policy Holder Name", "policyHolderName")}
                    {field("Policy Type", "policyType")}
                    {field("Policy Start Date", "policyStartDate", { type: "date" })}
                    {field("Policy Expiry Date", "policyExpiryDate", { type: "date" })}
                    {field("TPA Name", "tpaName")}
                    {select("Insurance Approval Status", "insuranceApprovalStatus", ["Not Submitted", "Pending", "Approved", "Rejected"])}
                    <FileField label="Insurance Card Upload" file={insuranceCard} onChange={handleSingleFile(setInsuranceCard)} accept=".pdf,image/*" hint="PDF or image (max 10 MB)" />
                  </>
                )}
              </div>
            )}

            {activeSection === "guardian" && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <SelectField
                  label="Guardian Required"
                  name="guardianRequired"
                  value={form.guardianRequired}
                  onChange={handleChange}
                  options={["No", "Yes"]}
                />
                {requiresGuardian && (
                  <>
                    {field("Guardian Name", "guardianName", { required: true, error: errors.guardianName })}
                    {select("Relationship", "guardianRelationship", RELATIONSHIPS, true)}
                    {field("Guardian Mobile Number", "guardianMobileNumber", { type: "tel", required: true, error: errors.guardianMobileNumber })}
                    {field("Guardian Email", "guardianEmail", { type: "email", error: errors.guardianEmail })}
                    <div className="sm:col-span-2 xl:col-span-3">
                      <TextArea label="Guardian Address" name="guardianAddress" value={form.guardianAddress} onChange={handleChange} />
                    </div>
                    <FileField label="Guardian ID Proof" file={guardianIdProof} onChange={handleSingleFile(setGuardianIdProof)} accept=".pdf,image/*" hint="PDF or image (max 10 MB)" />
                  </>
                )}
                {!requiresGuardian && (
                  <p className="superadmin-text-muted self-center text-sm sm:col-span-2">
                    Guardian details are optional unless the patient is a minor or needs a guardian.
                  </p>
                )}
              </div>
            )}

            {activeSection === "documents" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="superadmin-shop-accent-box flex items-center gap-3 rounded-xl border p-4 sm:col-span-2">
                  <Files size={19} className="shrink-0 text-teal-700" />
                  <p className="superadmin-text-muted text-xs">
                    Patient photo is selected in Basic Information. Insurance card and guardian proof are selected in their respective sections.
                  </p>
                </div>
                <FileField label="Aadhaar Card" file={documents.aadhaarCard} onChange={handleDocumentFile("aadhaarCard")} accept=".pdf,image/*" hint="PDF or image (max 10 MB)" />
                <FileField label="Previous Medical Reports" file={documents.previousMedicalReports} onChange={handleDocumentFile("previousMedicalReports", true)} accept=".pdf,image/*" multiple hint="Select one or more reports" />
                <FileField label="Previous Prescription" file={documents.previousPrescription} onChange={handleDocumentFile("previousPrescription")} accept=".pdf,image/*" hint="PDF or image (max 10 MB)" />
                <FileField label="Referral Letter" file={documents.referralLetter} onChange={handleDocumentFile("referralLetter")} accept=".pdf,image/*" hint="PDF or image (max 10 MB)" />
                <FileField label="Other Documents (Multiple Upload)" file={documents.otherDocuments} onChange={handleDocumentFile("otherDocuments", true)} accept=".pdf,image/*" multiple hint="Select one or more documents" />
                {["previousMedicalReports", "otherDocuments"].map((key) => (
                  documents[key].length > 0 && (
                    <div key={key} className="superadmin-shop-info-card rounded-xl border p-3 text-xs sm:col-span-2">
                      <p className="superadmin-heading font-bold">{key === "otherDocuments" ? "Other documents" : "Previous medical reports"}</p>
                      <ul className="mt-2 space-y-1">
                        {documents[key].map((file, index) => (
                          <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-3">
                            <span className="truncate">{file.name}</span>
                            <button type="button" onClick={() => removeDocumentFile(key, index)} className="shrink-0 font-bold text-rose-600 hover:underline">Remove</button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                ))}
              </div>
            )}

            {activeSection === "payment" && (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {field("Registration Fee", "registrationFee", { type: "number", min: 0, step: "0.01" })}
                  {field("Consultation Fee", "consultationFee", { type: "number", min: 0, step: "0.01" })}
                  {field("Discount", "discount", { type: "number", min: 0, step: "0.01" })}
                  {field("Tax / GST Amount", "taxAmount", { type: "number", min: 0, step: "0.01" })}
                  <Field label="Total Amount" name="totalAmount" value={totalAmount.toFixed(2)} readOnly />
                  {select("Payment Method", "paymentMethod", PAYMENT_METHODS)}
                  {select("Payment Status", "paymentStatus", PAYMENT_STATUSES)}
                  {field("Transaction ID", "transactionId")}
                  <Field label="Receipt Number" name="receiptNumber" value="Generated on registration" readOnly />
                </div>
                <p className="superadmin-text-muted text-xs">Total = registration fee + consultation fee + tax − discount.</p>
              </div>
            )}

            {activeSection === "additional" && (
              <div className="grid gap-4 sm:grid-cols-2">
                {select("Patient Status", "patientStatus", ["Active", "Inactive"])}
                <div className="superadmin-shop-accent-box flex items-center gap-3 rounded-xl border p-4">
                  <Building2 size={18} className="shrink-0 text-teal-700" />
                  <p className="superadmin-text-muted text-xs">Registered By and Hospital ID are assigned securely from your signed-in account.</p>
                </div>
                <div className="sm:col-span-2">
                  <TextArea label="Registration Notes" name="registrationNotes" value={form.registrationNotes} onChange={handleChange} rows={4} />
                </div>
                <label className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] p-4 text-sm sm:col-span-2">
                  <input type="checkbox" name="consentForTreatment" checked={form.consentForTreatment} onChange={handleChange} className="mt-0.5 h-4 w-4 accent-teal-700" />
                  <span className="superadmin-heading font-medium">Consent for treatment</span>
                </label>
                <label className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] p-4 text-sm sm:col-span-2">
                  <input type="checkbox" name="privacyConsent" checked={form.privacyConsent} onChange={handleChange} className="mt-0.5 h-4 w-4 accent-teal-700" />
                  <span className="superadmin-heading font-medium">Privacy consent</span>
                </label>
              </div>
            )}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4 sm:px-6">
            <button
              type="button"
              onClick={() => activeIndex === 0 ? navigate("/admin") : setActiveSection(SECTIONS[activeIndex - 1].id)}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] px-4 py-2.5 text-sm font-bold"
            >
              <ArrowLeft size={16} /> {activeIndex === 0 ? "Cancel" : "Previous"}
            </button>
            <span className="superadmin-text-muted hidden items-center gap-1.5 text-[11px] sm:inline-flex">
              <CalendarClock size={14} /> Registration and visit timestamps are automatic.
            </span>
            <button type="submit" disabled={saving} className="superadmin-dashboard-accent-button inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-60">
              {saving ? <><LoaderCircle size={16} className="animate-spin" /> Saving patient...</> : activeIndex === SECTIONS.length - 1 ? <>Register Patient <CheckCircle2 size={16} /></> : <>Next <ArrowRight size={16} /></>}
            </button>
          </footer>
        </form>
      </section>
    </main>
  );
}