import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Boxes, ImagePlus, Plus, Trash2 } from "lucide-react";
import api from "../../api";
import { FormActions, FormField, StatusToggle } from "../components/FormControls";
import { PageHeading } from "../components/SectionPage";

const initialForm = {
  name: "",
  genericName: "",
  hospitalId: "",
  hospitalName: "",
  brandName: "",
  category: "",
  medicineType: "",
  packSize: "",
  packPrice: "",
  stockQuantity: "",
  description: "",
  manufacturingDate: "",
  expiryDate: "",
  purchaseDate: "",
  supplierName: "",
  dosageInstruction: "",
  mrp: "",
  offerPercentage: "",
  sellingPrice: "",
};

function ImageGalleryUpload({ images, onChange }) {
  const previews = useMemo(
    () => images.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [images]
  );

  useEffect(() => () => {
    previews.forEach(({ url }) => URL.revokeObjectURL(url));
  }, [previews]);

  const addImages = (event) => {
    const selectedFiles = Array.from(event.target.files || []);
    onChange((current) => [...current, ...selectedFiles]);
    event.target.value = "";
  };

  return (
    <div>
      <span className="text-xs font-semibold text-slate-700">Medicine images</span>
      <label className="mt-2 flex min-h-28 cursor-pointer items-center gap-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-4 transition hover:border-teal-400 hover:bg-teal-50/40">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-teal-700 shadow-sm"><ImagePlus className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-slate-700">Upload medicine images</span>
          <span className="mt-1 block text-[10px] font-normal text-slate-500">Select up to 10 PNG, JPG or WEBP images. They will be saved with this medicine.</span>
        </span>
        <span className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[10px] font-semibold text-slate-600">Browse files</span>
        <input accept="image/png,image/jpeg,image/webp" className="sr-only" multiple onChange={addImages} type="file" />
      </label>
      {previews.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {previews.map(({ file, url }, index) => (
            <div key={`${file.name}-${file.lastModified}-${index}`} className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white">
              <img alt={file.name} className="h-28 w-full object-cover" src={url} />
              <p className="truncate px-2.5 py-2 text-[10px] font-medium text-slate-600">{file.name}</p>
              <button
                aria-label={`Remove ${file.name}`}
                className="absolute right-2 top-2 rounded-lg bg-white/90 p-1.5 text-slate-600 shadow-sm transition hover:text-rose-600"
                onClick={() => onChange((current) => current.filter((_, imageIndex) => imageIndex !== index))}
                type="button"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SelectField({ label, name, value, onChange, options, required = false }) {
  return (
    <label className="block text-xs font-semibold text-slate-700">
      {label}{required && <span className="ml-1 text-rose-500">*</span>}
      <select
        className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-normal text-slate-700 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
        name={name}
        onChange={onChange}
        required={required}
        value={value}
      >
        <option value="">Select {label.toLowerCase()}</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

export default function AddMedicine() {
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [sideEffects, setSideEffects] = useState([""]);
  const [images, setImages] = useState([]);
  const [isActive, setIsActive] = useState(true);
  const [prescriptionRequired, setPrescriptionRequired] = useState(false);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [categories, setCategories] = useState([]);
  const [medicineTypes, setMedicineTypes] = useState([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.get("/medicine-categories"), api.get("/medicine-types")])
      .then(([categoryResponse, typeResponse]) => {
        if (cancelled) return;
        setCategories((categoryResponse.data.categories || [])
          .filter((category) => category.status === "active")
          .map((category) => category.name));
        setMedicineTypes((typeResponse.data.medicineTypes || [])
          .filter((type) => type.status === "active")
          .map((type) => type.name));
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(requestError.response?.data?.message || "Could not load medicine categories and types.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingOptions(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateForm = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setSaved("");
    setError("");
  };

  const resetForm = () => {
    setForm(initialForm);
    setSideEffects([""]);
    setImages([]);
    setIsActive(true);
    setPrescriptionRequired(false);
    setSaved("");
    setError("");
  };

  const submitForm = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setSaved("");
    setError("");
    try {
      let imagePaths = [];
      if (images.length) {
        const imageData = new FormData();
        images.forEach((image) => imageData.append("images", image));
        const uploadResponse = await api.post("/medicines/upload-images", imageData);
        imagePaths = uploadResponse.data?.images;
        if (!Array.isArray(imagePaths) || imagePaths.length !== images.length) {
          throw new Error("The server did not return all uploaded medicine image paths.");
        }
      }

      const { data } = await api.post("/medicines", {
        ...form,
        status: isActive ? "active" : "inactive",
        prescriptionRequired,
        sideEffects: sideEffects.map((effect) => effect.trim()).filter(Boolean),
        images: imagePaths,
      });
      resetForm();
      navigate("/pharmacist/medicines/all", {
        replace: true,
        state: { notice: `Medicine ${data.medicine.code} saved successfully.` },
      });
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Could not save the medicine.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="animate-in fade-in">
      <PageHeading
        title="Add Medicine"
        description="Enter medicine details, pricing, storage dates, and dispensing instructions."
      />
      <form onSubmit={submitForm} className="space-y-5">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Medicine information</h3>
              <p className="mt-1 text-xs text-slate-500">Basic identification and catalogue details.</p>
            </div>
            <span className="rounded-full bg-teal-50 px-3 py-1 text-[10px] font-semibold text-teal-700">Saved to database</span>
          </div>
          <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            <FormField label="Medicine code" name="code" value="Assigned when saved" readOnly hint="Automatically generated" />
            <FormField label="Medicine name" name="name" value={form.name} onChange={updateForm} placeholder="Enter medicine name" required />
            <FormField label="Generic name" name="genericName" value={form.genericName} onChange={updateForm} placeholder="Enter generic name" />
            <FormField label="Hospital ID" name="hospitalId" value={form.hospitalId} onChange={updateForm} placeholder="Enter hospital ID" />
            <FormField label="Hospital name" name="hospitalName" value={form.hospitalName} onChange={updateForm} placeholder="Enter hospital name" />
            <FormField label="Brand name" name="brandName" value={form.brandName} onChange={updateForm} placeholder="Enter brand name" />
            <SelectField label="Category" name="category" value={form.category} onChange={updateForm} options={categories} required />
            <SelectField label="Medicine type" name="medicineType" value={form.medicineType} onChange={updateForm} options={medicineTypes} required />
            <FormField
              label="Units per pack"
              name="packSize"
              type="number"
              min="1"
              step="1"
              value={form.packSize}
              onChange={updateForm}
              placeholder="e.g. 10"
              hint="Enter the number of individual tablets/units in one pack. Use 1 for a single unit."
              required
            />
            <FormField label="Supplier name" name="supplierName" value={form.supplierName} onChange={updateForm} placeholder="Enter supplier name" />
          </div>
          <label className="mt-5 block text-xs font-semibold text-slate-700">Description
            <textarea
              className="mt-2 min-h-24 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
              name="description"
              onChange={updateForm}
              placeholder="Enter medicine description..."
              value={form.description}
            />
          </label>
          {isLoadingOptions && <p className="mt-3 text-xs text-slate-500">Loading active medicine categories and types…</p>}
          {!isLoadingOptions && (!categories.length || !medicineTypes.length) && (
            <p className="mt-3 text-xs text-amber-700" role="status">
              Add an active category and medicine type before saving a medicine.
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <div className="mb-5">
            <h3 className="text-sm font-bold text-slate-800">Pricing & dates</h3>
            <p className="mt-1 text-xs text-slate-500">Enter prices for one complete pack. Prescriptions use the selling price per pack, or pack price when no selling price is set, divided by units per pack.</p>
          </div>
          <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            <FormField label="Pack price (₹ per pack)" name="packPrice" type="number" step="0.01" value={form.packPrice} onChange={updateForm} placeholder="0.00" />
            <FormField label="MRP (₹ per pack)" name="mrp" type="number" step="0.01" value={form.mrp} onChange={updateForm} placeholder="0.00" />
            <FormField label="Offer percentage (%)" name="offerPercentage" type="number" step="0.01" value={form.offerPercentage} onChange={updateForm} placeholder="0" />
            <FormField label="Selling price (₹ per pack)" name="sellingPrice" type="number" step="0.01" value={form.sellingPrice} onChange={updateForm} placeholder="0.00" />
            <FormField label="Manufacturing date" name="manufacturingDate" type="date" value={form.manufacturingDate} onChange={updateForm} />
            <FormField label="Expiry date" name="expiryDate" type="date" value={form.expiryDate} onChange={updateForm} />
            <FormField label="Purchase date" name="purchaseDate" type="date" value={form.purchaseDate} onChange={updateForm} />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Boxes className="h-5 w-5" /></span>
            <div>
              <h3 className="text-sm font-bold text-slate-800">Stock details</h3>
              <p className="mt-1 text-xs text-slate-500">Inventory is counted in individual tablets/units, not packs. For 5 packs of 10 tablets, enter 50.</p>
            </div>
          </div>
          <div className="max-w-sm">
            <FormField
              label="Opening stock (individual units)"
              name="stockQuantity"
              type="number"
              min="0"
              step="1"
              value={form.stockQuantity}
              onChange={updateForm}
              placeholder="Enter quantity"
            />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <div className="mb-5">
            <h3 className="text-sm font-bold text-slate-800">Usage & precautions</h3>
            <p className="mt-1 text-xs text-slate-500">Add dosage guidance and any known side effects.</p>
          </div>
          <label className="block text-xs font-semibold text-slate-700">Dosage instruction
            <textarea
              className="mt-2 min-h-20 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
              name="dosageInstruction"
              onChange={updateForm}
              placeholder="Enter dosage instructions..."
              value={form.dosageInstruction}
            />
          </label>
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-700">Side effects</span>
              <button
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-semibold text-slate-600 transition hover:border-teal-300 hover:text-teal-700"
                onClick={() => setSideEffects((current) => [...current, ""])}
                type="button"
              >
                <Plus className="h-3.5 w-3.5" /> Add side effect
              </button>
            </div>
            <div className="space-y-2">
              {sideEffects.map((effect, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                    onChange={(event) => {
                      const { value } = event.target;
                      setSideEffects((current) => current.map((item, itemIndex) => itemIndex === index ? value : item));
                      setSaved("");
                    }}
                    placeholder={`Side effect ${index + 1}`}
                    value={effect}
                  />
                  {sideEffects.length > 1 && (
                    <button
                      aria-label={`Remove side effect ${index + 1}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      onClick={() => setSideEffects((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                      type="button"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <StatusToggle checked={isActive} onChange={(value) => { setIsActive(value); setSaved(""); }} />
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
              <span>
                <span className="block text-xs font-semibold text-slate-700">Prescription required</span>
                <span className="mt-1 block text-[10px] text-slate-500">{prescriptionRequired ? "Prescription required to dispense" : "Can be dispensed without prescription"}</span>
              </span>
              <button
                aria-checked={prescriptionRequired}
                aria-label="Prescription required"
                className={`relative h-6 w-11 shrink-0 rounded-full transition ${prescriptionRequired ? "bg-teal-600" : "bg-slate-300"}`}
                onClick={() => { setPrescriptionRequired((current) => !current); setSaved(""); }}
                role="switch"
                type="button"
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all ${prescriptionRequired ? "left-[22px]" : "left-0.5"}`} />
              </button>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <div className="mb-5">
            <h3 className="text-sm font-bold text-slate-800">Medicine images</h3>
            <p className="mt-1 text-xs text-slate-500">Upload one or more images for this medicine.</p>
          </div>
          <ImageGalleryUpload images={images} onChange={(update) => { setImages(update); setError(""); }} />
        </section>

        <section className="rounded-2xl border border-teal-100 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          {error && <p className="mb-4 text-xs text-rose-700" role="alert">{error}</p>}
          <FormActions disabled={isSubmitting || isLoadingOptions} onReset={resetForm} saved={saved || (isSubmitting ? "Saving medicine…" : "")} submitLabel={isSubmitting ? "Saving…" : "Save medicine"} />
        </section>
      </form>
    </div>
  );
}
