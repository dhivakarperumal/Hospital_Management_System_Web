import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ImagePlus, Pencil, Pill, Plus, Trash2, X } from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { FormField, StatusToggle } from "./FormControls";
import FormModal from "./FormModal";

const MAX_IMAGES = 10;

function formatDateInput(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

function formatDisplayDate(value) {
  const key = formatDateInput(value);
  if (!key) return "—";
  const date = new Date(`${key}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return key;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatMoney(value) {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  return Number.isFinite(num) ? `₹${num.toFixed(2)}` : "—";
}

function toTextValue(value) {
  return value === null || value === undefined ? "" : String(value);
}

function buildInitialForm(medicine) {
  return {
    name: toTextValue(medicine.name),
    genericName: toTextValue(medicine.genericName),
    hospitalId: toTextValue(medicine.hospitalId),
    hospitalName: toTextValue(medicine.hospitalName),
    brandName: toTextValue(medicine.brandName),
    category: toTextValue(medicine.category),
    medicineType: toTextValue(medicine.medicineType),
    packSize: toTextValue(medicine.packSize),
    packPrice: toTextValue(medicine.packPrice),
    stockQuantity: toTextValue(medicine.stockQuantity ?? 0),
    description: toTextValue(medicine.description),
    manufacturingDate: formatDateInput(medicine.manufacturingDate),
    expiryDate: formatDateInput(medicine.expiryDate),
    purchaseDate: formatDateInput(medicine.purchaseDate),
    supplierName: toTextValue(medicine.supplierName),
    dosageInstruction: toTextValue(medicine.dosageInstruction),
    mrp: toTextValue(medicine.mrp),
    offerPercentage: toTextValue(medicine.offerPercentage),
    sellingPrice: toTextValue(medicine.sellingPrice),
  };
}

function DetailItem({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">{label}</p>
      <p className="mt-1 break-words text-xs font-semibold text-slate-800">{value || "—"}</p>
    </div>
  );
}

function SelectField({ label, name, value, onChange, options, required = false }) {
  const uniqueOptions = useMemo(() => {
    const list = Array.from(new Set(options.filter(Boolean)));
    if (value && !list.includes(value)) list.unshift(value);
    return list;
  }, [options, value]);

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
        {uniqueOptions.map((option) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

export function MedicineDetailsModal({ medicine, StatusBadge, onClose, onEdit, onDelete }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const images = Array.isArray(medicine.images) ? medicine.images : [];
  const sideEffects = Array.isArray(medicine.sideEffects) ? medicine.sideEffects : [];
  const stock = Number(medicine.stockQuantity ?? medicine.stock ?? 0);

  return (
    <FormModal className="max-w-3xl" onClose={onClose} title="Medicine Details">
      <div className="space-y-5 p-5 sm:p-7">
        <div className="flex flex-col gap-4 rounded-2xl border border-teal-100/80 bg-gradient-to-r from-[#effbfc] via-[#f6fcff] to-white p-4 sm:flex-row sm:items-center">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white bg-gradient-to-br from-[#e2faf5] to-[#c7f0e9] text-[#007a73] shadow-sm">
            {images[0] ? (
              <img alt={medicine.name} className="h-full w-full object-cover" src={resolveMediaUrl(images[0])} />
            ) : (
              <Pill className="h-7 w-7" strokeWidth={2} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold tracking-tight text-[#0f1f3d]">{medicine.name}</h3>
              {StatusBadge && <StatusBadge status={medicine.status} />}
              {medicine.prescriptionRequired && (
                <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[10px] font-semibold text-violet-700">
                  Prescription required
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {medicine.genericName || "No generic name"} · <span className="font-mono text-[11px]">{medicine.code}</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <DetailItem label="Category" value={medicine.category} />
          <DetailItem label="Type" value={medicine.medicineType} />
          <DetailItem label="Brand name" value={medicine.brandName} />
          <DetailItem label="Units per pack" value={medicine.packSize ? `${medicine.packSize} units` : "—"} />
          <DetailItem label="Stock units" value={`${stock} units`} />
          <DetailItem label="Supplier" value={medicine.supplierName} />
          <DetailItem label="Pack price" value={formatMoney(medicine.packPrice)} />
          <DetailItem label="MRP" value={formatMoney(medicine.mrp)} />
          <DetailItem label="Offer %" value={medicine.offerPercentage != null && medicine.offerPercentage !== "" ? `${Number(medicine.offerPercentage)}%` : "—"} />
          <DetailItem label="Selling price" value={formatMoney(medicine.sellingPrice)} />
          <DetailItem label="Hospital ID" value={medicine.hospitalId} />
          <DetailItem label="Hospital name" value={medicine.hospitalName} />
          <DetailItem label="Manufacturing date" value={formatDisplayDate(medicine.manufacturingDate)} />
          <DetailItem label="Purchase date" value={formatDisplayDate(medicine.purchaseDate)} />
          <DetailItem label="Expiry date" value={formatDisplayDate(medicine.expiryDate)} />
        </div>

        {(medicine.description || medicine.dosageInstruction) && (
          <div className="grid gap-3 sm:grid-cols-2">
            <DetailItem label="Description" value={medicine.description} />
            <DetailItem label="Dosage instruction" value={medicine.dosageInstruction} />
          </div>
        )}

        {sideEffects.length > 0 && (
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">Side effects</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {sideEffects.map((effect, index) => (
                <span key={`${effect}-${index}`} className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200/80">
                  {effect}
                </span>
              ))}
            </div>
          </div>
        )}

        {images.length > 0 && (
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">Images</p>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
              {images.map((src, index) => (
                <div key={`${src}-${index}`} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <img alt={`${medicine.name} ${index + 1}`} className="h-20 w-full object-cover" src={resolveMediaUrl(src)} />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            Close
          </button>
          <button
            className="inline-flex items-center gap-1.5 rounded-full bg-[#ffe6ec] px-4 py-2 text-xs font-semibold text-[#be123c] transition hover:bg-[#ffd4de]"
            onClick={() => onDelete(medicine)}
            type="button"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
          <button
            className="inline-flex items-center gap-1.5 rounded-full bg-[#007a73] px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#006660]"
            onClick={() => onEdit(medicine)}
            type="button"
          >
            <Pencil className="h-3.5 w-3.5" /> Edit Medicine
          </button>
        </div>
      </div>
    </FormModal>
  );
}

export function MedicineEditModal({ medicine, categories, medicineTypes, onClose, onSaved }) {
  const [form, setForm] = useState(() => buildInitialForm(medicine));
  const [sideEffects, setSideEffects] = useState(() => {
    const existing = Array.isArray(medicine.sideEffects) ? medicine.sideEffects.filter(Boolean) : [];
    return existing.length ? existing : [""];
  });
  const [existingImages, setExistingImages] = useState(() => (Array.isArray(medicine.images) ? medicine.images : []));
  const [newImages, setNewImages] = useState([]);
  const [isActive, setIsActive] = useState(() => medicine.rawStatus ? medicine.rawStatus === "active" : medicine.status !== "Inactive");
  const [prescriptionRequired, setPrescriptionRequired] = useState(() => Boolean(medicine.prescriptionRequired));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !isSubmitting) onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isSubmitting, onClose]);

  const newPreviews = useMemo(
    () => newImages.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [newImages],
  );

  useEffect(() => () => {
    newPreviews.forEach(({ url }) => URL.revokeObjectURL(url));
  }, [newPreviews]);

  const updateForm = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError("");
  };

  const addImages = (event) => {
    const selectedFiles = Array.from(event.target.files || []);
    const remaining = Math.max(0, MAX_IMAGES - existingImages.length - newImages.length);
    if (selectedFiles.length > remaining) {
      setError(`You can upload up to ${MAX_IMAGES} images per medicine.`);
    } else {
      setError("");
    }
    if (remaining > 0) {
      setNewImages((current) => [...current, ...selectedFiles.slice(0, remaining)]);
    }
    event.target.value = "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    try {
      let uploadedPaths = [];
      if (newImages.length) {
        const imageData = new FormData();
        newImages.forEach((file) => imageData.append("images", file));
        const uploadResponse = await api.post("/medicines/upload-images", imageData);
        uploadedPaths = uploadResponse.data?.images;
        if (!Array.isArray(uploadedPaths) || uploadedPaths.length !== newImages.length) {
          throw new Error("The server did not return all uploaded medicine image paths.");
        }
      }

      const { data } = await api.put(`/medicines/${medicine.id}`, {
        ...form,
        status: isActive ? "active" : "inactive",
        prescriptionRequired,
        sideEffects: sideEffects.map((effect) => effect.trim()).filter(Boolean),
        images: [...existingImages, ...uploadedPaths].slice(0, MAX_IMAGES),
      });
      onSaved(data.medicine);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Could not update the medicine.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormModal className="max-w-4xl" onClose={onClose} title={`Edit ${medicine.name}`}>
      <form className="space-y-5 p-5 sm:p-7" onSubmit={handleSubmit}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField hint="Cannot be changed" label="Medicine code" name="code" readOnly value={medicine.code} />
          <FormField label="Medicine name" name="name" onChange={updateForm} required value={form.name} />
          <FormField label="Generic name" name="genericName" onChange={updateForm} value={form.genericName} />
          <FormField label="Brand name" name="brandName" onChange={updateForm} value={form.brandName} />
          <SelectField label="Category" name="category" onChange={updateForm} options={categories} required value={form.category} />
          <SelectField label="Medicine type" name="medicineType" onChange={updateForm} options={medicineTypes} required value={form.medicineType} />
          <FormField label="Units per pack" min="1" name="packSize" onChange={updateForm} required step="1" type="number" value={form.packSize} />
          <FormField label="Stock units" min="0" name="stockQuantity" onChange={updateForm} step="1" type="number" value={form.stockQuantity} />
          <FormField label="Supplier name" name="supplierName" onChange={updateForm} value={form.supplierName} />
          <FormField label="Hospital ID" name="hospitalId" onChange={updateForm} value={form.hospitalId} />
          <FormField label="Hospital name" name="hospitalName" onChange={updateForm} value={form.hospitalName} />
        </div>

        <label className="block text-xs font-semibold text-slate-700">
          Description
          <textarea
            className="mt-2 min-h-20 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
            name="description"
            onChange={updateForm}
            placeholder="Enter medicine description..."
            value={form.description}
          />
        </label>

        <div className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4">
          <h4 className="mb-3 text-xs font-bold uppercase tracking-[0.06em] text-slate-500">Pricing & dates</h4>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FormField label="Pack price (₹)" name="packPrice" onChange={updateForm} step="0.01" type="number" value={form.packPrice} />
            <FormField label="MRP (₹)" name="mrp" onChange={updateForm} step="0.01" type="number" value={form.mrp} />
            <FormField label="Offer percentage (%)" name="offerPercentage" onChange={updateForm} step="0.01" type="number" value={form.offerPercentage} />
            <FormField label="Selling price (₹)" name="sellingPrice" onChange={updateForm} step="0.01" type="number" value={form.sellingPrice} />
            <FormField label="Manufacturing date" name="manufacturingDate" onChange={updateForm} type="date" value={form.manufacturingDate} />
            <FormField label="Expiry date" name="expiryDate" onChange={updateForm} type="date" value={form.expiryDate} />
            <FormField label="Purchase date" name="purchaseDate" onChange={updateForm} type="date" value={form.purchaseDate} />
          </div>
        </div>

        <label className="block text-xs font-semibold text-slate-700">
          Dosage instruction
          <textarea
            className="mt-2 min-h-16 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
            name="dosageInstruction"
            onChange={updateForm}
            placeholder="Enter dosage instructions..."
            value={form.dosageInstruction}
          />
        </label>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-700">Side effects</span>
            <button
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-teal-300 hover:text-teal-700"
              onClick={() => setSideEffects((current) => [...current, ""])}
              type="button"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          <div className="space-y-2">
            {sideEffects.map((effect, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                  onChange={(event) => {
                    const { value } = event.target;
                    setSideEffects((current) => current.map((item, idx) => (idx === index ? value : item)));
                  }}
                  placeholder={`Side effect ${index + 1}`}
                  value={effect}
                />
                {sideEffects.length > 1 && (
                  <button
                    aria-label={`Remove side effect ${index + 1}`}
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    onClick={() => setSideEffects((current) => current.filter((_, idx) => idx !== index))}
                    type="button"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <StatusToggle checked={isActive} onChange={setIsActive} />
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
            <span>
              <span className="block text-xs font-semibold text-slate-700">Prescription required</span>
              <span className="mt-1 block text-[10px] text-slate-500">
                {prescriptionRequired ? "Prescription required to dispense" : "Can be dispensed without prescription"}
              </span>
            </span>
            <button
              aria-checked={prescriptionRequired}
              aria-label="Prescription required"
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${prescriptionRequired ? "bg-teal-600" : "bg-slate-300"}`}
              onClick={() => setPrescriptionRequired((current) => !current)}
              role="switch"
              type="button"
            >
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all ${prescriptionRequired ? "left-[22px]" : "left-0.5"}`} />
            </button>
          </div>
        </div>

        <div>
          <span className="text-xs font-semibold text-slate-700">
            Medicine images ({existingImages.length + newImages.length}/{MAX_IMAGES})
          </span>
          {(existingImages.length > 0 || newPreviews.length > 0) && (
            <div className="mt-2 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
              {existingImages.map((src, index) => (
                <div key={`${src}-${index}`} className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <img alt="" className="h-20 w-full object-cover" src={resolveMediaUrl(src)} />
                  <button
                    aria-label="Remove existing image"
                    className="absolute right-1.5 top-1.5 rounded-lg bg-white/90 p-1 text-slate-600 shadow-sm transition hover:text-rose-600"
                    onClick={() => setExistingImages((current) => current.filter((_, idx) => idx !== index))}
                    type="button"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {newPreviews.map(({ file, url }, index) => (
                <div key={`${file.name}-${file.lastModified}-${index}`} className="group relative overflow-hidden rounded-xl border border-teal-200 bg-white">
                  <img alt={file.name} className="h-20 w-full object-cover" src={url} />
                  <button
                    aria-label={`Remove ${file.name}`}
                    className="absolute right-1.5 top-1.5 rounded-lg bg-white/90 p-1 text-slate-600 shadow-sm transition hover:text-rose-600"
                    onClick={() => setNewImages((current) => current.filter((_, idx) => idx !== index))}
                    type="button"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          {existingImages.length + newImages.length < MAX_IMAGES && (
            <label className="mt-2.5 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-600 transition hover:border-teal-400 hover:bg-teal-50/40">
              <ImagePlus className="h-4 w-4 text-teal-700" />
              <span>Add more images (PNG, JPG, WEBP)</span>
              <input accept="image/png,image/jpeg,image/webp" className="sr-only" multiple onChange={addImages} type="file" />
            </label>
          )}
        </div>

        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700" role="alert">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            className="rounded-full border border-slate-200 px-5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            disabled={isSubmitting}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="rounded-full bg-[#007a73] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#006660] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? "Saving changes…" : "Save changes"}
          </button>
        </div>
      </form>
    </FormModal>
  );
}

export function MedicineDeleteModal({ medicine, isDeleting, error, onClose, onConfirm }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !isDeleting) onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isDeleting, onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[1100] flex h-screen w-screen items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isDeleting) onClose();
      }}
      role="presentation"
    >
      <section
        aria-labelledby="delete-medicine-title"
        aria-modal="true"
        className="w-full max-w-sm rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-2xl"
        role="dialog"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <Trash2 className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900" id="delete-medicine-title">
          Delete Medicine?
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Are you sure you want to delete <span className="font-semibold text-slate-800">{medicine.name}</span>? This action cannot be undone.
        </p>
        {error && (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">
            {error}
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            disabled={isDeleting}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="flex-1 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-rose-600/20 transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isDeleting}
            onClick={onConfirm}
            type="button"
          >
            {isDeleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
