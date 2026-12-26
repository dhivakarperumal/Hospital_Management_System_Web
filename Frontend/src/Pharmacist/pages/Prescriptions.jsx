import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Upload, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../../utils/media";
import { getPharmacistIdentity } from "../utils/identity";
import { PageHeading } from "../components/SectionPage";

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

  const totalAmount = useMemo(() => medicineRows.reduce((sum, row) => {
    return sum + (Number(row.quantity) || 0) * (Number(row.pricePerTablet) || 0);
  }, 0), [medicineRows]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.get("/prescriptions"), api.get("/medicines"), api.get("/medicine-types")])
      .then(([prescriptionResponse, medicineResponse, typeResponse]) => {
        if (cancelled) return;
        setPrescriptions(prescriptionResponse.data.prescriptions || []);
        setMedicines((medicineResponse.data.medicines || []).filter((medicine) => medicine.status === "active"));
        setMedicineTypes((typeResponse.data.medicineTypes || []).filter((type) => type.status === "active"));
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
      pricePerTablet: medicine?.sellingPrice ?? medicine?.packPrice ?? "",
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
      setNotice(`Prescription ${data.prescription.prescriptionId} was created.`);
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

      {notice && <p className="mb-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800" role="status">{notice}</p>}
      {error && !isCreating && <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}

      {isCreating && (
        <form className="mb-6 space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6" onSubmit={submitPrescription}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">New prescription</h3>
              <p className="mt-1 text-xs text-slate-500">Prescription ID and medicine IDs are unique records assigned by the system.</p>
            </div>
            <button aria-label="Close form" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={() => { setIsCreating(false); setError(""); }} type="button"><X className="h-4 w-4" /></button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Prescription ID" value="" placeholder="Generated automatically after saving" readOnly />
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
                    <Field label="Quantity (tablets/units)" type="number" min="1" step="1" value={row.quantity} placeholder="Enter total quantity" onChange={(event) => updateRow(row.key, { quantity: event.target.value })} required />
                    <Field label="Tablets per dose" type="number" min="1" step="1" value={row.tabletsPerDose} placeholder="Enter tablets per dose" onChange={(event) => updateRow(row.key, { tabletsPerDose: event.target.value })} required />
                    <Field label="Price per tablet / unit (₹)" type="number" min="0.01" value={row.pricePerTablet} placeholder="Enter amount per tablet" onChange={(event) => updateRow(row.key, { pricePerTablet: event.target.value })} required />
                    <Field label="Timing" value={row.timing} placeholder="e.g. After meals" onChange={(event) => updateRow(row.key, { timing: event.target.value })} />
                  </div>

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
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="border-b border-slate-100 p-4">
          <h3 className="text-sm font-bold text-slate-800">Prescription records</h3>
          <p className="mt-1 text-xs text-slate-500">{prescriptions.length} prescriptions</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1250px] text-left">
            <thead className="bg-slate-50/80">
              <tr>{["Prescription ID", "Date", "Patient", "Image", "Medicines", "Pharmacist", "Total", "Payment", "Created / updated", "SuperAdmin ID", "Billing"].map((column) => <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-500" key={column}>{column}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr><td className="px-4 py-10 text-center text-sm text-slate-500" colSpan="11">Loading prescriptions…</td></tr>
              ) : prescriptions.length ? prescriptions.map((prescription) => (
                <tr className="align-top transition hover:bg-slate-50/70" key={prescription.id}>
                  <td className="px-4 py-4 text-xs font-semibold text-slate-800">{prescription.prescriptionId}</td>
                  <td className="px-4 py-4 text-xs text-slate-600">{String(prescription.date).slice(0, 10)}</td>
                  <td className="px-4 py-4 text-[10px] text-slate-600">
                    <span className="block font-semibold text-slate-800">{prescription.patientName || "—"}</span>
                    <span className="mt-1 block">ID: {prescription.patientId || "—"} · Age: {prescription.patientAge ?? "—"}</span>
                    <span className="block">Gender: {prescription.patientGender || "—"} · Blood: {prescription.patientBloodGroup || "—"}</span>
                    <span className="block">Mobile: {prescription.patientMobile || "—"}</span>
                  </td>
                  <td className="px-4 py-4 text-xs">{prescription.image ? <a className="font-semibold text-teal-700 hover:underline" href={resolveMediaUrl(prescription.image)} rel="noreferrer" target="_blank">View image</a> : <span className="text-slate-400">—</span>}</td>
                  <td className="max-w-xs px-4 py-4 text-xs text-slate-600">{(prescription.medicines || []).map((medicine) => `${medicine.medicineName} (${medicine.quantity})`).join(", ")}</td>
                  <td className="px-4 py-4 text-xs text-slate-600">{prescription.pharmacistName}</td>
                  <td className="px-4 py-4 text-xs font-semibold text-slate-800">{money(prescription.totalAmount)}</td>
                  <td className="px-4 py-4 text-xs capitalize text-slate-600">{prescription.paymentStatus}</td>
                  <td className="px-4 py-4 text-[10px] text-slate-500">Created by {prescription.createdBy}<br />{prescription.createdAt ? new Date(prescription.createdAt).toLocaleString() : ""}<br />Updated by {prescription.updatedBy}<br />{prescription.updatedAt ? new Date(prescription.updatedAt).toLocaleString() : ""}</td>
                  <td className="px-4 py-4 text-xs text-slate-500">{prescription.superadminId}</td>
                  <td className="px-4 py-4 text-xs">
                    <button
                      className="whitespace-nowrap rounded-lg border border-teal-200 px-3 py-2 font-semibold text-teal-700 transition hover:bg-teal-50"
                      onClick={() => navigate("/pharmacist/sales", { state: { prescription } })}
                      type="button"
                    >
                      {prescription.billingOrder?.invoiceNumber || "Create bill"}
                    </button>
                  </td>
                </tr>
              )) : (
                <tr><td className="px-4 py-10 text-center text-sm text-slate-500" colSpan="11">{isLoading ? "Loading prescriptions…" : "No prescriptions yet. Select New prescription to create one."}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
