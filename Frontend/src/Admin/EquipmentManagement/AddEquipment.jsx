import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarClock,
  Check,
  ChevronDown,
  Cpu,
  FileCheck2,
  FileText,
  FileUp,
  ImagePlus,
  LoaderCircle,
  Package,
  Receipt,
  Save,
  ShieldCheck,
  Trash2,
  UploadCloud,
  Wrench,
  X,
} from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

const STEPS = [
  { id: "basic", label: "Basic Info", hint: "Identity & photo", icon: Package },
  { id: "purchase", label: "Purchase & Cost", hint: "Invoice & GST", icon: Receipt },
  { id: "allocation", label: "Allocation", hint: "Hospital & room", icon: Building2 },
  { id: "specs", label: "Technical Specs", hint: "Power & support", icon: Cpu },
  { id: "warranty", label: "Warranty", hint: "Coverage & PDF", icon: ShieldCheck },
  { id: "service", label: "Maintenance", hint: "Service schedules", icon: CalendarClock },
  { id: "status", label: "Status & Docs", hint: "Condition & files", icon: FileCheck2 },
];

const FREQUENCIES = ["Daily", "Weekly", "Monthly", "Quarterly", "Half-Yearly", "Yearly"];
const STATUS = [
  "Available",
  "Assigned",
  "In Use",
  "Under Maintenance",
  "Under Repair",
  "Out of Service",
];
const CONDITIONS = ["New", "Good", "Used", "Damaged"];
const TYPES = [
  "Diagnostic",
  "Monitoring",
  "Life Support",
  "Laboratory",
  "Surgical",
  "Furniture",
  "IT",
  "Emergency",
  "Dental",
  "Other",
];
const PAYMENT_STATUSES = ["Paid", "Pending", "Partial"];
const WARRANTY_TYPES = [
  { value: "Manufacturer", label: "Manufacturer", desc: "OEM coverage" },
  { value: "Extended", label: "Extended", desc: "Additional plan" },
  { value: "None", label: "None", desc: "No active warranty" },
];

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);
const ALLOWED_DOC_EXT = /\.(?:jpe?g|png|gif|webp|pdf)$/i;
const ALLOWED_IMAGE_EXT = /\.(?:jpe?g|png|gif|webp)$/i;
const MAX_UPLOAD_SIZE = 10 * 1024 * 1024;
const MAX_DOCUMENTS = 10;

const REQUIRED_FIELDS_BY_STEP = {
  basic: ["name", "categoryId", "quantity"],
  purchase: ["purchase.purchasePrice"],
  allocation: ["hospitalId"],
  specs: [],
  warranty: [],
  service: [],
  status: [],
};

const today = () => new Date().toISOString().slice(0, 10);

const formatMoney = (value) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(value) || 0);

const isAllowedImageFile = (file) =>
  ALLOWED_IMAGE_TYPES.has(String(file?.type || "").toLowerCase())
  || (!file?.type && ALLOWED_IMAGE_EXT.test(String(file?.name || "")));

const isAllowedPdfFile = (file) =>
  String(file?.type || "").toLowerCase() === "application/pdf"
  || (!file?.type && /\.pdf$/i.test(String(file?.name || "")));

const isAllowedDocumentFile = (file) =>
  isAllowedImageFile(file)
  || isAllowedPdfFile(file)
  || ALLOWED_DOC_EXT.test(String(file?.name || ""));

const emptyForm = () => ({
  name: "",
  equipmentType: "",
  categoryId: "",
  subcategoryId: "",
  manufacturer: "",
  modelNumber: "",
  serialNumber: "",
  quantity: 1,
  description: "",
  imageUrl: "",
  powerSupply: "",
  powerConsumption: "",
  equipmentCapacity: "",
  operatingSystem: "",
  manufacturerContact: "",
  serviceProvider: "",
  technicalSpecifications: "",
  equipmentCondition: "New",
  equipmentStatus: "Available",
  isCritical: false,
  remarks: "",
  documents: [],
  purchase: {
    purchaseDate: "",
    purchaseOrderNumber: "",
    supplierName: "",
    invoiceNumber: "",
    purchasePrice: "",
    gstPercentage: 0,
    paymentStatus: "Pending",
    installationDate: "",
  },
  allocation: {
    department: "",
    buildingBlock: "",
    floor: "",
    roomNumber: "",
    employeeId: "",
    allocationDate: today(),
    remarks: "",
  },
  warranty: {
    warrantyType: "None",
    warrantyPeriodMonths: "",
    warrantyStartDate: "",
    warrantyEndDate: "",
    certificateUrl: "",
  },
  maintenance: { required: false, frequency: "", lastDate: "", nextDate: "" },
  calibration: { required: false, frequency: "", lastDate: "", nextDate: "" },
});

function mapEquipment(equipment) {
  const empty = emptyForm();
  return {
    ...empty,
    ...equipment,
    name: equipment.name ?? "",
    equipmentType: equipment.equipmentType ?? "",
    categoryId: equipment.categoryId ?? "",
    subcategoryId: equipment.subcategoryId ?? "",
    manufacturer: equipment.manufacturer ?? "",
    modelNumber: equipment.modelNumber ?? "",
    serialNumber: equipment.serialNumber ?? "",
    quantity: equipment.quantity ?? 1,
    description: equipment.description ?? "",
    imageUrl: equipment.imageUrl ?? "",
    powerSupply: equipment.powerSupply ?? "",
    powerConsumption: equipment.powerConsumption ?? "",
    equipmentCapacity: equipment.equipmentCapacity ?? "",
    operatingSystem: equipment.operatingSystem ?? "",
    manufacturerContact: equipment.manufacturerContact ?? "",
    serviceProvider: equipment.serviceProvider ?? "",
    technicalSpecifications: equipment.technicalSpecifications ?? "",
    equipmentCondition: equipment.equipmentCondition ?? "New",
    equipmentStatus: equipment.equipmentStatus ?? "Available",
    isCritical: Boolean(equipment.isCritical),
    remarks: equipment.remarks ?? "",
    purchase: {
      ...empty.purchase,
      ...equipment.purchase,
      purchaseDate: equipment.purchase?.purchaseDate ?? "",
      purchaseOrderNumber: equipment.purchase?.purchaseOrderNumber ?? "",
      supplierName: equipment.purchase?.supplierName ?? "",
      invoiceNumber: equipment.purchase?.invoiceNumber ?? "",
      purchasePrice: equipment.purchase?.purchasePrice ?? "",
      gstPercentage: equipment.purchase?.gstPercentage ?? 0,
      paymentStatus: equipment.purchase?.paymentStatus ?? "Pending",
      installationDate: equipment.purchase?.installationDate ?? "",
    },
    allocation: {
      ...empty.allocation,
      ...equipment.allocation,
      department: equipment.allocation?.department ?? "",
      buildingBlock: equipment.allocation?.buildingBlock ?? "",
      floor: equipment.allocation?.floor ?? "",
      roomNumber: equipment.allocation?.roomNumber ?? "",
      employeeId: equipment.allocation?.employeeId ?? "",
      allocationDate: equipment.allocation?.allocationDate ?? "",
      remarks: equipment.allocation?.remarks ?? "",
    },
    warranty: {
      ...empty.warranty,
      ...equipment.warranty,
      warrantyType: equipment.warranty?.warrantyType ?? "None",
      warrantyPeriodMonths: equipment.warranty?.warrantyPeriodMonths ?? "",
      warrantyStartDate: equipment.warranty?.warrantyStartDate ?? "",
      warrantyEndDate: equipment.warranty?.warrantyEndDate ?? "",
      certificateUrl: equipment.warranty?.certificateUrl ?? "",
    },
    maintenance: {
      ...empty.maintenance,
      ...equipment.maintenance,
      required: Boolean(equipment.maintenance?.required),
      frequency: equipment.maintenance?.frequency ?? "",
      lastDate: equipment.maintenance?.lastDate ?? "",
      nextDate: equipment.maintenance?.nextDate ?? "",
    },
    calibration: {
      ...empty.calibration,
      ...equipment.calibration,
      required: Boolean(equipment.calibration?.required),
      frequency: equipment.calibration?.frequency ?? "",
      lastDate: equipment.calibration?.lastDate ?? "",
      nextDate: equipment.calibration?.nextDate ?? "",
    },
    documents: Array.isArray(equipment.documents) ? equipment.documents : [],
  };
}

function getFieldsForStep(stepId) {
  switch (stepId) {
    case "basic":
      return ["name", "categoryId", "quantity", "imageUrl"];
    case "purchase":
      return ["purchase.purchaseDate", "purchase.purchasePrice", "purchase.gstPercentage"];
    case "allocation":
      return ["hospitalId"];
    case "warranty":
      return ["warranty.warrantyPeriodMonths", "warranty.warrantyEndDate", "warranty.certificateUrl"];
    case "service":
      return [
        "maintenance.frequency",
        "maintenance.nextDate",
        "calibration.frequency",
        "calibration.nextDate",
      ];
    case "status":
      return ["documents"];
    default:
      return [];
  }
}

function validateStepFields(stepId, form, hospitalId) {
  const next = {};
  if (stepId === "basic") {
    if (!form.name.trim()) next.name = "Equipment name is required.";
    if (!form.categoryId) next.categoryId = "Choose an equipment category.";
    const qty = Number(form.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 100000) {
      next.quantity = "Enter a whole number between 1 and 100,000.";
    }
  }
  if (stepId === "purchase") {
    const price = Number(form.purchase.purchasePrice);
    if (!form.purchase.purchasePrice || !Number.isFinite(price) || price <= 0) {
      next["purchase.purchasePrice"] = "Enter a purchase price greater than zero.";
    }
    const gst = form.purchase.gstPercentage === "" ? 0 : Number(form.purchase.gstPercentage);
    if (!Number.isFinite(gst) || gst < 0 || gst > 100) {
      next["purchase.gstPercentage"] = "GST percentage must be between 0 and 100.";
    }
    if (form.purchase.purchaseDate && form.purchase.purchaseDate > today()) {
      next["purchase.purchaseDate"] = "Purchase date cannot be in the future.";
    }
  }
  if (stepId === "allocation") {
    if (!hospitalId) next.hospitalId = "Select the hospital for this equipment.";
  }
  if (stepId === "warranty" && form.warranty.warrantyType !== "None") {
    const months = form.warranty.warrantyPeriodMonths;
    if (months !== "" && months != null) {
      const parsed = Number(months);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 1200) {
        next["warranty.warrantyPeriodMonths"] = "Enter whole months between 0 and 1,200.";
      }
    }
    if (
      form.warranty.warrantyStartDate
      && form.warranty.warrantyEndDate
      && form.warranty.warrantyEndDate < form.warranty.warrantyStartDate
    ) {
      next["warranty.warrantyEndDate"] = "Warranty end date cannot be before its start date.";
    }
  }
  if (stepId === "service") {
    if (form.maintenance.required && !form.maintenance.frequency) {
      next["maintenance.frequency"] = "Choose a maintenance frequency.";
    }
    if (
      form.maintenance.required
      && form.maintenance.lastDate
      && form.maintenance.nextDate
      && form.maintenance.nextDate < form.maintenance.lastDate
    ) {
      next["maintenance.nextDate"] = "Next maintenance date cannot be before the last date.";
    }
    if (form.calibration.required && !form.calibration.frequency) {
      next["calibration.frequency"] = "Choose a calibration frequency.";
    }
    if (
      form.calibration.required
      && form.calibration.lastDate
      && form.calibration.nextDate
      && form.calibration.nextDate < form.calibration.lastDate
    ) {
      next["calibration.nextDate"] = "Next calibration date cannot be before the last date.";
    }
  }
  return next;
}

const labelClass = "superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider";
const inputClass =
  "superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-[var(--color-text-secondary)]/70 disabled:cursor-not-allowed disabled:opacity-60";
const errorInputClass = "border-rose-500 focus:border-rose-500 focus:ring-rose-100";

function Field({ label, required = false, error, hint, className = "", children }) {
  return (
    <label className={`${labelClass} min-w-0 ${className}`}>
      <span>
        {label}
        {required && <span className="ml-1 text-rose-600">*</span>}
      </span>
      {children}
      {error ? (
        <span
          role="alert"
          className="mt-1 block text-[11px] font-medium normal-case tracking-normal text-rose-600"
        >
          {error}
        </span>
      ) : hint ? (
        <span className="superadmin-text-muted mt-1 block text-[11px] font-normal normal-case tracking-normal">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function SelectWrapper({ children }) {
  return (
    <span className="relative block">
      {children}
      <ChevronDown
        size={15}
        aria-hidden="true"
        className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 mt-0.5 -translate-y-1/2"
      />
    </span>
  );
}

function Input({ error, className = "", ...props }) {
  return (
    <input
      {...props}
      aria-invalid={Boolean(error)}
      className={`${inputClass} ${error ? errorInputClass : ""} ${className}`}
    />
  );
}

function Select({ error, className = "", children, ...props }) {
  return (
    <SelectWrapper>
      <select
        {...props}
        aria-invalid={Boolean(error)}
        className={`${inputClass} cursor-pointer appearance-none pr-9 ${error ? errorInputClass : ""} ${className}`}
      >
        {children}
      </select>
    </SelectWrapper>
  );
}

function TextArea({ className = "", ...props }) {
  return <textarea {...props} className={`${inputClass} min-h-24 resize-y ${className}`} />;
}

export default function AddEquipment({ basePath = "/admin/equipment" }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const cardTopRef = useRef(null);
  const imageInputRef = useRef(null);
  const certInputRef = useRef(null);
  const docsInputRef = useRef(null);

  const editing = Boolean(id);
  const isSuperAdminView = basePath.startsWith("/superadmin");

  const [activeStep, setActiveStep] = useState("basic");
  const [completedSteps, setCompletedSteps] = useState(() => new Set());
  const [form, setForm] = useState(emptyForm);
  const [hospitals, setHospitals] = useState([]);
  const [hospitalId, setHospitalId] = useState("");
  const [equipmentCode, setEquipmentCode] = useState("");
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [locations, setLocations] = useState({ buildings: [], floors: [], rooms: [] });
  const [errors, setErrors] = useState({});
  const [pageError, setPageError] = useState("");
  const [loading, setLoading] = useState(true);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState("");
  const [failedImageUrl, setFailedImageUrl] = useState("");

  const uploading = Boolean(uploadingField);
  const activeIndex = STEPS.findIndex((step) => step.id === activeStep);
  const currentStep = STEPS[activeIndex];
  const CurrentIcon = currentStep.icon;
  const progressPercent = Math.round(((activeIndex + 1) / STEPS.length) * 100);

  const selectedHospital = useMemo(
    () => hospitals.find((item) => item.id === hospitalId),
    [hospitals, hospitalId],
  );
  const selectedCategory = useMemo(
    () => categories.find((item) => item.id === form.categoryId),
    [categories, form.categoryId],
  );
  const visibleSubcategories = useMemo(
    () => (form.categoryId ? subcategories : []),
    [form.categoryId, subcategories],
  );
  const selectedSubcategory = useMemo(
    () => visibleSubcategories.find((item) => item.id === form.subcategoryId),
    [visibleSubcategories, form.subcategoryId],
  );
  const selectedEmployee = useMemo(
    () => employees.find((item) => item.id === form.allocation.employeeId),
    [employees, form.allocation.employeeId],
  );

  const imagePreviewUrl = resolveMediaUrl(form.imageUrl);
  const showImagePreview = Boolean(imagePreviewUrl && imagePreviewUrl !== failedImageUrl);
  const certificatePreviewUrl = resolveMediaUrl(form.warranty.certificateUrl);

  const purchasePrice = Math.max(0, Number(form.purchase.purchasePrice) || 0);
  const gstPercentage = Math.max(0, Number(form.purchase.gstPercentage) || 0);
  const gstAmount = Math.round(purchasePrice * gstPercentage) / 100;
  const totalAmount = Math.round((purchasePrice + gstAmount) * 100) / 100;

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setPageError("");
      try {
        const [hospitalsResponse, equipmentResponse] = await Promise.all([
          api.get("/equipment/hospitals"),
          editing ? api.get(`/equipment/${id}`) : Promise.resolve(null),
        ]);
        if (!active) return;
        const hospitalRows = hospitalsResponse.data?.data || [];
        const equipment = equipmentResponse?.data?.data;
        setHospitals(hospitalRows);
        setHospitalId(equipment?.hospitalId || hospitalRows[0]?.id || "");
        if (equipment) {
          setForm(mapEquipment(equipment));
          setEquipmentCode(equipment.equipmentCode || "");
        } else if (!hospitalRows.length) {
          setPageError("No hospital is linked to your account. Contact your system administrator.");
        }
      } catch (error) {
        if (active) {
          setPageError(error.response?.data?.message || "Equipment form data could not be loaded.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [editing, id]);

  useEffect(() => {
    if (!hospitalId) return undefined;
    let active = true;
    async function loadOptions() {
      setOptionsLoading(true);
      try {
        const [categoryRes, departmentRes, employeeRes, locationRes, codeRes] = await Promise.all([
          api.get("/equipment/categories", { params: { hospitalId } }),
          api.get(`/equipment/departments/${hospitalId}`),
          api.get(`/equipment/employees/${hospitalId}`),
          api.get(`/equipment/locations/${hospitalId}`),
          editing ? Promise.resolve(null) : api.get("/equipment/next-code", { params: { hospitalId } }),
        ]);
        if (!active) return;
        setCategories(categoryRes.data?.data?.categories || []);
        setDepartments(departmentRes.data?.data?.departments || []);
        setEmployees(employeeRes.data?.data?.employees || []);
        setLocations(locationRes.data?.data || { buildings: [], floors: [], rooms: [] });
        if (!editing) setEquipmentCode(codeRes?.data?.data?.equipmentCode || "");
      } catch (error) {
        if (active) {
          setPageError(error.response?.data?.message || "Hospital allocation options could not be loaded.");
        }
      } finally {
        if (active) setOptionsLoading(false);
      }
    }
    loadOptions();
    return () => {
      active = false;
    };
  }, [editing, hospitalId]);

  useEffect(() => {
    if (!hospitalId || !form.categoryId) return undefined;
    let active = true;
    api
      .get(`/equipment/subcategories/${form.categoryId}`, { params: { hospitalId } })
      .then(({ data }) => {
        if (active) setSubcategories(data?.data?.subcategories || []);
      })
      .catch((error) => {
        if (active) {
          setPageError(error.response?.data?.message || "Subcategories could not be loaded.");
        }
      });
    return () => {
      active = false;
    };
  }, [form.categoryId, hospitalId]);

  const scrollToFormTop = () => {
    cardTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const goToStep = (stepId) => {
    setActiveStep(stepId);
    scrollToFormTop();
  };

  const clearErrorKeys = (keys) => {
    setErrors((current) => {
      let changed = false;
      const next = { ...current };
      for (const key of keys) {
        if (next[key]) {
          delete next[key];
          changed = true;
        }
      }
      return changed ? next : current;
    });
  };

  const setRoot = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    clearErrorKeys([key]);
  };

  const setGroup = (group, key, value) => {
    setForm((current) => ({ ...current, [group]: { ...current[group], [key]: value } }));
    clearErrorKeys([`${group}.${key}`]);
  };

  const handleCategoryChange = (value) => {
    setSubcategories([]);
    setForm((current) => ({ ...current, categoryId: value, subcategoryId: "" }));
    clearErrorKeys(["categoryId"]);
  };

  const handleHospitalChange = (nextHospitalId) => {
    setHospitalId(nextHospitalId);
    setPageError("");
    setCategories([]);
    setSubcategories([]);
    setDepartments([]);
    setEmployees([]);
    setLocations({ buildings: [], floors: [], rooms: [] });
    if (!editing) setEquipmentCode("");
    setForm((current) => ({
      ...current,
      categoryId: "",
      subcategoryId: "",
      allocation: {
        ...current.allocation,
        department: "",
        employeeId: "",
      },
    }));
    clearErrorKeys(["hospitalId", "categoryId"]);
  };

  async function uploadFiles(files) {
    const formData = new FormData();
    Array.from(files).forEach((file) => formData.append("documents", file));
    const { data } = await api.post("/equipment/upload", formData);
    if (!Array.isArray(data?.urls) || data.urls.length !== files.length) {
      throw new Error("Some files did not finish uploading.");
    }
    return data.urls;
  }

  async function uploadSingle(event, acceptPdf = false) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const fieldKey = acceptPdf ? "warranty.certificateUrl" : "imageUrl";
    clearErrorKeys([fieldKey]);

    const isAllowed = acceptPdf ? isAllowedPdfFile(file) : isAllowedImageFile(file);
    if (!isAllowed || file.size > MAX_UPLOAD_SIZE) {
      const message = acceptPdf
        ? "Choose a PDF certificate under 10 MB."
        : "Choose a JPG, PNG, GIF, or WEBP image under 10 MB.";
      setErrors((current) => ({ ...current, [fieldKey]: message }));
      toast.error(message);
      return;
    }

    setUploadingField(fieldKey);
    try {
      const [url] = await uploadFiles([file]);
      if (acceptPdf) {
        setGroup("warranty", "certificateUrl", url);
      } else {
        setFailedImageUrl("");
        setRoot("imageUrl", url);
      }
      toast.success(acceptPdf ? "Warranty certificate uploaded." : "Equipment image uploaded.");
    } catch (error) {
      const message = error.response?.data?.message || error.message || "Upload failed.";
      setErrors((current) => ({ ...current, [fieldKey]: message }));
      toast.error(message);
    } finally {
      setUploadingField("");
    }
  }

  async function uploadDocuments(event) {
    const chosen = Array.from(event.target.files || []);
    event.target.value = "";
    if (!chosen.length) return;

    clearErrorKeys(["documents"]);

    if (form.documents.length + chosen.length > MAX_DOCUMENTS) {
      const message = `Upload no more than ${MAX_DOCUMENTS} documents.`;
      setErrors((current) => ({ ...current, documents: message }));
      toast.error(message);
      return;
    }
    if (chosen.some((file) => !isAllowedDocumentFile(file) || file.size > MAX_UPLOAD_SIZE)) {
      const message = "Use JPG, PNG, GIF, WEBP, or PDF files under 10 MB each.";
      setErrors((current) => ({ ...current, documents: message }));
      toast.error(message);
      return;
    }

    setUploadingField("documents");
    try {
      const urls = await uploadFiles(chosen);
      setRoot("documents", [
        ...form.documents,
        ...urls.map((url, index) => ({
          url,
          name: chosen[index].name,
          type: "Other",
          mimeType: chosen[index].type,
        })),
      ]);
      toast.success(`${chosen.length} document${chosen.length > 1 ? "s" : ""} uploaded.`);
    } catch (error) {
      const message = error.response?.data?.message || error.message || "Document upload failed.";
      setErrors((current) => ({ ...current, documents: message }));
      toast.error(message);
    } finally {
      setUploadingField("");
    }
  }

  const stepHasErrors = (stepId) =>
    getFieldsForStep(stepId).some((fieldKey) => Boolean(errors[fieldKey]));

  const validateAllSteps = () => {
    const allErrors = {};
    let firstInvalidStep = "";
    for (const step of STEPS) {
      const stepErrors = validateStepFields(step.id, form, hospitalId);
      if (Object.keys(stepErrors).length > 0) {
        Object.assign(allErrors, stepErrors);
        if (!firstInvalidStep) firstInvalidStep = step.id;
      }
    }
    return { allErrors, firstInvalidStep };
  };

  async function submit(event) {
    event.preventDefault();
    setPageError("");

    if (activeIndex < STEPS.length - 1) {
      const stepErrors = validateStepFields(activeStep, form, hospitalId);
      const stepKeys = getFieldsForStep(activeStep);
      setErrors((current) => {
        const next = { ...current };
        stepKeys.forEach((key) => delete next[key]);
        return { ...next, ...stepErrors };
      });
      if (Object.keys(stepErrors).length > 0) {
        toast.error("Please fix the highlighted fields before continuing.");
        scrollToFormTop();
        return;
      }
      setCompletedSteps((current) => new Set(current).add(activeStep));
      goToStep(STEPS[activeIndex + 1].id);
      return;
    }

    const { allErrors, firstInvalidStep } = validateAllSteps();
    if (firstInvalidStep) {
      setErrors(allErrors);
      setActiveStep(firstInvalidStep);
      toast.error("Please complete the required fields highlighted in red.");
      scrollToFormTop();
      return;
    }

    if (uploading) {
      const message = "Wait for file uploads to finish before saving.";
      setPageError(message);
      toast.error(message);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        hospitalId,
        quantity: Number(form.quantity),
        purchase: {
          ...form.purchase,
          purchasePrice: Number(form.purchase.purchasePrice),
          gstPercentage: form.purchase.gstPercentage === "" ? 0 : Number(form.purchase.gstPercentage),
        },
        warranty: {
          ...form.warranty,
          warrantyPeriodMonths:
            form.warranty.warrantyType === "None" || form.warranty.warrantyPeriodMonths === ""
              ? ""
              : Number(form.warranty.warrantyPeriodMonths),
        },
        documents: form.documents.map((doc) => ({
          url: doc.url,
          name: doc.name,
          type: doc.type || "Other",
          mimeType: doc.mimeType || "",
        })),
      };

      const { data } = editing
        ? await api.put(`/equipment/${id}`, payload)
        : await api.post("/equipment", payload);
      toast.success(data?.message || "Equipment saved successfully.");
      navigate(basePath);
    } catch (error) {
      const message = error.response?.data?.message || "Equipment could not be saved.";
      setPageError(message);
      toast.error(message);
      scrollToFormTop();
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="superadmin-dashboard-section flex min-h-72 flex-col items-center justify-center gap-3 rounded-3xl border p-8">
        <LoaderCircle className="h-7 w-7 animate-spin text-[var(--color-primary)]" aria-hidden="true" />
        <p className="superadmin-heading text-sm font-bold">Loading equipment form...</p>
        <p className="superadmin-text-muted text-xs">Fetching hospital categories and allocation options.</p>
      </div>
    );
  }

  return (
    <div ref={cardTopRef} className="space-y-5 pb-8">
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
              <Wrench size={22} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                {isSuperAdminView ? "Super Admin" : "Admin"} · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                {editing ? "Edit Equipment" : "Add New Equipment"}
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                Register medical and facility assets with purchase costing, hospital allocation, warranty, and service schedules.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur">
              <span aria-hidden="true" className="superadmin-dashboard-accent-bg h-2 w-2 rounded-full" />
              Step {activeIndex + 1} of {STEPS.length}
            </span>
            <Link
              to={basePath}
              className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition"
            >
              <ArrowLeft size={16} aria-hidden="true" /> Equipment List
            </Link>
          </div>
        </div>
      </section>

      {pageError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />
          <span className="flex-1">{pageError}</span>
          <button
            type="button"
            onClick={() => setPageError("")}
            aria-label="Dismiss error"
            className="cursor-pointer rounded-lg p-1 text-rose-500 transition hover:bg-rose-100 hover:text-rose-700"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Mobile / Tablet Stepper */}
      <div className="superadmin-dashboard-section hide-scrollbar overflow-x-auto rounded-2xl border p-2 lg:hidden">
        <div role="tablist" aria-label="Equipment form steps" className="flex min-w-max items-center gap-1.5">
          {STEPS.map(({ id: stepId, label, icon: Icon }, index) => {
            const isActive = activeStep === stepId;
            const hasErr = stepHasErrors(stepId);
            const isDone = completedSteps.has(stepId) && !isActive && !hasErr;
            return (
              <button
                key={stepId}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => goToStep(stepId)}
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
        {/* Desktop Left Rail */}
        <aside className="hidden space-y-4 lg:sticky lg:top-24 lg:block">
          <div className="superadmin-dashboard-section rounded-2xl border p-3">
            <div className="px-2 pb-3 pt-1">
              <div className="flex items-center justify-between gap-2">
                <p className="superadmin-profile-rail-kicker text-[10px] font-black uppercase tracking-[0.18em]">
                  Asset Steps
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

            <div role="tablist" aria-label="Equipment form sections" className="space-y-1">
              {STEPS.map(({ id: stepId, label, hint, icon: Icon }, index) => {
                const isActive = activeStep === stepId;
                const hasErr = stepHasErrors(stepId);
                const isDone = completedSteps.has(stepId) && !isActive && !hasErr;
                const hasRequired = Boolean(REQUIRED_FIELDS_BY_STEP[stepId]?.length);

                return (
                  <button
                    key={stepId}
                    type="button"
                    role="tab"
                    id={`equipment-tab-${stepId}`}
                    aria-selected={isActive}
                    aria-controls={`equipment-panel-${stepId}`}
                    onClick={() => goToStep(stepId)}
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
          </div>

          {/* Live Summary Card */}
          <div className="superadmin-dashboard-section space-y-3 rounded-2xl border p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="superadmin-profile-rail-kicker text-[10px] font-black uppercase tracking-[0.18em]">
                Live Summary
              </p>
              <span className="superadmin-dashboard-badge-primary rounded-full border px-2 py-0.5 text-[10px] font-bold">
                {form.equipmentStatus}
              </span>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="superadmin-shop-info-card rounded-xl border px-3 py-2">
                <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Equipment</dt>
                <dd className="superadmin-heading mt-0.5 truncate font-bold">
                  {form.name.trim() || "Untitled equipment"}
                </dd>
                <p className="superadmin-text-muted truncate font-mono text-[11px]">
                  {equipmentCode || "Auto-ID pending"}
                </p>
              </div>
              <div className="superadmin-shop-info-card rounded-xl border px-3 py-2">
                <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Category</dt>
                <dd className="superadmin-heading mt-0.5 truncate font-bold">
                  {selectedCategory?.name || "Not selected"}
                </dd>
                {selectedSubcategory && (
                  <p className="superadmin-text-muted truncate text-[11px]">{selectedSubcategory.name}</p>
                )}
              </div>
              <div className="superadmin-shop-info-card rounded-xl border px-3 py-2">
                <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Allocation</dt>
                <dd className="superadmin-heading mt-0.5 truncate font-bold">
                  {selectedHospital?.name || "No hospital selected"}
                </dd>
                {(form.allocation.department || form.allocation.roomNumber) && (
                  <p className="superadmin-text-muted truncate text-[11px]">
                    {[form.allocation.department, form.allocation.roomNumber].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>
            </dl>

            <div className="superadmin-shop-accent-box flex items-center justify-between rounded-xl border px-3 py-2.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-primary-dark)]">
                Total Value
              </span>
              <span className="superadmin-heading text-base font-black tabular-nums">
                {formatMoney(totalAmount)}
              </span>
            </div>
          </div>
        </aside>

        {/* Right Form Card */}
        <section
          id={`equipment-panel-${activeStep}`}
          role="tabpanel"
          aria-labelledby={`equipment-tab-${activeStep}`}
          className="superadmin-dashboard-section flex flex-col overflow-hidden rounded-2xl border"
        >
          {/* Card Header */}
          <header className="superadmin-divider flex flex-wrap items-center justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <CurrentIcon size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                  {currentStep.label}
                </h3>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  {currentStep.hint} · Step {activeIndex + 1} of {STEPS.length}
                </p>
              </div>
            </div>

            {activeStep === "basic" ? (
              <span className="superadmin-dashboard-badge-accent rounded-full border px-3 py-1 font-mono text-[10px] font-black uppercase tracking-wider">
                {equipmentCode || "Auto-ID Enabled"}
              </span>
            ) : (
              <span className="superadmin-table-pill rounded-full border px-3 py-1 text-[11px] font-bold tabular-nums">
                {activeIndex + 1} / {STEPS.length}
              </span>
            )}
          </header>

          {/* Form Body */}
          <div className="p-5 sm:p-6">
            {activeStep === "basic" && (
              <div className="space-y-6">
                {/* Equipment Photo Upload Card */}
                <div className="superadmin-shop-info-card flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center">
                  <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)]">
                    {showImagePreview ? (
                      <img
                        src={imagePreviewUrl}
                        alt={form.name || "Equipment preview"}
                        onError={() => setFailedImageUrl(imagePreviewUrl)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Wrench size={28} className="superadmin-icon-muted" aria-hidden="true" />
                    )}
                    {uploadingField === "imageUrl" && (
                      <div className="absolute inset-0 flex items-center justify-center bg-white/80 backdrop-blur-xs">
                        <LoaderCircle className="h-6 w-6 animate-spin text-[var(--color-primary)]" aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="superadmin-heading text-sm font-extrabold">Equipment Photo</p>
                    <p className="superadmin-text-muted mt-0.5 text-xs">
                      Upload a clear asset photo (JPG, PNG, GIF, or WEBP · max 10 MB).
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <label className={`superadmin-action-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${uploading ? "pointer-events-none opacity-60" : ""}`}>
                        <ImagePlus size={14} aria-hidden="true" />
                        {form.imageUrl ? "Change Photo" : "Upload Photo"}
                        <input
                          ref={imageInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/gif,image/webp"
                          disabled={uploading}
                          onChange={(event) => uploadSingle(event, false)}
                          className="sr-only"
                        />
                      </label>
                      {form.imageUrl && (
                        <>
                          <a
                            href={imagePreviewUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-light-teal)] px-3 py-2 text-xs font-bold text-[var(--color-primary-dark)] transition hover:opacity-90"
                          >
                            View Full
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setRoot("imageUrl", "");
                              setFailedImageUrl("");
                              if (imageInputRef.current) imageInputRef.current.value = "";
                            }}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                          >
                            <Trash2 size={13} aria-hidden="true" /> Remove
                          </button>
                        </>
                      )}
                    </div>
                    {errors.imageUrl && (
                      <p role="alert" className="mt-2 text-[11px] font-medium text-rose-600">
                        {errors.imageUrl}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <Field label="Equipment ID" hint="Automatically assigned per hospital">
                    <Input
                      value={equipmentCode}
                      readOnly
                      placeholder={optionsLoading ? "Loading ID..." : "Auto-generated ID"}
                      className="bg-[var(--color-background)] font-mono font-bold text-[var(--color-primary-dark)]"
                    />
                  </Field>
                  <Field label="Equipment Name" required error={errors.name}>
                    <Input
                      value={form.name}
                      onChange={(event) => setRoot("name", event.target.value)}
                      maxLength="191"
                      placeholder="e.g. Portable Ultrasound"
                      error={errors.name}
                    />
                  </Field>
                  <Field label="Equipment Type">
                    <Select
                      value={form.equipmentType}
                      onChange={(event) => setRoot("equipmentType", event.target.value)}
                    >
                      <option value="">Select type</option>
                      {TYPES.map((value) => (
                        <option key={value} value={value}>{value}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Category" required error={errors.categoryId}>
                    <Select
                      value={form.categoryId}
                      disabled={optionsLoading || !hospitalId}
                      onChange={(event) => handleCategoryChange(event.target.value)}
                      error={errors.categoryId}
                    >
                      <option value="">{optionsLoading ? "Loading categories..." : "Select category"}</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>{category.name}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Subcategory">
                    <Select
                      value={form.subcategoryId}
                      disabled={!form.categoryId}
                      onChange={(event) => setRoot("subcategoryId", event.target.value)}
                    >
                      <option value="">Select subcategory</option>
                      {visibleSubcategories.map((subcategory) => (
                        <option key={subcategory.id} value={subcategory.id}>{subcategory.name}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Manufacturer / Brand">
                    <Input
                      value={form.manufacturer}
                      onChange={(event) => setRoot("manufacturer", event.target.value)}
                      placeholder="e.g. Philips Healthcare"
                    />
                  </Field>
                  <Field label="Model Number">
                    <Input
                      value={form.modelNumber}
                      onChange={(event) => setRoot("modelNumber", event.target.value)}
                      placeholder="Enter model number"
                    />
                  </Field>
                  <Field label="Serial Number">
                    <Input
                      value={form.serialNumber}
                      onChange={(event) => setRoot("serialNumber", event.target.value)}
                      placeholder="Enter unique serial number"
                      className="font-mono"
                    />
                  </Field>
                  <Field label="Quantity" required error={errors.quantity}>
                    <Input
                      type="number"
                      min="1"
                      max="100000"
                      step="1"
                      value={form.quantity}
                      onChange={(event) => setRoot("quantity", event.target.value)}
                      error={errors.quantity}
                    />
                  </Field>
                  <Field label="Equipment Description" className="sm:col-span-2 xl:col-span-3">
                    <TextArea
                      rows="3"
                      value={form.description}
                      onChange={(event) => setRoot("description", event.target.value)}
                      placeholder="Briefly describe intended clinical or facility use..."
                    />
                  </Field>
                </div>
              </div>
            )}

            {activeStep === "purchase" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <Field label="Purchase Date" error={errors["purchase.purchaseDate"]}>
                    <Input
                      type="date"
                      max={today()}
                      value={form.purchase.purchaseDate}
                      onChange={(event) => setGroup("purchase", "purchaseDate", event.target.value)}
                      error={errors["purchase.purchaseDate"]}
                    />
                  </Field>
                  <Field label="Purchase Order Number">
                    <Input
                      value={form.purchase.purchaseOrderNumber}
                      onChange={(event) => setGroup("purchase", "purchaseOrderNumber", event.target.value)}
                      placeholder="e.g. PO-2026-041"
                    />
                  </Field>
                  <Field label="Supplier Name">
                    <Input
                      value={form.purchase.supplierName}
                      onChange={(event) => setGroup("purchase", "supplierName", event.target.value)}
                      placeholder="Enter vendor or supplier"
                    />
                  </Field>
                  <Field label="Invoice Number">
                    <Input
                      value={form.purchase.invoiceNumber}
                      onChange={(event) => setGroup("purchase", "invoiceNumber", event.target.value)}
                      placeholder="Enter tax invoice number"
                    />
                  </Field>
                  <Field label="Purchase Price (INR)" required error={errors["purchase.purchasePrice"]}>
                    <Input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={form.purchase.purchasePrice}
                      onChange={(event) => setGroup("purchase", "purchasePrice", event.target.value)}
                      placeholder="0.00"
                      error={errors["purchase.purchasePrice"]}
                    />
                  </Field>
                  <Field label="GST Percentage (%)" error={errors["purchase.gstPercentage"]}>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={form.purchase.gstPercentage}
                      onChange={(event) => setGroup("purchase", "gstPercentage", event.target.value)}
                      error={errors["purchase.gstPercentage"]}
                    />
                  </Field>
                  <Field label="Payment Status">
                    <Select
                      value={form.purchase.paymentStatus}
                      onChange={(event) => setGroup("purchase", "paymentStatus", event.target.value)}
                    >
                      {PAYMENT_STATUSES.map((value) => (
                        <option key={value} value={value}>{value}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Installation Date">
                    <Input
                      type="date"
                      value={form.purchase.installationDate}
                      onChange={(event) => setGroup("purchase", "installationDate", event.target.value)}
                    />
                  </Field>
                </div>

                {/* Live Cost Summary Strip */}
                <div className="superadmin-shop-accent-box grid gap-3 rounded-2xl border p-4 sm:grid-cols-3">
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Base Price</p>
                    <p className="superadmin-heading mt-1 text-lg font-black tabular-nums">
                      {formatMoney(purchasePrice)}
                    </p>
                  </div>
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">
                      GST Amount ({gstPercentage}%)
                    </p>
                    <p className="superadmin-heading mt-1 text-lg font-black tabular-nums">
                      {formatMoney(gstAmount)}
                    </p>
                  </div>
                  <div className="sm:border-l sm:border-[var(--color-primary)]/20 sm:pl-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--color-primary-dark)]">
                      Total Amount
                    </p>
                    <p className="superadmin-heading mt-1 text-xl font-black tabular-nums">
                      {formatMoney(totalAmount)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeStep === "allocation" && (
              <div className="space-y-5">
                {optionsLoading && (
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 py-2.5 text-xs font-semibold text-[var(--color-text-secondary)]">
                    <LoaderCircle size={14} className="animate-spin text-[var(--color-primary)]" aria-hidden="true" />
                    Refreshing departments, employees, and locations for selected hospital...
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <Field
                    label="Hospital"
                    required
                    error={errors.hospitalId}
                    hint={hospitals.length > 1 ? "Changing hospital resets category, department, and staff." : undefined}
                  >
                    <Select
                      disabled={hospitals.length <= 1}
                      value={hospitalId}
                      onChange={(event) => handleHospitalChange(event.target.value)}
                      error={errors.hospitalId}
                    >
                      <option value="">Select hospital</option>
                      {hospitals.map((hospital) => (
                        <option key={hospital.id} value={hospital.id}>{hospital.name}</option>
                      ))}
                    </Select>
                  </Field>

                  <Field label="Department">
                    {departments.length ? (
                      <Select
                        value={form.allocation.department}
                        onChange={(event) => setGroup("allocation", "department", event.target.value)}
                      >
                        <option value="">Select department</option>
                        {departments.map((department) => (
                          <option key={department} value={department}>{department}</option>
                        ))}
                      </Select>
                    ) : (
                      <Input
                        value={form.allocation.department}
                        onChange={(event) => setGroup("allocation", "department", event.target.value)}
                        placeholder="Enter department"
                      />
                    )}
                  </Field>

                  <Field label="Building / Block">
                    <Input
                      list="equipment-buildings"
                      value={form.allocation.buildingBlock}
                      onChange={(event) => setGroup("allocation", "buildingBlock", event.target.value)}
                      placeholder="e.g. Main Block"
                    />
                    <datalist id="equipment-buildings">
                      {locations.buildings.map((value) => (
                        <option key={value} value={value} />
                      ))}
                    </datalist>
                  </Field>

                  <Field label="Floor">
                    <Input
                      list="equipment-floors"
                      value={form.allocation.floor}
                      onChange={(event) => setGroup("allocation", "floor", event.target.value)}
                      placeholder="e.g. 2nd Floor"
                    />
                    <datalist id="equipment-floors">
                      {locations.floors.map((value) => (
                        <option key={value} value={value} />
                      ))}
                    </datalist>
                  </Field>

                  <Field label="Room Number">
                    <Input
                      list="equipment-rooms"
                      value={form.allocation.roomNumber}
                      onChange={(event) => setGroup("allocation", "roomNumber", event.target.value)}
                      placeholder="e.g. ICU-04"
                    />
                    <datalist id="equipment-rooms">
                      {locations.rooms.map((value) => (
                        <option key={value} value={value} />
                      ))}
                    </datalist>
                  </Field>

                  <Field label="Assigned Employee">
                    <Select
                      value={form.allocation.employeeId}
                      onChange={(event) => setGroup("allocation", "employeeId", event.target.value)}
                    >
                      <option value="">Not assigned</option>
                      {employees.map((employee) => (
                        <option key={employee.id} value={employee.id}>
                          {employee.name} · {employee.employeeCode}
                          {employee.department ? ` · ${employee.department}` : ""}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <Field label="Allocation Date">
                    <Input
                      type="date"
                      value={form.allocation.allocationDate}
                      onChange={(event) => setGroup("allocation", "allocationDate", event.target.value)}
                    />
                  </Field>

                  <Field label="Allocation Remarks" className="sm:col-span-2 xl:col-span-3">
                    <TextArea
                      rows="3"
                      value={form.allocation.remarks}
                      onChange={(event) => setGroup("allocation", "remarks", event.target.value)}
                      placeholder="Add placement notes or handover instructions..."
                    />
                  </Field>
                </div>
              </div>
            )}

            {activeStep === "specs" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Field label="Power Supply">
                  <Input
                    value={form.powerSupply}
                    onChange={(event) => setRoot("powerSupply", event.target.value)}
                    placeholder="e.g. 220V AC, 50Hz"
                  />
                </Field>
                <Field label="Power Consumption">
                  <Input
                    value={form.powerConsumption}
                    onChange={(event) => setRoot("powerConsumption", event.target.value)}
                    placeholder="e.g. 500W"
                  />
                </Field>
                <Field label="Equipment Capacity">
                  <Input
                    value={form.equipmentCapacity}
                    onChange={(event) => setRoot("equipmentCapacity", event.target.value)}
                    placeholder="Enter output or load capacity"
                  />
                </Field>
                <Field label="Operating System">
                  <Input
                    value={form.operatingSystem}
                    onChange={(event) => setRoot("operatingSystem", event.target.value)}
                    placeholder="e.g. Embedded Linux / Windows"
                  />
                </Field>
                <Field label="Manufacturer Contact">
                  <Input
                    value={form.manufacturerContact}
                    onChange={(event) => setRoot("manufacturerContact", event.target.value)}
                    placeholder="Phone or support email"
                  />
                </Field>
                <Field label="Service Provider">
                  <Input
                    value={form.serviceProvider}
                    onChange={(event) => setRoot("serviceProvider", event.target.value)}
                    placeholder="Authorized biomedical vendor"
                  />
                </Field>
                <Field label="Technical Specifications" className="sm:col-span-2 xl:col-span-3">
                  <TextArea
                    rows="4"
                    value={form.technicalSpecifications}
                    onChange={(event) => setRoot("technicalSpecifications", event.target.value)}
                    placeholder="Dimensions, weight, operating temperature, connectivity, accessories..."
                  />
                </Field>
              </div>
            )}

            {activeStep === "warranty" && (
              <div className="space-y-6">
                <div>
                  <span className={labelClass}>Warranty Type</span>
                  <div className="mt-2 grid gap-3 sm:grid-cols-3">
                    {WARRANTY_TYPES.map((option) => {
                      const selected = form.warranty.warrantyType === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setGroup("warranty", "warrantyType", option.value)}
                          className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 text-left transition ${
                            selected
                              ? "border-[var(--color-primary)]/50 bg-[var(--color-light-teal)]/70 shadow-sm ring-1 ring-[var(--color-primary)]/20"
                              : "border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]/30 hover:bg-[var(--color-background)]"
                          }`}
                        >
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              selected
                                ? "superadmin-profile-tab-icon-active"
                                : "superadmin-profile-tab-icon-idle"
                            }`}
                          >
                            <ShieldCheck size={17} aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="superadmin-heading block text-sm font-extrabold">{option.label}</span>
                            <span className="superadmin-text-muted block text-xs">{option.desc}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {form.warranty.warrantyType !== "None" ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <Field
                      label="Warranty Period (Months)"
                      error={errors["warranty.warrantyPeriodMonths"]}
                    >
                      <Input
                        type="number"
                        min="0"
                        max="1200"
                        step="1"
                        value={form.warranty.warrantyPeriodMonths}
                        onChange={(event) => setGroup("warranty", "warrantyPeriodMonths", event.target.value)}
                        placeholder="e.g. 24"
                        error={errors["warranty.warrantyPeriodMonths"]}
                      />
                    </Field>
                    <Field label="Warranty Start Date">
                      <Input
                        type="date"
                        value={form.warranty.warrantyStartDate}
                        onChange={(event) => setGroup("warranty", "warrantyStartDate", event.target.value)}
                      />
                    </Field>
                    <Field label="Warranty End Date" error={errors["warranty.warrantyEndDate"]}>
                      <Input
                        type="date"
                        min={form.warranty.warrantyStartDate || undefined}
                        value={form.warranty.warrantyEndDate}
                        onChange={(event) => setGroup("warranty", "warrantyEndDate", event.target.value)}
                        error={errors["warranty.warrantyEndDate"]}
                      />
                    </Field>

                    <div className="sm:col-span-2 xl:col-span-3">
                      <span className={labelClass}>Warranty Certificate (PDF)</span>
                      <div className="mt-2 flex flex-col gap-3 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)] p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-light-teal)] text-[var(--color-primary-dark)]">
                            {uploadingField === "warranty.certificateUrl" ? (
                              <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
                            ) : (
                              <FileText size={18} aria-hidden="true" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="superadmin-heading truncate text-sm font-bold">
                              {form.warranty.certificateUrl ? "Certificate uploaded" : "Upload warranty PDF"}
                            </p>
                            <p className="superadmin-text-muted text-xs">PDF format only · max 10 MB</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <label className={`superadmin-action-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${uploading ? "pointer-events-none opacity-60" : ""}`}>
                            <UploadCloud size={14} aria-hidden="true" />
                            {form.warranty.certificateUrl ? "Replace PDF" : "Choose PDF"}
                            <input
                              ref={certInputRef}
                              type="file"
                              accept="application/pdf"
                              disabled={uploading}
                              onChange={(event) => uploadSingle(event, true)}
                              className="sr-only"
                            />
                          </label>
                          {form.warranty.certificateUrl && (
                            <>
                              <a
                                href={certificatePreviewUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center rounded-xl bg-[var(--color-light-teal)] px-3 py-2 text-xs font-bold text-[var(--color-primary-dark)] hover:opacity-90"
                              >
                                View PDF
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  setGroup("warranty", "certificateUrl", "");
                                  if (certInputRef.current) certInputRef.current.value = "";
                                }}
                                className="inline-flex cursor-pointer items-center rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                              >
                                Remove
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      {errors["warranty.certificateUrl"] && (
                        <p role="alert" className="mt-1.5 text-[11px] font-medium text-rose-600">
                          {errors["warranty.certificateUrl"]}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="superadmin-shop-info-card rounded-2xl border p-5 text-center">
                    <ShieldCheck size={24} className="superadmin-icon-muted mx-auto" aria-hidden="true" />
                    <p className="superadmin-heading mt-2 text-sm font-bold">No warranty configured</p>
                    <p className="superadmin-text-muted mt-0.5 text-xs">
                      Select Manufacturer or Extended above to record coverage dates and attach a PDF certificate.
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeStep === "service" && (
              <div className="space-y-5">
                {/* Maintenance Card */}
                <div className="superadmin-shop-info-card space-y-4 rounded-2xl border p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="superadmin-heading text-sm font-extrabold">Preventive Maintenance</p>
                      <p className="superadmin-text-muted text-xs">Schedule recurring inspections and servicing.</p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={form.maintenance.required}
                        onChange={(event) => setGroup("maintenance", "required", event.target.checked)}
                        className="h-4 w-4 accent-[var(--color-primary)]"
                      />
                      Required
                    </label>
                  </div>

                  {form.maintenance.required && (
                    <div className="grid grid-cols-1 gap-4 border-t border-[var(--color-border)]/70 pt-4 sm:grid-cols-3">
                      <Field label="Frequency" required error={errors["maintenance.frequency"]}>
                        <Select
                          value={form.maintenance.frequency}
                          onChange={(event) => setGroup("maintenance", "frequency", event.target.value)}
                          error={errors["maintenance.frequency"]}
                        >
                          <option value="">Select frequency</option>
                          {FREQUENCIES.map((value) => (
                            <option key={value} value={value}>{value}</option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Last Maintenance Date">
                        <Input
                          type="date"
                          value={form.maintenance.lastDate}
                          onChange={(event) => setGroup("maintenance", "lastDate", event.target.value)}
                        />
                      </Field>
                      <Field label="Next Maintenance Date" error={errors["maintenance.nextDate"]}>
                        <Input
                          type="date"
                          min={form.maintenance.lastDate || undefined}
                          value={form.maintenance.nextDate}
                          onChange={(event) => setGroup("maintenance", "nextDate", event.target.value)}
                          error={errors["maintenance.nextDate"]}
                        />
                      </Field>
                    </div>
                  )}
                </div>

                {/* Calibration Card */}
                <div className="superadmin-shop-info-card space-y-4 rounded-2xl border p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="superadmin-heading text-sm font-extrabold">Calibration Schedule</p>
                      <p className="superadmin-text-muted text-xs">Track accuracy checks for diagnostic and lab assets.</p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={form.calibration.required}
                        onChange={(event) => setGroup("calibration", "required", event.target.checked)}
                        className="h-4 w-4 accent-[var(--color-primary)]"
                      />
                      Required
                    </label>
                  </div>

                  {form.calibration.required && (
                    <div className="grid grid-cols-1 gap-4 border-t border-[var(--color-border)]/70 pt-4 sm:grid-cols-3">
                      <Field label="Frequency" required error={errors["calibration.frequency"]}>
                        <Select
                          value={form.calibration.frequency}
                          onChange={(event) => setGroup("calibration", "frequency", event.target.value)}
                          error={errors["calibration.frequency"]}
                        >
                          <option value="">Select frequency</option>
                          {FREQUENCIES.map((value) => (
                            <option key={value} value={value}>{value}</option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Last Calibration Date">
                        <Input
                          type="date"
                          value={form.calibration.lastDate}
                          onChange={(event) => setGroup("calibration", "lastDate", event.target.value)}
                        />
                      </Field>
                      <Field label="Next Calibration Date" error={errors["calibration.nextDate"]}>
                        <Input
                          type="date"
                          min={form.calibration.lastDate || undefined}
                          value={form.calibration.nextDate}
                          onChange={(event) => setGroup("calibration", "nextDate", event.target.value)}
                          error={errors["calibration.nextDate"]}
                        />
                      </Field>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeStep === "status" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <Field label="Equipment Condition">
                    <Select
                      value={form.equipmentCondition}
                      onChange={(event) => setRoot("equipmentCondition", event.target.value)}
                    >
                      {CONDITIONS.map((value) => (
                        <option key={value} value={value}>{value}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Equipment Status">
                    <Select
                      value={form.equipmentStatus}
                      onChange={(event) => setRoot("equipmentStatus", event.target.value)}
                    >
                      {STATUS.map((value) => (
                        <option key={value} value={value}>{value}</option>
                      ))}
                    </Select>
                  </Field>
                  <div className="flex flex-col justify-end">
                    <label
                      className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-bold transition ${
                        form.isCritical
                          ? "border-amber-300 bg-amber-50 text-amber-900"
                          : "border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-heading)]"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <AlertTriangle
                          size={15}
                          className={form.isCritical ? "text-amber-600" : "superadmin-icon-muted"}
                          aria-hidden="true"
                        />
                        Critical Equipment
                      </span>
                      <input
                        type="checkbox"
                        checked={form.isCritical}
                        onChange={(event) => setRoot("isCritical", event.target.checked)}
                        className="h-4 w-4 accent-amber-600"
                      />
                    </label>
                  </div>
                </div>

                {/* Documents Dropzone */}
                <div>
                  <span className={labelClass}>Supporting Documents</span>
                  <label className={`mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)] px-5 py-6 text-center transition hover:border-[var(--color-primary)] hover:bg-[var(--color-light-teal)]/30 ${uploading ? "pointer-events-none opacity-60" : ""}`}>
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--color-light-teal)] text-[var(--color-primary-dark)]">
                      {uploadingField === "documents" ? (
                        <LoaderCircle size={20} className="animate-spin" aria-hidden="true" />
                      ) : (
                        <FileUp size={20} aria-hidden="true" />
                      )}
                    </span>
                    <span className="superadmin-heading text-sm font-bold">
                      {uploadingField === "documents"
                        ? "Uploading documents..."
                        : "Click to upload invoices, manuals, or certificates"}
                    </span>
                    <span className="superadmin-text-muted text-xs">
                      JPG, PNG, GIF, WEBP, or PDF · up to {MAX_DOCUMENTS} files, 10 MB each ({form.documents.length}/{MAX_DOCUMENTS} attached)
                    </span>
                    <input
                      ref={docsInputRef}
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/gif,image/webp,application/pdf"
                      disabled={uploading || form.documents.length >= MAX_DOCUMENTS}
                      onChange={uploadDocuments}
                      className="sr-only"
                    />
                  </label>
                  {errors.documents && (
                    <p role="alert" className="mt-1.5 text-[11px] font-medium text-rose-600">
                      {errors.documents}
                    </p>
                  )}

                  {form.documents.length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {form.documents.map((doc, index) => (
                        <li
                          key={`${doc.url}-${index}`}
                          className="superadmin-shop-info-card flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <FileText size={15} className="shrink-0 text-[var(--color-primary-dark)]" aria-hidden="true" />
                            <a
                              href={resolveMediaUrl(doc.url)}
                              target="_blank"
                              rel="noreferrer"
                              className="truncate font-bold text-[var(--color-primary-dark)] hover:underline"
                            >
                              {doc.name || `Document ${index + 1}`}
                            </a>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setRoot(
                                "documents",
                                form.documents.filter((_, itemIndex) => itemIndex !== index),
                              )
                            }
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-bold text-rose-600 transition hover:bg-rose-50"
                          >
                            <Trash2 size={13} aria-hidden="true" /> Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <Field label="Remarks">
                  <TextArea
                    rows="3"
                    value={form.remarks}
                    onChange={(event) => setRoot("remarks", event.target.value)}
                    placeholder="Additional notes, compliance observations, or asset history..."
                  />
                </Field>

                {/* Compact Review Card */}
                <div className="superadmin-shop-info-card rounded-2xl border p-4">
                  <p className="superadmin-profile-rail-kicker mb-3 text-[10px] font-black uppercase tracking-[0.18em]">
                    Equipment Review
                  </p>
                  <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Equipment</dt>
                      <dd className="superadmin-heading mt-0.5 truncate font-bold">
                        {form.name.trim() || "—"} {equipmentCode ? `(${equipmentCode})` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Category</dt>
                      <dd className="superadmin-heading mt-0.5 truncate font-bold">
                        {selectedCategory?.name || "—"}
                        {selectedSubcategory ? ` · ${selectedSubcategory.name}` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Total Cost</dt>
                      <dd className="superadmin-heading mt-0.5 font-bold tabular-nums">
                        {formatMoney(totalAmount)} ({form.purchase.paymentStatus})
                      </dd>
                    </div>
                    <div>
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Location</dt>
                      <dd className="superadmin-heading mt-0.5 truncate font-bold">
                        {[selectedHospital?.name, form.allocation.department, form.allocation.roomNumber]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Assigned To</dt>
                      <dd className="superadmin-heading mt-0.5 truncate font-bold">
                        {selectedEmployee ? selectedEmployee.name : "Not assigned"}
                      </dd>
                    </div>
                    <div>
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Warranty & Service</dt>
                      <dd className="superadmin-heading mt-0.5 truncate font-bold">
                        {form.warranty.warrantyType}
                        {form.maintenance.required ? " · Maint." : ""}
                        {form.calibration.required ? " · Calib." : ""}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            )}
          </div>

          {/* Card Footer */}
          <footer className="superadmin-modal-footer flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
            {activeIndex === 0 ? (
              <Link
                to={basePath}
                className="superadmin-action-pill inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition"
              >
                <ArrowLeft size={16} aria-hidden="true" /> Cancel
              </Link>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => goToStep(STEPS[activeIndex - 1].id)}
                className="superadmin-action-pill inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft size={16} aria-hidden="true" /> Previous
              </button>
            )}

            <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
              {STEPS.map((step, index) => (
                <span
                  key={step.id}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    index === activeIndex
                      ? "w-6 bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-accent)]"
                      : index < activeIndex || completedSteps.has(step.id)
                        ? "w-2 bg-[var(--color-primary)]/50"
                        : "w-1.5 bg-[var(--color-border)]"
                  }`}
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={saving || uploading || (activeIndex === STEPS.length - 1 && !hospitalId)}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving || uploading ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                  {uploading ? "Uploading..." : "Saving..."}
                </>
              ) : activeIndex === STEPS.length - 1 ? (
                <>
                  <Save size={16} aria-hidden="true" />
                  {editing ? "Save Changes" : "Save Equipment"}
                </>
              ) : (
                <>
                  Save &amp; Next <ArrowRight size={16} aria-hidden="true" />
                </>
              )}
            </button>
          </footer>
        </section>
      </form>
    </div>
  );
}
