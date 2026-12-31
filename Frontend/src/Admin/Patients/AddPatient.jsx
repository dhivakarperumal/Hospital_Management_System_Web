import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  CreditCard,
  Eye,
  EyeOff,
  Files,
  HeartPulse,
  KeyRound,
  LoaderCircle,
  MapPin,
  Pencil,
  Phone,
  ScanLine,
  ShieldPlus,
  Stethoscope,
  Trash2,
  UploadCloud,
  UserPlus,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import api from "../../api.js";
import PatientBarcode from "../../Components/PatientBarcode.jsx";
import { formatCurrency } from "../../utils/currency.js";
import { resolveMediaUrl } from "../../utils/media.js";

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
  { id: "basic", label: "Basic Information", hint: "Identity & photo", icon: UserRound },
  { id: "contact", label: "Contact Details", hint: "Phone & address", icon: MapPin },
  { id: "emergency", label: "Emergency Contact", hint: "Next of kin", icon: Phone },
  { id: "visit", label: "Hospital Visit", hint: "OPD / IPD & doctor", icon: Stethoscope },
  { id: "medical", label: "Medical Info", hint: "Allergies & history", icon: HeartPulse },
  { id: "insurance", label: "Insurance", hint: "Policy & TPA", icon: ShieldPlus },
  { id: "guardian", label: "Guardian", hint: "Minor / guardian info", icon: UsersRound },
  { id: "documents", label: "Documents", hint: "Reports & ID proofs", icon: Files },
  { id: "payment", label: "Fees & Payment", hint: "Billing & receipt", icon: CreditCard },
  { id: "additional", label: "Additional Info", hint: "Status & consents", icon: ClipboardCheck },
  { id: "login", label: "Login Credentials", hint: "Patient account", icon: KeyRound },
  { id: "barcode", label: "Barcode", hint: "Patient ID & print", icon: ScanLine },
];

const EDIT_SECTIONS = SECTIONS.filter(({ id }) => id !== "login" && id !== "barcode");

const ALLOWED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const MAX_DOC_SIZE = 10 * 1024 * 1024;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_FIELDS = new Set([
  "mobileNumber",
  "alternateMobileNumber",
  "whatsappNumber",
  "emergencyMobileNumber",
  "emergencyAlternateNumber",
  "guardianMobileNumber",
]);

const REQUIRED_FIELDS = {
  basic: ["patientType", "firstName", "lastName", "gender"],
  contact: ["mobileNumber", "fullAddress"],
  emergency: ["emergencyContactPerson", "emergencyRelationship", "emergencyMobileNumber"],
  visit: ["visitType", "department", "doctorName", "chiefComplaint"],
  login: ["loginUsername"],
};

const MEDICAL_TOGGLES = [
  ["diabetes", "Diabetes"],
  ["bloodPressure", "Blood Pressure"],
  ["heartDisease", "Heart Disease"],
  ["asthma", "Asthma"],
];

const localDateTimeValue = (date = new Date()) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

const dateInputValue = (value) => String(value || "").slice(0, 10);

const dateTimeInputValue = (value) => {
  const raw = String(value || "");
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(raw)) {
    return raw.replace(" ", "T").slice(0, 16);
  }
  const parsed = new Date(raw);
  return raw && !Number.isNaN(parsed.getTime()) ? localDateTimeValue(parsed) : "";
};

const createInitialForm = () => ({
  patientType: "New Patient",
  registrationDateTime: localDateTimeValue(),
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
  floorId: "",
  roomId: "",
  bedId: "",
  department: "",
  doctorName: "",
  appointmentDate: "",
  appointmentTime: "",
  visitDateTime: localDateTimeValue(),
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
  loginUsername: "",
  loginAccountStatus: "active",
  registrationNotes: "",
  consentForTreatment: false,
  privacyConsent: false,
});

const EMPTY_DOCUMENTS = {
  aadhaarCard: null,
  previousMedicalReports: [],
  previousPrescription: null,
  referralLetter: null,
  otherDocuments: [],
};

const calculateAge = (dateOfBirth) => {
  if (!dateOfBirth) return "";
  const birthDate = new Date(`${dateOfBirth}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) return "";
  const now = new Date();
  let age = now.getFullYear() - birthDate.getFullYear();
  if (
    now.getMonth() < birthDate.getMonth()
    || (now.getMonth() === birthDate.getMonth() && now.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }
  return age >= 0 ? String(age) : "";
};

const getInitials = (firstName, lastName) =>
  [firstName, lastName]
    .filter(Boolean)
    .map((part) => String(part).trim()[0]?.toUpperCase())
    .join("")
    .slice(0, 2);

const formatFileSize = (bytes) => {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return "";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
};

const labelClass = "superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider";
const inputClass =
  "superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-[var(--color-text-secondary)]/70";
const errorInputClass = "border-rose-500 focus:border-rose-500 focus:ring-rose-100";

function Field({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder,
  required = false,
  readOnly = false,
  min,
  step,
  maxLength,
  inputMode,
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
        aria-readonly={readOnly || undefined}
        min={min}
        step={step}
        maxLength={maxLength}
        inputMode={inputMode}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${name}-error` : hint ? `${name}-hint` : undefined}
        className={`${inputClass} ${
          readOnly ? "superadmin-profile-input-readonly cursor-not-allowed font-semibold" : ""
        } ${error ? errorInputClass : ""}`}
      />
      {error ? (
        <span
          id={`${name}-error`}
          role="alert"
          className="mt-1 block text-[11px] font-medium normal-case tracking-normal text-rose-600"
        >
          {error}
        </span>
      ) : hint ? (
        <span
          id={`${name}-hint`}
          className="superadmin-text-muted mt-1 block text-[11px] font-normal normal-case tracking-normal"
        >
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function SelectField({
  label,
  name,
  value,
  onChange,
  options,
  required = false,
  error,
  className = "",
}) {
  return (
    <label className={`${labelClass} ${className}`}>
      <span>
        {label}
        {required && <span className="ml-1 text-rose-600">*</span>}
      </span>
      <span className="relative block">
        <select
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${name}-error` : undefined}
          className={`${inputClass} cursor-pointer appearance-none pr-9 ${error ? errorInputClass : ""}`}
        >
          <option value="">Select {label.toLowerCase()}</option>
          {options.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
        <ChevronDown
          size={15}
          aria-hidden="true"
          className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 mt-0.5 -translate-y-1/2"
        />
      </span>
      {error && (
        <span
          id={`${name}-error`}
          role="alert"
          className="mt-1 block text-[11px] font-medium normal-case tracking-normal text-rose-600"
        >
          {error}
        </span>
      )}
    </label>
  );
}

function TextArea({ label, name, value, onChange, required = false, rows = 3, placeholder, error, className = "" }) {
  return (
    <label className={`${labelClass} ${className}`}>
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
        aria-describedby={error ? `${name}-error` : undefined}
        placeholder={placeholder || `Enter ${label.toLowerCase()}`}
        className={`${inputClass} resize-y ${error ? errorInputClass : ""}`}
      />
      {error && (
        <span
          id={`${name}-error`}
          role="alert"
          className="mt-1 block text-[11px] font-medium normal-case tracking-normal text-rose-600"
        >
          {error}
        </span>
      )}
    </label>
  );
}

function DropzoneField({
  label,
  file,
  onChange,
  onRemove,
  accept,
  multiple = false,
  hint,
  className = "",
}) {
  const fileList = multiple ? (Array.isArray(file) ? file : []) : file ? [file] : [];
  const labelText = multiple
    ? fileList.length
      ? `${fileList.length} file${fileList.length > 1 ? "s" : ""} selected`
      : "Choose files"
    : fileList[0]?.name || "Choose file";
  const subText = !multiple && fileList[0]?.size
    ? formatFileSize(fileList[0].size)
    : hint || "PDF, JPG, or PNG (max 10 MB)";

  return (
    <div className={`space-y-1.5 ${className}`}>
      <span className={labelClass}>{label}</span>
      <div className="relative">
        <label className="superadmin-shop-dropzone relative flex min-h-[104px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-3 py-4 text-center transition">
          <input
            type="file"
            accept={accept}
            multiple={multiple}
            aria-label={`Upload ${label}`}
            onChange={onChange}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          <UploadCloud size={22} aria-hidden="true" />
          <span className="mt-1.5 max-w-full truncate text-xs font-extrabold">{labelText}</span>
          <span className="superadmin-text-muted mt-0.5 text-[11px] font-medium">{subText}</span>
        </label>
        {!multiple && fileList[0] && onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${label}`}
            className="absolute right-2 top-2 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white/90 text-rose-600 shadow-sm ring-1 ring-rose-200 transition hover:bg-rose-600 hover:text-white"
          >
            <X size={13} aria-hidden="true" />
          </button>
        )}
      </div>
      {multiple && fileList.length > 0 && onRemove && (
        <ul className="space-y-1.5 pt-1">
          {fileList.map((item, index) => (
            <li
              key={`${item.name}-${index}`}
              className="superadmin-shop-info-card flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
            >
              <span className="superadmin-heading min-w-0 truncate font-semibold">{item.name}</span>
              <span className="flex shrink-0 items-center gap-2">
                {item.size ? (
                  <span className="superadmin-text-muted text-[11px]">{formatFileSize(item.size)}</span>
                ) : null}
                <button
                  type="button"
                  onClick={() => onRemove(index)}
                  aria-label={`Remove ${item.name}`}
                  className="cursor-pointer font-bold text-rose-600 hover:underline"
                >
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ExistingFileLink({ label, url }) {
  if (!url) return null;
  return (
    <p className="superadmin-text-muted mt-1 text-[11px]">
      Current {label}:{" "}
      <a href={resolveMediaUrl(url)} target="_blank" rel="noreferrer" className="font-bold text-[var(--color-primary-dark)] underline">
        Open file
      </a>
    </p>
  );
}

const getSectionForError = (field) => {
  if (field.startsWith("guardian")) return "guardian";
  if (["email", "mobileNumber", "alternateMobileNumber", "whatsappNumber", "fullAddress"].includes(field)) return "contact";
  if (field === "emergencyMobileNumber" || field === "emergencyAlternateNumber") return "emergency";
  if (field === "aadhaarNumber") return "basic";
  for (const [sectionId, fields] of Object.entries(REQUIRED_FIELDS)) {
    if (fields.includes(field)) return sectionId;
  }
  return "basic";
};

export default function AddPatient() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = Boolean(id);
  const cardTopRef = useRef(null);
  const photoInputRef = useRef(null);

  const [activeSection, setActiveSection] = useState("basic");
  const [showInitialPassword, setShowInitialPassword] = useState(false);
  const [completedSections, setCompletedSections] = useState(() => new Set());
  const [form, setForm] = useState(createInitialForm);
  const [patientPhoto, setPatientPhoto] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");
  const [insuranceCard, setInsuranceCard] = useState(null);
  const [guardianIdProof, setGuardianIdProof] = useState(null);
  const [documents, setDocuments] = useState(EMPTY_DOCUMENTS);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [bedFloors, setBedFloors] = useState([]);
  const [bedRooms, setBedRooms] = useState([]);
  const [availableBeds, setAvailableBeds] = useState([]);
  const [bedOptionsLoading, setBedOptionsLoading] = useState(false);
  const [savedPatient, setSavedPatient] = useState(null);
  const [successDialogOpen, setSuccessDialogOpen] = useState(false);
  const [successTab, setSuccessTab] = useState("barcode");
  const [recordState, setRecordState] = useState({ id: null, error: "" });
  const [existingFiles, setExistingFiles] = useState({
    patientPhotoUrl: "",
    insuranceCardUrl: "",
    guardianIdProofUrl: "",
    patientDocuments: {},
  });
  const sectionList = isEditing ? EDIT_SECTIONS : SECTIONS;
  const submissionSections = sectionList.filter(({ id: sectionId }) => sectionId !== "barcode");
  const generatedLoginUsername = [form.firstName, form.lastName].filter(Boolean).join(" ").trim();
  const resolvedLoginUsername = form.loginUsername.trim() || generatedLoginUsername;

  useEffect(() => {
    if (isEditing || form.visitType !== "IPD (Inpatient)") {
      return undefined;
    }
    const controller = new AbortController();
    api.get("/room-beds/floors", { signal: controller.signal })
      .then(({ data }) => setBedFloors((data.data || []).filter((floor) => floor.status === "active")))
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Could not load inpatient floors:", error);
        toast.error(error.response?.data?.message || "Could not load available inpatient floors.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setBedOptionsLoading(false);
      });
    return () => controller.abort();
  }, [form.visitType, isEditing]);

  useEffect(() => {
    if (!form.floorId || isEditing || form.visitType !== "IPD (Inpatient)") {
      return undefined;
    }
    const controller = new AbortController();
    api.get("/room-beds/rooms", { params: { floorId: form.floorId }, signal: controller.signal })
      .then(({ data }) => setBedRooms((data.data || []).filter((room) => room.status === "active")))
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Could not load inpatient rooms:", error);
        toast.error(error.response?.data?.message || "Could not load rooms on the selected floor.");
      });
    return () => controller.abort();
  }, [form.floorId, form.visitType, isEditing]);

  useEffect(() => {
    if (!form.floorId || !form.roomId || isEditing || form.visitType !== "IPD (Inpatient)") {
      return undefined;
    }
    const controller = new AbortController();
    api.get("/room-beds/beds", {
      params: { floorId: form.floorId, roomId: form.roomId, status: "available" },
      signal: controller.signal,
    })
      .then(({ data }) => setAvailableBeds(data.data || []))
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Could not load inpatient beds:", error);
        toast.error(error.response?.data?.message || "Could not load available beds.");
      });
    return () => controller.abort();
  }, [form.floorId, form.roomId, form.visitType, isEditing]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl.startsWith("blob:")) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  useEffect(() => {
    if (!id) return undefined;
    const controller = new AbortController();
    api.get(`/admin/patients/${id}`, { signal: controller.signal })
      .then(({ data }) => {
        const patient = data?.patient;
        if (!patient) throw new Error("Patient record was not returned.");
        const initialForm = createInitialForm();
        const patientForm = Object.fromEntries(
          Object.keys(initialForm).map((fieldName) => [fieldName, patient[fieldName] ?? initialForm[fieldName]]),
        );
        setForm({
          ...patientForm,
          dateOfBirth: dateInputValue(patient.dateOfBirth),
          policyStartDate: dateInputValue(patient.policyStartDate),
          policyExpiryDate: dateInputValue(patient.policyExpiryDate),
          registrationDateTime: dateTimeInputValue(patient.registrationDateTime) || initialForm.registrationDateTime,
          visitDateTime: dateTimeInputValue(patient.visitDateTime) || initialForm.visitDateTime,
        });
        const patientDocuments = patient.patientDocuments || {};
        setExistingFiles({
          patientPhotoUrl: patient.patientPhotoUrl || patientDocuments.patientPhoto || "",
          insuranceCardUrl: patient.insuranceCardUrl || patientDocuments.insuranceCard || "",
          guardianIdProofUrl: patient.guardianIdProofUrl || "",
          patientDocuments,
        });
        setPhotoPreviewUrl(resolveMediaUrl(patient.patientPhotoUrl || patientDocuments.patientPhoto));
        setRecordState({ id, error: "" });
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load patient for editing:", requestError);
        setRecordState({
          id,
          error: requestError.response?.data?.message || requestError.message || "Could not load patient for editing.",
        });
      });
    return () => controller.abort();
  }, [id]);

  const activeIndex = sectionList.findIndex((section) => section.id === activeSection);
  const currentSection = sectionList[activeIndex] || sectionList[0];
  const SectionIcon = currentSection.icon;
  const progressPercent = Math.round(((activeIndex + 1) / sectionList.length) * 100);

  const age = useMemo(() => calculateAge(form.dateOfBirth), [form.dateOfBirth]);
  const registrationFee = Number(form.registrationFee || 0);
  const consultationFee = Number(form.consultationFee || 0);
  const taxAmount = Number(form.taxAmount || 0);
  const discount = Number(form.discount || 0);
  const totalAmount = Math.max(0, registrationFee + consultationFee + taxAmount - discount);

  const isMinor = age !== "" && Number(age) < 18;
  const requiresGuardian = isMinor || form.guardianRequired === "Yes";
  const initials = getInitials(form.firstName, form.lastName);

  const scrollToTop = () => {
    cardTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const goToSection = (sectionId) => {
    if (sectionId === "barcode" && !savedPatient) return;
    if (savedPatient && sectionId !== "barcode") return;
    setActiveSection(sectionId);
    scrollToTop();
  };

  const handleChange = (event) => {
    const { name, type, checked } = event.target;
    let nextValue = type === "checkbox" ? checked : event.target.value;
    if (typeof nextValue === "string" && (name === "aadhaarNumber" || PHONE_FIELDS.has(name))) {
      nextValue = nextValue.replace(/\D/g, "").slice(0, name === "aadhaarNumber" ? 12 : 10);
    }
    if (name === "floorId") {
      setBedRooms([]);
      setAvailableBeds([]);
    } else if (name === "roomId" || (name === "visitType" && nextValue !== "IPD (Inpatient)")) {
      setAvailableBeds([]);
      if (name === "visitType") setBedRooms([]);
    }
    if (name === "visitType") setBedOptionsLoading(!isEditing && nextValue === "IPD (Inpatient)");
    setForm((current) => ({
      ...current,
      [name]: nextValue,
      ...(name === "floorId" ? { roomId: "", bedId: "" } : {}),
      ...(name === "roomId" ? { bedId: "" } : {}),
      ...(name === "visitType" && nextValue !== "IPD (Inpatient)"
        ? { floorId: "", roomId: "", bedId: "" }
        : {}),
    }));
    if (errors[name]) {
      setErrors((current) => {
        const next = { ...current };
        delete next[name];
        return next;
      });
    }
  };

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
      toast.error("Please select a JPG, PNG, GIF, or WEBP image.");
      return;
    }
    if (file.size > MAX_PHOTO_SIZE) {
      toast.error("Patient photo must be 5 MB or smaller.");
      return;
    }
    setPatientPhoto(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
  };

  const removePhoto = () => {
    setPatientPhoto(null);
    setPhotoPreviewUrl("");
    setExistingFiles((current) => ({ ...current, patientPhotoUrl: "" }));
    if (photoInputRef.current) photoInputRef.current.value = "";
  };

  const handleSingleFile = (setter) => (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_DOC_SIZE) {
      toast.error("File must be 10 MB or smaller.");
      return;
    }
    setter(file);
  };

  const handleDocumentFile = (field, multiple = false) => (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    if (files.some((file) => file.size > MAX_DOC_SIZE)) {
      toast.error("Each document must be 10 MB or smaller.");
      return;
    }
    setDocuments((current) => ({
      ...current,
      [field]: multiple ? [...(current[field] || []), ...files] : files[0],
    }));
  };

  const removeDocumentFile = (field, index) => {
    setDocuments((current) => ({
      ...current,
      [field]: Array.isArray(current[field])
        ? current[field].filter((_, fileIndex) => fileIndex !== index)
        : null,
    }));
  };

  const computeErrors = (sectionIds) => {
    const nextErrors = {};
    const isTenDigitMobile = (value) => /^\d{10}$/.test(String(value || "").trim());
    const checkSet = new Set(sectionIds);

    for (const [sectionId, fields] of Object.entries(REQUIRED_FIELDS)) {
      if (!checkSet.has(sectionId)) continue;
      for (const field of fields) {
        const value = field === "loginUsername" ? resolvedLoginUsername : form[field];
        if (!String(value || "").trim()) {
          nextErrors[field] = "This field is required.";
        }
      }
    }
    if (checkSet.has("basic") && form.aadhaarNumber && !/^\d{12}$/.test(form.aadhaarNumber)) {
      nextErrors.aadhaarNumber = "Aadhaar number must be exactly 12 digits.";
    }
    if (checkSet.has("contact")) {
      if (form.mobileNumber && !isTenDigitMobile(form.mobileNumber)) {
        nextErrors.mobileNumber = "Mobile number must be exactly 10 digits.";
      }
      for (const field of ["alternateMobileNumber", "whatsappNumber"]) {
        if (form[field] && !isTenDigitMobile(form[field])) {
          nextErrors[field] = "Number must be exactly 10 digits.";
        }
      }
      if (!isEditing && !form.email.trim()) {
        nextErrors.email = "This field is required.";
      }
      if (form.email && !EMAIL_REGEX.test(form.email.trim())) {
        nextErrors.email = "Enter a valid email address.";
      }
    }
    if (checkSet.has("emergency")) {
      if (form.emergencyMobileNumber && !isTenDigitMobile(form.emergencyMobileNumber)) {
        nextErrors.emergencyMobileNumber = "Emergency mobile number must be exactly 10 digits.";
      }
      if (form.emergencyAlternateNumber && !isTenDigitMobile(form.emergencyAlternateNumber)) {
        nextErrors.emergencyAlternateNumber = "Number must be exactly 10 digits.";
      }
    }
    if (checkSet.has("guardian")) {
      if (form.guardianEmail && !EMAIL_REGEX.test(form.guardianEmail.trim())) {
        nextErrors.guardianEmail = "Enter a valid email address.";
      }
      if (requiresGuardian) {
        for (const field of ["guardianName", "guardianRelationship", "guardianMobileNumber"]) {
          if (!String(form[field] || "").trim()) {
            nextErrors[field] = "This field is required for a guardian.";
          }
        }
        if (form.guardianMobileNumber && !isTenDigitMobile(form.guardianMobileNumber)) {
          nextErrors.guardianMobileNumber = "Guardian mobile number must be exactly 10 digits.";
        }
      } else if (form.guardianMobileNumber && !isTenDigitMobile(form.guardianMobileNumber)) {
        nextErrors.guardianMobileNumber = "Guardian mobile number must be exactly 10 digits.";
      }
    }

    const firstInvalidSection = sectionList.find((section) =>
      Object.keys(nextErrors).some((field) => getSectionForError(field) === section.id),
    );
    return { nextErrors, firstInvalidSection };
  };

  const sectionHasErrors = (sectionId) =>
    Object.keys(errors).some((field) => getSectionForError(field) === sectionId);

  const sectionHasRequired = (sectionId) =>
    Boolean(REQUIRED_FIELDS[sectionId]?.length) || (sectionId === "guardian" && requiresGuardian);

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

  const resetForm = () => {
    setForm(createInitialForm());
    setPatientPhoto(null);
    setPhotoPreviewUrl("");
    setInsuranceCard(null);
    setGuardianIdProof(null);
    setDocuments(EMPTY_DOCUMENTS);
    setErrors({});
    setCompletedSections(new Set());
    setActiveSection("basic");
    setSavedPatient(null);
    setSuccessDialogOpen(false);
    setSuccessTab("barcode");
    setShowInitialPassword(false);
  };

  useEffect(() => {
    if (!successDialogOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setSuccessDialogOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [successDialogOpen]);

  const submit = async (event) => {
    event.preventDefault();
    if (savedPatient) return;
    const { nextErrors, firstInvalidSection } = computeErrors(
      submissionSections.map(({ id: sectionId }) => sectionId),
    );
    if (firstInvalidSection) {
      setErrors(nextErrors);
      setActiveSection(firstInvalidSection.id);
      toast.error("Complete the required patient and visit details.");
      scrollToTop();
      return;
    }
    if (!isEditing && form.visitType === "IPD (Inpatient)" && (!form.floorId || !form.roomId || !form.bedId)) {
      setActiveSection("visit");
      toast.error("Choose an available floor, room, and bed for this inpatient admission.");
      scrollToTop();
      return;
    }

    setSaving(true);
    try {
      const [
        uploadedPatientPhotoUrl,
        uploadedInsuranceCardUrl,
        uploadedGuardianIdProofUrl,
        uploadedAadhaarCardUrl,
        uploadedPreviousPrescriptionUrl,
        uploadedReferralLetterUrl,
        previousReportUrls,
        otherDocumentUrls,
      ] = await Promise.all([
        patientPhoto ? uploadOne(patientPhoto, "/uploads/image", "image") : null,
        insuranceCard ? uploadOne(insuranceCard) : null,
        guardianIdProof ? uploadOne(guardianIdProof) : null,
        documents.aadhaarCard ? uploadOne(documents.aadhaarCard) : null,
        documents.previousPrescription ? uploadOne(documents.previousPrescription) : null,
        documents.referralLetter ? uploadOne(documents.referralLetter) : null,
        uploadMany(documents.previousMedicalReports),
        uploadMany(documents.otherDocuments),
      ]);

      const currentDocuments = existingFiles.patientDocuments || {};
      const patientPhotoUrl = uploadedPatientPhotoUrl || existingFiles.patientPhotoUrl || null;
      const insuranceCardUrl = uploadedInsuranceCardUrl || existingFiles.insuranceCardUrl || null;
      const guardianIdProofUrl = uploadedGuardianIdProofUrl || existingFiles.guardianIdProofUrl || null;
      const patientForm = { ...form };
      delete patientForm.loginUsername;
      delete patientForm.loginAccountStatus;
      const payload = {
        ...patientForm,
        ...(!isEditing ? {
          loginUsername: resolvedLoginUsername,
          loginAccountStatus: form.loginAccountStatus,
          createLoginAccount: true,
        } : {}),
        ...(!isEditing && form.visitType === "IPD (Inpatient)" ? {
          bedAllocation: { floorId: form.floorId, roomId: form.roomId, bedId: form.bedId },
        } : {}),
        age: age === "" ? null : Number(age),
        totalAmount: String(totalAmount),
        patientPhotoUrl,
        insuranceCardUrl,
        guardianIdProofUrl,
        patientDocuments: {
          ...currentDocuments,
          patientPhoto: patientPhotoUrl,
          aadhaarCard: uploadedAadhaarCardUrl || currentDocuments.aadhaarCard || null,
          previousMedicalReports: [
            ...(Array.isArray(currentDocuments.previousMedicalReports) ? currentDocuments.previousMedicalReports : []),
            ...previousReportUrls,
          ],
          previousPrescription: uploadedPreviousPrescriptionUrl || currentDocuments.previousPrescription || null,
          insuranceCard: insuranceCardUrl,
          referralLetter: uploadedReferralLetterUrl || currentDocuments.referralLetter || null,
          otherDocuments: [
            ...(Array.isArray(currentDocuments.otherDocuments) ? currentDocuments.otherDocuments : []),
            ...otherDocumentUrls,
          ],
        },
      };
      const { data } = isEditing
        ? await api.put(`/admin/patients/${id}`, payload)
        : await api.post("/admin/patients", payload);
      if (isEditing) {
        toast.success(data.message || "Patient updated successfully.");
        navigate(`/admin/patients/${id}`);
        return;
      }
      setSavedPatient(data.patient);
      setCompletedSections(new Set(submissionSections.map(({ id: sectionId }) => sectionId)));
      setActiveSection("barcode");
      setSuccessTab("barcode");
      setSuccessDialogOpen(true);
      toast.success(data.message || "Patient registered successfully.");
    } catch (error) {
      console.error(isEditing ? "Could not update patient:" : "Could not register patient:", error);
      toast.error(
        error.response?.data?.message
        || (isEditing ? "Could not update patient. Please try again." : "Could not register patient. Please try again."),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleNext = (event) => {
    event.preventDefault();
    if (activeIndex < submissionSections.length - 1) {
      const { nextErrors } = computeErrors([activeSection]);
      if (Object.keys(nextErrors).length > 0) {
        setErrors((current) => ({ ...current, ...nextErrors }));
        toast.error("Please fix the highlighted fields before continuing.");
        return;
      }
      setCompletedSections((current) => new Set(current).add(activeSection));
      goToSection(submissionSections[activeIndex + 1].id);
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

  const select = (label, name, options, required = false, className = "") => (
    <SelectField
      key={name}
      label={label}
      name={name}
      value={form[name]}
      onChange={handleChange}
      options={options}
      required={required}
      error={errors[name]}
      className={className}
    />
  );

  if (isEditing && recordState.id !== id) {
    return (
      <main className="flex min-h-64 items-center justify-center">
        <p role="status" className="superadmin-text-muted inline-flex items-center gap-2 text-sm font-semibold">
          <LoaderCircle size={18} className="animate-spin" /> Loading patient for editing...
        </p>
      </main>
    );
  }

  if (isEditing && recordState.error) {
    return (
      <main className="space-y-4 pb-6">
        <p role="alert" className="superadmin-profile-error-text rounded-2xl border p-5 text-sm font-semibold">
          {recordState.error}
        </p>
        <button
          type="button"
          onClick={() => navigate("/admin/patients")}
          className="superadmin-dashboard-accent-button inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Back to patients
        </button>
      </main>
    );
  }

  return (
    <main ref={cardTopRef} className="space-y-5 pb-6">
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
              {isEditing ? <Pencil size={22} aria-hidden="true" /> : <UserPlus size={22} aria-hidden="true" />}
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Admin · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                {isEditing ? "Edit Patient" : "Register Patient"}
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                {isEditing
                  ? "Update patient contact, visit, medical, insurance, and billing details."
                  : "Create a secure patient record and capture contact, visit, medical, insurance, and billing details."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur">
              <span aria-hidden="true" className="superadmin-dashboard-accent-bg h-2 w-2 rounded-full" />
              Step {activeIndex + 1} of {sectionList.length}
            </span>
            <button
              type="button"
              onClick={() => navigate("/admin/patients")}
              className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition"
            >
              <ArrowLeft size={16} aria-hidden="true" /> All Patients
            </button>
          </div>
        </div>
      </section>

      {/* Mobile / Tablet Horizontal Stepper */}
      <div className="superadmin-dashboard-section hide-scrollbar overflow-x-auto rounded-2xl border p-2 lg:hidden">
        <div role="tablist" aria-label="Patient registration steps" className="flex min-w-max items-center gap-1.5">
          {sectionList.map(({ id, label, icon: Icon }, index) => {
            const isActive = activeSection === id;
            const hasErr = sectionHasErrors(id);
            const isDone = completedSections.has(id) && !isActive && !hasErr;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => goToSection(id)}
                className={`inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition ${
                  isActive
                    ? "superadmin-shop-view-active"
                    : hasErr
                      ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                      : isDone
                        ? "bg-[var(--color-light-teal)] text-[var(--color-primary-dark)]"
                        : "superadmin-text-muted hover:bg-[var(--color-background)]"
                }`}
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-white/20 text-[10px] font-black">
                  {isDone ? <Check size={12} aria-hidden="true" /> : index + 1}
                </span>
                <Icon size={14} className="hidden sm:block" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <form noValidate onSubmit={handleNext} className="grid items-start gap-5 lg:grid-cols-[276px_minmax(0,1fr)]">
        {/* Desktop Left Step Rail */}
        <aside className="superadmin-dashboard-section hidden rounded-2xl border p-3 lg:sticky lg:top-24 lg:block">
          <div className="px-2 pb-3 pt-1">
            <div className="flex items-center justify-between gap-2">
              <p className="superadmin-profile-rail-kicker text-[10px] font-black uppercase tracking-[0.18em]">
                Registration Steps
              </p>
              <span className="superadmin-text-muted text-[11px] font-bold tabular-nums">
                {progressPercent}%
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--color-background)]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-accent)] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div role="tablist" aria-label="Patient registration sections" className="space-y-1">
            {sectionList.map(({ id, label, hint, icon: Icon }, index) => {
              const isActive = activeSection === id;
              const hasErr = sectionHasErrors(id);
              const isDone = completedSections.has(id) && !isActive && !hasErr;
              const hasReq = sectionHasRequired(id);

              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`patient-tab-${id}`}
                  aria-selected={isActive}
                  aria-controls={`patient-panel-${id}`}
                  onClick={() => goToSection(id)}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition ${
                    isActive
                      ? "superadmin-profile-tab-active"
                      : hasErr
                        ? "bg-rose-50/70 text-rose-700 ring-1 ring-rose-200/80 hover:bg-rose-50"
                        : "superadmin-profile-tab-idle"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                      isActive
                        ? "superadmin-profile-tab-icon-active shadow-sm"
                        : hasErr
                          ? "bg-rose-100 text-rose-600"
                          : isDone
                            ? "bg-[var(--color-light-teal)] text-[var(--color-primary-dark)]"
                            : "superadmin-profile-tab-icon-idle"
                    }`}
                  >
                    {isDone ? (
                      <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                    ) : (
                      <Icon size={16} aria-hidden="true" />
                    )}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[13px] font-bold leading-tight">
                      <span className="truncate">{label}</span>
                      {hasReq && (
                        <span className="text-[11px] font-black text-rose-500" title="Has required fields">*</span>
                      )}
                    </span>
                    <span
                      className={`mt-0.5 block truncate text-[11px] font-medium ${
                        hasErr ? "text-rose-600" : "superadmin-text-muted"
                      }`}
                    >
                      {hasErr ? "Action needed" : `${index + 1}. ${hint}`}
                    </span>
                  </span>

                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="superadmin-profile-tab-dot h-2 w-2 shrink-0 rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Form Card */}
        <section
          id={`patient-panel-${activeSection}`}
          role="tabpanel"
          aria-labelledby={`patient-tab-${activeSection}`}
          className="superadmin-dashboard-section flex flex-col overflow-hidden rounded-2xl border"
        >
          {/* Card Header */}
          <header className="superadmin-divider flex flex-wrap items-center justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <SectionIcon size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                  {currentSection.label}
                </h3>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  {currentSection.hint} · Step {activeIndex + 1} of {sectionList.length}
                </p>
              </div>
            </div>
            {activeSection === "basic" ? (
              <span className="superadmin-dashboard-badge-accent rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-wider">
                Auto-ID Enabled
              </span>
            ) : (
              <span className="superadmin-table-pill rounded-full border px-3 py-1 text-[11px] font-bold tabular-nums">
                {activeIndex + 1} / {sectionList.length}
              </span>
            )}
          </header>

          {/* Form Body */}
          <div className="p-5 sm:p-6">
            {activeSection === "basic" && (
              <div className="space-y-5">
                {/* Patient Photo Upload Card */}
                <div className="superadmin-shop-info-card flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                    <div className="relative shrink-0">
                      <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl shadow-md ring-2 ring-[var(--color-primary)]/25">
                        {photoPreviewUrl ? (
                          <img
                            src={photoPreviewUrl}
                            alt="Patient preview"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="superadmin-metric-forest flex h-full w-full items-center justify-center text-2xl font-black tracking-wide">
                            {initials || <UserRound size={34} aria-hidden="true" />}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        title={photoPreviewUrl ? "Change patient photo" : "Upload patient photo"}
                        aria-label={photoPreviewUrl ? "Change patient photo" : "Upload patient photo"}
                        className="absolute -bottom-1.5 -right-1.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[var(--color-border)] bg-white text-[var(--color-primary-dark)] shadow-md transition hover:scale-105 hover:bg-[var(--color-light-teal)]"
                      >
                        <Camera size={15} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="superadmin-heading text-sm font-extrabold">Patient Photo</h4>
                        <span className="superadmin-table-pill rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                          Optional
                        </span>
                      </div>
                      <p className="superadmin-text-muted mt-1 max-w-md text-xs leading-5">
                        Upload a clear portrait photo for patient identification in the directory and record page. JPG, PNG, GIF, or WEBP up to 5 MB.
                      </p>
                      {patientPhoto && (
                        <p className="mt-1.5 inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-[var(--color-primary)]/25 bg-[var(--color-light-teal)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-primary-dark)]">
                          <span className="truncate">{patientPhoto.name}</span>
                          <span className="shrink-0 opacity-75">· {formatFileSize(patientPhoto.size)}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      onChange={handlePhotoChange}
                      aria-label="Upload patient photo"
                      className="sr-only"
                    />
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="superadmin-profile-primary-btn inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition"
                    >
                      <UploadCloud size={15} aria-hidden="true" />
                      {photoPreviewUrl ? "Change Photo" : "Upload Photo"}
                    </button>
                    {patientPhoto && (
                      <button
                        type="button"
                        onClick={removePhoto}
                        className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition"
                      >
                        <Trash2 size={14} aria-hidden="true" /> Remove
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <Field
                    label="Patient ID"
                    name="patientId"
                    value="Auto-generated on save"
                    readOnly
                  />
                  <Field
                    label="Registration Date & Time"
                    name="registrationDateTime"
                    type="datetime-local"
                    value={form.registrationDateTime}
                    readOnly
                  />
                  {select("Patient Type", "patientType", ["New Patient", "Existing Patient"], true)}
                  {field("First Name", "firstName", { required: true })}
                  {field("Middle Name", "middleName")}
                  {field("Last Name", "lastName", { required: true })}
                  {select("Gender", "gender", ["Male", "Female", "Other"], true)}
                  {field("Date of Birth", "dateOfBirth", { type: "date" })}
                  <Field
                    label="Age (Auto)"
                    name="age"
                    value={age ? `${age} years` : ""}
                    readOnly
                    placeholder="Calculated from DOB"
                  />
                  {select("Blood Group", "bloodGroup", ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"])}
                  {select("Marital Status", "maritalStatus", ["Single", "Married", "Divorced", "Widowed"])}
                  {field("Nationality", "nationality")}
                  {field("Occupation", "occupation")}
                  {field("Aadhaar Number", "aadhaarNumber", {
                    inputMode: "numeric",
                    maxLength: 12,
                    placeholder: "Optional 12-digit number",
                  })}
                </div>
              </div>
            )}

            {activeSection === "contact" && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {field("Mobile Number", "mobileNumber", { type: "tel", inputMode: "numeric", maxLength: 10, required: true })}
                {field("Alternative Mobile", "alternateMobileNumber", { type: "tel", inputMode: "numeric", maxLength: 10 })}
                {field("Email Address", "email", {
                  type: "email",
                  placeholder: "patient@example.com",
                  required: !isEditing,
                })}
                {field("WhatsApp Number", "whatsappNumber", { type: "tel", inputMode: "numeric", maxLength: 10 })}
                {field("Door Number", "doorNumber")}
                {field("Street Name", "streetName")}
                {field("Area / Locality", "areaLocality")}
                {field("City", "city")}
                {field("District", "district")}
                {field("State", "state")}
                {field("Country", "country")}
                {field("Pincode", "pincode", { inputMode: "numeric", maxLength: 10 })}
                <TextArea
                  label="Full Address"
                  name="fullAddress"
                  value={form.fullAddress}
                  onChange={handleChange}
                  required
                  error={errors.fullAddress}
                  rows={3}
                  placeholder="House/door number, street, area, city, state, pincode"
                  className="sm:col-span-2 xl:col-span-3"
                />
              </div>
            )}

            {activeSection === "emergency" && (
              <div className="grid gap-4 sm:grid-cols-2">
                {field("Contact Person Name", "emergencyContactPerson", { required: true })}
                {select("Relationship", "emergencyRelationship", RELATIONSHIPS, true)}
                {field("Emergency Mobile Number", "emergencyMobileNumber", { type: "tel", inputMode: "numeric", maxLength: 10, required: true })}
                {field("Alternative Contact Number", "emergencyAlternateNumber", { type: "tel", inputMode: "numeric", maxLength: 10 })}
                <TextArea
                  label="Emergency Contact Address"
                  name="emergencyContactAddress"
                  value={form.emergencyContactAddress}
                  onChange={handleChange}
                  rows={3}
                  className="sm:col-span-2"
                />
              </div>
            )}

            {activeSection === "visit" && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {select("Visit Type", "visitType", ["OPD (Outpatient)", "IPD (Inpatient)", "Emergency", "Follow-up"], true)}
                {form.visitType === "IPD (Inpatient)" && !isEditing && (
                  <>
                    <label className="block text-sm font-semibold text-slate-700">
                      Inpatient floor
                      <select required name="floorId" value={form.floorId} onChange={handleChange} disabled={bedOptionsLoading}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                        <option value="">{bedOptionsLoading ? "Loading floors..." : "Select floor"}</option>
                        {bedFloors.map((floor) => <option key={floor.id} value={floor.id}>{floor.floorName} · {floor.floorNumber}</option>)}
                      </select>
                    </label>
                    <label className="block text-sm font-semibold text-slate-700">
                      Inpatient room
                      <select required name="roomId" value={form.roomId} onChange={handleChange} disabled={!form.floorId}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 disabled:bg-slate-100">
                        <option value="">Select room</option>
                        {bedRooms.map((room) => <option key={room.id} value={room.id}>{room.roomNumber} · {room.roomName}</option>)}
                      </select>
                    </label>
                    <label className="block text-sm font-semibold text-slate-700">
                      Available bed
                      <select required name="bedId" value={form.bedId} onChange={handleChange} disabled={!form.roomId}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 disabled:bg-slate-100">
                        <option value="">Select available bed</option>
                        {availableBeds.map((bed) => <option key={bed.id} value={bed.id}>Bed {bed.bedNumber} · {bed.bedType} · {bed.dailyCharge}</option>)}
                      </select>
                      {form.roomId && availableBeds.length === 0 && <span className="mt-1 block text-xs font-medium text-rose-600">No available beds in this room.</span>}
                    </label>
                  </>
                )}
                {select("Department", "department", DEPARTMENTS, true)}
                {field("Doctor Name", "doctorName", { required: true })}
                {field("Appointment Date", "appointmentDate", { type: "date" })}
                {field("Appointment Time", "appointmentTime", { type: "time" })}
                <Field
                  label="Visit Date & Time (Auto)"
                  name="visitDateTime"
                  type="datetime-local"
                  value={form.visitDateTime}
                  readOnly
                />
                {select("Referral Type", "referralType", ["Walk-in", "Doctor Referral", "Hospital Referral", "Online Booking", "Other"])}
                {field("Referred By", "referredBy")}
                <TextArea
                  label="Chief Complaint / Reason for Visit"
                  name="chiefComplaint"
                  value={form.chiefComplaint}
                  onChange={handleChange}
                  required
                  error={errors.chiefComplaint}
                  rows={4}
                  className="sm:col-span-2 xl:col-span-3"
                />
              </div>
            )}

            {activeSection === "medical" && (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {MEDICAL_TOGGLES.map(([name, label]) => (
                      <div key={name} className="superadmin-shop-info-card rounded-2xl border p-3.5">
                        <p className="superadmin-profile-label text-[11px] font-bold uppercase tracking-wider">
                          {label}
                        </p>
                        <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--color-border)] bg-white p-1">
                          {["No", "Yes"].map((choice) => {
                            const selected = form[name] === choice;
                            return (
                              <button
                                key={choice}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setForm((current) => ({ ...current, [name]: choice }))}
                                className={`cursor-pointer rounded-lg py-1.5 text-xs font-extrabold transition ${
                                  selected
                                    ? choice === "Yes"
                                      ? "bg-amber-500 text-white shadow-sm"
                                      : "bg-[var(--color-primary)] text-white shadow-sm"
                                    : "superadmin-text-muted hover:bg-[var(--color-background)]"
                                }`}
                              >
                                {choice}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                  ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <TextArea label="Known Allergies" name="knownAllergies" value={form.knownAllergies} onChange={handleChange} />
                  <TextArea label="Existing Medical Conditions" name="existingMedicalConditions" value={form.existingMedicalConditions} onChange={handleChange} />
                  <TextArea label="Previous Surgeries" name="previousSurgeries" value={form.previousSurgeries} onChange={handleChange} />
                  <TextArea label="Current Medications" name="currentMedications" value={form.currentMedications} onChange={handleChange} />
                  <TextArea label="Previous Hospital Treatment" name="previousHospitalTreatment" value={form.previousHospitalTreatment} onChange={handleChange} />
                  <TextArea label="Family Medical History" name="familyMedicalHistory" value={form.familyMedicalHistory} onChange={handleChange} />
                  <TextArea
                    label="Additional Medical Notes"
                    name="additionalMedicalNotes"
                    value={form.additionalMedicalNotes}
                    onChange={handleChange}
                    rows={4}
                    className="sm:col-span-2"
                  />
                </div>
              </div>
            )}

            {activeSection === "insurance" && (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {select("Insurance Available", "insuranceAvailable", ["Yes", "No"])}
                  {form.insuranceAvailable === "No" && (
                    <div className="superadmin-shop-info-card flex items-center gap-3 rounded-2xl border p-4 text-xs sm:col-span-1 xl:col-span-2">
                      <ShieldPlus size={18} className="shrink-0 text-[var(--color-primary-dark)]" aria-hidden="true" />
                      <span className="superadmin-text-muted font-medium">
                        Select “Yes” if the patient has health insurance coverage to record policy details and upload the card.
                      </span>
                    </div>
                  )}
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
                      <DropzoneField
                        label="Insurance Card"
                        file={insuranceCard}
                        onChange={handleSingleFile(setInsuranceCard)}
                        onRemove={() => setInsuranceCard(null)}
                        accept=".pdf,image/*"
                        hint="PDF or image (max 10 MB)"
                        className="sm:col-span-2 xl:col-span-3"
                      />
                      <ExistingFileLink label="insurance card" url={existingFiles.insuranceCardUrl} />
                    </>
                  )}
                </div>
              </div>
            )}

            {activeSection === "guardian" && (
              <div className="space-y-5">
                {isMinor && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
                    Patient is under 18 years old ({age} yrs). Guardian details are required.
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <SelectField
                    label="Guardian Required"
                    name="guardianRequired"
                    value={form.guardianRequired}
                    onChange={handleChange}
                    options={["No", "Yes"]}
                  />
                  {!requiresGuardian && (
                    <div className="superadmin-shop-info-card flex items-center gap-3 rounded-2xl border p-4 text-xs sm:col-span-1 xl:col-span-2">
                      <UsersRound size={18} className="shrink-0 text-[var(--color-primary-dark)]" aria-hidden="true" />
                      <span className="superadmin-text-muted font-medium">
                        Guardian details are optional unless the patient is a minor or needs an authorized guardian.
                      </span>
                    </div>
                  )}
                  {requiresGuardian && (
                    <>
                      {field("Guardian Name", "guardianName", { required: true })}
                      {select("Relationship", "guardianRelationship", RELATIONSHIPS, true)}
                      {field("Guardian Mobile Number", "guardianMobileNumber", { type: "tel", inputMode: "numeric", maxLength: 10, required: true })}
                      {field("Guardian Email", "guardianEmail", { type: "email" })}
                      <TextArea
                        label="Guardian Address"
                        name="guardianAddress"
                        value={form.guardianAddress}
                        onChange={handleChange}
                        className="sm:col-span-2 xl:col-span-3"
                      />
                      <DropzoneField
                        label="Guardian ID Proof"
                        file={guardianIdProof}
                        onChange={handleSingleFile(setGuardianIdProof)}
                        onRemove={() => setGuardianIdProof(null)}
                        accept=".pdf,image/*"
                        hint="PDF or image (max 10 MB)"
                        className="sm:col-span-2 xl:col-span-3"
                      />
                      <ExistingFileLink label="guardian ID proof" url={existingFiles.guardianIdProofUrl} />
                    </>
                  )}
                </div>
              </div>
            )}

            {activeSection === "documents" && (
              <div className="space-y-4">
                <div className="superadmin-shop-accent-box flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-xs font-medium text-[var(--color-secondary)]">
                  <Files size={18} className="shrink-0 text-[var(--color-primary-dark)]" aria-hidden="true" />
                  <span>
                    Patient photo is uploaded in Basic Information. Insurance card and guardian ID proof are attached in their respective steps.
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <DropzoneField
                    label="Aadhaar Card"
                    file={documents.aadhaarCard}
                    onChange={handleDocumentFile("aadhaarCard")}
                    onRemove={() => setDocuments((current) => ({ ...current, aadhaarCard: null }))}
                    accept=".pdf,image/*"
                    hint="PDF or image (max 10 MB)"
                  />
                  <ExistingFileLink label="Aadhaar card" url={existingFiles.patientDocuments.aadhaarCard} />
                  <DropzoneField
                    label="Previous Prescription"
                    file={documents.previousPrescription}
                    onChange={handleDocumentFile("previousPrescription")}
                    onRemove={() => setDocuments((current) => ({ ...current, previousPrescription: null }))}
                    accept=".pdf,image/*"
                    hint="PDF or image (max 10 MB)"
                  />
                  <ExistingFileLink label="previous prescription" url={existingFiles.patientDocuments.previousPrescription} />
                  <DropzoneField
                    label="Referral Letter"
                    file={documents.referralLetter}
                    onChange={handleDocumentFile("referralLetter")}
                    onRemove={() => setDocuments((current) => ({ ...current, referralLetter: null }))}
                    accept=".pdf,image/*"
                    hint="PDF or image (max 10 MB)"
                  />
                  <ExistingFileLink label="referral letter" url={existingFiles.patientDocuments.referralLetter} />
                  <DropzoneField
                    label="Previous Medical Reports"
                    file={documents.previousMedicalReports}
                    onChange={handleDocumentFile("previousMedicalReports", true)}
                    onRemove={(index) => removeDocumentFile("previousMedicalReports", index)}
                    accept=".pdf,image/*"
                    multiple
                    hint="Upload one or more reports"
                    className="sm:col-span-2 xl:col-span-3"
                  />
                  {(Array.isArray(existingFiles.patientDocuments.previousMedicalReports)
                    ? existingFiles.patientDocuments.previousMedicalReports
                    : []).map((url, index) => (
                    <ExistingFileLink key={`report-${url}`} label={`previous medical report ${index + 1}`} url={url} />
                  ))}
                  <DropzoneField
                    label="Other Documents"
                    file={documents.otherDocuments}
                    onChange={handleDocumentFile("otherDocuments", true)}
                    onRemove={(index) => removeDocumentFile("otherDocuments", index)}
                    accept=".pdf,image/*"
                    multiple
                    hint="Upload one or more additional files"
                    className="sm:col-span-2 xl:col-span-3"
                  />
                  {(Array.isArray(existingFiles.patientDocuments.otherDocuments)
                    ? existingFiles.patientDocuments.otherDocuments
                    : []).map((url, index) => (
                    <ExistingFileLink key={`other-${url}`} label={`other document ${index + 1}`} url={url} />
                  ))}
                </div>
              </div>
            )}

            {activeSection === "payment" && (
              <div className="space-y-5">
                {/* Live Billing Summary Strip */}
                <div className="superadmin-shop-accent-box grid gap-3 rounded-2xl border p-4 sm:grid-cols-5">
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Reg. Fee</p>
                    <p className="superadmin-heading mt-1 text-base font-black tabular-nums">{formatCurrency(registrationFee)}</p>
                  </div>
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Consultation</p>
                    <p className="superadmin-heading mt-1 text-base font-black tabular-nums">{formatCurrency(consultationFee)}</p>
                  </div>
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Tax / GST</p>
                    <p className="mt-1 text-base font-black tabular-nums text-[#0F7A4F]">+ {formatCurrency(taxAmount)}</p>
                  </div>
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Discount</p>
                    <p className="mt-1 text-base font-black tabular-nums text-rose-600">− {formatCurrency(discount)}</p>
                  </div>
                  <div className="rounded-xl bg-white/90 px-3.5 py-2 shadow-sm ring-1 ring-[var(--color-primary)]/25">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--color-primary-dark)]">
                      Total Payable
                    </p>
                    <p className="superadmin-heading mt-0.5 text-lg font-black tabular-nums">{formatCurrency(totalAmount)}</p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {field("Registration Fee", "registrationFee", { type: "number", min: 0, step: "0.01" })}
                  {field("Consultation Fee", "consultationFee", { type: "number", min: 0, step: "0.01" })}
                  {field("Discount", "discount", { type: "number", min: 0, step: "0.01" })}
                  {field("Tax / GST Amount", "taxAmount", { type: "number", min: 0, step: "0.01" })}
                  <Field
                    label="Total Amount (Auto)"
                    name="totalAmount"
                    value={formatCurrency(totalAmount)}
                    readOnly
                  />
                  {select("Payment Method", "paymentMethod", PAYMENT_METHODS)}
                  {select("Payment Status", "paymentStatus", PAYMENT_STATUSES)}
                  {field("Transaction ID", "transactionId", { placeholder: "Optional reference ID" })}
                  <Field
                    label="Receipt Number"
                    name="receiptNumber"
                    value="Auto-generated on save"
                    readOnly
                    className="sm:col-span-2 xl:col-span-4"
                  />
                </div>
              </div>
            )}

            {activeSection === "additional" && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  {select("Patient Status", "patientStatus", ["Active", "Inactive"])}
                  <div className="superadmin-shop-accent-box flex items-center gap-3 rounded-2xl border p-4">
                    <Building2 size={18} className="shrink-0 text-[var(--color-primary-dark)]" aria-hidden="true" />
                    <p className="text-xs font-medium text-[var(--color-secondary)]">
                      Registered By and Hospital ID are assigned automatically from your signed-in hospital account.
                    </p>
                  </div>
                </div>

                <TextArea
                  label="Registration Notes"
                  name="registrationNotes"
                  value={form.registrationNotes}
                  onChange={handleChange}
                  rows={4}
                  placeholder="Optional reception or intake notes..."
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-sm transition ${
                      form.consentForTreatment
                        ? "border-[var(--color-primary)]/40 bg-[var(--color-light-teal)]/55"
                        : "border-[var(--color-border)] bg-[var(--color-background)]/60 hover:border-[var(--color-primary)]/30"
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="consentForTreatment"
                      checked={form.consentForTreatment}
                      onChange={handleChange}
                      className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-teal-700"
                    />
                    <span>
                      <span className="superadmin-heading block font-bold">Consent for treatment</span>
                      <span className="superadmin-text-muted mt-0.5 block text-xs">
                        Patient or guardian consents to examination and medical care.
                      </span>
                    </span>
                  </label>

                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-sm transition ${
                      form.privacyConsent
                        ? "border-[var(--color-primary)]/40 bg-[var(--color-light-teal)]/55"
                        : "border-[var(--color-border)] bg-[var(--color-background)]/60 hover:border-[var(--color-primary)]/30"
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="privacyConsent"
                      checked={form.privacyConsent}
                      onChange={handleChange}
                      className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-teal-700"
                    />
                    <span>
                      <span className="superadmin-heading block font-bold">Privacy consent</span>
                      <span className="superadmin-text-muted mt-0.5 block text-xs">
                        Patient consents to secure storage of medical and contact records.
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            )}

            {activeSection === "login" && (
              <div className="space-y-4">
                <div className="superadmin-shop-accent-box rounded-2xl border px-4 py-3 text-xs font-medium text-[var(--color-secondary)]">
                  A patient portal account will be created with this information. The initial password is the patient’s mobile number.
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <Field
                    label="Username"
                    name="loginUsername"
                    value={form.loginUsername || generatedLoginUsername}
                    onChange={handleChange}
                    required
                    hint="Defaults to the patient’s name; you can edit it."
                    error={errors.loginUsername}
                  />
                  <Field label="Email Address" name="loginEmailPreview" value={form.email} readOnly />
                  <Field label="Mobile Number" name="loginMobilePreview" value={form.mobileNumber} readOnly />
                  <Field label="Role" name="loginRolePreview" value="customer" readOnly />
                  {select("Account Status", "loginAccountStatus", ["active", "inactive"], true)}
                  <label className={labelClass}>
                    <span>Initial Password</span>
                    <span className="relative mt-1.5 block">
                      <input
                        name="initialPasswordPreview"
                        type={showInitialPassword ? "text" : "password"}
                        value={form.mobileNumber ?? ""}
                        readOnly
                        aria-readonly="true"
                        className={`${inputClass} superadmin-profile-input-readonly cursor-not-allowed pr-11 font-semibold`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowInitialPassword((visible) => !visible)}
                        aria-label={showInitialPassword ? "Hide initial password" : "Show initial password"}
                        aria-pressed={showInitialPassword}
                        className="superadmin-table-action absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg border-0 transition"
                      >
                        {showInitialPassword
                          ? <EyeOff size={16} aria-hidden="true" />
                          : <Eye size={16} aria-hidden="true" />}
                      </button>
                    </span>
                    <span className="superadmin-text-muted mt-1 block text-[11px] font-normal normal-case tracking-normal">
                      The password will be securely hashed before storage.
                    </span>
                  </label>
                </div>
              </div>
            )}

            {activeSection === "barcode" && (
              <div className="mx-auto w-full max-w-xl">
                {savedPatient ? (
                  <section className="superadmin-shop-info-card rounded-2xl border p-4 sm:p-5">
                    <div className="mb-3 text-center">
                      <h3 className="superadmin-heading text-sm font-extrabold">Patient Barcode</h3>
                      <p className="superadmin-text-muted mt-1 text-xs">
                        {savedPatient.patientId} · {[savedPatient.firstName, savedPatient.lastName].filter(Boolean).join(" ")}
                      </p>
                    </div>
                    <PatientBarcode
                      value={savedPatient.barcodeValue || savedPatient.patientId}
                      patientName={[savedPatient.firstName, savedPatient.lastName].filter(Boolean).join(" ")}
                    />
                  </section>
                ) : (
                  <p role="status" className="superadmin-text-muted rounded-xl border p-4 text-sm font-semibold">
                    Register the patient to generate a barcode.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Card Footer */}
          {activeSection !== "barcode" && !savedPatient && (
            <footer className="superadmin-modal-footer flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  activeIndex === 0
                    ? navigate("/admin/patients")
                    : goToSection(submissionSections[activeIndex - 1].id)
                }
                className="superadmin-action-pill inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft size={16} aria-hidden="true" /> {activeIndex === 0 ? "Cancel" : "Previous"}
              </button>

              <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
                {submissionSections.map((section, index) => (
                  <span
                    key={section.id}
                    className={`h-1.5 rounded-full transition-all duration-200 ${
                      index === activeIndex
                        ? "w-6 bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-accent)]"
                        : index < activeIndex || completedSections.has(section.id)
                          ? "w-2 bg-[var(--color-primary)]/50"
                          : "w-1.5 bg-[var(--color-border)]"
                    }`}
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                    {isEditing ? "Updating..." : "Saving..."}
                  </>
                ) : activeIndex === submissionSections.length - 1 ? (
                  <>
                    {isEditing ? "Save Changes" : "Register Patient"} <CheckCircle2 size={16} aria-hidden="true" />
                  </>
                ) : (
                  <>
                    Save &amp; Next <ArrowRight size={16} aria-hidden="true" />
                  </>
                )}
              </button>
            </footer>
          )}
        </section>
      </form>

      {savedPatient && successDialogOpen && (
        <div
          onClick={(event) => {
            if (event.target === event.currentTarget) setSuccessDialogOpen(false);
          }}
          className="superadmin-modal-backdrop fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto p-4 backdrop-blur-md"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="patient-registered-title"
            className="superadmin-modal-shell w-full max-w-2xl overflow-hidden rounded-3xl"
          >
            <div className="superadmin-profile-hero relative isolate overflow-hidden px-6 py-8 text-center sm:px-10">
              <div
                aria-hidden="true"
                className="superadmin-profile-hero-ring absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[28px]"
              />
              <div
                aria-hidden="true"
                className="superadmin-profile-hero-glow-gold absolute -left-8 -bottom-16 -z-10 h-44 w-44 rounded-full blur-2xl"
              />
              <button
                type="button"
                onClick={() => setSuccessDialogOpen(false)}
                aria-label="Close confirmation dialog"
                className="superadmin-modal-close absolute right-4 top-4 cursor-pointer rounded-full p-2 transition"
              >
                <X size={18} aria-hidden="true" />
              </button>
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-[#5FE3D4] ring-1 ring-[#5FE3D4]/40 backdrop-blur">
                <CheckCircle2 size={32} aria-hidden="true" />
              </span>
              <p className="superadmin-dashboard-accent mt-4 text-[10px] font-black uppercase tracking-[0.2em]">
                Registration Complete
              </p>
              <h2 id="patient-registered-title" className="superadmin-profile-hero-name mt-1.5 text-2xl font-black sm:text-3xl">
                Patient registered successfully
              </h2>
              <p className="superadmin-profile-hero-email mx-auto mt-2 max-w-md text-xs sm:text-sm">
                The patient record and uploaded documents are securely saved to your hospital.
              </p>
            </div>

            <div className="p-6 sm:p-8">
              <div role="tablist" aria-label="Registration results" className="mb-5 flex gap-2 border-b border-[var(--color-border)]">
                {[
                  ["barcode", "Barcode"],
                  ["details", "Patient Details"],
                ].map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    id={`patient-success-tab-${tab}`}
                    aria-selected={successTab === tab}
                    aria-controls={`patient-success-panel-${tab}`}
                    onClick={() => setSuccessTab(tab)}
                    className={`cursor-pointer rounded-t-xl px-4 py-2.5 text-sm font-bold transition ${
                      successTab === tab
                        ? "superadmin-shop-view-active"
                        : "superadmin-text-muted hover:bg-[var(--color-surface-muted)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <section
                role="tabpanel"
                id="patient-success-panel-barcode"
                aria-labelledby="patient-success-tab-barcode"
                tabIndex={0}
                hidden={successTab !== "barcode"}
                className="superadmin-shop-info-card rounded-2xl border p-4 sm:p-5"
              >
                <div className="mb-3 text-center">
                  <h3 className="superadmin-heading text-sm font-extrabold">Patient Barcode</h3>
                  <p className="superadmin-text-muted mt-1 text-xs">
                    Scan this CODE128 barcode to retrieve the patient record.
                  </p>
                </div>
                {successTab === "barcode" && (
                  <PatientBarcode
                    value={savedPatient.barcodeValue || savedPatient.patientId}
                    patientName={[savedPatient.firstName, savedPatient.lastName].filter(Boolean).join(" ")}
                  />
                )}
              </section>

              <section
                role="tabpanel"
                id="patient-success-panel-details"
                aria-labelledby="patient-success-tab-details"
                tabIndex={0}
                hidden={successTab !== "details"}
                className="grid gap-3 text-left sm:grid-cols-2"
              >
                {[
                  ["Patient ID", savedPatient.patientId],
                  ["Receipt Number", savedPatient.receiptNumber],
                  ["Hospital ID", savedPatient.hospitalId],
                  ["Registered By", savedPatient.registeredByName || savedPatient.registeredBy],
                  ["Login Username", savedPatient.loginAccount?.username],
                  ["Login Email", savedPatient.loginAccount?.email],
                  ["Login Mobile", savedPatient.loginAccount?.phone],
                  ["Login Role", savedPatient.loginAccount?.role],
                  ["Account Status", savedPatient.loginAccount?.status],
                  ["Initial Password (Mobile)", form.mobileNumber],
                ].map(([label, value]) => (
                  <div key={label} className="superadmin-shop-info-card rounded-xl border p-4">
                    <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">{label}</p>
                    <p className="superadmin-heading mt-1 break-all text-base font-extrabold">{value || "—"}</p>
                  </div>
                ))}
              </section>

              <div className="mt-7 flex flex-wrap justify-center gap-3">
                {savedPatient.id && (
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/patients/${savedPatient.id}`)}
                    className="superadmin-profile-primary-btn inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition"
                  >
                    <Eye size={16} aria-hidden="true" /> View Patient
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate("/admin/patients")}
                  className="superadmin-action-pill inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-bold transition"
                >
                  <ArrowLeft size={16} aria-hidden="true" /> All Patients
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
                >
                  <UserPlus size={16} aria-hidden="true" /> Register Another
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
