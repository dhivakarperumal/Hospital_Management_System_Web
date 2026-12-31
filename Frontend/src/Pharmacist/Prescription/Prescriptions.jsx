import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpDown,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ClipboardList,
  Eye,
  LayoutGrid,
  Pill,
  Plus,
  ReceiptText,
  Search,
  Stethoscope,
  Table2,
  Trash2,
  Upload,
  UserRound,
  WalletCards,
  X,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../../api";
import {
  effectiveUnitPrice,
  formatUnitCount,
  pluralizeUnit,
} from "../Utils/medicineUnits";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../../utils/media";
import FormModal from "../FormModal";
import { getPharmacistIdentity } from "../Utils/identity";
import {
  CustomFilterSelect,
  GlassMetric,
  PageSizePicker,
} from "../Medicine/CatalogueUI";

const FREQUENCIES = ["morning", "afternoon", "evening", "night"];
const GENDERS = [
  ["female", "Female"],
  ["male", "Male"],
  ["other", "Other"],
  ["prefer_not_to_say", "Prefer not to say"],
];
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Unknown"];
const frequencyLabels = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  night: "Night",
};

const inputBase =
  "mt-1.5 h-10 w-full rounded-xl border px-3.5 text-sm font-normal outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15";

function localDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function offsetDate(dateString, offsetDays) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + offsetDays));
  return date.toISOString().slice(0, 10);
}

function pricePerUnit(medicine) {
  const unitPrice = effectiveUnitPrice(medicine);
  if (!unitPrice && medicine?.sellingPrice !== 0 && medicine?.mrp !== 0 && medicine?.unitPrice !== 0) {
    return "";
  }
  return Number.isFinite(unitPrice) ? unitPrice.toFixed(2) : "";
}

function createMedicineRow() {
  return {
    key: `${Date.now()}-${Math.random()}`,
    medicineId: "",
    dosage: "",
    frequency: [],
    route: "",
    duration: "",
    quantity: "",
    timing: "",
    instructions: [""],
    tabletsPerDose: "1",
    pricePerTablet: "",
  };
}

function createPatientDetails() {
  return { name: "", id: "", age: "", gender: "", mobile: "", bloodGroup: "" };
}

function getPatientName(patient) {
  return [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim()
    || "Unnamed patient";
}

function normalizePatientGender(gender) {
  const normalized = String(gender || "").trim().toLowerCase();
  if (normalized === "male") return "male";
  if (normalized === "female") return "female";
  if (normalized === "other") return "other";
  return "prefer_not_to_say";
}

function money(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(value) || 0);
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  readOnly = false,
  required = false,
  min,
  max,
  step = "any",
  placeholder = `Enter ${label.toLowerCase()}`,
}) {
  return (
    <label className="block text-xs font-semibold text-[#082B59]">
      {label}
      {required && <span className="ml-1 text-[#00877F]">*</span>}
      <input
        className={`${inputBase} ${
          readOnly
            ? "border-slate-200/80 bg-[#f2f6fb]/80 text-slate-500"
            : "border-slate-200/90 bg-white/95 text-slate-800 placeholder:text-slate-400 hover:border-[#00877F]/50"
        }`}
        min={min}
        max={max}
        onChange={onChange}
        placeholder={placeholder}
        readOnly={readOnly}
        required={required}
        step={step}
        type={type}
        value={value}
      />
    </label>
  );
}

function SelectField({ label, value, onChange, required = false, children }) {
  return (
    <label className="block text-xs font-semibold text-[#082B59]">
      {label}
      {required && <span className="ml-1 text-[#00877F]">*</span>}
      <span className="relative mt-1.5 block">
        <select
          className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200/90 bg-white/95 pl-3.5 pr-9 text-sm font-normal text-slate-800 outline-none transition hover:border-[#00877F]/50 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
          onChange={onChange}
          required={required}
          value={value}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#082B59]/70"
          strokeWidth={2}
        />
      </span>
    </label>
  );
}

export default function Prescriptions() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const pharmacist = getPharmacistIdentity(user);
  const [prescriptions, setPrescriptions] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [medicineTypes, setMedicineTypes] = useState([]);
  const [patientOptions, setPatientOptions] = useState([]);
  const [patientsLoading, setPatientsLoading] = useState(false);
  const [patientLoadError, setPatientLoadError] = useState("");
  const [patientDropdownOpen, setPatientDropdownOpen] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [date, setDate] = useState(localDate);
  const [image, setImage] = useState(null);
  const [patient, setPatient] = useState(createPatientDetails);
  const [medicineRows, setMedicineRows] = useState(() => [createMedicineRow()]);
  const [isCreating, setIsCreating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [todayDate] = useState(localDate);
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [billingFilter, setBillingFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date-desc");
  const [preparingBillId, setPreparingBillId] = useState("");
  const [view, setView] = useState("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const totalAmount = useMemo(
    () => medicineRows.reduce((sum, row) => sum + (Number(row.quantity) || 0) * (Number(row.pricePerTablet) || 0), 0),
    [medicineRows],
  );
  const todayCount = prescriptions.filter((prescription) => String(prescription.date || "").slice(0, 10) === todayDate).length;
  const awaitingBillingCount = prescriptions.filter((prescription) => (
    !prescription.billingOrder || prescription.billingOrder.orderStatus === "draft"
  )).length;
  const billedCount = prescriptions.filter((prescription) => prescription.billingOrder?.orderStatus === "confirmed").length;
  const statsAvailable = hasLoaded;

  const filteredPrescriptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const firstDateInRange = offsetDate(todayDate, -6);
    return prescriptions
      .filter((prescription) => {
        const matchesQuery = !normalizedQuery || [
          prescription.prescriptionId,
          prescription.patientName,
          prescription.patientId,
          prescription.patientMobile,
          prescription.pharmacistName,
          prescription.doctorName,
          ...(prescription.medicines || []).map((medicine) => medicine.medicineName),
        ].some((value) => String(value || "").toLowerCase().includes(normalizedQuery));
        const source = prescription.source || "pharmacist";
        const matchesSource = sourceFilter === "all" || source === sourceFilter;
        const orderStatus = prescription.billingOrder?.orderStatus;
        const matchesBilling = billingFilter === "all"
          || (billingFilter === "awaiting" && (!orderStatus || orderStatus === "draft"))
          || (billingFilter === "draft" && orderStatus === "draft")
          || (billingFilter === "confirmed" && orderStatus === "confirmed");
        const prescriptionDate = String(prescription.date || "").slice(0, 10);
        const matchesDate = dateFilter === "all"
          || (dateFilter === "today" && prescriptionDate === todayDate)
          || (dateFilter === "week" && prescriptionDate >= firstDateInRange && prescriptionDate <= todayDate);
        return matchesQuery && matchesSource && matchesBilling && matchesDate;
      })
      .sort((first, second) => {
        if (sortBy === "date-asc") return String(first.date || "").localeCompare(String(second.date || ""));
        if (sortBy === "patient") return String(first.patientName || "").localeCompare(String(second.patientName || ""));
        if (sortBy === "amount-desc") return Number(second.totalAmount || 0) - Number(first.totalAmount || 0);
        if (sortBy === "amount-asc") return Number(first.totalAmount || 0) - Number(second.totalAmount || 0);
        return String(second.date || "").localeCompare(String(first.date || ""));
      });
  }, [billingFilter, dateFilter, prescriptions, query, sortBy, sourceFilter, todayDate]);

  const pageCount = Math.max(1, Math.ceil(filteredPrescriptions.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pagePrescriptions = filteredPrescriptions.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredPrescriptions.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredPrescriptions.length);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.get("/prescriptions"), api.get("/medicines"), api.get("/medicine-types")])
      .then(([prescriptionResponse, medicineResponse, typeResponse]) => {
        if (cancelled) return;
        setPrescriptions(prescriptionResponse.data.prescriptions || []);
        setMedicines((medicineResponse.data.medicines || []).filter((medicine) => medicine.status === "active"));
        setMedicineTypes((typeResponse.data.medicineTypes || []).filter((type) => type.status === "active"));
        setHasLoaded(true);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.response?.data?.message || "Could not load prescriptions and medicine details.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isCreating) return undefined;
    const controller = new AbortController();
    setPatientsLoading(true);
    setPatientLoadError("");
    const loadPatients = async () => {
      try {
        const firstResponse = await api.get("/pharmacist/patients", {
          params: { page: 1, pageSize: 100 },
          signal: controller.signal,
        });
        const firstPatients = firstResponse.data?.patients;
        const totalPages = Number(firstResponse.data?.pagination?.totalPages || 1);
        if (!Array.isArray(firstPatients)) throw new TypeError("Patient list response is invalid.");
        const remainingResponses = await Promise.all(
          Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => api.get("/pharmacist/patients", {
            params: { page: index + 2, pageSize: 100 },
            signal: controller.signal,
          })),
        );
        const rows = [
          ...firstPatients,
          ...remainingResponses.flatMap(({ data }) => {
            if (!Array.isArray(data?.patients)) throw new TypeError("Patient list response is invalid.");
            return data.patients;
          }),
        ];
        if (!controller.signal.aborted) setPatientOptions(rows);
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setPatientOptions([]);
        setPatientLoadError(requestError.response?.data?.message || "Could not load added patients.");
      } finally {
        if (!controller.signal.aborted) setPatientsLoading(false);
      }
    };
    loadPatients();
    return () => controller.abort();
  }, [isCreating]);

  const updateRow = (key, update) => {
    setMedicineRows((rows) => rows.map((row) => {
      if (row.key !== key) return row;
      const next = { ...row, ...update };
      if ("dosage" in update || "duration" in update) {
        const perDay = Number(next.dosage);
        const days = Number(next.duration);
        if (Number.isInteger(perDay) && perDay > 0 && Number.isInteger(days) && days > 0) {
          next.quantity = String(perDay * days);
        }
      }
      return next;
    }));
    setError("");
  };

  const updatePatient = (field, value) => {
    setPatient((current) => ({ ...current, [field]: value }));
    setError("");
  };

  const selectPatient = (selectedPatient) => {
    setPatient({
      name: getPatientName(selectedPatient),
      id: selectedPatient.patientId || "",
      age: selectedPatient.age !== null && selectedPatient.age !== undefined ? String(selectedPatient.age) : "",
      gender: normalizePatientGender(selectedPatient.gender),
      mobile: selectedPatient.mobileNumber || "",
      bloodGroup: selectedPatient.bloodGroup || "Unknown",
    });
    setPatientDropdownOpen(false);
    setError("");
  };

  const selectMedicine = (key, medicineId) => {
    const medicine = medicines.find((item) => item.id === medicineId);
    const type = medicineTypes.find((item) => item.name === medicine?.medicineType);
    updateRow(key, {
      medicineId,
      dosage: medicine?.dosageInstruction || "",
      route: type?.administrationRoute || "",
      pricePerTablet: medicine ? pricePerUnit(medicine) : "",
    });
  };

  const updateInstruction = (key, instructionIndex, value) => {
    setMedicineRows((rows) => rows.map((row) => (row.key === key
      ? { ...row, instructions: row.instructions.map((instruction, index) => (index === instructionIndex ? value : instruction)) }
      : row)));
    setError("");
  };

  const resetForm = () => {
    setDate(localDate());
    setImage(null);
    setPatient(createPatientDetails());
    setMedicineRows([createMedicineRow()]);
    setError("");
  };

  const filteredPatientOptions = useMemo(() => {
    const query = String(patient.name || "").trim().toLowerCase();
    if (!query) return patientOptions;
    return patientOptions.filter((option) => [
      getPatientName(option),
      option.patientId,
      option.mobileNumber,
    ].some((value) => String(value || "").toLowerCase().includes(query)));
  }, [patient.name, patientOptions]);

  const prefillFromDoctorPrescription = (prescription) => {
    setDate(String(prescription.date || localDate()).slice(0, 10));
    setImage(null);
    setPatient({
      name: prescription.patientName || "",
      id: prescription.patientId || "",
      age: prescription.patientAge !== null && prescription.patientAge !== undefined ? String(prescription.patientAge) : "",
      gender: prescription.patientGender || "prefer_not_to_say",
      mobile: prescription.patientMobile || "",
      bloodGroup: prescription.patientBloodGroup && prescription.patientBloodGroup !== "UNKNOWN"
        ? prescription.patientBloodGroup
        : "Unknown",
    });
    const rows = (prescription.medicines || []).map((item) => {
      const matched = medicines.find((med) => String(med.id) === String(item.medicineId));
      return {
        key: `${Date.now()}-${Math.random()}`,
        medicineId: matched ? matched.id : "",
        dosage: String(item.dosage || ""),
        frequency: Array.isArray(item.frequency) ? item.frequency : [],
        route: item.route || "",
        duration: item.duration ? String(item.duration) : "",
        quantity: item.quantity ? String(item.quantity) : "",
        timing: item.timing || "",
        instructions: Array.isArray(item.instructions) && item.instructions.length ? item.instructions : [""],
        tabletsPerDose: String(item.tabletsPerDose || 1),
        pricePerTablet: matched ? pricePerUnit(matched) : (Number(item.pricePerTablet) > 0 ? String(item.pricePerTablet) : ""),
      };
    });
    setMedicineRows(rows.length ? rows : [createMedicineRow()]);
    setError("");
    setNotice("Some doctor-prescribed medicines need to be matched with your catalogue or price before billing.");
    setIsCreating(true);
  };

  useEffect(() => {
    const reviewId = location.state?.reviewDoctorPrescriptionId;
    if (!reviewId || !prescriptions.length || !medicines.length) return;
    const target = prescriptions.find((item) => item.id === reviewId);
    if (target) {
      prefillFromDoctorPrescription(target);
      navigate(location.pathname, { replace: true, state: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, prescriptions, medicines]);

  const handleCreateBill = async (prescription) => {
    if (!prescription.isDoctorPrescription) {
      navigate("/pharmacist/sales", { state: { prescription } });
      return;
    }
    if (prescription.hasManualItems) {
      prefillFromDoctorPrescription(prescription);
      return;
    }
    setPreparingBillId(prescription.id);
    setError("");
    try {
      const { data } = await api.post(
        `/prescriptions/from-doctor/${encodeURIComponent(prescription.doctorPrescriptionId)}`,
      );
      const linked = data.prescription;
      setPrescriptions((current) => current.map((item) => (item.id === prescription.id ? linked : item)));
      navigate("/pharmacist/sales", { state: { prescription: linked } });
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not prepare doctor prescription for billing.";
      setError(message);
    } finally {
      setPreparingBillId("");
    }
  };

  const submitPrescription = async (event) => {
    event.preventDefault();
    if (medicineRows.some((row) => row.frequency.length === 0)) {
      setError("Select at least one frequency for every medicine.");
      return;
    }
    setIsSubmitting(true);
    setError("");
    setNotice("");
    try {
      let imagePath = null;
      if (image) {
        const imageData = new FormData();
        imageData.append("image", image);
        const uploadResponse = await api.post("/prescriptions/upload-image", imageData);
        imagePath = uploadResponse.data.url;
      }
      const body = {
        date,
        image: imagePath,
        patientName: patient.name,
        patientId: patient.id,
        patientAge: Number(patient.age),
        patientGender: patient.gender,
        patientMobile: patient.mobile,
        patientBloodGroup: patient.bloodGroup,
        medicines: medicineRows.map((row) => ({
          medicineId: row.medicineId,
          dosage: row.dosage,
          frequency: row.frequency,
          route: row.route,
          duration: Number(row.duration),
          quantity: Number(row.quantity),
          timing: row.timing,
          instructions: row.instructions,
          tabletsPerDose: Number(row.tabletsPerDose),
          pricePerTablet: Number(row.pricePerTablet),
        })),
      };
      const { data } = await api.post("/prescriptions", body);
      setPrescriptions((rows) => [data.prescription, ...rows]);
      setNotice("Prescription was created.");
      setIsCreating(false);
      resetForm();
      setCurrentPage(1);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Could not save the prescription.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={ClipboardList}
          label="Total Prescriptions"
          tone="teal"
          trend="+ saved records"
          value={statsAvailable ? prescriptions.length : "—"}
        />
        <GlassMetric
          icon={CalendarDays}
          label="Created Today"
          tone="blue"
          trend="By prescription date"
          value={statsAvailable ? todayCount : "—"}
        />
        <GlassMetric
          direction={awaitingBillingCount > 0 ? "down" : "up"}
          icon={ReceiptText}
          label="Awaiting Billing"
          tone="cyan"
          trend="No bill or draft bill"
          value={statsAvailable ? awaitingBillingCount : "—"}
        />
        <GlassMetric
          icon={WalletCards}
          label="Confirmed Bills"
          tone="navyTeal"
          trend="Converted to invoice"
          value={statsAvailable ? billedCount : "—"}
        />
      </section>

      {error && !isCreating && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">
          {error}
        </p>
      )}

      <section
        className="relative z-20 rounded-[20px] border border-white/90 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-5"
        style={{
          background: "linear-gradient(135deg, rgba(232,241,252,0.48) 0%, rgba(255,255,255,0.97) 50%, rgba(215,245,240,0.58) 100%)",
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -10px rgba(0, 135, 127, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[20px]">
          <div className="absolute -bottom-24 -right-12 h-48 w-72 rounded-full bg-teal-100/45 blur-sm" />
        </div>
        <div className="relative space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex h-10 w-full min-w-0 items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/95 px-4 shadow-[0_2px_8px_-4px_rgba(8,43,89,0.09)] transition focus-within:border-[#00877F] focus-within:ring-4 focus-within:ring-[#00A99D]/15 sm:max-w-sm">
              <Search className="h-4 w-4 shrink-0 text-[#00877F]" strokeWidth={2} />
              <input
                aria-label="Search prescriptions"
                className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search patient, mobile, medicine..."
                value={query}
              />
              {query && (
                <button
                  aria-label="Clear search"
                  className="cursor-pointer text-slate-400 hover:text-[#082B59]"
                  onClick={() => {
                    setQuery("");
                    setCurrentPage(1);
                  }}
                  type="button"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <button
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
                onClick={() => {
                  setIsCreating(true);
                  setError("");
                  setNotice("");
                }}
                type="button"
              >
                <Plus className="h-4 w-4" strokeWidth={2.2} />
                New Prescription
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3.5">
              <CustomFilterSelect
                icon={Stethoscope}
                label="Source"
                onChange={(nextValue) => {
                  setSourceFilter(nextValue);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "all", label: "All Sources" },
                  { value: "doctor", label: "Doctor Sent" },
                  { value: "pharmacist", label: "Pharmacy Created" },
                ]}
                value={sourceFilter}
              />
              <CustomFilterSelect
                icon={ReceiptText}
                label="Billing"
                onChange={(nextValue) => {
                  setBillingFilter(nextValue);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "all", label: "All Billing" },
                  { value: "awaiting", label: "Awaiting Billing" },
                  { value: "draft", label: "Draft Bill" },
                  { value: "confirmed", label: "Confirmed Bill" },
                ]}
                value={billingFilter}
              />
              <CustomFilterSelect
                icon={CalendarDays}
                label="Date"
                onChange={(nextValue) => {
                  setDateFilter(nextValue);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "all", label: "All Dates" },
                  { value: "today", label: "Today" },
                  { value: "week", label: "Last 7 Days" },
                ]}
                value={dateFilter}
              />
              <CustomFilterSelect
                icon={ArrowUpDown}
                label="Sort By"
                onChange={(nextValue) => {
                  setSortBy(nextValue);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "date-desc", label: "Newest Date" },
                  { value: "date-asc", label: "Oldest Date" },
                  { value: "patient", label: "Patient Name" },
                  { value: "amount-desc", label: "Total (High–Low)" },
                  { value: "amount-asc", label: "Total (Low–High)" },
                ]}
                value={sortBy}
              />
            </div>

            <div
              aria-label="Prescription display mode"
              className="flex h-10 shrink-0 items-center gap-1 rounded-full border border-slate-200/80 bg-white/95 p-1 shadow-[0_2px_8px_-4px_rgba(8,43,89,0.09)]"
            >
              <button
                aria-label="Table view"
                aria-pressed={view === "table"}
                className={`flex h-8 w-9 cursor-pointer items-center justify-center rounded-full transition ${
                  view === "table"
                    ? "bg-gradient-to-r from-[#00877F] to-[#00A99D] text-white shadow-sm"
                    : "text-slate-500 hover:bg-[#eef4fb] hover:text-[#082B59]"
                }`}
                onClick={() => setView("table")}
                title="Table view"
                type="button"
              >
                <Table2 className="h-4 w-4" strokeWidth={2} />
              </button>
              <button
                aria-label="Card view"
                aria-pressed={view === "cards"}
                className={`flex h-8 w-9 cursor-pointer items-center justify-center rounded-full transition ${
                  view === "cards"
                    ? "bg-gradient-to-r from-[#00877F] to-[#00A99D] text-white shadow-sm"
                    : "text-slate-500 hover:bg-[#eef4fb] hover:text-[#082B59]"
                }`}
                onClick={() => setView("cards")}
                title="Card view"
                type="button"
              >
                <LayoutGrid className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {isCreating && (
        <FormModal
          className="max-w-6xl"
          footer={(
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#082B59]">
                <span className="text-slate-500">Total amount:</span>
                <span className="rounded-full bg-[#e5f6f3] px-3 py-1 text-sm font-extrabold text-[#007a73]">
                  {money(totalAmount)}
                </span>
              </div>
              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  className="cursor-pointer rounded-full border border-slate-200/90 bg-white px-5 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                  onClick={resetForm}
                  type="button"
                >
                  Reset
                </button>
                <button
                  className="cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 py-2.5 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={isSubmitting || medicines.length === 0}
                  form="prescription-create-form"
                  type="submit"
                >
                  {isSubmitting ? "Saving prescription…" : "Save Prescription"}
                </button>
              </div>
            </div>
          )}
          icon={ClipboardList}
          kicker="Prescription workspace"
          onClose={() => {
            if (!isSubmitting) {
              setIsCreating(false);
              setError("");
            }
          }}
          subtitle="Select medicines from your catalogue, add patient details, and calculate totals automatically."
          title="New Prescription"
        >
          <form className="space-y-5 p-5 sm:p-6" id="prescription-create-form" onSubmit={submitPrescription}>
            <div className="grid gap-4 rounded-2xl border border-white/90 bg-white/85 p-4 shadow-[0_8px_20px_-14px_rgba(8,43,89,0.18)] ring-1 ring-[#082B59]/8 sm:grid-cols-2">
              <Field
                label="Date"
                onChange={(event) => setDate(event.target.value)}
                placeholder="Select prescription date"
                required
                type="date"
                value={date}
              />
              <Field
                label="Pharmacist"
                placeholder="Automatically filled from your account"
                readOnly
                value={pharmacist.name}
              />
            </div>

            <section className="rounded-2xl border border-white/90 bg-white/85 p-4 shadow-[0_8px_20px_-14px_rgba(8,43,89,0.18)] ring-1 ring-[#082B59]/8 sm:p-5">
              <div className="mb-4 flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59]">
                  <UserRound className="h-4.5 w-4.5" strokeWidth={2} />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#082B59]">Patient Details</h3>
                  <p className="text-[11px] text-slate-500">Enter patient information to save with this prescription.</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <label className="relative block text-xs font-semibold text-[#082B59]">
                  Patient name<span className="ml-1 text-[#00877F]">*</span>
                  <input
                    autoComplete="off"
                    className={`${inputBase} border-slate-200/90 bg-white/95 text-slate-800 placeholder:text-slate-400 hover:border-[#00877F]/50`}
                    onBlur={() => window.setTimeout(() => setPatientDropdownOpen(false), 120)}
                    onChange={(event) => {
                      updatePatient("name", event.target.value);
                      setPatientDropdownOpen(true);
                    }}
                    onFocus={() => setPatientDropdownOpen(true)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setPatientDropdownOpen(false);
                    }}
                    placeholder="Select or enter patient's full name"
                    required
                    value={patient.name}
                  />
                  {patientDropdownOpen && (
                    <div className="absolute left-0 right-0 top-[4.35rem] z-30 max-h-56 overflow-y-auto rounded-xl border border-[#00877F]/25 bg-white p-1.5 shadow-[0_12px_32px_-12px_rgba(8,43,89,0.35)]">
                      {patientsLoading ? (
                        <p className="px-3 py-2 text-xs text-slate-500">Loading added patients...</p>
                      ) : patientLoadError ? (
                        <p className="px-3 py-2 text-xs text-rose-600">{patientLoadError}</p>
                      ) : filteredPatientOptions.length ? (
                        filteredPatientOptions.map((option) => (
                          <button
                            className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-[#effaf8]"
                            key={option.id}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => selectPatient(option)}
                            type="button"
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-bold text-[#082B59]">{getPatientName(option)}</span>
                              <span className="block truncate text-[10px] text-slate-500">
                                {option.patientId || "No patient ID"}{option.mobileNumber ? ` · ${option.mobileNumber}` : ""}
                              </span>
                            </span>
                            <span className="shrink-0 font-mono text-[10px] font-bold text-[#00877F]">
                              {option.patientId || "—"}
                            </span>
                          </button>
                        ))
                      ) : (
                        <p className="px-3 py-2 text-xs text-slate-500">No added patient matches this name.</p>
                      )}
                    </div>
                  )}
                </label>
                <Field label="Patient ID" onChange={(event) => updatePatient("id", event.target.value)} placeholder="Enter patient ID" required value={patient.id} />
                <Field label="Age (years)" max="150" min="0" onChange={(event) => updatePatient("age", event.target.value)} placeholder="Enter age in years" required step="1" type="number" value={patient.age} />
                <SelectField label="Gender" onChange={(event) => updatePatient("gender", event.target.value)} required value={patient.gender}>
                  <option value="">Select gender</option>
                  {GENDERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </SelectField>
                <Field label="Mobile number" onChange={(event) => updatePatient("mobile", event.target.value)} placeholder="Enter patient's mobile number" required type="tel" value={patient.mobile} />
                <SelectField label="Blood group" onChange={(event) => updatePatient("bloodGroup", event.target.value)} required value={patient.bloodGroup}>
                  <option value="">Select blood group</option>
                  {BLOOD_GROUPS.map((bloodGroup) => <option key={bloodGroup} value={bloodGroup}>{bloodGroup}</option>)}
                </SelectField>
              </div>
            </section>

            <label className="block rounded-2xl border border-white/90 bg-white/85 p-4 text-xs font-semibold text-[#082B59] shadow-[0_8px_20px_-14px_rgba(8,43,89,0.18)] ring-1 ring-[#082B59]/8">
              Prescription Image
              <span className="mt-2 flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-[#00877F]/40 bg-[#f0fbf8]/60 px-4 py-3 text-sm font-normal text-slate-600 transition hover:border-[#00877F] hover:bg-[#e5f6f3]/70">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#dcf6f2] text-[#00877F]">
                  <Upload className="h-4 w-4" />
                </span>
                <span className="flex-1 truncate font-medium text-[#082B59]">{image?.name || "Upload an image (optional)"}</span>
                <input accept="image/png,image/jpeg,image/gif,image/webp" className="sr-only" onChange={(event) => setImage(event.target.files?.[0] || null)} type="file" />
              </span>
            </label>

            <div className="space-y-4">
              {medicineRows.map((row, rowIndex) => {
                const selectedMedicine = medicines.find((medicine) => medicine.id === row.medicineId);
                return (
                  <section
                    className="rounded-2xl border border-white/90 bg-white/85 p-4 shadow-[0_8px_20px_-14px_rgba(8,43,89,0.18)] ring-1 ring-[#00877F]/12 sm:p-5"
                    key={row.key}
                  >
                    <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73]">
                          <Pill className="h-4 w-4" strokeWidth={2} />
                        </span>
                        <h4 className="text-sm font-bold text-[#082B59]">Medicine {rowIndex + 1}</h4>
                      </div>
                      {medicineRows.length > 1 && (
                        <button
                          aria-label={`Remove medicine ${rowIndex + 1}`}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#00877F]/25 bg-white px-3 py-1.5 text-xs font-semibold text-[#00877F] transition hover:bg-[#00877F] hover:text-white"
                          onClick={() => setMedicineRows((rows) => rows.filter((item) => item.key !== row.key))}
                          type="button"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      )}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <SelectField label="Select medicine" onChange={(event) => selectMedicine(row.key, event.target.value)} required value={row.medicineId}>
                        <option value="">Select a medicine</option>
                        {medicines.map((medicine) => (
                          <option key={medicine.id} value={medicine.id}>
                            {medicine.name} {medicine.genericName ? `(${medicine.genericName})` : ""}
                          </option>
                        ))}
                      </SelectField>
                      <Field label="Medicine ID" placeholder="Filled when a medicine is selected" readOnly value={selectedMedicine?.id || ""} />
                      <Field label="Medicine name" placeholder="Filled when a medicine is selected" readOnly value={selectedMedicine?.name || ""} />
                      <Field label="Generic name" placeholder="Filled when a medicine is selected" readOnly value={selectedMedicine?.genericName || ""} />
                      <Field label="Medicine type" placeholder="Filled when a medicine is selected" readOnly value={selectedMedicine?.medicineType || ""} />
                      <Field label="Category" placeholder="Filled when a medicine is selected" readOnly value={selectedMedicine?.category || ""} />
                      <Field label={`Dose qty (${selectedMedicine?.unitLabel || "unit"})`} min="1" onChange={(event) => updateRow(row.key, { tabletsPerDose: event.target.value })} placeholder="Qty per dose" required step="1" type="number" value={row.tabletsPerDose} />
                      <Field label={`Price per ${selectedMedicine?.unitLabel || "unit"} (₹)`} min="0.01" onChange={(event) => updateRow(row.key, { pricePerTablet: event.target.value })} placeholder="Auto-filled from medicine selling price" required type="number" value={row.pricePerTablet} />
                      <Field label="Route of administration" onChange={(event) => updateRow(row.key, { route: event.target.value })} placeholder="e.g. Oral" value={row.route} />
                      <Field
                        label={`Units per day (${selectedMedicine?.unitLabel || "unit"}/day)`}
                        onChange={(event) => updateRow(row.key, { dosage: event.target.value })}
                        placeholder="e.g. 2"
                        required
                        value={row.dosage}
                      />
                      <Field
                        label="Duration (days)"
                        min="1"
                        onChange={(event) => updateRow(row.key, { duration: event.target.value })}
                        placeholder="Enter number of days"
                        required
                        step="1"
                        type="number"
                        value={row.duration}
                      />
                      <Field
                        label={`Quantity to dispense (${pluralizeUnit(selectedMedicine?.unitLabel || "unit", 2)})`}
                        min="1"
                        onChange={(event) => updateRow(row.key, { quantity: event.target.value })}
                        placeholder="Units per day × days"
                        required
                        step="1"
                        type="number"
                        value={row.quantity}
                      />
                      <Field label="Timing" onChange={(event) => updateRow(row.key, { timing: event.target.value })} placeholder="e.g. After meals" value={row.timing} />
                    </div>
                    {selectedMedicine && (
                      <p className="mt-3 rounded-xl bg-[#e9f5fc] px-3 py-2 text-[11px] font-medium text-[#082B59]">
                        {`Unit price: ${money(row.pricePerTablet || effectiveUnitPrice(selectedMedicine))} per ${selectedMedicine.unitLabel || "unit"}`}
                        {selectedMedicine.unitMeasure ? ` (${selectedMedicine.unitMeasure})` : ""}
                        {Number(row.quantity) > 0 ? ` × ${formatUnitCount(row.quantity, selectedMedicine.unitLabel || "unit")} = ${money(Number(row.quantity) * Number(row.pricePerTablet || 0))}` : ""}
                        {` · Available stock: ${formatUnitCount(selectedMedicine.stockQuantity || 0, selectedMedicine.unitLabel || "unit")}.`}
                      </p>
                    )}

                    <fieldset className="mt-4">
                      <legend className="text-xs font-semibold text-[#082B59]">
                        Frequency<span className="ml-1 text-[#00877F]">*</span>
                      </legend>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {FREQUENCIES.map((frequency) => {
                          const checked = row.frequency.includes(frequency);
                          return (
                            <label
                              className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                                checked
                                  ? "border-[#00877F] bg-[#e5f6f3] text-[#007a73]"
                                  : "border-slate-200 bg-white text-slate-600 hover:border-[#00877F]/50 hover:text-[#082B59]"
                              }`}
                              key={frequency}
                            >
                              <input
                                checked={checked}
                                className="accent-[#00877F]"
                                onChange={(event) => updateRow(row.key, {
                                  frequency: event.target.checked
                                    ? [...row.frequency, frequency]
                                    : row.frequency.filter((item) => item !== frequency),
                                })}
                                type="checkbox"
                              />
                              {frequencyLabels[frequency]}
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>

                    <div className="mt-4">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-[#082B59]">Instructions</span>
                        <button
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#e5f6f3] px-3 py-1 text-xs font-semibold text-[#007a73] transition hover:bg-[#00877F] hover:text-white"
                          onClick={() => updateRow(row.key, { instructions: [...row.instructions, ""] })}
                          type="button"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add instruction
                        </button>
                      </div>
                      <div className="space-y-2">
                        {row.instructions.map((instruction, instructionIndex) => (
                          <div className="flex gap-2" key={`${row.key}-instruction-${instructionIndex}`}>
                            <input
                              aria-label={`Medicine ${rowIndex + 1} instruction ${instructionIndex + 1}`}
                              className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200/90 bg-white px-3.5 text-sm outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                              onChange={(event) => updateInstruction(row.key, instructionIndex, event.target.value)}
                              placeholder={`Instruction ${instructionIndex + 1}`}
                              value={instruction}
                            />
                            {row.instructions.length > 1 && (
                              <button
                                aria-label={`Remove instruction ${instructionIndex + 1}`}
                                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-[#00877F] hover:bg-[#e5f6f3] hover:text-[#00877F]"
                                onClick={() => updateRow(row.key, { instructions: row.instructions.filter((_, index) => index !== instructionIndex) })}
                                type="button"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                    <p className="mt-3 text-right text-xs font-bold text-[#082B59]">
                      Medicine total: <span className="text-[#00877F]">{money((Number(row.quantity) || 0) * (Number(row.pricePerTablet) || 0))}</span>
                    </p>
                  </section>
                );
              })}
            </div>

            <button
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#082B59]/30 bg-white px-4 py-2 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
              onClick={() => setMedicineRows((rows) => [...rows, createMedicineRow()])}
              type="button"
            >
              <Plus className="h-4 w-4 text-[#00877F]" /> Add Another Medicine
            </button>

            {error && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
                {error}
              </p>
            )}
            {medicines.length === 0 && (
              <p className="rounded-xl border border-[#087EBD]/25 bg-[#e9f5fc] px-3.5 py-2.5 text-xs font-medium text-[#082B59]" role="status">
                Add an active medicine to the catalogue before creating a prescription.
              </p>
            )}
          </form>
        </FormModal>
      )}

      <section
        className="relative z-10 rounded-[20px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 backdrop-blur-md"
        style={{
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div className="flex flex-col justify-between gap-3 rounded-t-[20px] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73] shadow-[0_6px_12px_-6px_rgba(0,135,127,0.35)]">
              <ClipboardList className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Prescription Records</h3>
              <span className="text-xs font-medium text-slate-500">({filteredPrescriptions.length} records)</span>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#087EBD]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#082B59]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#087EBD]" />
            Linked to billing & stock
          </span>
        </div>

        {notice && (
          <div
            className="flex items-center justify-between gap-3 border-y border-[#00877F]/20 bg-[#e5f6f3] px-4 py-2.5 text-xs font-medium text-[#006660]"
            role="status"
          >
            <span>{notice}</span>
            <button aria-label="Dismiss message" className="cursor-pointer" onClick={() => setNotice("")} type="button">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {isLoading ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading prescriptions…</p>
        ) : pagePrescriptions.length ? (
          view === "table" ? (
            <div className="px-4 pb-4 sm:px-5">
              <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1050px] border-separate border-spacing-0 text-left">
                    <thead className="bg-[#082B59]">
                      <tr>
                        {[
                          { label: "Date", sortable: true },
                          { label: "Patient", sortable: true },
                          { label: "Image", sortable: false },
                          { label: "Medicines", sortable: false },
                          { label: "Doctor / Pharmacist", sortable: false },
                          { label: "Total", sortable: true },
                          { label: "Billing", sortable: false },
                        ].map(({ label, sortable }) => (
                          <th
                            className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.07em] text-white first:rounded-tl-2xl last:rounded-tr-2xl sm:px-5"
                            key={label}
                          >
                            <span className="inline-flex items-center gap-1">
                              {label}
                              {sortable && <ChevronsUpDown className="h-3 w-3 text-[#5FE3D4]" strokeWidth={2} />}
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {pagePrescriptions.map((prescription) => (
                        <tr className="group align-top transition hover:bg-[#f2f6fb]" key={prescription.id}>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] font-medium text-[#00877F] group-last:border-b-0 sm:px-5">
                            <span className="block">{String(prescription.date || "").slice(0, 10) || "—"}</span>
                            {prescription.source === "doctor" && (
                              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#e6f0ff] px-2 py-0.5 font-sans text-[10px] font-bold text-[#082B59]">
                                <Stethoscope className="h-3 w-3 text-[#087EBD]" />
                                Doctor Rx
                              </span>
                            )}
                          </td>
                          <td className="border-b border-slate-100 px-4 py-3.5 text-[11px] text-slate-600 group-last:border-b-0 sm:px-5">
                            <span className="block text-xs font-bold text-[#082B59]">{prescription.patientName || "—"}</span>
                            <span className="mt-0.5 block">ID: {prescription.patientId || "—"} · Age: {prescription.patientAge ?? "—"}</span>
                            <span className="block">Gender: {prescription.patientGender || "—"} · Blood: {prescription.patientBloodGroup || "—"}</span>
                            <span className="block">Mobile: {prescription.patientMobile || "—"}</span>
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs group-last:border-b-0 sm:px-5">
                            {prescription.image ? (
                              <a
                                aria-label="View prescription image"
                                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#00877F] bg-[#00877F] px-3 text-[11px] font-semibold text-white transition hover:bg-white hover:text-[#00877F]"
                                href={resolveMediaUrl(prescription.image)}
                                rel="noreferrer"
                                target="_blank"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View
                              </a>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="max-w-xs border-b border-slate-100 px-4 py-3.5 text-xs leading-5 text-slate-700 group-last:border-b-0 sm:px-5">
                            {(prescription.medicines || []).map((medicine) => `${medicine.medicineName} (${medicine.quantity} ${pluralizeUnit(medicine.unitLabel || "unit", medicine.quantity)})`).join(", ") || "—"}
                            {prescription.notes && (
                              <p className="mt-1 text-[11px] italic text-slate-500">Note: {prescription.notes}</p>
                            )}
                            {prescription.hasManualItems && (
                              <p className="mt-1 text-[10px] font-semibold text-amber-700">Needs catalogue match / price</p>
                            )}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-medium text-slate-700 group-last:border-b-0 sm:px-5">
                            {prescription.source === "doctor" && prescription.doctorName ? (
                              <span className="block font-semibold text-[#082B59]">Dr. {prescription.doctorName}</span>
                            ) : null}
                            <span className="block text-[11px] text-slate-500">
                              {prescription.isDoctorPrescription ? "Sent by doctor" : (prescription.pharmacistName || "—")}
                            </span>
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-bold text-[#082B59] group-last:border-b-0 sm:px-5">
                            {money(prescription.totalAmount)}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                            <div className="flex items-center gap-2">
                              <Link
                                aria-label={`View details for ${prescription.patientName || "prescription"}`}
                                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-[#00877F] text-white transition hover:bg-white hover:text-[#00877F]"
                                title="View prescription details"
                                to={`/pharmacist/prescriptions/${encodeURIComponent(prescription.id)}`}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </Link>
                              <button
                                className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#00877F] bg-white px-3.5 text-[11px] font-semibold text-[#00877F] transition hover:bg-[#00877F] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                                disabled={preparingBillId === prescription.id}
                                onClick={() => handleCreateBill(prescription)}
                                type="button"
                              >
                                <ReceiptText className="h-3.5 w-3.5" />
                                {preparingBillId === prescription.id
                                  ? "Preparing…"
                                  : prescription.billingOrder?.invoiceNumber
                                    || (prescription.hasManualItems ? "Review & bill" : "Create bill")}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2 sm:px-5 xl:grid-cols-3">
              {pagePrescriptions.map((prescription) => {
                const billingStatus = prescription.billingOrder?.orderStatus === "confirmed"
                  ? "Billed"
                  : prescription.billingOrder?.orderStatus === "draft"
                    ? "Draft bill"
                    : "Awaiting billing";
                return (
                  <article
                    className="rounded-2xl border border-[#082B59]/10 bg-gradient-to-br from-white via-white to-[#f0fbf8]/60 p-4 shadow-[0_8px_20px_-14px_rgba(8,43,89,0.2)] transition hover:-translate-y-0.5 hover:border-[#00877F]/35"
                    key={prescription.id}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[#00877F]">
                            {String(prescription.date || "").slice(0, 10) || "Date unavailable"}
                          </p>
                          {prescription.source === "doctor" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f0ff] px-2 py-0.5 text-[9.5px] font-bold text-[#082B59]">
                              <Stethoscope className="h-2.5 w-2.5 text-[#087EBD]" />
                              Doctor Rx
                            </span>
                          )}
                        </div>
                        <h4 className="mt-1 truncate text-sm font-bold text-[#082B59]">
                          {prescription.patientName || "Patient details unavailable"}
                        </h4>
                      </div>
                      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-[#e3f5fc] px-2.5 py-0.5 text-[10px] font-semibold text-[#087EBD]">
                        {billingStatus}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      ID: {prescription.patientId || "—"} · Age: {prescription.patientAge ?? "—"} · {prescription.patientGender || "—"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Mobile: {prescription.patientMobile || "—"} · Blood: {prescription.patientBloodGroup || "—"}
                    </p>
                    <div className="mt-3.5 border-t border-slate-100 pt-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-[#087EBD]">Medicines</p>
                      <p className="mt-1 text-xs leading-5 text-slate-700">
                        {(prescription.medicines || []).map((medicine) => `${medicine.medicineName} (${medicine.quantity} units)`).join(", ") || "No medicines recorded."}
                      </p>
                    </div>
                    <div className="mt-3 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-[10px] text-slate-400">Pharmacist · Billing</p>
                        <p className="mt-0.5 text-xs font-semibold text-[#082B59]">
                          {prescription.pharmacistName || "—"} · <span className="text-[#00877F]">{billingStatus}</span>
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-extrabold text-[#082B59]">{money(prescription.totalAmount)}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <Link
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#00877F] bg-[#00877F] px-3 text-[11px] font-semibold text-white transition hover:bg-white hover:text-[#00877F]"
                        to={`/pharmacist/prescriptions/${encodeURIComponent(prescription.id)}`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View details
                      </Link>
                      <button
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#00877F] bg-white px-3.5 text-[11px] font-semibold text-[#00877F] transition hover:bg-[#00877F] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                        disabled={preparingBillId === prescription.id}
                        onClick={() => handleCreateBill(prescription)}
                        type="button"
                      >
                        <ReceiptText className="h-3.5 w-3.5" />
                        {preparingBillId === prescription.id
                          ? "Preparing…"
                          : prescription.billingOrder?.invoiceNumber
                            || (prescription.hasManualItems ? "Review & bill" : "Create bill")}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : (
          <p className="px-5 py-14 text-center text-sm text-slate-500">
            {prescriptions.length
              ? "No prescriptions match the selected filters."
              : "No prescriptions yet. Click New Prescription to create one."}
          </p>
        )}

        <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="font-medium">
            Showing {firstRecord}–{lastRecord} of {filteredPrescriptions.length} records
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label="Previous page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              type="button"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#00877F] to-[#00A99D] px-2.5 text-xs font-bold text-white shadow-sm">
              {safePage}
            </span>
            <span className="px-0.5 text-xs font-medium text-slate-500">of {pageCount}</span>
            <button
              aria-label="Next page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage >= pageCount}
              onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
              type="button"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <PageSizePicker
              onChange={(nextSize) => {
                setPageSize(nextSize);
                setCurrentPage(1);
              }}
              value={pageSize}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
