import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ClipboardList, LayoutGrid, Plus, ReceiptText, Search, Table2, Trash2, Upload, WalletCards } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../../utils/media";
import FormModal from "../components/FormModal";
import { getPharmacistIdentity } from "../utils/identity";
import { MetricCard, PageHeading } from "../components/SectionPage";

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

function localDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function offsetDate(dateString, offsetDays) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + offsetDays));
  return date.toISOString().slice(0, 10);
}

function unitsPerPack(packSize) {
  const match = String(packSize || "").trim().match(
    /^(\d+)(?:\s*(?:tablets?|tabs?|capsules?|units?))?(?:\s*(?:per|\/)\s*[\w -]+)?$/i,
  );
  const units = match ? Number(match[1]) : 0;
  return Number.isInteger(units) && units > 0 ? units : 0;
}

function packSellingPrice(medicine) {
  return medicine?.sellingPrice !== null && medicine?.sellingPrice !== undefined && medicine?.sellingPrice !== ""
    ? medicine.sellingPrice
    : medicine?.packPrice;
}

function pricePerUnit(medicine) {
  const unitCount = unitsPerPack(medicine?.packSize);
  const packPrice = Number(packSellingPrice(medicine));
  if (!unitCount || !Number.isFinite(packPrice)) return "";
  return (packPrice / unitCount).toFixed(2);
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

function money(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(value) || 0);
}

function Field({ label, value, onChange, type = "text", readOnly = false, required = false, min, max, step = "any", placeholder = `Enter ${label.toLowerCase()}` }) {
  return (
    <label className="block text-xs font-semibold text-slate-700">
      {label}{required && <span className="ml-1 text-rose-500">*</span>}
      <input
        className={`mt-2 h-10 w-full rounded-xl border px-3 text-sm font-normal outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 ${readOnly ? "border-slate-200 bg-slate-50 text-slate-500" : "border-slate-200 bg-white text-slate-800"}`}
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

export default function Prescriptions() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const pharmacist = getPharmacistIdentity(user);
  const [prescriptions, setPrescriptions] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [medicineTypes, setMedicineTypes] = useState([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [date, setDate] = useState(localDate);
  const [image, setImage] = useState(null);
  const [paymentStatus, setPaymentStatus] = useState("");
  const [patient, setPatient] = useState(createPatientDetails);
  const [medicineRows, setMedicineRows] = useState(() => [createMedicineRow()]);
  const [isCreating, setIsCreating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [todayDate] = useState(localDate);
  const [query, setQuery] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [billingFilter, setBillingFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [sortBy, setSortBy] = useState("date-desc");
  const [view, setView] = useState("table");

  const totalAmount = useMemo(() => medicineRows.reduce((sum, row) => {
    return sum + (Number(row.quantity) || 0) * (Number(row.pricePerTablet) || 0);
  }, 0), [medicineRows]);
  const todayCount = prescriptions.filter((prescription) => String(prescription.date || "").slice(0, 10) === todayDate).length;
  const awaitingBillingCount = prescriptions.filter((prescription) => (
    !prescription.billingOrder || prescription.billingOrder.orderStatus === "draft"
  )).length;
  const unpaidCount = prescriptions.filter((prescription) => prescription.paymentStatus !== "paid").length;
  const statsAvailable = hasLoaded;
  const filteredPrescriptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const firstDateInRange = offsetDate(todayDate, -6);
    return prescriptions
      .filter((prescription) => {
        const matchesQuery = !normalizedQuery || [
          prescription.patientName,
          prescription.patientId,
          prescription.patientMobile,
          prescription.pharmacistName,
          ...(prescription.medicines || []).map((medicine) => medicine.medicineName),
        ].some((value) => String(value || "").toLowerCase().includes(normalizedQuery));
        const matchesPayment = !paymentFilter || prescription.paymentStatus === paymentFilter;
        const orderStatus = prescription.billingOrder?.orderStatus;
        const matchesBilling = !billingFilter
          || (billingFilter === "awaiting" && (!orderStatus || orderStatus === "draft"))
          || (billingFilter === "draft" && orderStatus === "draft")
          || (billingFilter === "confirmed" && orderStatus === "confirmed");
        const prescriptionDate = String(prescription.date || "").slice(0, 10);
        const matchesDate = !dateFilter
          || (dateFilter === "today" && prescriptionDate === todayDate)
          || (dateFilter === "week" && prescriptionDate >= firstDateInRange && prescriptionDate <= todayDate);
        return matchesQuery && matchesPayment && matchesBilling && matchesDate;
      })
      .sort((first, second) => {
        if (sortBy === "date-asc") return String(first.date || "").localeCompare(String(second.date || ""));
        if (sortBy === "patient") return String(first.patientName || "").localeCompare(String(second.patientName || ""));
        if (sortBy === "amount-desc") return Number(second.totalAmount || 0) - Number(first.totalAmount || 0);
        if (sortBy === "amount-asc") return Number(first.totalAmount || 0) - Number(second.totalAmount || 0);
        return String(second.date || "").localeCompare(String(first.date || ""));
      });
  }, [billingFilter, dateFilter, paymentFilter, prescriptions, query, sortBy, todayDate]);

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

  const updateRow = (key, update) => {
    setMedicineRows((rows) => rows.map((row) => row.key === key ? { ...row, ...update } : row));
    setError("");
  };

  const updatePatient = (field, value) => {
    setPatient((current) => ({ ...current, [field]: value }));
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
    setMedicineRows((rows) => rows.map((row) => row.key === key
      ? { ...row, instructions: row.instructions.map((instruction, index) => index === instructionIndex ? value : instruction) }
      : row));
    setError("");
  };

  const resetForm = () => {
    setDate(localDate());
    setImage(null);
    setPaymentStatus("");
    setPatient(createPatientDetails());
    setMedicineRows([createMedicineRow()]);
    setError("");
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
        paymentStatus,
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
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Could not save the prescription.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="animate-in fade-in">
      <PageHeading
        title="Prescriptions"
        description="Create prescriptions, select medicines from your catalogue, and track their payment and dispensing details."
        action={{ label: "New prescription", onClick: () => { setIsCreating(true); setError(""); setNotice(""); } }}
      />
      <section className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total prescriptions" value={statsAvailable ? prescriptions.length : "—"} change="Saved prescription records" icon={ClipboardList} tone="teal" />
        <MetricCard label="Created today" value={statsAvailable ? todayCount : "—"} change="Using prescription date" icon={CalendarDays} tone="blue" />
        <MetricCard label="Awaiting billing" value={statsAvailable ? awaitingBillingCount : "—"} change="No bill yet or bill is a draft" icon={ReceiptText} tone="amber" />
        <MetricCard label="Not fully paid" value={statsAvailable ? unpaidCount : "—"} change="Unpaid or partially paid" icon={WalletCards} tone="rose" />
      </section>

      {notice && <p className="mb-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800" role="status">{notice}</p>}
      {error && !isCreating && <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}

      <section className="mb-5 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm shadow-slate-200/40 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end">
          <label className="flex h-10 min-w-[210px] flex-[1.5] items-center gap-2 rounded-xl border border-slate-200 px-3">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input aria-label="Search prescriptions" className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400" onChange={(event) => setQuery(event.target.value)} placeholder="Search patient, mobile, medicine, pharmacist..." value={query} />
          </label>
          <label className="min-w-[135px] flex-1 text-[10px] font-semibold text-slate-500">PAYMENT
            <select className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none focus:border-teal-500" onChange={(event) => setPaymentFilter(event.target.value)} value={paymentFilter}>
              <option value="">All payment statuses</option><option value="paid">Paid</option><option value="partial">Partial</option><option value="unpaid">Unpaid</option>
            </select>
          </label>
          <label className="min-w-[145px] flex-1 text-[10px] font-semibold text-slate-500">BILLING
            <select className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none focus:border-teal-500" onChange={(event) => setBillingFilter(event.target.value)} value={billingFilter}>
              <option value="">All billing statuses</option><option value="awaiting">Awaiting billing</option><option value="draft">Draft bill</option><option value="confirmed">Confirmed bill</option>
            </select>
          </label>
          <label className="min-w-[135px] flex-1 text-[10px] font-semibold text-slate-500">DATE
            <select className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none focus:border-teal-500" onChange={(event) => setDateFilter(event.target.value)} value={dateFilter}>
              <option value="">All dates</option><option value="today">Today</option><option value="week">Last 7 days</option>
            </select>
          </label>
          <label className="min-w-[145px] flex-1 text-[10px] font-semibold text-slate-500">SORT BY
            <select className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none focus:border-teal-500" onChange={(event) => setSortBy(event.target.value)} value={sortBy}>
              <option value="date-desc">Newest date</option><option value="date-asc">Oldest date</option><option value="patient">Patient name</option><option value="amount-desc">Total (high to low)</option><option value="amount-asc">Total (low to high)</option>
            </select>
          </label>
          <div aria-label="Prescription display mode" className="flex h-10 shrink-0 items-center self-end rounded-xl border border-slate-200 p-1">
            <button aria-label="Table view" aria-pressed={view === "table"} className={`flex h-8 w-9 items-center justify-center rounded-lg ${view === "table" ? "bg-teal-600 text-white" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setView("table")} title="Table view" type="button"><Table2 className="h-4 w-4" /></button>
            <button aria-label="Card view" aria-pressed={view === "cards"} className={`flex h-8 w-9 items-center justify-center rounded-lg ${view === "cards" ? "bg-teal-600 text-white" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setView("cards")} title="Card view" type="button"><LayoutGrid className="h-4 w-4" /></button>
          </div>
        </div>
      </section>

      {isCreating && (
        <FormModal
          title="New prescription"
          className="max-w-6xl"
          onClose={() => {
            if (!isSubmitting) {
              setIsCreating(false);
              setError("");
            }
          }}
        >
        <form className="space-y-5 p-5 sm:p-7" onSubmit={submitPrescription}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Date" type="date" value={date} placeholder="Select prescription date" onChange={(event) => setDate(event.target.value)} required />
            <Field label="Pharmacist" value={pharmacist.name} placeholder="Automatically filled from your account" readOnly />
          </div>

          <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="mb-4">
              <h3 className="text-sm font-bold text-slate-800">Patient details</h3>
              <p className="mt-1 text-xs text-slate-500">Enter patient information manually for now. It is saved with this prescription.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Patient name" value={patient.name} placeholder="Enter patient's full name" onChange={(event) => updatePatient("name", event.target.value)} required />
              <Field label="Patient ID" value={patient.id} placeholder="Enter patient ID" onChange={(event) => updatePatient("id", event.target.value)} required />
              <Field label="Age (years)" type="number" min="0" max="150" step="1" value={patient.age} placeholder="Enter age in years" onChange={(event) => updatePatient("age", event.target.value)} required />
              <label className="block text-xs font-semibold text-slate-700">Gender<span className="ml-1 text-rose-500">*</span>
                <select className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" onChange={(event) => updatePatient("gender", event.target.value)} required value={patient.gender}>
                  <option value="">Select gender</option>
                  {GENDERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <Field label="Mobile number" type="tel" value={patient.mobile} placeholder="Enter patient's mobile number" onChange={(event) => updatePatient("mobile", event.target.value)} required />
              <label className="block text-xs font-semibold text-slate-700">Blood group<span className="ml-1 text-rose-500">*</span>
                <select className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" onChange={(event) => updatePatient("bloodGroup", event.target.value)} required value={patient.bloodGroup}>
                  <option value="">Select blood group</option>
                  {BLOOD_GROUPS.map((bloodGroup) => <option key={bloodGroup} value={bloodGroup}>{bloodGroup}</option>)}
                </select>
              </label>
            </div>
          </section>

          <label className="block text-xs font-semibold text-slate-700">
            Prescription image
            <span className="mt-2 flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm font-normal text-slate-600 transition hover:border-teal-400">
              <Upload className="h-4 w-4 shrink-0 text-teal-700" />
              <span className="flex-1 truncate">{image?.name || "Upload an image (optional)"}</span>
              <input accept="image/png,image/jpeg,image/gif,image/webp" className="sr-only" onChange={(event) => setImage(event.target.files?.[0] || null)} type="file" />
            </span>
          </label>

          <div className="space-y-4">
            {medicineRows.map((row, rowIndex) => {
              const selectedMedicine = medicines.find((medicine) => medicine.id === row.medicineId);
              return (
                <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-4" key={row.key}>
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h4 className="text-sm font-bold text-slate-800">Medicine {rowIndex + 1}</h4>
                    {medicineRows.length > 1 && (
                      <button aria-label={`Remove medicine ${rowIndex + 1}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50" onClick={() => setMedicineRows((rows) => rows.filter((item) => item.key !== row.key))} type="button">
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="block text-xs font-semibold text-slate-700">
                      Select medicine<span className="ml-1 text-rose-500">*</span>
                      <select className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" onChange={(event) => selectMedicine(row.key, event.target.value)} required value={row.medicineId}>
                        <option value="">Select a medicine</option>
                        {medicines.map((medicine) => <option key={medicine.id} value={medicine.id}>{medicine.name} {medicine.genericName ? `(${medicine.genericName})` : ""}</option>)}
                      </select>
                    </label>
                    <Field label="Medicine ID" value={selectedMedicine?.id || ""} placeholder="Filled when a medicine is selected" readOnly />
                    <Field label="Medicine name" value={selectedMedicine?.name || ""} placeholder="Filled when a medicine is selected" readOnly />
                    <Field label="Generic name" value={selectedMedicine?.genericName || ""} placeholder="Filled when a medicine is selected" readOnly />
                    <Field label="Medicine type" value={selectedMedicine?.medicineType || ""} placeholder="Filled when a medicine is selected" readOnly />
                    <Field label="Category" value={selectedMedicine?.category || ""} placeholder="Filled when a medicine is selected" readOnly />
                    <Field label="Dosage" value={row.dosage} placeholder="e.g. 1 tablet" onChange={(event) => updateRow(row.key, { dosage: event.target.value })} required />
                    <Field label="Route of administration" value={row.route} placeholder="e.g. Oral" onChange={(event) => updateRow(row.key, { route: event.target.value })} />
                    <Field label="Duration (days)" type="number" min="1" step="1" value={row.duration} placeholder="Enter number of days" onChange={(event) => updateRow(row.key, { duration: event.target.value })} required />
                    <Field label="Quantity to dispense (units)" type="number" min="1" step="1" value={row.quantity} placeholder="Enter tablets/units to dispense" onChange={(event) => updateRow(row.key, { quantity: event.target.value })} required />
                    <Field label="Tablets per dose" type="number" min="1" step="1" value={row.tabletsPerDose} placeholder="Enter tablets per dose" onChange={(event) => updateRow(row.key, { tabletsPerDose: event.target.value })} required />
                    <Field label="Price per unit (₹)" type="number" min="0.01" value={row.pricePerTablet} placeholder="Calculated from pack price; editable" onChange={(event) => updateRow(row.key, { pricePerTablet: event.target.value })} required />
                    <Field label="Timing" value={row.timing} placeholder="e.g. After meals" onChange={(event) => updateRow(row.key, { timing: event.target.value })} />
                  </div>
                  {selectedMedicine && (
                    <p className={`mt-3 text-[11px] ${unitsPerPack(selectedMedicine.packSize) ? "text-slate-500" : "text-amber-700"}`}>
                      {unitsPerPack(selectedMedicine.packSize)
                        ? `Pack price used ${money(packSellingPrice(selectedMedicine))} ÷ ${unitsPerPack(selectedMedicine.packSize)} units = ${money(row.pricePerTablet)} per unit. Inventory is also counted in individual units.`
                        : "Pack size is not a recognized unit count; enter the selling price per unit manually."}
                    </p>
                  )}

                  <fieldset className="mt-4">
                    <legend className="text-xs font-semibold text-slate-700">Frequency<span className="ml-1 text-rose-500">*</span></legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {FREQUENCIES.map((frequency) => (
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700" key={frequency}>
                          <input checked={row.frequency.includes(frequency)} onChange={(event) => updateRow(row.key, {
                            frequency: event.target.checked
                              ? [...row.frequency, frequency]
                              : row.frequency.filter((item) => item !== frequency),
                          })} type="checkbox" />
                          {frequencyLabels[frequency]}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <div className="mt-4">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-slate-700">Instructions</span>
                      <button className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50" onClick={() => updateRow(row.key, { instructions: [...row.instructions, ""] })} type="button"><Plus className="h-3.5 w-3.5" /> Add instruction</button>
                    </div>
                    <div className="space-y-2">
                      {row.instructions.map((instruction, instructionIndex) => (
                        <div className="flex gap-2" key={`${row.key}-instruction-${instructionIndex}`}>
                          <input className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" aria-label={`Medicine ${rowIndex + 1} instruction ${instructionIndex + 1}`} onChange={(event) => updateInstruction(row.key, instructionIndex, event.target.value)} placeholder={`Instruction ${instructionIndex + 1}`} value={instruction} />
                          {row.instructions.length > 1 && <button aria-label={`Remove instruction ${instructionIndex + 1}`} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" onClick={() => updateRow(row.key, { instructions: row.instructions.filter((_, index) => index !== instructionIndex) })} type="button"><Trash2 className="h-4 w-4" /></button>}
                        </div>
                      ))}
                    </div>
                  </div>
                  <p className="mt-3 text-right text-xs font-semibold text-slate-600">Medicine total: {money((Number(row.quantity) || 0) * (Number(row.pricePerTablet) || 0))}</p>
                </section>
              );
            })}
          </div>

          <button className="inline-flex items-center gap-2 rounded-xl border border-teal-200 px-4 py-2.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-50" onClick={() => setMedicineRows((rows) => [...rows, createMedicineRow()])} type="button"><Plus className="h-4 w-4" /> Add medicine</button>

          <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">Payment status<span className="ml-1 text-rose-500">*</span>
              <select className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" onChange={(event) => setPaymentStatus(event.target.value)} required value={paymentStatus}>
                <option value="">Select payment status</option>
                <option value="unpaid">Unpaid</option>
                <option value="partial">Partial</option>
                <option value="paid">Paid</option>
              </select>
            </label>
            <div className="flex items-end justify-between rounded-xl bg-teal-50 px-4 py-3">
              <span className="text-sm font-semibold text-slate-700">Total amount</span>
              <span className="text-lg font-bold text-teal-800">{money(totalAmount)}</span>
            </div>
          </div>

          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50" onClick={resetForm} type="button">Reset</button>
            <button className="rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60" disabled={isSubmitting || medicines.length === 0} type="submit">{isSubmitting ? "Saving prescription…" : "Save prescription"}</button>
          </div>
          {medicines.length === 0 && <p className="text-xs text-amber-700" role="status">Add an active medicine to the catalogue before creating a prescription.</p>}
        </form>
        </FormModal>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="border-b border-slate-100 p-4">
          <h3 className="text-sm font-bold text-slate-800">Prescription records</h3>
          <p className="mt-1 text-xs text-slate-500">Showing {filteredPrescriptions.length} of {prescriptions.length} prescriptions</p>
        </div>
        {isLoading ? (
          <p className="px-4 py-10 text-center text-sm text-slate-500">Loading prescriptions…</p>
        ) : filteredPrescriptions.length ? view === "table" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left">
              <thead className="bg-slate-50/80">
                <tr>{["Date", "Patient", "Image", "Medicines", "Pharmacist", "Total", "Payment", "Billing"].map((column) => <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-500" key={column}>{column}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPrescriptions.map((prescription) => (
                  <tr className="align-top transition hover:bg-slate-50/70" key={prescription.id}>
                    <td className="px-4 py-4 text-xs text-slate-600">{String(prescription.date || "").slice(0, 10) || "—"}</td>
                    <td className="px-4 py-4 text-[10px] text-slate-600">
                      <span className="block font-semibold text-slate-800">{prescription.patientName || "—"}</span>
                      <span className="mt-1 block">ID: {prescription.patientId || "—"} · Age: {prescription.patientAge ?? "—"}</span>
                      <span className="block">Gender: {prescription.patientGender || "—"} · Blood: {prescription.patientBloodGroup || "—"}</span>
                      <span className="block">Mobile: {prescription.patientMobile || "—"}</span>
                    </td>
                    <td className="px-4 py-4 text-xs">{prescription.image ? <a className="font-semibold text-teal-700 hover:underline" href={resolveMediaUrl(prescription.image)} rel="noreferrer" target="_blank">View image</a> : <span className="text-slate-400">—</span>}</td>
                    <td className="max-w-xs px-4 py-4 text-xs text-slate-600">{(prescription.medicines || []).map((medicine) => `${medicine.medicineName} (${medicine.quantity} units)`).join(", ")}</td>
                    <td className="px-4 py-4 text-xs text-slate-600">{prescription.pharmacistName || "—"}</td>
                    <td className="px-4 py-4 text-xs font-semibold text-slate-800">{money(prescription.totalAmount)}</td>
                    <td className="px-4 py-4 text-xs capitalize text-slate-600">{prescription.paymentStatus || "—"}</td>
                    <td className="px-4 py-4 text-xs">
                      <button className="whitespace-nowrap rounded-lg border border-teal-200 px-3 py-2 font-semibold text-teal-700 transition hover:bg-teal-50" onClick={() => navigate("/pharmacist/sales", { state: { prescription } })} type="button">
                        {prescription.billingOrder?.invoiceNumber || "Create bill"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredPrescriptions.map((prescription) => {
              const paymentStatus = prescription.paymentStatus || "unpaid";
              const paymentColor = paymentStatus === "paid"
                ? "bg-teal-50 text-teal-700"
                : paymentStatus === "partial" ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700";
              const billingStatus = prescription.billingOrder?.orderStatus === "confirmed"
                ? "Billed"
                : prescription.billingOrder?.orderStatus === "draft" ? "Draft bill" : "Awaiting billing";
              return (
                <article key={prescription.id} className="rounded-xl border border-slate-200 p-4 transition hover:border-teal-200 hover:shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{String(prescription.date || "").slice(0, 10) || "Date unavailable"}</p>
                      <h4 className="mt-1 truncate text-sm font-semibold text-slate-800">{prescription.patientName || "Patient details unavailable"}</h4>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${paymentColor}`}>{paymentStatus}</span>
                  </div>
                  <p className="mt-1 text-[10px] text-slate-500">Patient ID: {prescription.patientId || "—"} · Age: {prescription.patientAge ?? "—"} · {prescription.patientGender || "—"}</p>
                  <p className="mt-1 text-[10px] text-slate-500">Mobile: {prescription.patientMobile || "—"} · Blood group: {prescription.patientBloodGroup || "—"}</p>
                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Medicines</p>
                    <p className="mt-1 text-xs leading-5 text-slate-700">{(prescription.medicines || []).map((medicine) => `${medicine.medicineName} (${medicine.quantity} units)`).join(", ") || "No medicines recorded."}</p>
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-3">
                    <div><p className="text-[10px] text-slate-400">Pharmacist · Billing</p><p className="mt-1 text-xs font-medium text-slate-700">{prescription.pharmacistName || "—"} · {billingStatus}</p></div>
                    <p className="shrink-0 text-sm font-bold text-slate-900">{money(prescription.totalAmount)}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    {prescription.image ? <a className="text-xs font-semibold text-teal-700 hover:underline" href={resolveMediaUrl(prescription.image)} rel="noreferrer" target="_blank">View image</a> : <span className="text-xs text-slate-400">No image</span>}
                    <button className="rounded-lg border border-teal-200 px-3 py-2 text-xs font-semibold text-teal-700 transition hover:bg-teal-50" onClick={() => navigate("/pharmacist/sales", { state: { prescription } })} type="button">
                      {prescription.billingOrder?.invoiceNumber || "Create bill"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : prescriptions.length ? (
          <p className="px-4 py-10 text-center text-sm text-slate-500">No prescriptions match the selected filters.</p>
        ) : (
          <p className="px-4 py-10 text-center text-sm text-slate-500">No prescriptions yet. Select New prescription to create one.</p>
        )}
      </section>
    </div>
  );
}
