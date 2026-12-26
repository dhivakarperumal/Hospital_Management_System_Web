import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Landmark,
  LoaderCircle,
  Plus,
  ShieldCheck,
  Trash2,
  UploadCloud,
  UserPlus,
  UserRound,
  Users,
  X,
} from "lucide-react";
import api from "../../api.js";
import { formatCurrency } from "../../utils/currency.js";
import { resolveMediaUrl } from "../../utils/media.js";

const TABS = [
  { id: "personal", label: "Personal Info", hint: "Identity & contact", icon: UserRound },
  { id: "emergency", label: "Emergency Contact", hint: "Next of kin", icon: Users },
  { id: "employment", label: "Employment", hint: "Role & department", icon: BriefcaseBusiness },
  { id: "banking", label: "Salary & Banking", hint: "Payroll & bank", icon: Landmark },
  { id: "identification", label: "Identification", hint: "License & vehicle", icon: CreditCard },
  { id: "education", label: "Education", hint: "Degrees & scores", icon: GraduationCap },
  { id: "professional", label: "Professional", hint: "Council & experience", icon: ShieldCheck },
  { id: "documents", label: "Documents", hint: "Certificates & KYC", icon: FileText },
  { id: "login", label: "Login & Access", hint: "Portal credentials", icon: Building2 },
];

const HOSPITAL_DEPARTMENTS = [
  "General Medicine",
  "Cardiology",
  "Neurology",
  "Orthopaedics",
  "Dermatology",
  "Paediatrics",
  "Gynaecology",
  "ENT",
  "Ophthalmology",
  "Dental",
  "Oncology",
  "Emergency",
  "Nursing",
  "Pharmacy",
  "Laboratory",
  "Radiology",
  "Physiotherapy",
  "Administration",
  "Human Resources",
  "Billing & Accounts",
];

const DOCUMENT_FIELDS = [
  ["resume", "Resume / CV"],
  ["aadhaar", "Aadhaar Card"],
  ["pan", "PAN Card"],
  ["education", "Educational Certificates"],
  ["experience", "Experience Certificate"],
  ["bankPassbook", "Bank Passbook"],
  ["appointment", "Appointment Letter"],
  ["professionalLicense", "Professional License"],
  ["nda", "NDA Document"],
];

const EMPTY_EDUCATION_ROW = {
  qualification: "",
  institution: "",
  specialization: "",
  percentage: "",
  yearOfPassing: "",
};

const EMPTY_FORM = {
  profilePhoto: null,
  employeeCode: "",
  firstName: "",
  lastName: "",
  gender: "",
  dateOfBirth: "",
  bloodGroup: "",
  maritalStatus: "",
  nationality: "Indian",
  aadhaarNumber: "",
  panNumber: "",
  mobileNumber: "",
  alternateMobile: "",
  personalEmail: "",
  permanentAddress: "",
  emergencyContactPerson: "",
  emergencyContactNumber: "",
  emergencyRelationship: "",
  emergencyAlternateNumber: "",
  emergencyContactAddress: "",
  department: "",
  designation: "",
  reportingManager: "",
  joiningDate: "",
  confirmationDate: "",
  employmentStatus: "Active",
  employmentType: "Full-time",
  role: "other staff",
  workLocation: "",
  salaryType: "Monthly",
  basicSalary: "",
  allowances: "",
  deductions: "",
  bankName: "",
  accountHolderName: "",
  accountNumber: "",
  ifscCode: "",
  upiId: "",
  drivingLicenceNumber: "",
  vehicleRegistrationNumber: "",
  referralCode: "",
  education: [{ ...EMPTY_EDUCATION_ROW }],
  professionalRegistrationNumber: "",
  registrationCouncil: "",
  professionalSpecialization: "",
  yearsOfExperience: "",
  previousHospitalName: "",
  licenseExpiryDate: "",
  documents: {},
  username: "",
  officialEmail: "",
  loginMobile: "",
  loginRole: "employee",
  accessPermissions: [],
  temporaryPassword: "",
  accountStatus: "active",
};

const REQUIRED_BY_TAB = {
  personal: ["firstName", "lastName", "gender", "mobileNumber", "personalEmail"],
  employment: ["department", "designation", "joiningDate"],
  login: ["username", "officialEmail", "loginMobile", "loginRole", "temporaryPassword"],
};

const NUMERIC_10_FIELDS = new Set([
  "mobileNumber",
  "alternateMobile",
  "emergencyContactNumber",
  "emergencyAlternateNumber",
  "loginMobile",
]);

const UPPERCASE_FIELDS = new Set(["panNumber", "ifscCode", "vehicleRegistrationNumber"]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ASSIGN_ROLE_OPTIONS = [
  "doctor",
  "nurse",
  "pharmacist",
  "lab technician",
  "receptionist",
  "accountant",
  "hr",
  "admin",
  "ward boy",
  "housekeeping",
  "security",
  "ambulance driver",
  "other staff",
];

const buildSuggestedUsername = (firstName, lastName) =>
  [firstName, lastName]
    .filter(Boolean)
    .join(".")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 60);

const getLoginRoleForEmployeeRole = (role) => {
  const normalizedRole = String(role || "").trim().toLowerCase();
  return ["admin", "doctor", "nurse", "manager"].includes(normalizedRole) ? normalizedRole : "employee";
};

const ALLOWED_PROFILE_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);
const MAX_PROFILE_IMAGE_SIZE = 5 * 1024 * 1024;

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
  error,
  type = "text",
  placeholder,
  required = false,
  className = "",
  maxLength,
  inputMode,
  list,
  min,
  hint,
}) {
  return (
    <label className={`${labelClass} ${className}`}>
      <span>
        {label}
        {required && <span className="ml-1 text-rose-600">*</span>}
      </span>
      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder || `Enter ${label.toLowerCase()}`}
        required={required}
        maxLength={maxLength}
        inputMode={inputMode}
        list={list}
        min={min}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${name}-error` : hint ? `${name}-hint` : undefined}
        className={`${inputClass} ${error ? errorInputClass : ""}`}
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
  error,
  required = false,
  className = "",
  formatOption,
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
            <option key={option} value={option}>
              {formatOption ? formatOption(option) : option}
            </option>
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

function TextAreaField({ label, name, value, onChange, placeholder, rows = 3, className = "" }) {
  return (
    <label className={`${labelClass} ${className}`}>
      <span>{label}</span>
      <textarea
        name={name}
        value={value}
        onChange={onChange}
        rows={rows}
        placeholder={placeholder}
        className={`${inputClass} resize-y`}
      />
    </label>
  );
}

function validateSingleField(name, value, isEditing) {
  const trimmed = String(value || "").trim();
  if (name === "firstName" && !trimmed) return "First name is required.";
  if (name === "lastName" && !trimmed) return "Last name is required.";
  if (name === "gender" && !trimmed) return "Please select a gender.";
  if (name === "mobileNumber") {
    if (!trimmed) return "Mobile number is required.";
    if (!/^[6-9]\d{9}$/.test(trimmed)) return "Enter a valid 10-digit mobile number.";
  }
  if (name === "alternateMobile" && trimmed && !/^[6-9]\d{9}$/.test(trimmed)) {
    return "Enter a valid 10-digit mobile number.";
  }
  if (name === "emergencyContactNumber" && trimmed && !/^[6-9]\d{9}$/.test(trimmed)) {
    return "Enter a valid 10-digit mobile number.";
  }
  if (name === "emergencyAlternateNumber" && trimmed && !/^[6-9]\d{9}$/.test(trimmed)) {
    return "Enter a valid 10-digit mobile number.";
  }
  if (name === "loginMobile") {
    if (!trimmed) return "Login mobile number is required.";
    if (!/^[6-9]\d{9}$/.test(trimmed)) return "Enter a valid 10-digit mobile number.";
  }
  if (name === "personalEmail") {
    if (!trimmed) return "Email address is required.";
    if (!EMAIL_REGEX.test(trimmed)) return "Enter a valid email address.";
  }
  if (name === "aadhaarNumber" && trimmed && !/^\d{12}$/.test(trimmed)) {
    return "Aadhaar number must be exactly 12 digits.";
  }
  if (name === "panNumber" && trimmed && !/^[A-Z]{5}\d{4}[A-Z]$/.test(trimmed)) {
    return "Enter a valid 10-character PAN (e.g. ABCDE1234F).";
  }
  if (name === "department" && !trimmed) return "Department is required.";
  if (name === "designation" && !trimmed) return "Designation is required.";
  if (name === "joiningDate" && !trimmed) return "Joining date is required.";
  if (name === "username") {
    if (!trimmed) return "Username is required.";
    if (trimmed.length < 3) return "Username must be at least 3 characters.";
  }
  if (name === "officialEmail") {
    if (!trimmed) return "Official email address is required.";
    if (!EMAIL_REGEX.test(trimmed)) return "Enter a valid official email address.";
  }
  if (name === "loginRole" && !trimmed) return "Please select a login role.";
  if (name === "temporaryPassword" && !isEditing) {
    if (!value) return "Temporary password is required.";
    if (String(value).length < 8) return "Password must be at least 8 characters.";
  }
  return "";
}

function getFieldsForTab(tabId) {
  if (tabId === "personal") {
    return ["firstName", "lastName", "gender", "mobileNumber", "alternateMobile", "personalEmail", "aadhaarNumber", "panNumber"];
  }
  if (tabId === "emergency") return ["emergencyContactNumber", "emergencyAlternateNumber"];
  if (tabId === "employment") return ["department", "designation", "joiningDate"];
  if (tabId === "login") return ["username", "officialEmail", "loginMobile", "loginRole", "temporaryPassword"];
  return [];
}

export default function AddEmployees({ employee = null, onCancel, onSuccess }) {
  const navigate = useNavigate();
  const cardTopRef = useRef(null);
  const profileInputRef = useRef(null);
  const [activeTab, setActiveTab] = useState("personal");
  const [completedTabs, setCompletedTabs] = useState(() => new Set());
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    ...(employee || {}),
    profilePhoto: employee?.profilePhoto ?? employee?.profile_image ?? null,
    education: Array.isArray(employee?.education) && employee.education.length
      ? employee.education
      : [{ ...EMPTY_EDUCATION_ROW }],
    documents: employee?.documents && typeof employee.documents === "object" ? employee.documents : {},
  }));
  const [profilePhotoFile, setProfilePhotoFile] = useState(null);
  const [profilePreviewUrl, setProfilePreviewUrl] = useState("");
  const [profileImageError, setProfileImageError] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return () => {
      if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl);
    };
  }, [profilePreviewUrl]);

  const savedProfileImageUrl = useMemo(
    () => (typeof form.profilePhoto === "string" ? resolveMediaUrl(form.profilePhoto) : ""),
    [form.profilePhoto],
  );
  const displayedProfileUrl = !profileImageError ? (profilePreviewUrl || savedProfileImageUrl) : "";
  const initials = getInitials(form.firstName, form.lastName);

  const isEditing = Boolean(employee);
  const isModal = Boolean(onCancel);
  const activeIndex = TABS.findIndex((tab) => tab.id === activeTab);
  const currentTab = TABS[activeIndex];
  const CurrentTabIcon = currentTab.icon;
  const progressPercent = Math.round(((activeIndex + 1) / TABS.length) * 100);

  const basicAmount = Number(form.basicSalary || 0);
  const allowancesAmount = Number(form.allowances || 0);
  const deductionsAmount = Number(form.deductions || 0);
  const netSalary = useMemo(
    () => Math.max(0, basicAmount + allowancesAmount - deductionsAmount),
    [basicAmount, allowancesAmount, deductionsAmount],
  );

  const handleClose = () => {
    if (onCancel) {
      onCancel();
      return;
    }
    navigate("/admin/employees");
  };

  const scrollToFormTop = () => {
    if (!isModal) {
      cardTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleChange = (event) => {
    const { name, type, checked } = event.target;
    let value = type === "checkbox" ? checked : event.target.value;

    if (typeof value === "string") {
      if (NUMERIC_10_FIELDS.has(name)) {
        value = value.replace(/\D/g, "").slice(0, 10);
      } else if (name === "aadhaarNumber") {
        value = value.replace(/\D/g, "").slice(0, 12);
      } else if (UPPERCASE_FIELDS.has(name)) {
        value = value.toUpperCase();
      }
    }

    setForm((current) => {
      const next = { ...current, [name]: value };
      if (name === "firstName" || name === "lastName") {
        const previousSuggested = buildSuggestedUsername(current.firstName, current.lastName);
        if (!current.username || current.username === previousSuggested) {
          next.username = buildSuggestedUsername(next.firstName, next.lastName);
        }
      }
      if (name === "personalEmail") {
        const officialEmailTracksPersonal = !current.officialEmail
          || current.officialEmail.trim().toLowerCase() === String(current.personalEmail || "").trim().toLowerCase();
        if (officialEmailTracksPersonal) next.officialEmail = value;
      }
      if (name === "mobileNumber") {
        const loginMobileTracksPersonal = !current.loginMobile || current.loginMobile === current.mobileNumber;
        const passwordTracksMobile = !current.temporaryPassword
          || current.temporaryPassword === current.loginMobile
          || current.temporaryPassword === current.mobileNumber;
        if (loginMobileTracksPersonal) next.loginMobile = value;
        if (!isEditing && passwordTracksMobile) {
          next.temporaryPassword = loginMobileTracksPersonal ? value : current.loginMobile;
        }
      }
      if (name === "loginMobile" && !isEditing) {
        const passwordTracksMobile = !current.temporaryPassword
          || current.temporaryPassword === current.loginMobile
          || current.temporaryPassword === current.mobileNumber;
        if (passwordTracksMobile) next.temporaryPassword = value;
      }
      if (name === "role") {
        const previousLoginRole = getLoginRoleForEmployeeRole(current.role);
        if (!current.loginRole || current.loginRole === previousLoginRole) {
          next.loginRole = getLoginRoleForEmployeeRole(value);
        }
      }
      return next;
    });

    if (fieldErrors[name]) {
      setFieldErrors((current) => {
        const next = { ...current };
        delete next[name];
        return next;
      });
    }
  };

  const updateEducation = (index, field, value) => {
    setForm((current) => ({
      ...current,
      education: current.education.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [field]: value } : row,
      ),
    }));
  };

  const addEducationRow = () => {
    setForm((current) => ({
      ...current,
      education: [...current.education, { ...EMPTY_EDUCATION_ROW }],
    }));
  };

  const removeEducationRow = (index) => {
    setForm((current) => ({
      ...current,
      education: current.education.length === 1
        ? [{ ...EMPTY_EDUCATION_ROW }]
        : current.education.filter((_, rowIndex) => rowIndex !== index),
    }));
  };

  const handleProfilePhotoChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!ALLOWED_PROFILE_IMAGE_TYPES.has(file.type)) {
      toast.error("Please select a JPG, PNG, GIF, or WEBP image.");
      return;
    }
    if (file.size > MAX_PROFILE_IMAGE_SIZE) {
      toast.error("Profile photo must be 5 MB or smaller.");
      return;
    }
    const nextPreviewUrl = URL.createObjectURL(file);
    setProfilePhotoFile(file);
    setProfilePreviewUrl(nextPreviewUrl);
    setProfileImageError(false);
  };

  const removeProfilePhoto = () => {
    setProfilePhotoFile(null);
    setProfilePreviewUrl("");
    setProfileImageError(false);
    setForm((current) => ({ ...current, profilePhoto: null }));
    if (profileInputRef.current) profileInputRef.current.value = "";
  };

  const handleFile = (field, event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Please select a file smaller than 10 MB.");
      event.target.value = "";
      return;
    }
    setForm((current) => ({
      ...current,
      documents: {
        ...current.documents,
        [field]: { name: file.name, size: file.size, type: file.type || "application/octet-stream" },
      },
    }));
    event.target.value = "";
  };

  const removeDocument = (field) => {
    setForm((current) => {
      const nextDocuments = { ...current.documents };
      delete nextDocuments[field];
      return { ...current, documents: nextDocuments };
    });
  };

  const validateTabs = (tabIds) => {
    const errors = {};
    let firstInvalidTab = "";
    for (const tabId of tabIds) {
      for (const fieldName of getFieldsForTab(tabId)) {
        const error = validateSingleField(fieldName, form[fieldName], isEditing);
        if (error) {
          errors[fieldName] = error;
          if (!firstInvalidTab) firstInvalidTab = tabId;
        }
      }
    }
    return { errors, firstInvalidTab };
  };

  const goToTab = (targetId) => {
    setActiveTab(targetId);
    scrollToFormTop();
  };

  const handlePrevious = () => {
    if (activeIndex <= 0) return;
    goToTab(TABS[activeIndex - 1].id);
  };

  const submit = async (event) => {
    event.preventDefault();

    if (activeIndex < TABS.length - 1) {
      const { errors } = validateTabs([activeTab]);
      if (Object.keys(errors).length > 0) {
        setFieldErrors((current) => ({ ...current, ...errors }));
        toast.error("Please fix the highlighted fields before continuing.");
        return;
      }
      setCompletedTabs((current) => new Set(current).add(activeTab));
      goToTab(TABS[activeIndex + 1].id);
      return;
    }

    const { errors, firstInvalidTab } = validateTabs(TABS.map((tab) => tab.id));
    if (firstInvalidTab) {
      setFieldErrors(errors);
      setActiveTab(firstInvalidTab);
      toast.error("Please complete the required fields highlighted in red.");
      scrollToFormTop();
      return;
    }

    setSaving(true);
    let uploadedProfilePhotoUrl = typeof form.profilePhoto === "string" ? form.profilePhoto : null;
    try {
      if (profilePhotoFile) {
        const uploadData = new FormData();
        uploadData.append("image", profilePhotoFile);
        const { data: uploadResponse } = await api.post("/uploads/image", uploadData);
        if (!uploadResponse?.url) {
          throw new Error("Profile photo upload did not return an image URL.");
        }
        uploadedProfilePhotoUrl = uploadResponse.url;
        setForm((current) => ({ ...current, profilePhoto: uploadedProfilePhotoUrl }));
        setProfilePhotoFile(null);
      }

      const cleanedEducation = form.education.filter((row) =>
        Object.values(row).some((val) => String(val || "").trim()),
      );
      const payload = {
        ...form,
        profilePhoto: uploadedProfilePhotoUrl,
        employeeCode: String(form.employeeCode || "").trim(),
        loginMobile: form.loginMobile || form.mobileNumber,
        education: cleanedEducation,
        netSalary: String(netSalary),
        user_id: form.user_id || null,
      };

      const { data } = isEditing && employee?.id
        ? await api.put(`/admin/employees/${employee.id}`, payload)
        : await api.post("/admin/employees", payload);
      toast.success(data.message || (isEditing ? "Employee updated." : "Employee created successfully."));
      if (onSuccess) {
        onSuccess(data.employee || payload);
      } else {
        navigate("/admin/employees");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Could not save employee.");
    } finally {
      setSaving(false);
    }
  };

  const tabHasErrors = (tabId) =>
    getFieldsForTab(tabId).some((fieldName) => Boolean(fieldErrors[fieldName]));

  const formContent = (
    <div ref={cardTopRef} className="space-y-5 pb-6">
      {/* Hero Banner (page mode) */}
      {!isModal && (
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
                <UserPlus size={22} aria-hidden="true" />
              </span>
              <div>
                <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                  Admin · Q Techx Hospital
                </p>
                <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                  {isEditing ? "Edit Employee" : "Add New Employee"}
                </h2>
                <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                  Complete the employee profile, department assignment, payroll details, and login access.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:justify-end">
              <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur">
                <span aria-hidden="true" className="superadmin-dashboard-accent-bg h-2 w-2 rounded-full" />
                Step {activeIndex + 1} of {TABS.length}
              </span>
              <button
                type="button"
                onClick={handleClose}
                className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition"
              >
                <ArrowLeft size={16} aria-hidden="true" /> All Employees
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Mobile / Tablet Stepper */}
      <div className="superadmin-dashboard-section hide-scrollbar overflow-x-auto rounded-2xl border p-2 lg:hidden">
        <div role="tablist" aria-label="Employee form steps" className="flex min-w-max items-center gap-1.5">
          {TABS.map(({ id, label, icon: Icon }, index) => {
            const isActive = activeTab === id;
            const isDone = completedTabs.has(id) && !isActive && !tabHasErrors(id);
            const hasErr = tabHasErrors(id);
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => goToTab(id)}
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
      <form noValidate onSubmit={submit} className="grid items-start gap-5 lg:grid-cols-[276px_minmax(0,1fr)]">
        {/* Desktop Left Step Rail */}
        <aside className="superadmin-dashboard-section hidden rounded-2xl border p-3 lg:sticky lg:top-24 lg:block">
          <div className="px-2 pb-3 pt-1">
            <div className="flex items-center justify-between gap-2">
              <p className="superadmin-profile-rail-kicker text-[10px] font-black uppercase tracking-[0.18em]">
                Onboarding Steps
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

          <div role="tablist" aria-label="Employee form sections" className="space-y-1">
            {TABS.map(({ id, label, hint, icon: Icon }, index) => {
              const isActive = activeTab === id;
              const hasErr = tabHasErrors(id);
              const isDone = completedTabs.has(id) && !isActive && !hasErr;
              const hasRequired = Boolean(REQUIRED_BY_TAB[id]?.length);

              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`employee-tab-${id}`}
                  aria-selected={isActive}
                  aria-controls={`employee-panel-${id}`}
                  onClick={() => goToTab(id)}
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
                      {hasRequired && (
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
          id={`employee-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`employee-tab-${activeTab}`}
          className="superadmin-dashboard-section flex flex-col overflow-hidden rounded-2xl border"
        >
          {/* Card Header */}
          <header className="superadmin-divider flex flex-wrap items-center justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <CurrentTabIcon size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                  {currentTab.label}
                </h3>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  {currentTab.hint} · Step {activeIndex + 1} of {TABS.length}
                </p>
              </div>
            </div>
            {activeTab === "personal" ? (
              <span className="superadmin-dashboard-badge-accent rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-wider">
                Auto-ID Enabled
              </span>
            ) : (
              <span className="superadmin-table-pill rounded-full border px-3 py-1 text-[11px] font-bold tabular-nums">
                {activeIndex + 1} / {TABS.length}
              </span>
            )}
          </header>

          {/* Form Body */}
          <div className="p-5 sm:p-6">
            {activeTab === "personal" && (
              <div className="space-y-5">
                {/* Profile Photo Upload */}
                <div className="superadmin-shop-info-card flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                    <div className="relative shrink-0">
                      <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl shadow-md ring-2 ring-[var(--color-primary)]/25">
                        {displayedProfileUrl ? (
                          <img
                            src={displayedProfileUrl}
                            alt="Employee profile preview"
                            onError={() => setProfileImageError(true)}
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
                        onClick={() => profileInputRef.current?.click()}
                        title={displayedProfileUrl ? "Change profile photo" : "Upload profile photo"}
                        aria-label={displayedProfileUrl ? "Change profile photo" : "Upload profile photo"}
                        className="absolute -bottom-1.5 -right-1.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[var(--color-border)] bg-white text-[var(--color-primary-dark)] shadow-md transition hover:scale-105 hover:bg-[var(--color-light-teal)]"
                      >
                        <Camera size={15} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="superadmin-heading text-sm font-extrabold">Profile Photo</h4>
                        <span className="superadmin-table-pill rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                          Optional
                        </span>
                      </div>
                      <p className="superadmin-text-muted mt-1 max-w-md text-xs leading-5">
                        Upload a clear portrait photo for the staff directory and employee profile. JPG, PNG, GIF, or WEBP up to 5 MB.
                      </p>
                      {profilePhotoFile ? (
                        <p className="mt-1.5 inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-[var(--color-primary)]/25 bg-[var(--color-light-teal)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-primary-dark)]">
                          <span className="truncate">{profilePhotoFile.name}</span>
                          <span className="shrink-0 opacity-75">· {formatFileSize(profilePhotoFile.size)}</span>
                        </p>
                      ) : savedProfileImageUrl && !profileImageError ? (
                        <p className="superadmin-stat-note-emerald mt-1.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold">
                          Current photo saved
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <input
                      ref={profileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      onChange={handleProfilePhotoChange}
                      aria-label="Upload employee profile photo"
                      className="sr-only"
                    />
                    <button
                      type="button"
                      onClick={() => profileInputRef.current?.click()}
                      className="superadmin-profile-primary-btn inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition"
                    >
                      <UploadCloud size={15} aria-hidden="true" />
                      {displayedProfileUrl || profilePhotoFile ? "Change Photo" : "Upload Photo"}
                    </button>
                    {(displayedProfileUrl || profilePhotoFile || form.profilePhoto) && (
                      <button
                        type="button"
                        onClick={removeProfilePhoto}
                        className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Field
                  label="Employee Code"
                  name="employeeCode"
                  value={form.employeeCode}
                  onChange={handleChange}
                  placeholder="Auto-generated if blank"
                  hint="Leave blank to auto-generate a unique EMP code."
                />
                <Field
                  label="First Name"
                  name="firstName"
                  value={form.firstName}
                  onChange={handleChange}
                  error={fieldErrors.firstName}
                  required
                />
                <Field
                  label="Last Name"
                  name="lastName"
                  value={form.lastName}
                  onChange={handleChange}
                  error={fieldErrors.lastName}
                  required
                />
                <SelectField
                  label="Gender"
                  name="gender"
                  value={form.gender}
                  onChange={handleChange}
                  error={fieldErrors.gender}
                  options={["Male", "Female", "Other"]}
                  required
                />
                <Field
                  label="Date of Birth"
                  name="dateOfBirth"
                  value={form.dateOfBirth}
                  onChange={handleChange}
                  type="date"
                />
                <SelectField
                  label="Blood Group"
                  name="bloodGroup"
                  value={form.bloodGroup}
                  onChange={handleChange}
                  options={["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]}
                />
                <SelectField
                  label="Marital Status"
                  name="maritalStatus"
                  value={form.maritalStatus}
                  onChange={handleChange}
                  options={["Single", "Married", "Divorced", "Widowed"]}
                />
                <Field
                  label="Nationality"
                  name="nationality"
                  value={form.nationality}
                  onChange={handleChange}
                />
                <Field
                  label="Aadhaar Number"
                  name="aadhaarNumber"
                  value={form.aadhaarNumber}
                  onChange={handleChange}
                  error={fieldErrors.aadhaarNumber}
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="12-digit Aadhaar number"
                />
                <Field
                  label="PAN Number"
                  name="panNumber"
                  value={form.panNumber}
                  onChange={handleChange}
                  error={fieldErrors.panNumber}
                  maxLength={10}
                  placeholder="ABCDE1234F"
                />
                <Field
                  label="Mobile Number"
                  name="mobileNumber"
                  value={form.mobileNumber}
                  onChange={handleChange}
                  error={fieldErrors.mobileNumber}
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="9876543210"
                  required
                />
                <Field
                  label="Alternate Mobile"
                  name="alternateMobile"
                  value={form.alternateMobile}
                  onChange={handleChange}
                  error={fieldErrors.alternateMobile}
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="Optional backup number"
                />
                <Field
                  label="Email"
                  name="personalEmail"
                  value={form.personalEmail}
                  onChange={handleChange}
                  error={fieldErrors.personalEmail}
                  type="email"
                  placeholder="name@example.com"
                  required
                  className="sm:col-span-2 xl:col-span-3"
                />
                <TextAreaField
                  label="Permanent Address"
                  name="permanentAddress"
                  value={form.permanentAddress}
                  onChange={handleChange}
                  placeholder="House/street, area, city, state, pincode"
                  className="sm:col-span-2 xl:col-span-3"
                />
                </div>
              </div>
            )}

            {activeTab === "emergency" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Contact Person"
                  name="emergencyContactPerson"
                  value={form.emergencyContactPerson}
                  onChange={handleChange}
                  placeholder="Full name of emergency contact"
                />
                <Field
                  label="Relationship"
                  name="emergencyRelationship"
                  value={form.emergencyRelationship}
                  onChange={handleChange}
                  placeholder="e.g. Spouse, Parent, Sibling"
                />
                <Field
                  label="Contact Number"
                  name="emergencyContactNumber"
                  value={form.emergencyContactNumber}
                  onChange={handleChange}
                  error={fieldErrors.emergencyContactNumber}
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="9876543210"
                />
                <Field
                  label="Alternate Contact Number"
                  name="emergencyAlternateNumber"
                  value={form.emergencyAlternateNumber}
                  onChange={handleChange}
                  error={fieldErrors.emergencyAlternateNumber}
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="Optional alternate number"
                />
                <TextAreaField
                  label="Contact Address"
                  name="emergencyContactAddress"
                  value={form.emergencyContactAddress}
                  onChange={handleChange}
                  placeholder="Enter emergency contact address"
                  className="sm:col-span-2"
                />
              </div>
            )}

            {activeTab === "employment" && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Field
                  label="Department"
                  name="department"
                  value={form.department}
                  onChange={handleChange}
                  error={fieldErrors.department}
                  list="hospital-department-options"
                  placeholder="e.g. Cardiology, Nursing"
                  required
                />
                <datalist id="hospital-department-options">
                  {HOSPITAL_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept} />
                  ))}
                </datalist>
                <Field
                  label="Designation"
                  name="designation"
                  value={form.designation}
                  onChange={handleChange}
                  error={fieldErrors.designation}
                  placeholder="e.g. Senior Nurse, Consultant"
                  required
                />
                <Field
                  label="Team Lead / Reporting Manager"
                  name="reportingManager"
                  value={form.reportingManager}
                  onChange={handleChange}
                  placeholder="Manager name"
                />
                <Field
                  label="Joining Date"
                  name="joiningDate"
                  value={form.joiningDate}
                  onChange={handleChange}
                  error={fieldErrors.joiningDate}
                  type="date"
                  required
                />
                <Field
                  label="Confirmation Date"
                  name="confirmationDate"
                  value={form.confirmationDate}
                  onChange={handleChange}
                  type="date"
                />
                <SelectField
                  label="Employment Status"
                  name="employmentStatus"
                  value={form.employmentStatus}
                  onChange={handleChange}
                  options={["Active", "Probation", "Confirmed", "Inactive", "Resigned", "Terminated"]}
                />
                <SelectField
                  label="Employment Type"
                  name="employmentType"
                  value={form.employmentType}
                  onChange={handleChange}
                  options={["Full-time", "Part-time", "Contract", "Intern", "Visiting"]}
                />
                <SelectField
                  label="Assign Role"
                  name="role"
                  value={form.role || "employee"}
                  onChange={handleChange}
                  options={ASSIGN_ROLE_OPTIONS.includes(form.role || "employee") ? ASSIGN_ROLE_OPTIONS : [form.role || "employee", ...ASSIGN_ROLE_OPTIONS]}
                />
                <Field
                  label="Work Location"
                  name="workLocation"
                  value={form.workLocation}
                  onChange={handleChange}
                  placeholder="Branch / ward / building"
                />
              </div>
            )}

            {activeTab === "banking" && (
              <div className="space-y-5">
                {/* Live Salary Summary Strip */}
                <div className="superadmin-shop-accent-box grid gap-3 rounded-2xl border p-4 sm:grid-cols-4">
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Basic Salary</p>
                    <p className="superadmin-heading mt-1 text-base font-black tabular-nums">{formatCurrency(basicAmount)}</p>
                  </div>
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Allowances</p>
                    <p className="mt-1 text-base font-black tabular-nums text-[#0F7A4F]">+ {formatCurrency(allowancesAmount)}</p>
                  </div>
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Deductions</p>
                    <p className="mt-1 text-base font-black tabular-nums text-rose-600">− {formatCurrency(deductionsAmount)}</p>
                  </div>
                  <div className="rounded-xl bg-white/90 px-3.5 py-2 shadow-sm ring-1 ring-[var(--color-primary)]/25">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--color-primary-dark)]">
                      Estimated Net ({form.salaryType || "Monthly"})
                    </p>
                    <p className="superadmin-heading mt-0.5 text-lg font-black tabular-nums">{formatCurrency(netSalary)}</p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <SelectField
                    label="Salary Type"
                    name="salaryType"
                    value={form.salaryType}
                    onChange={handleChange}
                    options={["Monthly", "Hourly", "Contract"]}
                  />
                  <Field
                    label="Basic Salary"
                    name="basicSalary"
                    value={form.basicSalary}
                    onChange={handleChange}
                    type="number"
                    min="0"
                    placeholder="0.00"
                  />
                  <Field
                    label="Allowances"
                    name="allowances"
                    value={form.allowances}
                    onChange={handleChange}
                    type="number"
                    min="0"
                    placeholder="0.00"
                  />
                  <Field
                    label="Deductions"
                    name="deductions"
                    value={form.deductions}
                    onChange={handleChange}
                    type="number"
                    min="0"
                    placeholder="0.00"
                  />
                  <label className={labelClass}>
                    <span>Net Salary (Auto)</span>
                    <input
                      value={formatCurrency(netSalary)}
                      readOnly
                      aria-readonly="true"
                      className={`${inputClass} superadmin-profile-input-readonly cursor-not-allowed font-bold`}
                    />
                  </label>
                  <Field
                    label="Bank Name"
                    name="bankName"
                    value={form.bankName}
                    onChange={handleChange}
                    placeholder="e.g. HDFC Bank, SBI"
                  />
                  <Field
                    label="Account Holder Name"
                    name="accountHolderName"
                    value={form.accountHolderName}
                    onChange={handleChange}
                    placeholder="Name as on bank passbook"
                  />
                  <Field
                    label="Account Number"
                    name="accountNumber"
                    value={form.accountNumber}
                    onChange={handleChange}
                    inputMode="numeric"
                    placeholder="Enter bank account number"
                  />
                  <Field
                    label="IFSC Code"
                    name="ifscCode"
                    value={form.ifscCode}
                    onChange={handleChange}
                    maxLength={11}
                    placeholder="e.g. HDFC0001234"
                  />
                  <Field
                    label="UPI ID"
                    name="upiId"
                    value={form.upiId}
                    onChange={handleChange}
                    placeholder="name@upi"
                    className="sm:col-span-2 xl:col-span-3"
                  />
                </div>
              </div>
            )}

            {activeTab === "identification" && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Field
                  label="Driving Licence Number"
                  name="drivingLicenceNumber"
                  value={form.drivingLicenceNumber}
                  onChange={handleChange}
                  placeholder="e.g. TN0120220001234"
                />
                <Field
                  label="Vehicle Registration Number"
                  name="vehicleRegistrationNumber"
                  value={form.vehicleRegistrationNumber}
                  onChange={handleChange}
                  placeholder="e.g. TN01AB1234"
                />
                <Field
                  label="Referral Code"
                  name="referralCode"
                  value={form.referralCode}
                  onChange={handleChange}
                  placeholder="Optional referral code"
                />
              </div>
            )}

            {activeTab === "education" && (
              <div className="space-y-4">
                {form.education.map((row, index) => (
                  <div
                    key={index}
                    className="superadmin-shop-info-card rounded-2xl border p-4"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="superadmin-table-cell-accent inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider">
                        Qualification #{index + 1}
                      </span>
                      {form.education.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeEducationRow(index)}
                          aria-label={`Remove qualification ${index + 1}`}
                          className="superadmin-shop-icon-btn-rose inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition"
                        >
                          <Trash2 size={13} aria-hidden="true" /> Remove
                        </button>
                      )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                      <Field
                        label="Qualification / Course"
                        name={`qualification-${index}`}
                        value={row.qualification}
                        onChange={(event) => updateEducation(index, "qualification", event.target.value)}
                        placeholder="e.g. MBBS, B.Sc Nursing"
                      />
                      <Field
                        label="Institution Name"
                        name={`institution-${index}`}
                        value={row.institution}
                        onChange={(event) => updateEducation(index, "institution", event.target.value)}
                        placeholder="College / University"
                      />
                      <Field
                        label="Specialization"
                        name={`specialization-${index}`}
                        value={row.specialization}
                        onChange={(event) => updateEducation(index, "specialization", event.target.value)}
                        placeholder="e.g. General Surgery"
                      />
                      <Field
                        label="Percentage / CGPA"
                        name={`percentage-${index}`}
                        value={row.percentage}
                        onChange={(event) => updateEducation(index, "percentage", event.target.value)}
                        placeholder="e.g. 82% or 8.4"
                      />
                      <Field
                        label="Year of Passing"
                        name={`yearOfPassing-${index}`}
                        value={row.yearOfPassing}
                        onChange={(event) => updateEducation(index, "yearOfPassing", event.target.value)}
                        type="number"
                        min="1950"
                        placeholder="e.g. 2022"
                      />
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addEducationRow}
                  className="superadmin-action-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-extrabold transition"
                >
                  <Plus size={15} aria-hidden="true" /> Add Another Qualification
                </button>
              </div>
            )}

            {activeTab === "professional" && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Field
                  label="Professional Registration No."
                  name="professionalRegistrationNumber"
                  value={form.professionalRegistrationNumber}
                  onChange={handleChange}
                  placeholder="Medical / Nursing council ID"
                />
                <Field
                  label="Registration Council"
                  name="registrationCouncil"
                  value={form.registrationCouncil}
                  onChange={handleChange}
                  placeholder="e.g. NMC, TNMC, INC"
                />
                <Field
                  label="Specialization"
                  name="professionalSpecialization"
                  value={form.professionalSpecialization}
                  onChange={handleChange}
                  placeholder="e.g. Interventional Cardiology"
                />
                <Field
                  label="Years of Experience"
                  name="yearsOfExperience"
                  value={form.yearsOfExperience}
                  onChange={handleChange}
                  type="number"
                  min="0"
                  placeholder="e.g. 5"
                />
                <Field
                  label="Previous Hospital Name"
                  name="previousHospitalName"
                  value={form.previousHospitalName}
                  onChange={handleChange}
                  placeholder="Last employer (if any)"
                />
                <Field
                  label="License Expiry Date"
                  name="licenseExpiryDate"
                  value={form.licenseExpiryDate}
                  onChange={handleChange}
                  type="date"
                />
              </div>
            )}

            {activeTab === "documents" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--color-accent)]/25 bg-[var(--color-light-blue)] px-4 py-3 text-xs font-medium text-[var(--color-secondary)]">
                  Attach PDF, JPG, or PNG files up to 10 MB each. Selected document details (file name and size) are saved with the employee record.
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {DOCUMENT_FIELDS.map(([field, label]) => {
                    const selected = form.documents?.[field];
                    const selectedName = selected?.name || "";
                    return (
                      <div key={field} className="space-y-1.5">
                        <span className={labelClass}>{label}</span>
                        <div className="relative">
                          <label className="superadmin-shop-dropzone relative flex min-h-[104px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-3 py-4 text-center transition">
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,.webp"
                              aria-label={`Upload ${label}`}
                              onChange={(event) => handleFile(field, event)}
                              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                            />
                            <UploadCloud size={22} aria-hidden="true" />
                            <span className="mt-1.5 max-w-full truncate text-xs font-extrabold">
                              {selectedName || "Choose file"}
                            </span>
                            <span className="superadmin-text-muted mt-0.5 text-[11px] font-medium">
                              {selected?.size ? formatFileSize(selected.size) : "PDF, JPG, or PNG (max 10 MB)"}
                            </span>
                          </label>
                          {selectedName && (
                            <button
                              type="button"
                              onClick={() => removeDocument(field)}
                              aria-label={`Remove ${label}`}
                              className="absolute right-2 top-2 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white/90 text-rose-600 shadow-sm ring-1 ring-rose-200 transition hover:bg-rose-600 hover:text-white"
                            >
                              <X size={13} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === "login" && (
              <div className="space-y-5">
                <div className="superadmin-shop-accent-box flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3.5 text-xs font-medium text-[var(--color-secondary)]">
                  <CheckCircle2 size={18} className="shrink-0 text-[var(--color-primary-dark)]" aria-hidden="true" />
                  <span>
                    Username is auto-filled from the employee’s name, official email from their personal email, and login mobile/password from their mobile number. Login role follows the assigned role when supported. You can change these before saving.
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Username"
                    name="username"
                    value={form.username}
                    onChange={handleChange}
                    error={fieldErrors.username}
                    placeholder="e.g. john.doe"
                    required
                  />
                  <Field
                    label="Official Email Address"
                    name="officialEmail"
                    value={form.officialEmail}
                    onChange={handleChange}
                    error={fieldErrors.officialEmail}
                    type="email"
                    placeholder="name@qtechxhospital.in"
                    required
                  />
                  <Field
                    label="Login Mobile Number"
                    name="loginMobile"
                    value={form.loginMobile}
                    onChange={handleChange}
                    error={fieldErrors.loginMobile}
                    inputMode="numeric"
                    maxLength={10}
                    placeholder={form.mobileNumber || "9876543210"}
                    hint="Auto-filled from personal mobile; you can change it."
                    required
                  />
                  <SelectField
                    label="Login Role"
                    name="loginRole"
                    value={form.loginRole}
                    onChange={handleChange}
                    error={fieldErrors.loginRole}
                    options={["employee", "doctor", "nurse", "manager", "admin"]}
                    formatOption={(opt) => opt.charAt(0).toUpperCase() + opt.slice(1)}
                    required
                  />
                  <SelectField
                    label="Account Status"
                    name="accountStatus"
                    value={form.accountStatus}
                    onChange={handleChange}
                    options={["active", "inactive"]}
                    formatOption={(opt) => opt.charAt(0).toUpperCase() + opt.slice(1)}
                  />
                  <label className={labelClass}>
                    <span>
                      Temporary Password
                      {!isEditing && <span className="ml-1 text-rose-600">*</span>}
                    </span>
                    <span className="relative block">
                      <input
                        type={showPassword ? "text" : "password"}
                        name="temporaryPassword"
                        value={form.temporaryPassword}
                        onChange={handleChange}
                        autoComplete="new-password"
                        required={!isEditing}
                        aria-invalid={Boolean(fieldErrors.temporaryPassword)}
                        aria-describedby={fieldErrors.temporaryPassword ? "temporaryPassword-error" : undefined}
                        placeholder={isEditing ? "Leave blank to keep current" : "Minimum 8 characters"}
                        className={`${inputClass} pr-11 ${fieldErrors.temporaryPassword ? errorInputClass : ""}`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        aria-pressed={showPassword}
                        className="superadmin-profile-eye-btn absolute right-2 top-1/2 mt-0.5 -translate-y-1/2 cursor-pointer rounded-lg p-2 transition focus:outline-none"
                      >
                        {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                      </button>
                    </span>
                    {fieldErrors.temporaryPassword && (
                      <span
                        id="temporaryPassword-error"
                        role="alert"
                        className="mt-1 block text-[11px] font-medium normal-case tracking-normal text-rose-600"
                      >
                        {fieldErrors.temporaryPassword}
                      </span>
                    )}
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Card Footer */}
          <footer className="superadmin-modal-footer flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
            <button
              type="button"
              disabled={activeIndex === 0 || saving}
              onClick={handlePrevious}
              className="superadmin-action-pill inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeft size={16} aria-hidden="true" /> Previous
            </button>

            <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
              {TABS.map((tab, index) => (
                <span
                  key={tab.id}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    index === activeIndex
                      ? "w-6 bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-accent)]"
                      : index < activeIndex || completedTabs.has(tab.id)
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
              {saving && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
              {saving
                ? "Saving..."
                : activeIndex === TABS.length - 1
                  ? isEditing
                    ? "Save Changes"
                    : "Create Employee"
                  : "Save & Next"}
              {!saving && activeIndex < TABS.length - 1 && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </footer>
        </section>
      </form>
    </div>
  );

  if (isModal) {
    return (
      <div className="superadmin-modal-backdrop fixed inset-0 z-[125] flex h-screen items-center justify-center overflow-hidden p-2 backdrop-blur-sm sm:p-4 [height:100dvh]">
        <section
          role="dialog"
          aria-modal="true"
          aria-label={isEditing ? "Edit Employee" : "Add Employee"}
          className="superadmin-modal-shell flex h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl"
        >
          <header className="superadmin-modal-header flex shrink-0 items-center justify-between gap-4 px-5 py-4 sm:px-6">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#5FE3D4]">
                Admin · Q Techx Hospital
              </p>
              <h2 className="mt-0.5 text-xl font-black text-white sm:text-2xl">
                {isEditing ? "Edit Employee" : "Add New Employee"}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close"
              className="superadmin-modal-close cursor-pointer rounded-full p-2 transition"
            >
              <X size={19} />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--color-background)] p-4 sm:p-5">
            {formContent}
          </div>
        </section>
      </div>
    );
  }

  return formContent;
}
