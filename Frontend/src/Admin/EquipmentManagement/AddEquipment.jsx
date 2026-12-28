import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import { ArrowLeft, ChevronDown, FileUp, LoaderCircle, Save, Wrench } from "lucide-react";
import api from "../../api";

const FREQUENCIES = ["Daily", "Weekly", "Monthly", "Quarterly", "Half-Yearly", "Yearly"];
const STATUS = ["Available", "Assigned", "In Use", "Under Maintenance", "Under Repair", "Out of Service"];
const CONDITIONS = ["New", "Good", "Used", "Damaged"];
const TYPES = ["Diagnostic", "Monitoring", "Life Support", "Laboratory", "Surgical", "Furniture", "IT", "Emergency", "Dental", "Other"];
const today = () => new Date().toISOString().slice(0, 10);
const emptyForm = () => ({
  name: "", equipmentType: "", categoryId: "", subcategoryId: "", manufacturer: "", modelNumber: "",
  serialNumber: "", quantity: 1, description: "", imageUrl: "", powerSupply: "", powerConsumption: "",
  equipmentCapacity: "", operatingSystem: "", manufacturerContact: "", serviceProvider: "",
  technicalSpecifications: "", equipmentCondition: "New", equipmentStatus: "Available",
  isCritical: false, remarks: "", documents: [],
  purchase: {
    purchaseDate: "", purchaseOrderNumber: "", supplierName: "", invoiceNumber: "",
    purchasePrice: "", gstPercentage: 0, paymentStatus: "Pending", installationDate: "",
  },
  allocation: {
    department: "", buildingBlock: "", floor: "", roomNumber: "", employeeId: "",
    allocationDate: today(), remarks: "",
  },
  warranty: {
    warrantyType: "None", warrantyPeriodMonths: "", warrantyStartDate: "",
    warrantyEndDate: "", certificateUrl: "",
  },
  maintenance: { required: false, frequency: "", lastDate: "", nextDate: "" },
  calibration: { required: false, frequency: "", lastDate: "", nextDate: "" },
});

const controlClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10 disabled:bg-slate-100";

function Field({ label, required, error, children, className = "" }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1.5 block text-xs font-bold text-slate-600">
        {label}{required && <span className="ml-1 text-rose-600">*</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs font-medium text-rose-600">{error}</span>}
    </label>
  );
}

function Input({ className = "", ...props }) {
  return <input {...props} className={`${controlClass} ${className}`} />;
}

function Select({ children, ...props }) {
  return <select {...props} className={controlClass}>{children}</select>;
}

function Area(props) {
  return <textarea {...props} className={`${controlClass} min-h-20 resize-y`} />;
}

function Section({ number, title, hint, children, open = false }) {
  return (
    <details open={open} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-4 sm:px-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-xs font-black text-teal-800">{number}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-extrabold text-slate-900">{title}</span>
          <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>
        </span>
        <ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" />
      </summary>
      <div className="border-t border-slate-100 px-4 py-5 sm:px-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
      </div>
    </details>
  );
}

function mapEquipment(equipment) {
  const empty = emptyForm();
  return {
    ...empty,
    ...equipment,
    purchase: { ...empty.purchase, ...equipment.purchase },
    allocation: { ...empty.allocation, ...equipment.allocation },
    warranty: { ...empty.warranty, ...equipment.warranty },
    maintenance: { ...empty.maintenance, ...equipment.maintenance },
    calibration: { ...empty.calibration, ...equipment.calibration },
    documents: equipment.documents || [],
  };
}

export default function AddEquipment({ basePath = "/admin/equipment" }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(id);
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
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const selectedHospital = useMemo(() => hospitals.find((item) => item.id === hospitalId), [hospitals, hospitalId]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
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
          setEquipmentCode(equipment.equipmentCode);
        } else if (!hospitalRows.length) {
          setPageError("No hospital is linked to your account. Contact your system administrator.");
        }
      } catch (error) {
        if (active) setPageError(error.response?.data?.message || "Equipment form data could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [editing, id]);

  useEffect(() => {
    if (!hospitalId) return undefined;
    let active = true;
    async function loadOptions() {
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
        if (active) setPageError(error.response?.data?.message || "Hospital allocation options could not be loaded.");
      }
    }
    loadOptions();
    return () => { active = false; };
  }, [editing, hospitalId]);

  useEffect(() => {
    if (!hospitalId || !form.categoryId) {
      setSubcategories([]);
      return undefined;
    }
    let active = true;
    api.get(`/equipment/subcategories/${form.categoryId}`, { params: { hospitalId } })
      .then(({ data }) => active && setSubcategories(data?.data?.subcategories || []))
      .catch((error) => active && setPageError(error.response?.data?.message || "Subcategories could not be loaded."));
    return () => { active = false; };
  }, [form.categoryId, hospitalId]);

  const setRoot = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };
  const setGroup = (group, key, value) => {
    setForm((current) => ({ ...current, [group]: { ...current[group], [key]: value } }));
    setErrors((current) => ({ ...current, [`${group}.${key}`]: "" }));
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

  async function uploadSingle(file, acceptPdf = false) {
    if (!file) return;
    const isAllowed = acceptPdf
      ? file.type === "application/pdf"
      : file.type.startsWith("image/");
    if (!isAllowed || file.size > 10 * 1024 * 1024) {
      setErrors((current) => ({
        ...current,
        [acceptPdf ? "warranty.certificateUrl" : "imageUrl"]:
          acceptPdf ? "Choose a PDF certificate under 10 MB." : "Choose an image under 10 MB.",
      }));
      return;
    }
    setUploading(true);
    try {
      const [url] = await uploadFiles([file]);
      if (acceptPdf) setGroup("warranty", "certificateUrl", url);
      else setRoot("imageUrl", url);
      toast.success(acceptPdf ? "Warranty certificate uploaded." : "Equipment image uploaded.");
    } catch (error) {
      setErrors((current) => ({
        ...current,
        [acceptPdf ? "warranty.certificateUrl" : "imageUrl"]:
          error.response?.data?.message || error.message || "Upload failed.",
      }));
    } finally {
      setUploading(false);
    }
  }

  async function uploadDocuments(files) {
    const chosen = Array.from(files || []);
    if (!chosen.length) return;
    if (form.documents.length + chosen.length > 10) {
      setErrors((current) => ({ ...current, documents: "Upload no more than 10 documents." }));
      return;
    }
    if (chosen.some((file) => (
      !(file.type.startsWith("image/") || file.type === "application/pdf") || file.size > 10 * 1024 * 1024
    ))) {
      setErrors((current) => ({ ...current, documents: "Use JPG, PNG, GIF, WEBP or PDF files under 10 MB each." }));
      return;
    }
    setUploading(true);
    try {
      const urls = await uploadFiles(chosen);
      setRoot("documents", [
        ...form.documents,
        ...urls.map((url, index) => ({
          url, name: chosen[index].name, type: "Other", mimeType: chosen[index].type,
        })),
      ]);
      toast.success("Equipment documents uploaded.");
    } catch (error) {
      setErrors((current) => ({ ...current, documents: error.response?.data?.message || error.message || "Document upload failed." }));
    } finally {
      setUploading(false);
    }
  }

  function validate() {
    const next = {};
    if (!form.name.trim()) next.name = "Equipment name is required.";
    if (!form.categoryId) next.categoryId = "Choose a category.";
    if (!form.purchase.purchasePrice || Number(form.purchase.purchasePrice) <= 0) {
      next["purchase.purchasePrice"] = "Enter a purchase price greater than zero.";
    }
    if (form.purchase.purchaseDate && form.purchase.purchaseDate > today()) {
      next["purchase.purchaseDate"] = "Purchase date cannot be in the future.";
    }
    if (form.warranty.warrantyStartDate && form.warranty.warrantyEndDate
      && form.warranty.warrantyEndDate < form.warranty.warrantyStartDate) {
      next["warranty.warrantyEndDate"] = "Warranty end date cannot be before its start date.";
    }
    if (form.maintenance.required && !form.maintenance.frequency) {
      next["maintenance.frequency"] = "Choose a maintenance frequency.";
    }
    if (form.calibration.required && !form.calibration.frequency) {
      next["calibration.frequency"] = "Choose a calibration frequency.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(event) {
    event.preventDefault();
    setPageError("");
    if (!validate()) return;
    if (!hospitalId) return setPageError("Select the hospital for this equipment.");
    if (uploading) return setPageError("Wait for file uploads to finish before saving.");
    setSaving(true);
    try {
      const payload = { ...form, hospitalId };
      const { data } = editing
        ? await api.put(`/equipment/${id}`, payload)
        : await api.post("/equipment", payload);
      toast.success(data?.message || "Equipment saved successfully.");
      navigate(basePath);
    } catch (error) {
      setPageError(error.response?.data?.message || "Equipment could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  const purchasePrice = Number(form.purchase.purchasePrice) || 0;
  const gstPercentage = Number(form.purchase.gstPercentage) || 0;
  const gstAmount = Math.round(purchasePrice * gstPercentage) / 100;
  const totalAmount = Math.round((purchasePrice + gstAmount) * 100) / 100;
  const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(value);

  if (loading) {
    return <div className="flex min-h-64 items-center justify-center text-sm font-semibold text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />Loading equipment form...</div>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-10">
      <header className="rounded-3xl bg-gradient-to-r from-[#082B59] via-[#086A83] to-[#009F96] p-5 text-white shadow-lg sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15"><Wrench className="h-5 w-5" /></span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-100">Equipment Management</p>
              <h1 className="mt-1 text-xl font-extrabold sm:text-2xl">{editing ? "Edit equipment" : "Add new equipment"}</h1>
              <p className="mt-1 text-sm text-white/75">Register assets, purchase information, hospital allocation and service schedules.</p>
            </div>
          </div>
          <Link to={basePath} className="inline-flex items-center gap-2 self-start rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20 sm:self-center">
            <ArrowLeft className="h-4 w-4" /> Equipment list
          </Link>
        </div>
      </header>

      {pageError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">{pageError}</p>}

      <form onSubmit={submit} className="space-y-4">
        <Section number="01" title="Basic equipment information" hint="Asset identity, classification and identifiers." open>
          <Field label="Equipment ID"><Input value={equipmentCode} readOnly placeholder="Generating equipment ID..." className="bg-slate-50 font-mono font-bold text-teal-800" /></Field>
          <Field label="Equipment name" required error={errors.name}><Input value={form.name} onChange={(e) => setRoot("name", e.target.value)} maxLength="191" placeholder="e.g. Portable ultrasound" /></Field>
          <Field label="Equipment type"><Select value={form.equipmentType} onChange={(e) => setRoot("equipmentType", e.target.value)}><option value="">Select type</option>{TYPES.map((v) => <option key={v}>{v}</option>)}</Select></Field>
          <Field label="Category" required error={errors.categoryId}><Select value={form.categoryId} onChange={(e) => { setRoot("categoryId", e.target.value); setRoot("subcategoryId", ""); }}><option value="">Select category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Subcategory"><Select value={form.subcategoryId} disabled={!form.categoryId} onChange={(e) => setRoot("subcategoryId", e.target.value)}><option value="">Select subcategory</option>{subcategories.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Manufacturer / brand"><Input value={form.manufacturer || ""} onChange={(e) => setRoot("manufacturer", e.target.value)} /></Field>
          <Field label="Model number"><Input value={form.modelNumber || ""} onChange={(e) => setRoot("modelNumber", e.target.value)} /></Field>
          <Field label="Serial number"><Input value={form.serialNumber || ""} onChange={(e) => setRoot("serialNumber", e.target.value)} /></Field>
          <Field label="Quantity" required><Input type="number" min="1" max="100000" step="1" value={form.quantity} onChange={(e) => setRoot("quantity", e.target.value)} /></Field>
          <Field label="Equipment image" error={errors.imageUrl}>
            <Input type="file" accept="image/png,image/jpeg,image/gif,image/webp" disabled={uploading} onChange={(e) => uploadSingle(e.target.files?.[0])} className="px-2 py-2 file:mr-2 file:rounded-lg file:border-0 file:bg-teal-50 file:px-2 file:py-1 file:font-bold file:text-teal-800" />
            {form.imageUrl && <a className="mt-1 inline-block text-xs font-bold text-teal-700 underline" href={form.imageUrl} target="_blank" rel="noreferrer">View image</a>}
          </Field>
          <Field label="Equipment description" className="sm:col-span-2 xl:col-span-3"><Area rows="3" value={form.description || ""} onChange={(e) => setRoot("description", e.target.value)} /></Field>
        </Section>

        <Section number="02" title="Purchase information" hint="Supplier, invoice, tax and installation details.">
          <Field label="Purchase date" error={errors["purchase.purchaseDate"]}><Input type="date" max={today()} value={form.purchase.purchaseDate} onChange={(e) => setGroup("purchase", "purchaseDate", e.target.value)} /></Field>
          <Field label="Purchase order number"><Input value={form.purchase.purchaseOrderNumber} onChange={(e) => setGroup("purchase", "purchaseOrderNumber", e.target.value)} /></Field>
          <Field label="Supplier name"><Input value={form.purchase.supplierName} onChange={(e) => setGroup("purchase", "supplierName", e.target.value)} /></Field>
          <Field label="Invoice number"><Input value={form.purchase.invoiceNumber} onChange={(e) => setGroup("purchase", "invoiceNumber", e.target.value)} /></Field>
          <Field label="Purchase price" required error={errors["purchase.purchasePrice"]}><Input type="number" min="0.01" step="0.01" value={form.purchase.purchasePrice} onChange={(e) => setGroup("purchase", "purchasePrice", e.target.value)} placeholder="0.00" /></Field>
          <Field label="GST percentage"><Input type="number" min="0" max="100" step="0.01" value={form.purchase.gstPercentage} onChange={(e) => setGroup("purchase", "gstPercentage", e.target.value)} /></Field>
          <Field label="GST amount"><Input readOnly value={`${gstAmount.toFixed(2)} (${money(gstAmount)})`} className="bg-slate-50 font-semibold" /></Field>
          <Field label="Total amount"><Input readOnly value={`${totalAmount.toFixed(2)} (${money(totalAmount)})`} className="bg-slate-50 font-bold text-teal-800" /></Field>
          <Field label="Payment status"><Select value={form.purchase.paymentStatus} onChange={(e) => setGroup("purchase", "paymentStatus", e.target.value)}>{["Paid", "Pending", "Partial"].map((v) => <option key={v}>{v}</option>)}</Select></Field>
          <Field label="Installation date"><Input type="date" value={form.purchase.installationDate} onChange={(e) => setGroup("purchase", "installationDate", e.target.value)} /></Field>
        </Section>

        <Section number="03" title="Hospital & department allocation" hint="Departments, employees and saved locations are scoped to this hospital.">
          <Field label="Hospital" required><Select disabled={hospitals.length <= 1} value={hospitalId} onChange={(e) => setHospitalId(e.target.value)}><option value="">Select hospital</option>{hospitals.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</Select></Field>
          <Field label="Department">{departments.length ? <Select value={form.allocation.department} onChange={(e) => setGroup("allocation", "department", e.target.value)}><option value="">Select department</option>{departments.map((v) => <option key={v}>{v}</option>)}</Select> : <Input value={form.allocation.department} onChange={(e) => setGroup("allocation", "department", e.target.value)} placeholder="Enter department" />}</Field>
          <Field label="Building / block"><Input list="equipment-buildings" value={form.allocation.buildingBlock} onChange={(e) => setGroup("allocation", "buildingBlock", e.target.value)} /><datalist id="equipment-buildings">{locations.buildings.map((v) => <option key={v} value={v} />)}</datalist></Field>
          <Field label="Floor"><Input list="equipment-floors" value={form.allocation.floor} onChange={(e) => setGroup("allocation", "floor", e.target.value)} /><datalist id="equipment-floors">{locations.floors.map((v) => <option key={v} value={v} />)}</datalist></Field>
          <Field label="Room number"><Input list="equipment-rooms" value={form.allocation.roomNumber} onChange={(e) => setGroup("allocation", "roomNumber", e.target.value)} /><datalist id="equipment-rooms">{locations.rooms.map((v) => <option key={v} value={v} />)}</datalist></Field>
          <Field label="Assigned employee"><Select value={form.allocation.employeeId} onChange={(e) => setGroup("allocation", "employeeId", e.target.value)}><option value="">Not assigned</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.name} · {e.employeeCode}{e.department ? ` · ${e.department}` : ""}</option>)}</Select></Field>
          <Field label="Allocation date"><Input type="date" value={form.allocation.allocationDate} onChange={(e) => setGroup("allocation", "allocationDate", e.target.value)} /></Field>
          <Field label="Allocation remarks" className="sm:col-span-2 xl:col-span-3"><Area rows="2" value={form.allocation.remarks} onChange={(e) => setGroup("allocation", "remarks", e.target.value)} /></Field>
        </Section>

        <Section number="04" title="Technical specifications" hint="Power requirements, capacity, platform and support contact.">
          <Field label="Power supply"><Input value={form.powerSupply || ""} onChange={(e) => setRoot("powerSupply", e.target.value)} placeholder="e.g. 220V AC" /></Field>
          <Field label="Power consumption"><Input value={form.powerConsumption || ""} onChange={(e) => setRoot("powerConsumption", e.target.value)} placeholder="e.g. 500W" /></Field>
          <Field label="Equipment capacity"><Input value={form.equipmentCapacity || ""} onChange={(e) => setRoot("equipmentCapacity", e.target.value)} /></Field>
          <Field label="Operating system"><Input value={form.operatingSystem || ""} onChange={(e) => setRoot("operatingSystem", e.target.value)} /></Field>
          <Field label="Manufacturer contact"><Input value={form.manufacturerContact || ""} onChange={(e) => setRoot("manufacturerContact", e.target.value)} /></Field>
          <Field label="Service provider"><Input value={form.serviceProvider || ""} onChange={(e) => setRoot("serviceProvider", e.target.value)} /></Field>
          <Field label="Technical specifications" className="sm:col-span-2 xl:col-span-3"><Area rows="3" value={form.technicalSpecifications || ""} onChange={(e) => setRoot("technicalSpecifications", e.target.value)} /></Field>
        </Section>

        <Section number="05" title="Warranty information" hint="Coverage dates and warranty certificate.">
          <Field label="Warranty type"><Select value={form.warranty.warrantyType} onChange={(e) => setGroup("warranty", "warrantyType", e.target.value)}>{["Manufacturer", "Extended", "None"].map((v) => <option key={v}>{v}</option>)}</Select></Field>
          {form.warranty.warrantyType !== "None" && <>
            <Field label="Warranty period (months)"><Input type="number" min="0" max="1200" value={form.warranty.warrantyPeriodMonths} onChange={(e) => setGroup("warranty", "warrantyPeriodMonths", e.target.value)} /></Field>
            <Field label="Warranty start date"><Input type="date" value={form.warranty.warrantyStartDate} onChange={(e) => setGroup("warranty", "warrantyStartDate", e.target.value)} /></Field>
            <Field label="Warranty end date" error={errors["warranty.warrantyEndDate"]}><Input type="date" min={form.warranty.warrantyStartDate || undefined} value={form.warranty.warrantyEndDate} onChange={(e) => setGroup("warranty", "warrantyEndDate", e.target.value)} /></Field>
            <Field label="Warranty certificate (PDF)" error={errors["warranty.certificateUrl"]}><Input type="file" accept="application/pdf" disabled={uploading} onChange={(e) => uploadSingle(e.target.files?.[0], true)} className="px-2 py-2 file:mr-2 file:rounded-lg file:border-0 file:bg-teal-50 file:px-2 file:py-1 file:font-bold file:text-teal-800" />{form.warranty.certificateUrl && <a href={form.warranty.certificateUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-teal-700 underline">View certificate</a>}</Field>
          </>}
        </Section>

        <Section number="06" title="Maintenance & calibration" hint="Recurring service frequencies and next due dates.">
          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-semibold"><span>Maintenance required</span><input type="checkbox" checked={form.maintenance.required} onChange={(e) => setGroup("maintenance", "required", e.target.checked)} className="h-4 w-4 accent-teal-700" /></label>
          {form.maintenance.required && <>
            <Field label="Maintenance frequency" required error={errors["maintenance.frequency"]}><Select value={form.maintenance.frequency} onChange={(e) => setGroup("maintenance", "frequency", e.target.value)}><option value="">Select frequency</option>{FREQUENCIES.map((v) => <option key={v}>{v}</option>)}</Select></Field>
            <Field label="Last maintenance date"><Input type="date" value={form.maintenance.lastDate} onChange={(e) => setGroup("maintenance", "lastDate", e.target.value)} /></Field>
            <Field label="Next maintenance date"><Input type="date" min={form.maintenance.lastDate || undefined} value={form.maintenance.nextDate} onChange={(e) => setGroup("maintenance", "nextDate", e.target.value)} /></Field>
          </>}
          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-semibold"><span>Calibration required</span><input type="checkbox" checked={form.calibration.required} onChange={(e) => setGroup("calibration", "required", e.target.checked)} className="h-4 w-4 accent-teal-700" /></label>
          {form.calibration.required && <>
            <Field label="Calibration frequency" required error={errors["calibration.frequency"]}><Select value={form.calibration.frequency} onChange={(e) => setGroup("calibration", "frequency", e.target.value)}><option value="">Select frequency</option>{FREQUENCIES.map((v) => <option key={v}>{v}</option>)}</Select></Field>
            <Field label="Last calibration date"><Input type="date" value={form.calibration.lastDate} onChange={(e) => setGroup("calibration", "lastDate", e.target.value)} /></Field>
            <Field label="Next calibration date"><Input type="date" min={form.calibration.lastDate || undefined} value={form.calibration.nextDate} onChange={(e) => setGroup("calibration", "nextDate", e.target.value)} /></Field>
          </>}
        </Section>

        <Section number="07" title="Equipment status & documents" hint="Condition, operational status and supporting documents.">
          <Field label="Equipment condition"><Select value={form.equipmentCondition} onChange={(e) => setRoot("equipmentCondition", e.target.value)}>{CONDITIONS.map((v) => <option key={v}>{v}</option>)}</Select></Field>
          <Field label="Equipment status"><Select value={form.equipmentStatus} onChange={(e) => setRoot("equipmentStatus", e.target.value)}>{STATUS.map((v) => <option key={v}>{v}</option>)}</Select></Field>
          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-semibold"><span>Critical equipment</span><input type="checkbox" checked={form.isCritical} onChange={(e) => setRoot("isCritical", e.target.checked)} className="h-4 w-4 accent-teal-700" /></label>
          <Field label="Equipment documents" error={errors.documents} className="sm:col-span-2 xl:col-span-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-700 hover:border-teal-500 hover:bg-teal-50">
              {uploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4 text-teal-700" />} Upload image or PDF documents
              <input type="file" multiple accept="image/png,image/jpeg,image/gif,image/webp,application/pdf" disabled={uploading} onChange={(e) => uploadDocuments(e.target.files)} className="sr-only" />
            </label>
            <ul className="mt-2 space-y-1">{form.documents.map((doc, index) => (
              <li key={`${doc.url}-${index}`} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                <a href={doc.url} target="_blank" rel="noreferrer" className="truncate font-semibold text-teal-800 underline">{doc.name}</a>
                <button type="button" onClick={() => setRoot("documents", form.documents.filter((_, i) => i !== index))} className="font-bold text-rose-600">Remove</button>
              </li>
            ))}</ul>
            <span className="mt-1 block text-xs text-slate-500">Up to 10 files, 10 MB each.</span>
          </Field>
          <Field label="Remarks" className="sm:col-span-2 xl:col-span-3"><Area rows="3" value={form.remarks || ""} onChange={(e) => setRoot("remarks", e.target.value)} /></Field>
        </Section>

        <div className="sticky bottom-3 z-10 flex flex-col-reverse justify-end gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xl backdrop-blur sm:flex-row">
          <Link to={basePath} className="rounded-xl border border-slate-200 px-5 py-3 text-center text-sm font-bold text-slate-700 hover:bg-slate-50">Cancel</Link>
          <button type="submit" disabled={saving || uploading || !hospitalId} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082B59] px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#0b3a73] disabled:cursor-not-allowed disabled:opacity-60">
            {saving || uploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Saving equipment..." : editing ? "Save changes" : "Save equipment"}
          </button>
        </div>
      </form>
      {selectedHospital && <span className="sr-only">Hospital: {selectedHospital.name}</span>}
    </div>
  );
}
