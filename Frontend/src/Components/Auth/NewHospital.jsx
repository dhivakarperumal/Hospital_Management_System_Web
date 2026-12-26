import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, FileText, Layers3, LoaderCircle, MapPin, Stethoscope, Store, UploadCloud, UserRound, X } from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../../api.js";

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const CURRENT_YEAR = new Date().getFullYear();

const INDIAN_STATES_AND_UTS = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa",
  "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland",
  "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands",
  "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi",
  "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"
];

const HOSPITAL_DEPARTMENTS = [
  "General Medicine", "Cardiology", "Neurology", "Orthopaedics", "Dermatology",
  "Paediatrics", "Gynaecology", "ENT", "Ophthalmology", "Dental", "Oncology",
  "Urology", "Nephrology", "Emergency", "Radiology", "Physiotherapy",
  "Gastroenterology", "Pulmonology"
];

const HOSPITAL_TYPES = [
  "General Hospital",
  "Multi-Speciality Hospital",
  "Super Speciality Hospital",
  "Clinic",
  "Dental Hospital",
  "Eye Hospital",
  "Maternity Hospital",
  "Children Hospital",
  "Diagnostic Centre"
];

const HOSPITAL_WORKING_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const HOSPITAL_DOCUMENT_FIELDS = [
  { name: "hospitalRegistrationCertificate", label: "Hospital Registration Certificate" },
  { name: "nabhCertificate", label: "NABH Certificate" },
  { name: "governmentApprovalCertificate", label: "Government Approval Certificate" },
  { name: "fireSafetyCertificate", label: "Fire Safety Certificate" },
  { name: "pollutionControlCertificate", label: "Pollution Control Certificate" },
  { name: "buildingApprovalCertificate", label: "Building Approval Certificate" },
  { name: "ownerIdProof", label: "Owner ID Proof" },
  { name: "gstCertificate", label: "GST Certificate" },
  { name: "otherDocuments", label: "Other Documents", multiple: true }
];

function parseStringArray(value) {
  let items = value;
  if (typeof items === "string") {
    try {
      items = JSON.parse(items);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(items)) return [];
  return [...new Set(items.filter((item) => typeof item === "string" && item.trim())
    .map((item) => item.trim()))];
}

function matchIndianState(value) {
  const normalizedValue = String(value || "").toLowerCase().replace(/[^a-z]/g, "");
  if (!normalizedValue) return "";
  return INDIAN_STATES_AND_UTS.find((state) => {
    const normalizedState = state.toLowerCase().replace(/[^a-z]/g, "");
    return normalizedValue === normalizedState
      || normalizedValue.includes(normalizedState)
      || normalizedState.includes(normalizedValue);
  }) || "";
}

function formatDate(value) {
  if (!isValidIsoDate(value)) return "Not available";
  const [year, month, day] = value.split("-");
  const monthName = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(month) - 1];
  return `${day} ${monthName} ${year}`;
}

function formatNumericDate(value) {
  if (!isValidIsoDate(value)) return "Not available";
  const [year, month, day] = value.split("-");
  return `${day}-${month}-${year}`;
}

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function mobileLoginPassword(value) {
  return String(value || "").replace(/[\s()-]/g, "").trim();
}

function usernameFromOwnerName(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^A-Za-z0-9._@+-]/g, "")
    .slice(0, 150);
}

function validateField(name, value, { required = false, otherValue = "" } = {}) {
  const trimmed = String(value || "").trim();
  if (name === "hospitalRegistrationNumber") {
    if (!trimmed && required) return "Hospital registration number is required.";
    return trimmed.length <= 100 ? "" : "Hospital registration number must be 100 characters or fewer.";
  }
  if (name === "establishedYear" && trimmed) {
    const year = Number(trimmed);
    if (!Number.isInteger(year) || year < 1800 || year > CURRENT_YEAR) {
      return `Enter a year between 1800 and ${CURRENT_YEAR}.`;
    }
  }
  if (name === "ownerName" || name === "shopName") {
    if (!trimmed) return `${name === "ownerName" ? "Name" : "Branch name"} is required.`;
    return trimmed.length <= 150 ? "" : `${name === "ownerName" ? "Name" : "Branch name"} must be 150 characters or fewer.`;
  }
  const requiredLabels = {
    address: "Branch address",
    city: "City",
    state: "State",
    district: "District",
    hospitalType: "Hospital type"
  };
  if (name in requiredLabels && required && !trimmed) return `${requiredLabels[name]} is required.`;
  if (name === "hospitalType" && trimmed && !HOSPITAL_TYPES.includes(trimmed)) {
    return "Select a hospital type from the list.";
  }
  if (name === "state" && trimmed
    && !INDIAN_STATES_AND_UTS.some((state) => state.toLowerCase() === trimmed.toLowerCase())) {
    return "Select a state from the suggestions.";
  }
  if (name === "mobile") {
    if (!trimmed) return "Mobile number is required.";
    return /^[6-9]\d{9}$/.test(trimmed) ? "" : "Enter a 10-digit mobile number starting with 6, 7, 8, or 9.";
  }
  if (name === "aadhaarNumber") {
    if (!trimmed && required) return "Aadhaar number is required.";
    if (trimmed && !/^\d{12}$/.test(trimmed)) {
      return "Aadhaar number must contain exactly 12 digits.";
    }
  }
  if (name === "gstNumber" && trimmed
    && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i.test(trimmed)) {
    return "Enter a valid 15-character GSTIN.";
  }
  if (name === "pincode") {
    if (!trimmed && required) return "Pincode is required.";
    if (trimmed && !/^[1-9]\d{5}$/.test(trimmed)) {
      return "Pincode must be a valid 6-digit Indian postal code.";
    }
  }
  if (name === "email") {
    if (!trimmed && required) return "Email ID is required for branch login.";
    if (trimmed && (trimmed.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed))) {
      return "Enter a valid email address.";
    }
  }
  if (name === "startDate" && required) {
    if (!isValidIsoDate(trimmed)) {
      return "Enter a valid subscription start date.";
    }
  }
  if (name === "endDate" && required) {
    if (!isValidIsoDate(trimmed)) {
      return "Enter a valid subscription end date.";
    }
    if (otherValue && trimmed <= otherValue) {
      return "End date must be after the subscription start date.";
    }
  }
  if (name === "loginUsername" && required) {
    if (!trimmed) return "Username is required.";
    return /^[A-Za-z0-9._@+-]{3,150}$/.test(trimmed)
      ? ""
      : "Username must be 3 to 150 letters, numbers, or . _ @ + - characters.";
  }
  if (name === "loginPassword" && required) {
    if (value.length < 8 || new TextEncoder().encode(value).length > 72) {
      return "Password must be at least 8 characters and no more than 72 bytes.";
    }
  }
  if (name === "confirmPassword" && required && value !== otherValue) {
    return "Password and confirm password do not match.";
  }
  return "";
}

function addDays(dateValue, days) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || !Number.isSafeInteger(days) || days < 0) return "";
  const [year, month, day] = dateValue.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== dateValue) return "";
  date.setUTCDate(date.getUTCDate() + days);
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() > 9999) return "";
  return date.toISOString().slice(0, 10);
}

function estimatedEndDate(startDate, duration, trialDays = 0, durationDays = 0) {
  const subscriptionStartDate = addDays(startDate, trialDays);
  if (!subscriptionStartDate) return "";
  if (duration === "lifetime") return "";
  if (duration === "days") return addDays(subscriptionStartDate, durationDays);
  const months = { monthly: 1, quarterly: 3, half_yearly: 6, yearly: 12 }[duration];
  if (!months) return "";
  const [year, month, day] = subscriptionStartDate.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1, day));
  if (start.toISOString().slice(0, 10) !== subscriptionStartDate) return "";
  const end = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, lastDay));
  return end.toISOString().slice(0, 10);
}

function getPlanType(plan) {
  const planType = String(plan?.plan_type || "").trim().toLowerCase();
  if (planType === "lifetime") return "lifetime";
  return planType === "trial" || Number(plan?.trial_days) > 0 ? "trial" : "live";
}

function createInitialForm(shop) {
  return {
    shopName: shop?.shop_name || "",
    hospitalType: shop?.hospital_type || "",
    hospitalRegistrationNumber: shop?.registration_number || "",
    establishedYear: shop?.established_year ? String(shop.established_year) : "",
    ownerName: shop?.owner_name || "",
    mobile: String(shop?.mobile || "").replace(/\D/g, "").slice(-10),
    email: shop?.email || "",
    loginUsername: shop?.owner_username || "",
    loginPassword: mobileLoginPassword(shop?.mobile),
    confirmPassword: mobileLoginPassword(shop?.mobile),
    aadhaarNumber: shop?.aadhaar_number || "",
    gstNumber: shop?.gst_number || "",
    address: shop?.address || "",
    city: shop?.city || "",
    district: shop?.district || "",
    state: shop?.state || "Tamil Nadu",
    pincode: shop?.pincode || "",
    departments: parseStringArray(shop?.departments),
    workingDays: parseStringArray(shop?.working_days),
    openingTime: String(shop?.opening_time || "").slice(0, 5),
    closingTime: String(shop?.closing_time || "").slice(0, 5),
    maxBranches: shop?.max_branches || 1,
    maxStaff: shop?.max_staff || 1,
    notes: shop?.notes || "",
    status: shop?.status || "pending",
    planId: "",
    duration: "monthly",
    startDate: today(),
    endDate: ""
  };
}

const inputClass = "superadmin-profile-input mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition";
const glassInputClass = "portal-dark-input mt-1.5 w-full rounded-xl border border-white/20 bg-white/[0.08] px-3.5 py-2.5 text-sm font-medium text-white placeholder:text-white/45 backdrop-blur-md outline-none transition hover:border-white/35 focus:border-[#5FE3D4] focus:bg-white/[0.14] focus:ring-4 focus:ring-[#35C9B9]/20";
const labelClass = "superadmin-profile-label text-xs font-semibold uppercase tracking-wide";
const glassLabelClass = "text-[11px] font-semibold uppercase tracking-[0.08em] text-white/85";

function Field({
  label, name, value, onChange, onBlur, error, required, type = "text", placeholder,
  min, max, maxLength, inputMode, autoCapitalize, list, glass = false
}) {
  const activeInput = glass ? glassInputClass : inputClass;
  const activeErrorBorder = glass
    ? "border-rose-400/70 focus:border-rose-400 focus:ring-rose-400/20"
    : "border-rose-500 focus:border-rose-500 focus:ring-rose-100";
  return (
    <label className={glass ? glassLabelClass : labelClass}>
      {label}{required && <span className={`ml-1 ${glass ? "text-rose-400" : "text-rose-600"}`}>*</span>}
      <input
        className={`${activeInput} ${type === "date" && glass ? "[color-scheme:dark]" : ""} ${error ? activeErrorBorder : ""}`}
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${name}-error` : undefined}
        required={required}
        placeholder={placeholder}
        min={min}
        max={max}
        maxLength={maxLength}
        inputMode={inputMode}
        autoCapitalize={autoCapitalize}
        list={list}
      />
      <span id={`${name}-error`} aria-live="polite" className={`mt-0.5 block h-5 overflow-hidden text-[11px] leading-4 font-medium normal-case tracking-normal ${error ? (glass ? "text-rose-300" : "text-rose-700") : "invisible"}`}>{error || " "}</span>
    </label>
  );
}

function FileField({ label, name, accept, multiple = false, files, onChange, hint, registrationMode = false, className = "" }) {
  const selectedFiles = Array.isArray(files) ? files : files ? [files] : [];
  return (
    <label className={`block text-xs font-semibold ${registrationMode ? "uppercase tracking-[0.08em] text-white/85" : "text-stone-700"} ${className}`}>
      {label}
      {registrationMode ? (
        <span className="relative mt-1.5 flex min-h-[84px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#5FE3D4]/45 bg-[#5FE3D4]/[0.08] px-4 py-3 text-center text-[#DFFBF7] normal-case tracking-normal backdrop-blur-md transition hover:border-[#5FE3D4]/75 hover:bg-[#5FE3D4]/[0.14]">
          <input className="absolute inset-0 h-full w-full cursor-pointer opacity-0" type="file" name={name} accept={accept} multiple={multiple} onChange={onChange} />
          <UploadCloud size={24} className="text-[#5FE3D4]" aria-hidden="true" />
          <span className="mt-1 text-sm font-semibold text-white">Choose File</span>
          <span className="mt-0.5 text-[11px] font-normal text-[#C5DBED]">{selectedFiles.length ? selectedFiles.map((file) => file.name).join(", ") : hint || "No file chosen"}</span>
        </span>
      ) : (
        <input
          className="superadmin-profile-input mt-1.5 block w-full rounded-xl border px-3 py-2.5 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[color-mix(in_srgb,var(--color-accent-light)_28%,white)] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[var(--color-primary-dark)]"
          type="file"
          name={name}
          accept={accept}
          multiple={multiple}
          onChange={onChange}
        />
      )}
      {!registrationMode && <span className="superadmin-text-muted mt-1 block text-[11px] font-normal">{hint}</span>}
      {!registrationMode && selectedFiles.length > 0 && (
        <span className="superadmin-dashboard-link mt-1 block truncate text-[11px] font-semibold">
          {selectedFiles.map((file) => file.name).join(", ")}
        </span>
      )}
    </label>
  );
}

function PasswordField({ label, name, value, onChange, onBlur, error, visible, onToggle, placeholder, glass = false }) {
  const activeInput = glass ? glassInputClass : inputClass;
  const activeErrorBorder = glass
    ? "border-rose-400/70 focus:border-rose-400 focus:ring-rose-400/20"
    : "border-rose-500 focus:border-rose-500 focus:ring-rose-100";
  return (
    <label className={`block ${glass ? glassLabelClass : labelClass}`}>
      {label}<span className={`ml-1 ${glass ? "text-rose-400" : "text-rose-600"}`}>*</span>
      <span className="relative block">
        <input
          className={`${activeInput} pr-11 ${error ? activeErrorBorder : ""}`}
          type={visible ? "text" : "password"}
          name={name}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${name}-error` : undefined}
          required
          placeholder={placeholder}
          autoComplete="new-password"
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          aria-pressed={visible}
          className={glass
            ? "absolute right-2 top-[calc(50%+3px)] -translate-y-1/2 cursor-pointer rounded-lg p-2 text-white/65 transition hover:bg-white/15 hover:text-white focus:outline-none"
            : "superadmin-profile-eye-btn absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 focus:outline-none"}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </span>
      <span id={`${name}-error`} aria-live="polite" className={`mt-0.5 block h-5 overflow-hidden text-[11px] leading-4 font-medium normal-case tracking-normal ${error ? (glass ? "text-rose-300" : "text-rose-700") : "invisible"}`}>{error || " "}</span>
    </label>
  );
}

const TABS = [
  { id: "personal", label: "Personal Details", icon: UserRound },
  { id: "shop", label: "Branch Details", icon: Store },
  { id: "departments", label: "Departments", icon: Stethoscope },
  { id: "documents", label: "Hospital Documents", icon: FileText },
  { id: "subscription", label: "Subscription", icon: Layers3 },
  { id: "login", label: "Review & Submit", icon: CheckCircle2 }
];

export default function AddHospital({
  mode = "create",
  initialShop = null,
  plans = [],
  submitting = false,
  registrationMode = false,
  onCancel,
  onSubmit
}) {
  const [form, setForm] = useState(() => {
    const initialForm = createInitialForm(initialShop);
    return registrationMode
      ? { ...initialForm, loginPassword: "", confirmPassword: "" }
      : initialForm;
  });
  const [customDepartments, setCustomDepartments] = useState(() => (
    parseStringArray(initialShop?.departments)
      .filter((department) => !HOSPITAL_DEPARTMENTS.includes(department))
  ));
  const [customDepartment, setCustomDepartment] = useState("");
  const [files, setFiles] = useState({
    profilePhoto: null,
    hospitalLogo: null,
    ...Object.fromEntries(HOSPITAL_DOCUMENT_FIELDS.map(({ name, multiple }) => [name, multiple ? [] : null]))
  });
  const [existingDocuments, setExistingDocuments] = useState([]);
  const [shopDetails, setShopDetails] = useState(initialShop);
  const [shopDetailsLoading, setShopDetailsLoading] = useState(mode === "edit" && Boolean(initialShop?.id));
  const [shopDetailsError, setShopDetailsError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [currentLocation, setCurrentLocation] = useState("");
  const [fetchingLocation, setFetchingLocation] = useState(false);
  const [activeTab, setActiveTab] = useState("personal");
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const isEditing = mode === "edit";

  const activePlans = useMemo(
    () => plans.filter((plan) => {
      const isActive = String(plan.status || "active").toLowerCase() === "active";
      if (!isActive) return false;
      return registrationMode ? getPlanType(plan) === "trial" : true;
    }),
    [plans, registrationMode],
  );

  const selectedPlan = useMemo(
    () => activePlans.find((plan) => String(plan.id) === String(form.planId)) || null,
    [activePlans, form.planId],
  );

  const selectedPlanType = getPlanType(selectedPlan);
  const durationOptions = useMemo(() => {
    if (!selectedPlan) return [];
    if (selectedPlanType === "trial") {
      return [{ value: "days", label: `${selectedPlan.trial_days || 0} Days Trial` }];
    }
    if (selectedPlanType === "lifetime") {
      return [{ value: "lifetime", label: "Lifetime / No Expiry" }];
    }
    const options = [
      ["monthly", "Monthly", selectedPlan.monthly_price],
      ["quarterly", "Quarterly", selectedPlan.quarterly_price],
      ["half_yearly", "Half-Yearly", selectedPlan.half_yearly_price],
      ["yearly", "Yearly", selectedPlan.yearly_price],
    ]
      .filter(([, , price]) => Number(price) > 0)
      .map(([value, label, price]) => ({ value, label: `${label} - ₹${Number(price).toLocaleString("en-IN")}` }));
    if (Number(selectedPlan.duration_days) > 0 && Number(selectedPlan.days_price) > 0) {
      options.push({
        value: "days",
        label: `${selectedPlan.duration_days} Days - ₹${Number(selectedPlan.days_price).toLocaleString("en-IN")}`,
      });
    }
    return options;
  }, [selectedPlan, selectedPlanType]);

  useEffect(() => {
    if (isEditing || form.planId || !activePlans.length) return;
    const firstPlan = activePlans[0];
    const firstType = getPlanType(firstPlan);
    setForm((current) => ({
      ...current,
      planId: String(firstPlan.id),
      duration: firstType === "trial" ? "days" : firstType === "lifetime" ? "lifetime" : "monthly",
    }));
  }, [activePlans, form.planId, isEditing]);

  useEffect(() => {
    if (!durationOptions.length) return;
    if (!durationOptions.some((option) => option.value === form.duration)) {
      setForm((current) => ({ ...current, duration: durationOptions[0].value }));
    }
  }, [durationOptions, form.duration]);

  useEffect(() => {
    if (!isEditing || !initialShop?.id) return undefined;
    let active = true;
    api.get(`/super-admin/hospital-branches/${initialShop.id}`)
      .then(({ data }) => {
        if (active) {
          setShopDetails(data.shop);
          setForm(createInitialForm(data.shop));
          setCustomDepartments(parseStringArray(data.shop?.departments)
            .filter((department) => !HOSPITAL_DEPARTMENTS.includes(department)));
          setExistingDocuments(data.shop?.documents || []);
        }
      })
      .catch((error) => {
        if (active) {
          const message = error.response?.data?.message || "Could not load full branch details.";
          setShopDetailsError(message);
          toast.error(message);
        }
      })
      .finally(() => {
        if (active) setShopDetailsLoading(false);
      });
    return () => { active = false; };
  }, [initialShop?.id, isEditing]);


  const handleChange = (event) => {
    const { name } = event.target;
    const value = name === "mobile"
      ? event.target.value.replace(/\D/g, "").slice(0, 10)
      : event.target.value;
    setForm((current) => {
      if (name === "planId") {
        const plan = activePlans.find((item) => String(item.id) === String(value));
        const planType = getPlanType(plan);
        return {
          ...current,
          planId: value,
          duration: planType === "trial"
            ? "days"
            : planType === "lifetime"
              ? "lifetime"
              : "monthly",
          endDate: "",
        };
      }
      if (name === "ownerName") {
        const autoUsername = usernameFromOwnerName(current.ownerName);
        const shouldUpdateUsername = !current.loginUsername || current.loginUsername === autoUsername;
        return {
          ...current,
          ownerName: value,
          loginUsername: shouldUpdateUsername ? usernameFromOwnerName(value) : current.loginUsername
        };
      }
      if (name !== "mobile") return { ...current, [name]: value };

      const currentMobilePassword = mobileLoginPassword(current.mobile);
      return {
        ...current,
        mobile: value,
        loginPassword: !current.loginPassword || current.loginPassword === currentMobilePassword
          ? mobileLoginPassword(value)
          : current.loginPassword,
        confirmPassword: !current.confirmPassword || current.confirmPassword === currentMobilePassword
          ? mobileLoginPassword(value)
          : current.confirmPassword
      };
    });
    setFieldErrors((current) => {
      const fieldsToClear = ["startDate", "duration", "planId"].includes(name)
        ? [name, "endDate"]
        : [name];
      if (!fieldsToClear.some((field) => current[field])) return current;
      const next = { ...current };
      fieldsToClear.forEach((field) => delete next[field]);
      return next;
    });
    setFormError("");
  };

  const handleFieldBlur = (event) => {
    const { name, value } = event.target;
    const required = ["aadhaarNumber", "address", "city", "state", "district", "hospitalType", "hospitalRegistrationNumber"].includes(name)
      || (!isEditing && ["email", "loginUsername", "loginPassword", "confirmPassword"].includes(name));
    const error = validateField(name, value, {
      required,
      otherValue: name === "confirmPassword" ? form.loginPassword : form.confirmPassword
    });
    setFieldErrors((current) => ({ ...current, [name]: error }));
  };

  const handleFileChange = (name, event) => {
    const selected = Array.from(event.target.files || []);
    const isImageUpload = ["profilePhoto", "hospitalLogo"].includes(name);
    const maxFileSize = isImageUpload ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
    const label = name === "hospitalLogo"
      ? "Hospital logos"
      : name === "profilePhoto"
        ? "Profile photos"
        : "Hospital documents";
    if (selected.some((file) => file.size > maxFileSize)) {
      setFormError(`${label} must be ${isImageUpload ? "5" : "10"} MB or smaller.`);
      event.target.value = "";
      return;
    }
    const allowedTypes = isImageUpload
      ? ["image/jpeg", "image/png"]
      : ["application/pdf", "image/jpeg", "image/png", "image/gif", "image/webp"];
    if (selected.some((file) => !allowedTypes.includes(file.type))) {
      setFormError(isImageUpload
        ? `${label} must be JPG or PNG images.`
        : "Hospital documents must be PDF, JPG, PNG, GIF, or WEBP files.");
      event.target.value = "";
      return;
    }
    setFiles((current) => ({
      ...current,
      [name]: name === "otherDocuments" ? selected : selected[0] || null
    }));
    setFormError("");
    event.target.value = "";
  };

  const toggleDepartment = (department) => {
    setForm((current) => ({
      ...current,
      departments: current.departments.includes(department)
        ? current.departments.filter((selected) => selected !== department)
        : [...current.departments, department]
    }));
  };

  const addCustomDepartment = () => {
    const value = customDepartment.trim();
    if (!value) return;
    const existing = [...HOSPITAL_DEPARTMENTS, ...customDepartments]
      .find((department) => department.toLowerCase() === value.toLowerCase());
    const department = existing || value;
    if (!existing) setCustomDepartments((current) => [...current, department]);
    setForm((current) => ({
      ...current,
      departments: current.departments.some((selected) => selected.toLowerCase() === department.toLowerCase())
        ? current.departments
        : [...current.departments, department]
    }));
    setCustomDepartment("");
  };

  const toggleWorkingDay = (day) => {
    setForm((current) => ({
      ...current,
      workingDays: current.workingDays.includes(day)
        ? current.workingDays.filter((selected) => selected !== day)
        : [...current.workingDays, day]
    }));
  };

  const fetchCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Location is not supported by this browser.");
      return;
    }
    setFetchingLocation(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const lookupLocation = async () => {
          const controller = new AbortController();
          const timeout = window.setTimeout(() => controller.abort(), 10000);
          try {
            const params = new URLSearchParams({
              format: "jsonv2",
              addressdetails: "1",
              lat: String(coords.latitude),
              lon: String(coords.longitude)
            });
            const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, {
              headers: { "Accept-Language": "en" },
              signal: controller.signal
            });
            if (!response.ok) throw new Error("OpenStreetMap could not look up this location. Please try again.");

            const result = await response.json();
            if (!result || typeof result !== "object" || !result.address) {
              throw new Error("No address details were found for this location.");
            }

            const address = result.address;
            const street = [address.house_number, address.road || address.pedestrian || address.residential]
              .filter(Boolean)
              .join(" ");
            const locality = address.neighbourhood || address.suburb || address.quarter;
            const shopAddress = [street, locality].filter(Boolean).join(", ") || result.display_name || "";
            const city = address.city || address.town || address.village || address.municipality
              || address.city_district || address.county || "";
            const district = address.state_district || address.district || address.county || address.city_district || "";
            const state = matchIndianState(address.state);
            const postalCode = String(address.postcode || "").replace(/\D/g, "");
            const pincode = /^[1-9]\d{5}$/.test(postalCode) ? postalCode : "";

            setForm((current) => ({
              ...current,
              address: shopAddress,
              city,
              district,
              state,
              pincode
            }));
            setCurrentLocation("Location fields filled where available. Please verify them before saving.");
            setFormError("");
            toast.success("Current location added. Please verify the address details.");
          } catch (error) {
            const message = error && error.name === "AbortError"
              ? "Location lookup timed out. Please try again."
              : error instanceof TypeError
                ? "Could not connect to OpenStreetMap. Please try again."
                : error instanceof Error
                  ? error.message
                  : "Could not look up this location.";
            toast.error(message);
          } finally {
            window.clearTimeout(timeout);
            setFetchingLocation(false);
          }
        };
        lookupLocation();
      },
      (error) => {
        const message = error.code === error.PERMISSION_DENIED
          ? "Location permission was denied. Allow location access in your browser and try again."
          : error.code === error.POSITION_UNAVAILABLE
            ? "Your current location is unavailable."
            : "Location request timed out. Please try again.";
        toast.error(message);
        setFetchingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const downloadDocument = async (document) => {
    try {
      const { data } = await api.get(
        `/super-admin/hospital-branches/${initialShop.id}/documents/${document.id}`,
        { responseType: "blob" }
      );
      const url = window.URL.createObjectURL(data);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = document.original_name;
      link.click();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not download this document.");
    }
  };

  const validateTabs = (tabs) => {
    const fieldsByTab = {
      personal: [["ownerName", true], ["mobile", true], ["email", !isEditing], ["aadhaarNumber", true]],
      shop: [["shopName", true], ["hospitalType", true], ["hospitalRegistrationNumber", true], ["establishedYear", false], ["address", true], ["city", true], ["district", true], ["state", true], ["gstNumber", false], ["pincode", !isEditing]],
      departments: [],
      documents: [],
      subscription: [["planId", !isEditing], ["startDate", !isEditing]],
      login: [
        ["loginUsername", !isEditing],
        ["loginPassword", !isEditing],
        ["confirmPassword", !isEditing]
      ]
    };
    const errors = {};
    let firstInvalidTab = "";

    for (const tab of tabs) {
      for (const [name, required] of fieldsByTab[tab] || []) {
        const error = validateField(name, form[name], {
          required,
          otherValue: name === "confirmPassword" ? form.loginPassword : form.confirmPassword
        });
        if (error) {
          errors[name] = error;
          if (!firstInvalidTab) firstInvalidTab = tab;
        }
      }
    }

    setFieldErrors(errors);
    if (firstInvalidTab) {
      setActiveTab(firstInvalidTab);
      setFormError("Please correct the highlighted fields before continuing.");
      return false;
    }
    return true;
  };

  const submit = (event) => {
    event.preventDefault();
    if (shopDetailsLoading || shopDetailsError) return;
    if (activeTabIndex !== TABS.length - 1) {
      if (!validateTabs([activeTab])) return;
      setActiveTab(TABS[activeTabIndex + 1].id);
      setFormError("");
      return;
    }
    if (!validateTabs(["personal", "shop", "departments", "documents", "subscription", "login"])) return;
    const requiredFields = [
      ["ownerName", "personal", "Manager name is required."],
      ["shopName", "shop", "Hospital branch name is required."],
      ["hospitalType", "shop", "Hospital type is required."],
      ["hospitalRegistrationNumber", "shop", "Hospital registration number is required."]
    ];
    const missingField = requiredFields.find(([name]) => !String(form[name] || "").trim());
    if (missingField) {
      setActiveTab(missingField[1]);
      setFormError(missingField[2]);
      return;
    }
    const shop = {
      shopName: form.shopName.trim(),
      hospitalType: form.hospitalType,
      hospitalRegistrationNumber: form.hospitalRegistrationNumber.trim(),
      establishedYear: form.establishedYear,
      ownerName: form.ownerName.trim(),
      mobile: form.mobile.trim(),
      email: form.email.trim(),
      aadhaarNumber: form.aadhaarNumber.trim(),
      ...(isEditing ? {} : {
        credentials: {
          username: form.loginUsername.trim(),
          password: form.loginPassword
        }
      }),
      gstNumber: form.gstNumber.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      district: form.district.trim(),
      state: INDIAN_STATES_AND_UTS.find((state) => state.toLowerCase() === form.state.trim().toLowerCase()) || form.state.trim(),
      pincode: form.pincode.trim(),
      departments: form.departments,
      workingDays: form.workingDays,
      openingTime: form.openingTime,
      closingTime: form.closingTime,
      maxBranches: isEditing ? (initialShop?.max_branches || 1) : 1,
      maxStaff: isEditing ? (initialShop?.max_staff || 1) : 1,
      notes: form.notes.trim(),
      documents: files,
      ...(!isEditing && form.planId ? {
        subscription: {
          planId: Number(form.planId),
          duration: form.duration,
          startDate: form.startDate,
          endDate: selectedPlanType === "lifetime"
            ? null
            : estimatedEndDate(
                form.startDate,
                form.duration,
                selectedPlanType === "trial" ? Number(selectedPlan?.trial_days || 0) : 0,
                form.duration === "days" ? Number(selectedPlan?.duration_days || 0) : 0,
              ) || null,
        },
      } : {}),
    };
    onSubmit(shop);
  };

  const activeInputClass = registrationMode ? glassInputClass : inputClass;
  const activeLabelClass = registrationMode ? glassLabelClass : labelClass;
  const sectionClass = registrationMode
    ? "min-h-0 flex-1 rounded-2xl border-0 bg-transparent p-4 sm:p-6"
    : "rounded-2xl border border-stone-200 bg-white p-4 sm:p-5";
  const activeTabIndex = TABS.findIndex((tab) => tab.id === activeTab);
  const tabNavigation = (
    <div className={registrationMode
      ? "grid grid-cols-3 gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] p-1.5 backdrop-blur-xl sm:grid-cols-6"
      : "superadmin-shop-view-shell grid grid-cols-3 gap-1 rounded-2xl border p-1 sm:grid-cols-6"} role="tablist" aria-label="Hospital branch form sections">
      {TABS.map(({ id, label, icon: Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            id={`gold-shop-tab-${id}`}
            aria-selected={isActive}
            aria-controls={`gold-shop-panel-${id}`}
            disabled={shopDetailsLoading || Boolean(shopDetailsError)}
            onClick={() => { setActiveTab(id); setFormError(""); }}
            className={registrationMode
              ? `inline-flex min-w-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 py-2.5 text-center text-[10px] font-semibold transition sm:gap-2 sm:px-3 sm:py-2.5 sm:text-xs ${isActive ? "bg-gradient-to-r from-[#009E93] via-[#008EA8] to-[#0872B2] text-white shadow-[0_8px_20px_-8px_rgba(0,169,157,0.7)] ring-1 ring-inset ring-white/25" : "text-white/70 hover:bg-white/[0.08] hover:text-white"}`
              : `inline-flex min-h-9 whitespace-normal items-center justify-center gap-0 rounded-xl px-0 py-1 text-[8px] font-bold transition sm:whitespace-nowrap sm:gap-1 sm:px-1 sm:text-[10px] lg:text-xs ${isActive ? "superadmin-shop-view-active" : "superadmin-text-muted hover:bg-white/70"}`}
          >
            {registrationMode ? (
              <><Icon size={15} className="hidden shrink-0 sm:block" /><span className="truncate">{label}</span></>
            ) : (
              <><Icon size={15} />{label}</>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className={registrationMode ? "relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden" : "superadmin-modal-backdrop fixed inset-0 z-[120] flex h-screen items-center justify-center overflow-hidden backdrop-blur-sm [height:100dvh]"}>
      <section
        role={registrationMode ? "region" : "dialog"}
        aria-modal={registrationMode ? undefined : "true"}
        aria-label={registrationMode ? "Hospital branch registration form" : undefined}
        aria-labelledby={registrationMode ? undefined : "gold-shop-form-title"}
        className={registrationMode
          ? "flex max-h-[90dvh] w-full flex-col overflow-hidden"
          : "superadmin-modal-shell flex h-[90vh] min-h-0 w-full max-w-4xl flex-col overflow-hidden rounded-none sm:rounded-3xl [height:90dvh]"}
      >
        {registrationMode ? (
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-white/10 px-5 pb-4 pt-5 sm:px-7">
            <div>
              <p className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#5FE3D4]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#5FE3D4] shadow-[0_0_8px_#5FE3D4]" />
                Q Techx Hospital Onboarding
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
                Register New Hospital
              </h2>
              <p className="mt-0.5 text-xs text-[#C5DBED] sm:text-sm">
                Submit your branch details for Super Admin review and activation.
              </p>
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close registration modal"
              className="shrink-0 cursor-pointer rounded-full border border-white/15 bg-white/[0.07] p-2 text-white/80 backdrop-blur-sm transition hover:border-white/30 hover:bg-white/[0.15] hover:text-white"
            >
              <X size={18} />
            </button>
          </header>
        ) : (
          <header className="superadmin-modal-header flex shrink-0 items-start justify-between gap-4 px-5 py-5 sm:px-7">
            <div>
              <p className="superadmin-dashboard-accent text-xs font-semibold uppercase tracking-[0.18em]">Hospital Branch Management</p>
              <h2 id="gold-shop-form-title" className="mt-1 text-xl font-bold text-white sm:text-2xl">
                {isEditing ? "Edit Hospital Branch" : "Add Hospital Branch"}
              </h2>
              <p className="superadmin-profile-hero-email mt-1 text-sm">
                {isEditing ? "Update administrator, address, hospital, and document information." : "Register a Q Techx Hospital branch and login details."}
              </p>
            </div>
            <button type="button" onClick={onCancel} aria-label="Close form" className="superadmin-modal-close rounded-full p-2 transition">
              <X size={20} />
            </button>
          </header>
        )}

        <form noValidate onSubmit={(event) => submit(event)} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {registrationMode && <div className="shrink-0 px-5 pt-4 sm:px-7">{tabNavigation}</div>}
          {!registrationMode && <div className="shrink-0 border-b border-stone-200 px-4 py-3 sm:px-6">{tabNavigation}</div>}
          <div className={registrationMode ? "min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-7" : "flex min-h-0 flex-1 flex-col overflow-y-auto p-4 sm:p-6"}>
          <div className={registrationMode ? "space-y-3" : "w-full space-y-3"}>
          {shopDetailsLoading && <p role="status" className="rounded-xl bg-stone-100 px-4 py-3 text-sm text-stone-600">Loading full branch details…</p>}
          {shopDetailsError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">Could not load full branch details. Close the form and try again.</p>}
          <fieldset disabled={shopDetailsLoading || Boolean(shopDetailsError)} className="contents">
          {(!registrationMode || formError) && (
            <p role="alert" aria-live="polite" className={`flex min-h-9 items-center overflow-hidden rounded-xl border px-3 py-2 text-xs ${formError ? (registrationMode ? "border-rose-400/40 bg-rose-500/20 text-red-100 backdrop-blur-md" : "border-rose-200 bg-rose-50 text-rose-800") : "invisible border-transparent"}`}>{formError || " "}</p>
          )}

          <div className={registrationMode ? "flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-white/[0.05] shadow-[0_12px_32px_-12px_rgba(2,12,28,0.45)] backdrop-blur-xl" : "contents"}>
            <section id="gold-shop-panel-personal" role="tabpanel" aria-labelledby="gold-shop-tab-personal" hidden={activeTab !== "personal"} className={sectionClass}>
              {!registrationMode && <h3 className="mb-4 font-bold text-stone-800">Personal Details</h3>}
              <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
                <Field glass={registrationMode} label="Manager Name" name="ownerName" value={form.ownerName} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.ownerName} required maxLength={150} placeholder="Full name" />
                <Field glass={registrationMode} label="Mobile number" name="mobile" value={form.mobile} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.mobile} required type="text" inputMode="numeric" maxLength={10} placeholder="9876543210" />
                <Field glass={registrationMode} label="Email ID" name="email" value={form.email} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.email} required={!isEditing} type="email" maxLength={255} placeholder="branch@qtechxhospital.in" />
                <Field glass={registrationMode} label="Aadhaar number" name="aadhaarNumber" value={form.aadhaarNumber} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.aadhaarNumber} required type="text" inputMode="numeric" maxLength={12} placeholder="12-digit Aadhaar number" />
                <FileField label="Profile photo" name="profilePhoto" accept="image/png,image/jpeg,.png,.jpg,.jpeg" files={files.profilePhoto} onChange={(event) => handleFileChange("profilePhoto", event)} hint="JPG or PNG, up to 5 MB." registrationMode={registrationMode} className="sm:col-span-2" />
              </div>
            </section>

            <section id="gold-shop-panel-shop" role="tabpanel" aria-labelledby="gold-shop-tab-shop" hidden={activeTab !== "shop"} className={registrationMode ? "flex min-h-0 flex-1 flex-col" : "space-y-2"}>
              <div className={sectionClass}>
                <div className="mb-4 flex items-center justify-between gap-4">
                  <div>
                    {!registrationMode && <><h3 className="font-bold text-stone-800">Hospital Branch Details</h3><p className="mt-1 text-xs text-stone-500">Code uses your configured Q Techx Hospital prefix and sequence (for example, QT-HP-001).</p></>}
                    {registrationMode && <p className="text-xs text-[#C5DBED]">Branch code will be auto-generated after registration.</p>}
                  </div>
                  <span className={registrationMode ? "rounded-full border border-[#5FE3D4]/35 bg-[#5FE3D4]/15 px-3 py-1 text-[10px] font-bold tracking-wider text-[#7BE9DD]" : "superadmin-dashboard-badge-accent rounded-full border px-3 py-1 text-xs font-bold tracking-wide"}>AUTO-ID</span>
                </div>
                <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
                  <Field glass={registrationMode} label="Branch name" name="shopName" value={form.shopName} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.shopName} required maxLength={150} placeholder="e.g. Q Techx Hospital Anna Nagar Branch" />
                  <label className={activeLabelClass}>
                    Hospital Type<span className={`ml-1 ${registrationMode ? "text-rose-400" : "text-rose-600"}`}>*</span>
                    <select
                      name="hospitalType"
                      value={form.hospitalType}
                      onChange={handleChange}
                      onBlur={handleFieldBlur}
                      aria-invalid={Boolean(fieldErrors.hospitalType)}
                      aria-describedby={fieldErrors.hospitalType ? "hospitalType-error" : undefined}
                      required
                      className={`${activeInputClass} cursor-pointer ${fieldErrors.hospitalType
                        ? (registrationMode ? "border-rose-400/70 focus:border-rose-400 focus:ring-rose-400/20" : "border-rose-500 focus:border-rose-500 focus:ring-rose-100")
                        : ""}`}
                    >
                      <option value="" className={registrationMode ? "bg-[#082B59] text-white/60" : undefined}>Select hospital type</option>
                      {HOSPITAL_TYPES.map((hospitalType) => (
                        <option key={hospitalType} value={hospitalType} className={registrationMode ? "bg-[#082B59] text-white" : undefined}>{hospitalType}</option>
                      ))}
                    </select>
                    <span id="hospitalType-error" aria-live="polite" className={`mt-0.5 block h-5 overflow-hidden text-[11px] leading-4 font-medium normal-case tracking-normal ${fieldErrors.hospitalType ? (registrationMode ? "text-rose-300" : "text-rose-700") : "invisible"}`}>{fieldErrors.hospitalType || " "}</span>
                  </label>
                  <Field glass={registrationMode} label="Hospital Registration Number" name="hospitalRegistrationNumber" value={form.hospitalRegistrationNumber} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.hospitalRegistrationNumber} required maxLength={100} placeholder="Enter registration number" />
                  <Field glass={registrationMode} label="Established Year" name="establishedYear" value={form.establishedYear} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.establishedYear} type="number" min={1800} max={CURRENT_YEAR} placeholder="e.g. 2005" />
                  <FileField
                    label="Hospital Logo"
                    name="hospitalLogo"
                    accept="image/png,image/jpeg,.png,.jpg,.jpeg"
                    files={files.hospitalLogo}
                    onChange={(event) => handleFileChange("hospitalLogo", event)}
                    hint="JPG or PNG, up to 5 MB."
                    registrationMode={registrationMode}
                  />
                  <Field glass={registrationMode} label="GST number" name="gstNumber" value={form.gstNumber} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.gstNumber} maxLength={15} autoCapitalize="characters" placeholder="15-character GSTIN" />
                  <div className="sm:col-span-2">
                    <p className={activeLabelClass}>Hospital Working Days</p>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {HOSPITAL_WORKING_DAYS.map((day) => (
                        <label key={day} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium normal-case tracking-normal ${registrationMode ? "border-white/15 bg-white/[0.04] text-[#DFFBF7]" : "border-stone-200 text-stone-700"}`}>
                          <input
                            type="checkbox"
                            checked={form.workingDays.includes(day)}
                            onChange={() => toggleWorkingDay(day)}
                            className="h-4 w-4 rounded border-stone-300 accent-teal-700"
                          />
                          <span>{day}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="grid gap-x-4 gap-y-2 sm:col-span-2 sm:grid-cols-2">
                    <Field glass={registrationMode} label="Open Time" name="openingTime" value={form.openingTime} onChange={handleChange} onBlur={handleFieldBlur} type="time" />
                    <Field glass={registrationMode} label="Close Time" name="closingTime" value={form.closingTime} onChange={handleChange} onBlur={handleFieldBlur} type="time" />
                  </div>
                  <div className="grid gap-x-4 gap-y-2 sm:col-span-2 sm:grid-cols-2">
                    <Field glass={registrationMode} label="City" name="city" value={form.city} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.city} required maxLength={100} placeholder="City" />
                    <Field glass={registrationMode} label="District" name="district" value={form.district} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.district} required maxLength={100} placeholder="District" />
                    <Field glass={registrationMode} label="State" name="state" value={form.state} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.state} required list="indian-state-options" placeholder="Type to search states" />
                    <datalist id="indian-state-options">
                      {INDIAN_STATES_AND_UTS.map((state) => <option key={state} value={state} />)}
                    </datalist>
                    <Field glass={registrationMode} label="Pincode" name="pincode" value={form.pincode} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.pincode} required={!isEditing} inputMode="numeric" maxLength={6} placeholder="6-digit pincode" />
                  </div>
                  <label className={`${activeLabelClass} sm:col-span-2`}>
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span>Branch address<span className={`ml-1 ${registrationMode ? "text-rose-400" : "text-rose-600"}`}>*</span></span>
                      <button type="button" onClick={fetchCurrentLocation} disabled={fetchingLocation} className={registrationMode ? "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#5FE3D4]/40 bg-[#5FE3D4]/12 px-2.5 py-1.5 text-[11px] font-bold normal-case tracking-normal text-[#7BE9DD] transition hover:bg-[#5FE3D4]/20 disabled:cursor-wait disabled:opacity-60" : "superadmin-action-pill inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold normal-case tracking-normal transition disabled:cursor-wait disabled:opacity-60"}>
                        <MapPin size={13} />{fetchingLocation ? "Fetching location…" : "Fetch current location"}
                      </button>
                    </span>
                    <textarea aria-invalid={Boolean(fieldErrors.address)} aria-describedby={fieldErrors.address ? "address-error" : undefined} required maxLength={5000} className={`${activeInputClass} min-h-24 resize-y ${fieldErrors.address ? (registrationMode ? "border-rose-400/70 focus:border-rose-400 focus:ring-rose-400/20" : "border-rose-500 focus:border-rose-500 focus:ring-rose-100") : ""}`} name="address" value={form.address} onChange={handleChange} onBlur={handleFieldBlur} rows={3} placeholder="Street address / hospital branch" />
                    <span id="address-error" aria-live="polite" className={`mt-0.5 block h-5 overflow-hidden text-[11px] leading-4 font-medium normal-case tracking-normal ${fieldErrors.address ? (registrationMode ? "text-rose-300" : "text-rose-700") : "invisible"}`}>{fieldErrors.address || " "}</span>
                    {currentLocation && <span className={`mt-1 block text-[11px] font-normal normal-case tracking-normal ${registrationMode ? "text-[#B8D0E4]" : "text-stone-500"}`}>{currentLocation} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="font-semibold underline">© OpenStreetMap contributors</a></span>}
                  </label>
                  {!registrationMode && (
                    <label className={`${labelClass} sm:col-span-2`}>
                      Admin notes
                      <textarea className={`${inputClass} min-h-20 resize-y`} name="notes" value={form.notes} onChange={handleChange} rows={2} placeholder="Internal notes about this hospital branch" />
                    </label>
                  )}
                </div>
              </div>

              {isEditing && <p className="text-xs text-stone-500">Current status: <span className="font-semibold capitalize text-stone-700">{initialShop?.status || "unknown"}</span>. Change status from the branch actions.</p>}
            </section>

            <section id="gold-shop-panel-departments" role="tabpanel" aria-labelledby="gold-shop-tab-departments" hidden={activeTab !== "departments"} className={sectionClass}>
              <h3 className={`mb-4 font-bold ${registrationMode ? "text-white" : "text-stone-800"}`}>Departments</h3>
              <p className={`-mt-2 mb-4 text-xs ${registrationMode ? "text-[#B8D0E4]" : "superadmin-text-muted"}`}>Select all departments available at this hospital branch or add a custom department.</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[...HOSPITAL_DEPARTMENTS, ...customDepartments].map((department) => (
                  <label key={department} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium ${registrationMode ? "border-white/15 bg-white/[0.04] text-[#DFFBF7]" : "border-stone-200 text-stone-700"}`}>
                    <input
                      type="checkbox"
                      checked={form.departments.includes(department)}
                      onChange={() => toggleDepartment(department)}
                      className="h-4 w-4 rounded border-stone-300 accent-teal-700"
                    />
                    <span>{department}</span>
                  </label>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={customDepartment}
                  onChange={(event) => setCustomDepartment(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addCustomDepartment();
                    }
                  }}
                  maxLength={100}
                  placeholder="Add a custom department"
                  aria-label="Custom department name"
                  className={`${activeInputClass} mt-0`}
                />
                <button
                  type="button"
                  onClick={addCustomDepartment}
                  disabled={!customDepartment.trim()}
                  className={registrationMode
                    ? "shrink-0 cursor-pointer rounded-xl border border-[#5FE3D4]/40 bg-[#5FE3D4]/12 px-4 py-2 text-xs font-bold text-[#7BE9DD] transition hover:bg-[#5FE3D4]/20 disabled:cursor-not-allowed disabled:opacity-50"
                    : "superadmin-action-pill shrink-0 rounded-xl border px-4 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50"}
                >
                  Add
                </button>
              </div>
            </section>

            <section id="gold-shop-panel-documents" role="tabpanel" aria-labelledby="gold-shop-tab-documents" hidden={activeTab !== "documents"} className={sectionClass}>
              <h3 className={`mb-4 font-bold ${registrationMode ? "text-white" : "text-stone-800"}`}>Hospital Documents</h3>
              <p className={`-mt-2 mb-4 text-xs ${registrationMode ? "text-[#B8D0E4]" : "superadmin-text-muted"}`}>Upload PDF or image files up to 10 MB each. Other Documents accepts multiple files.</p>
              {existingDocuments.length > 0 && (
                <div className="mb-5">
                  <h4 className={`mb-2 text-xs font-bold ${registrationMode ? "text-white" : "text-stone-700"}`}>Previously uploaded documents</h4>
                  <ul className="space-y-2">
                    {existingDocuments.map((document) => (
                      <li key={document.id} className="flex items-center justify-between gap-3 text-xs">
                        <span className={`flex min-w-0 items-center gap-2 truncate ${registrationMode ? "text-[#DFFBF7]" : "text-stone-600"}`}><FileText size={14} />{document.original_name}<span className={registrationMode ? "text-white/50" : "text-stone-400"}>· {document.document_type?.replaceAll("_", " ")}</span></span>
                        <button type="button" onClick={() => downloadDocument(document)} className="superadmin-dashboard-link shrink-0 font-bold hover:underline">Download</button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {HOSPITAL_DOCUMENT_FIELDS.map(({ name, label, multiple = false }) => (
                  <FileField
                    key={name}
                    label={label}
                    name={name}
                    accept="application/pdf,image/jpeg,image/png,image/gif,image/webp,.pdf,.jpg,.jpeg,.png,.gif,.webp"
                    multiple={multiple}
                    files={files[name]}
                    onChange={(event) => handleFileChange(name, event)}
                    hint={multiple ? "Select multiple files · PDF or image, up to 10 MB each." : "PDF or image, up to 10 MB."}
                    registrationMode={registrationMode}
                  />
                ))}
              </div>
            </section>


            <section id="gold-shop-panel-subscription" role="tabpanel" aria-labelledby="gold-shop-tab-subscription" hidden={activeTab !== "subscription"} className={sectionClass}>
              {!registrationMode && <h3 className="mb-4 font-bold text-stone-800">Subscription Plan</h3>}
              {isEditing ? (
                <p className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-600">
                  Subscription changes are managed from the branch subscription actions.
                </p>
              ) : (
                <div className={registrationMode ? "rounded-2xl border border-[#5FE3D4]/25 bg-[#5FE3D4]/[0.07] p-4 backdrop-blur-md" : "rounded-2xl border border-teal-100 bg-teal-50/40 p-4"}>
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <h4 className={`text-sm font-extrabold ${registrationMode ? "text-white" : "text-stone-800"}`}>
                        {registrationMode ? "Trial Plan" : "Subscription Plan"}
                      </h4>
                      <p className={`mt-0.5 text-xs ${registrationMode ? "text-[#C5DBED]" : "text-stone-500"}`}>
                        {registrationMode ? "Select a trial plan to get started with this hospital branch." : "Choose the plan assigned to this hospital branch."}
                      </p>
                    </div>
                    {selectedPlan && (
                      <span className={registrationMode ? "rounded-full border border-[#5FE3D4]/35 bg-[#5FE3D4]/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#7BE9DD]" : "rounded-full border border-teal-200 bg-white px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-teal-700"}>
                        {selectedPlan.plan_type || "Live"}
                      </span>
                    )}
                  </div>
                  {activePlans.length ? (
                    <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                      <label className={activeLabelClass}>
                        Subscription plan
                        <select
                          name="planId"
                          value={form.planId}
                          onChange={handleChange}
                          className={`${activeInputClass} cursor-pointer`}
                          required
                        >
                          <option value="" disabled className={registrationMode ? "bg-[#082B59] text-white/60" : undefined}>Select a plan</option>
                          {activePlans.map((plan) => (
                            <option key={plan.id} value={plan.id} className={registrationMode ? "bg-[#082B59] text-white" : undefined}>
                              {plan.plan_name} ({plan.plan_code})
                            </option>
                          ))}
                        </select>
                      </label>
                      {durationOptions.length > 0 && (
                        <label className={activeLabelClass}>
                          Billing cycle
                          <select
                            name="duration"
                            value={form.duration}
                            onChange={handleChange}
                            className={`${activeInputClass} cursor-pointer`}
                            required
                          >
                            {durationOptions.map((option) => (
                              <option key={option.value} value={option.value} className={registrationMode ? "bg-[#082B59] text-white" : undefined}>{option.label}</option>
                            ))}
                          </select>
                        </label>
                      )}
                      <Field
                        glass={registrationMode}
                        label="Subscription start date"
                        name="startDate"
                        value={form.startDate}
                        onChange={handleChange}
                        onBlur={handleFieldBlur}
                        error={fieldErrors.startDate}
                        required
                        type="date"
                      />
                      {selectedPlanType !== "lifetime" && (
                        <div className={`block ${activeLabelClass}`}>
                          Subscription end date
                          <div className={`${activeInputClass} flex min-h-[44px] items-center normal-case tracking-normal font-bold ${registrationMode ? "bg-white/[0.05] text-white/90" : "bg-stone-100 text-stone-700"}`}>
                            {formatNumericDate(
                              estimatedEndDate(
                                form.startDate,
                                form.duration,
                                selectedPlanType === "trial" ? Number(selectedPlan?.trial_days || 0) : 0,
                                form.duration === "days" ? Number(selectedPlan?.duration_days || 0) : 0,
                              ) || ""
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className={registrationMode ? "rounded-xl border border-amber-300/35 bg-amber-400/12 px-3 py-2.5 text-xs font-semibold text-amber-100 backdrop-blur-sm" : "rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-800"}>
                      {registrationMode
                        ? "No active trial plans are available right now. Please contact Q Techx Hospital support."
                        : "No active subscription plans are available. Create a plan in Subscription Plans first."}
                    </p>
                  )}
                </div>
              )}
            </section>

            <section id="gold-shop-panel-login" role="tabpanel" aria-labelledby="gold-shop-tab-login" hidden={activeTab !== "login"} className={sectionClass}>
              {!registrationMode && <h3 className="mb-4 font-bold text-stone-800">Review &amp; Submit</h3>}
              {isEditing ? (
                <div className="space-y-3">
                  <p className="text-sm text-stone-600">Login credentials are not displayed or changed here.</p>
                  <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm text-stone-700">
                    <p>Username: <span className="font-semibold">{shopDetails?.owner_username || "Not assigned"}</span></p>
                    <p className="mt-1">Email: <span className="font-semibold">{shopDetails?.owner_email || shopDetails?.email || "Not assigned"}</span></p>
                  </div>
                </div>
              ) : (
                <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
                  <label className={activeLabelClass}>
                    Email ID
                    <input className={`${activeInputClass} ${registrationMode ? "bg-white/[0.05] text-white/80" : ""}`} type="email" value={form.email} placeholder="branch@qtechxhospital.in" readOnly aria-readonly="true" />
                  </label>
                  <Field glass={registrationMode} label="Username" name="loginUsername" value={form.loginUsername} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.loginUsername} required maxLength={150} placeholder="e.g. qtechx-branch-admin" />
                  <PasswordField glass={registrationMode} label="Password" name="loginPassword" value={form.loginPassword} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.loginPassword} visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)} placeholder="At least 8 characters" />
                  <PasswordField glass={registrationMode} label="Confirm password" name="confirmPassword" value={form.confirmPassword} onChange={handleChange} onBlur={handleFieldBlur} error={fieldErrors.confirmPassword} visible={showConfirmPassword} onToggle={() => setShowConfirmPassword((visible) => !visible)} placeholder="Re-enter the password" />
                  <p className={`text-xs leading-5 sm:col-span-2 ${registrationMode ? "text-[#B8D0E4]" : "text-stone-500"}`}>
                    {registrationMode
                      ? "Email is filled from Personal Details, and the username is filled from the manager name. Your login account will be created only after Super Admin approval."
                      : "Email is filled from Personal Details, and the username is filled from the manager name. The mobile number is used as the default password and updates automatically when the number changes. You can enter a different password. Using a phone number as a password is less secure."}
                  </p>
                </div>
              )}
            </section>
          </div>
          </fieldset>
          </div>
          </div>

          {registrationMode && (
            <footer className="flex shrink-0 justify-between gap-3 border-t border-white/10 bg-[#041730]/35 px-5 py-4 backdrop-blur-md sm:px-7">
              <button
                type="button"
                disabled={shopDetailsLoading || Boolean(shopDetailsError) || activeTabIndex === 0}
                onClick={() => { setActiveTab(TABS[activeTabIndex - 1].id); setFormError(""); }}
                className="inline-flex h-11 min-w-[132px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.08] px-5 text-sm font-semibold text-white/90 backdrop-blur-md transition hover:border-white/35 hover:bg-white/[0.15] disabled:cursor-not-allowed disabled:opacity-40 sm:min-w-[148px]"
              >
                <ArrowLeft size={16} /> Previous
              </button>
              {activeTabIndex === TABS.length - 1 ? (
                <button
                  type="submit"
                  disabled={submitting || shopDetailsLoading || Boolean(shopDetailsError)}
                  className="inline-flex h-11 min-w-[160px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-gradient-to-r from-[#009E93] via-[#008EA8] to-[#0872B2] px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(0,158,147,0.55),inset_0_1px_0_rgba(255,255,255,0.26)] transition hover:-translate-y-0.5 hover:brightness-[1.06] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 sm:min-w-[184px]"
                >
                  {submitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
                  {isEditing ? "Save Changes" : "Save Branch"}
                  {!submitting && <ArrowRight size={17} />}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={shopDetailsLoading || Boolean(shopDetailsError)}
                  className="inline-flex h-11 min-w-[160px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-gradient-to-r from-[#009E93] via-[#008EA8] to-[#0872B2] px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(0,158,147,0.55),inset_0_1px_0_rgba(255,255,255,0.26)] transition hover:-translate-y-0.5 hover:brightness-[1.06] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 sm:min-w-[184px]"
                >
                  Save &amp; Next <ArrowRight size={17} />
                </button>
              )}
            </footer>
          )}

          {!registrationMode && (
            <footer className="superadmin-modal-footer flex shrink-0 justify-between gap-3 px-4 py-4 sm:px-6">
              <button type="button" disabled={shopDetailsLoading || Boolean(shopDetailsError) || activeTabIndex === 0} onClick={() => { setActiveTab(TABS[activeTabIndex - 1].id); setFormError(""); }} className="superadmin-action-pill inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold disabled:opacity-40">
                Previous
              </button>
              {activeTabIndex === TABS.length - 1 ? (
                <button type="submit" disabled={submitting || shopDetailsLoading || Boolean(shopDetailsError)} className="superadmin-dashboard-accent-button inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60">
                  {submitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
                  {isEditing ? "Save Changes" : "Save Branch"}
                  {!submitting && <ArrowRight size={17} />}
                </button>
              ) : (
                <button type="submit" disabled={shopDetailsLoading || Boolean(shopDetailsError)} className="superadmin-profile-primary-btn inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50">
                  Save &amp; Next <ArrowRight size={17} />
                </button>
              )}
            </footer>
          )}
        </form>
      </section>
    </div>
  );
}