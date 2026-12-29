import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Boxes,
  CalendarDays,
  ChevronDown,
  ImagePlus,
  Pill,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { FormField, StatusToggle } from "../FormControls";
import {
  UNIT_OPTIONS,
  pluralizeUnit,
  suggestMeasurePlaceholder,
  suggestUnitLabel,
} from "../Utils/medicineUnits";

const MAX_IMAGES = 10;

const glassSectionStyle = {
  background: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.92) 60%, rgba(220,245,240,0.48) 100%)",
  boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.16), 0 6px 18px -12px rgba(0, 135, 127, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
};

const glassBlueSectionStyle = {
  background: "linear-gradient(135deg, rgba(232,241,252,0.42) 0%, rgba(255,255,255,0.97) 52%, rgba(218,246,241,0.46) 100%)",
  boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -12px rgba(0, 135, 127, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
};

const initialForm = {
  name: "",
  genericName: "",
  hospitalId: "",
  hospitalName: "",
  brandName: "",
  category: "",
  medicineType: "",
  unitLabel: "unit",
  unitMeasure: "",
  unitPrice: "",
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

function formatDateInput(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

function toTextValue(value) {
  return value === null || value === undefined ? "" : String(value);
}

function mapMedicineToForm(medicine) {
  return {
    name: toTextValue(medicine.name),
    genericName: toTextValue(medicine.genericName),
    hospitalId: toTextValue(medicine.hospitalId),
    hospitalName: toTextValue(medicine.hospitalName),
    brandName: toTextValue(medicine.brandName),
    category: toTextValue(medicine.category),
    medicineType: toTextValue(medicine.medicineType),
    unitLabel: toTextValue(medicine.unitLabel) || suggestUnitLabel(medicine.medicineType),
    unitMeasure: toTextValue(medicine.unitMeasure),
    unitPrice: toTextValue(medicine.unitPrice),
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

function SectionHeader({ icon: Icon, title, description, badge, tone = "teal" }) {
  const iconClass = tone === "blue"
    ? "from-[#e6f0ff] to-[#c4dcff] text-[#082B59]"
    : "from-[#dcf6f2] to-[#bcece5] text-[#00877F]";
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/60 pb-4">
      <div className="flex items-center gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br shadow-[0_6px_12px_-6px_rgba(8,43,89,0.28)] ${iconClass}`}>
          <Icon className="h-5 w-5" strokeWidth={2} />
        </span>
        <div>
          <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{description}</p>
        </div>
      </div>
      {badge && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00877F]/25 bg-white/90 px-3 py-1 text-[11px] font-semibold text-[#00877F]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#00A99D]" />
          {badge}
        </span>
      )}
    </div>
  );
}

function ImageGalleryUpload({ existingImages = [], onRemoveExisting, images, onChange }) {
  const previews = useMemo(
    () => images.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [images],
  );

  useEffect(() => () => {
    previews.forEach(({ url }) => URL.revokeObjectURL(url));
  }, [previews]);

  const totalCount = existingImages.length + images.length;

  const addImages = (event) => {
    const selectedFiles = Array.from(event.target.files || []);
    const remaining = Math.max(0, MAX_IMAGES - existingImages.length - images.length);
    if (remaining > 0) {
      onChange((current) => [...current, ...selectedFiles.slice(0, remaining)]);
    }
    event.target.value = "";
  };

  return (
    <div>
      <span className="text-xs font-semibold text-[#082B59]">Medicine images ({totalCount}/{MAX_IMAGES})</span>
      {totalCount < MAX_IMAGES && (
        <label className="mt-2 flex min-h-28 cursor-pointer items-center gap-4 rounded-2xl border border-dashed border-[#00877F]/35 bg-white/75 px-4 py-4 backdrop-blur-sm transition hover:border-[#00877F] hover:bg-[#eefaf7]/80">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#e2faf5] to-[#c7f0e9] text-[#00877F] shadow-sm">
            <ImagePlus className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-[#082B59]">Upload medicine images</span>
            <span className="mt-1 block text-[10px] font-normal text-slate-500">
              Select up to {MAX_IMAGES} PNG, JPG or WEBP images. They will be saved with this medicine.
            </span>
          </span>
          <span className="rounded-full border border-[#00877F]/30 bg-white px-4 py-2 text-[11px] font-semibold text-[#00877F] shadow-xs">
            Browse files
          </span>
          <input accept="image/png,image/jpeg,image/webp" className="sr-only" multiple onChange={addImages} type="file" />
        </label>
      )}
      {(existingImages.length > 0 || previews.length > 0) && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {existingImages.map((src, index) => (
            <div key={`${src}-${index}`} className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
              <img alt={`Saved medicine image ${index + 1}`} className="h-28 w-full object-cover" src={resolveMediaUrl(src)} />
              <p className="truncate px-3 py-2 text-[10px] font-semibold text-[#082B59]">Saved image {index + 1}</p>
              <button
                aria-label={`Remove saved image ${index + 1}`}
                className="absolute right-2 top-2 cursor-pointer rounded-full bg-white/95 p-1.5 text-[#082B59] shadow-sm transition hover:bg-[#082B59] hover:text-white"
                onClick={() => onRemoveExisting(index)}
                type="button"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {previews.map(({ file, url }, index) => (
            <div key={`${file.name}-${file.lastModified}-${index}`} className="group relative overflow-hidden rounded-2xl border border-[#00877F]/30 bg-white shadow-xs">
              <img alt={file.name} className="h-28 w-full object-cover" src={url} />
              <p className="truncate px-3 py-2 text-[10px] font-semibold text-[#00877F]">{file.name}</p>
              <button
                aria-label={`Remove ${file.name}`}
                className="absolute right-2 top-2 cursor-pointer rounded-full bg-white/95 p-1.5 text-[#00877F] shadow-sm transition hover:bg-[#00877F] hover:text-white"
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
  const uniqueOptions = useMemo(() => {
    const list = Array.from(new Set(options.filter(Boolean)));
    if (value && !list.includes(value)) list.unshift(value);
    return list;
  }, [options, value]);

  return (
    <label className="block text-xs font-semibold text-[#082B59]">
      {label}{required && <span className="ml-1 text-rose-500">*</span>}
      <span className="relative mt-2 block">
        <select
          className="h-11 w-full cursor-pointer appearance-none rounded-xl border border-slate-200/90 bg-white/95 pl-3.5 pr-9 text-sm font-normal text-slate-800 shadow-[0_2px_6px_-4px_rgba(8,43,89,0.08)] outline-none transition hover:border-[#00877F]/50 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
          name={name}
          onChange={onChange}
          required={required}
          value={value}
        >
          <option value="">Select {label.toLowerCase()}</option>
          {uniqueOptions.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#00877F]" strokeWidth={2} />
      </span>
    </label>
  );
}

export default function AddMedicine() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [loadedMedicine, setLoadedMedicine] = useState(null);
  const [medicineCode, setMedicineCode] = useState("");
  const [sideEffects, setSideEffects] = useState([""]);
  const [existingImages, setExistingImages] = useState([]);
  const [images, setImages] = useState([]);
  const [isActive, setIsActive] = useState(true);
  const [prescriptionRequired, setPrescriptionRequired] = useState(false);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [isLoadingMedicine, setIsLoadingMedicine] = useState(isEditMode);
  const [categories, setCategories] = useState([]);
  const [medicineTypes, setMedicineTypes] = useState([]);
  const [unitLabelManuallySet, setUnitLabelManuallySet] = useState(false);
  const [showPackHelper, setShowPackHelper] = useState(false);
  const [helperPackCount, setHelperPackCount] = useState("");
  const [helperUnitsPerPack, setHelperUnitsPerPack] = useState("");

  const applyMedicine = (medicine) => {
    setLoadedMedicine(medicine);
    setMedicineCode(medicine.code || "");
    setForm(mapMedicineToForm(medicine));
    const loadedSideEffects = Array.isArray(medicine.sideEffects)
      ? medicine.sideEffects.filter(Boolean)
      : [];
    setSideEffects(loadedSideEffects.length ? loadedSideEffects : [""]);
    setExistingImages(Array.isArray(medicine.images) ? medicine.images : []);
    setImages([]);
    setIsActive(medicine.status !== "inactive");
    setPrescriptionRequired(Boolean(medicine.prescriptionRequired));
    setUnitLabelManuallySet(Boolean(medicine.unitLabel));
  };

  useEffect(() => {
    let cancelled = false;
    setError("");
    setSaved("");
    setIsLoadingOptions(true);
    setIsLoadingMedicine(Boolean(id));

    const requests = [api.get("/medicine-categories"), api.get("/medicine-types")];
    if (id) requests.push(api.get(`/medicines/${id}`));

    Promise.all(requests)
      .then(([categoryResponse, typeResponse, medicineResponse]) => {
        if (cancelled) return;
        setCategories((categoryResponse.data.categories || [])
          .filter((category) => category.status === "active")
          .map((category) => category.name));
        setMedicineTypes((typeResponse.data.medicineTypes || [])
          .filter((type) => type.status === "active")
          .map((type) => type.name));

        if (id && medicineResponse?.data?.medicine) {
          applyMedicine(medicineResponse.data.medicine);
        } else if (!id) {
          setLoadedMedicine(null);
          setMedicineCode("");
          setForm(initialForm);
          setSideEffects([""]);
          setExistingImages([]);
          setImages([]);
          setIsActive(true);
          setPrescriptionRequired(false);
        }
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(
            requestError.response?.data?.message
              || (id ? "Could not load the medicine details." : "Could not load medicine categories and types."),
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingOptions(false);
          setIsLoadingMedicine(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const updateForm = (event) => {
    const { name, value } = event.target;
    if (name === "unitLabel") setUnitLabelManuallySet(true);
    setForm((current) => {
      const next = { ...current, [name]: value };
      if (name === "medicineType" && !unitLabelManuallySet) {
        next.unitLabel = suggestUnitLabel(value);
      }
      if (name === "mrp" || name === "offerPercentage") {
        const mrpVal = Number(name === "mrp" ? value : next.mrp);
        const offerVal = Number(name === "offerPercentage" ? value : next.offerPercentage);
        if (next.mrp !== "" && Number.isFinite(mrpVal) && mrpVal >= 0) {
          const safeOffer = Number.isFinite(offerVal) && offerVal > 0 ? Math.min(100, offerVal) : 0;
          next.sellingPrice = (mrpVal * (1 - safeOffer / 100)).toFixed(2);
        }
      }
      return next;
    });
    setSaved("");
    setError("");
  };

  const applyPackHelper = () => {
    const packs = Number(helperPackCount);
    const perPack = Number(helperUnitsPerPack);
    if (!Number.isInteger(packs) || packs < 1 || !Number.isInteger(perPack) || perPack < 1) {
      setError("Enter valid whole numbers for packs/boxes and units per pack.");
      return;
    }
    setForm((current) => ({ ...current, stockQuantity: String(packs * perPack) }));
    setError("");
  };

  const resetForm = () => {
    if (isEditMode && loadedMedicine) {
      applyMedicine(loadedMedicine);
    } else {
      setForm(initialForm);
      setSideEffects([""]);
      setExistingImages([]);
      setImages([]);
      setIsActive(true);
      setPrescriptionRequired(false);
      setUnitLabelManuallySet(false);
      setHelperPackCount("");
      setHelperUnitsPerPack("");
      setShowPackHelper(false);
    }
    setSaved("");
    setError("");
  };

  const activeUnit = String(form.unitLabel || "unit").trim() || "unit";
  const activeUnitPlural = pluralizeUnit(activeUnit, 2);
  const helperTotalUnits =
    Number(helperPackCount) > 0 && Number(helperUnitsPerPack) > 0
      ? Math.floor(Number(helperPackCount)) * Math.floor(Number(helperUnitsPerPack))
      : 0;

  const submitForm = async (event) => {
    event.preventDefault();
    setSaved("");
    setError("");

    if (!form.manufacturingDate || !form.expiryDate || !form.purchaseDate) {
      setError("Manufacturing date, expiry date, and purchase date are required for all medicine types.");
      return;
    }
    if (form.expiryDate <= form.manufacturingDate) {
      setError("Expiry date must be after the manufacturing date.");
      return;
    }

    setIsSubmitting(true);
    try {
      let uploadedImagePaths = [];
      if (images.length) {
        const imageData = new FormData();
        images.forEach((image) => imageData.append("images", image));
        const uploadResponse = await api.post("/medicines/upload-images", imageData);
        uploadedImagePaths = uploadResponse.data?.images;
        if (!Array.isArray(uploadedImagePaths) || uploadedImagePaths.length !== images.length) {
          throw new Error("The server did not return all uploaded medicine image paths.");
        }
      }

      const payload = {
        ...form,
        status: isActive ? "active" : "inactive",
        prescriptionRequired,
        sideEffects: sideEffects.map((effect) => effect.trim()).filter(Boolean),
        images: [...existingImages, ...uploadedImagePaths].slice(0, MAX_IMAGES),
      };

      if (isEditMode) {
        const { data } = await api.put(`/medicines/${id}`, payload);
        navigate("/pharmacist/medicines/all", {
          replace: true,
          state: { notice: `Medicine ${data.medicine.name} updated successfully.` },
        });
      } else {
        const { data } = await api.post("/medicines", payload);
        resetForm();
        navigate("/pharmacist/medicines/all", {
          replace: true,
          state: { notice: `Medicine ${data.medicine.code} saved successfully.` },
        });
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Could not save the medicine.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isEditMode && isLoadingMedicine) {
    return (
      <div className="animate-in fade-in space-y-4">
        <Link
          className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-[#082B59]/20 bg-white/95 px-4 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
          to="/pharmacist/medicines/all"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to All Medicines
        </Link>
        <div
          className="rounded-[20px] border border-white/90 p-14 text-center text-sm text-slate-500 ring-1 ring-[#00877F]/15 backdrop-blur-md"
          style={glassSectionStyle}
        >
          Loading medicine for editing…
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in space-y-5">
      <section
        className="relative overflow-hidden rounded-[22px] border border-white/25 px-5 py-5 text-white backdrop-blur-xl sm:px-7 sm:py-6"
        style={{
          background: "linear-gradient(125deg, #082B59 0%, #0A5273 52%, #00877F 100%)",
          boxShadow: "0 18px 40px -18px rgba(8, 43, 89, 0.45), 0 8px 22px -12px rgba(0, 135, 127, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.25)",
        }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 h-40 w-56 rounded-full bg-white/10 blur-xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 right-20 h-32 w-48 rounded-full bg-[#5FE3D4]/20 blur-xl" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-[#8FF3E7] backdrop-blur-md">
              <Pill className="h-6 w-6" strokeWidth={2} />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]">
                Medicine Catalogue
              </p>
              <h2 className="mt-0.5 text-xl font-extrabold tracking-tight sm:text-2xl">
                {isEditMode ? "Edit Medicine" : "Add Medicine"}
              </h2>
              <p className="mt-0.5 text-xs text-white/80">
                {isEditMode
                  ? "Update medicine details, pricing, stock count, dates, and dispensing instructions."
                  : "Enter medicine details, pricing, storage dates, and dispensing instructions."}
              </p>
            </div>
          </div>
          <Link
            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 self-start rounded-full border border-white/25 bg-white/12 px-4 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/22 sm:self-center"
            to="/pharmacist/medicines/all"
          >
            <ArrowLeft className="h-4 w-4" /> Back to All Medicines
          </Link>
        </div>
      </section>

      <form className="space-y-5" onSubmit={submitForm}>
        <section
          className="rounded-[20px] border border-white/90 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
          style={glassSectionStyle}
        >
          <SectionHeader
            badge={isEditMode ? "Editing record" : "Saved to database"}
            description="Basic identification and catalogue details."
            icon={Pill}
            title="Medicine Information"
          />
          <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            <FormField
              hint={isEditMode ? "Cannot be changed" : "Automatically generated"}
              label="Medicine code"
              name="code"
              readOnly
              value={isEditMode ? (medicineCode || "—") : "Assigned when saved"}
            />
            <FormField label="Medicine name" name="name" onChange={updateForm} placeholder="Enter medicine name" required value={form.name} />
            <FormField label="Generic name" name="genericName" onChange={updateForm} placeholder="Enter generic name" value={form.genericName} />
            <FormField label="Hospital ID" name="hospitalId" onChange={updateForm} placeholder="Enter hospital ID" value={form.hospitalId} />
            <FormField label="Hospital name" name="hospitalName" onChange={updateForm} placeholder="Enter hospital name" value={form.hospitalName} />
            <FormField label="Brand name" name="brandName" onChange={updateForm} placeholder="Enter brand name" value={form.brandName} />
            <SelectField label="Category" name="category" onChange={updateForm} options={categories} required value={form.category} />
            <SelectField label="Medicine type" name="medicineType" onChange={updateForm} options={medicineTypes} required value={form.medicineType} />
            <label className="block text-xs font-semibold text-[#082B59]">
              Unit type<span className="ml-1 text-rose-500">*</span>
              <input
                className="mt-2 h-11 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 shadow-[0_2px_6px_-4px_rgba(8,43,89,0.08)] outline-none transition placeholder:text-slate-400 hover:border-[#00877F]/50 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                list="medicine-unit-options"
                maxLength={40}
                name="unitLabel"
                onChange={updateForm}
                placeholder="tablet, bottle, tube, piece…"
                required
                value={form.unitLabel}
              />
              <datalist id="medicine-unit-options">
                {UNIT_OPTIONS.map((unit) => (
                  <option key={unit} value={unit} />
                ))}
              </datalist>
              <span className="mt-1 block text-[10px] font-normal text-slate-500">
                Auto-suggested from medicine type (e.g. tablet, bottle, tube, piece, vial).
              </span>
            </label>
            <FormField
              hint="Optional strength, volume, or weight per single unit."
              label={`Size / strength per ${activeUnit}`}
              maxLength={64}
              name="unitMeasure"
              onChange={updateForm}
              placeholder={suggestMeasurePlaceholder(form.medicineType, activeUnit)}
              value={form.unitMeasure}
            />
            <FormField label="Supplier name" name="supplierName" onChange={updateForm} placeholder="Enter supplier name" value={form.supplierName} />
          </div>
          <label className="mt-5 block text-xs font-semibold text-[#082B59]">
            Description
            <textarea
              className="mt-2 min-h-24 w-full resize-y rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-3 text-sm font-normal text-slate-800 shadow-[0_2px_6px_-4px_rgba(8,43,89,0.08)] outline-none transition placeholder:text-slate-400 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
              name="description"
              onChange={updateForm}
              placeholder="Enter medicine description..."
              value={form.description}
            />
          </label>
          {isLoadingOptions && <p className="mt-3 text-xs text-slate-500">Loading active medicine categories and types…</p>}
          {!isLoadingOptions && (!categories.length || !medicineTypes.length) && (
            <p className="mt-3 rounded-xl border border-[#087EBD]/20 bg-[#e9f5fc] px-3.5 py-2 text-xs font-medium text-[#082B59]" role="status">
              Add an active category and medicine type before saving a medicine.
            </p>
          )}
        </section>

        <section
          className="rounded-[20px] border border-white/90 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
          style={glassBlueSectionStyle}
        >
          <SectionHeader
            badge={`Per ${activeUnit} pricing`}
            description={`Enter prices for one single ${activeUnit}. Selling price auto-calculates when MRP and Offer % are filled.`}
            icon={CalendarDays}
            title="Pricing & Dates"
            tone="blue"
          />
          <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            <FormField label={`Purchase / unit price (₹ / ${activeUnit})`} min="0" name="unitPrice" onChange={updateForm} placeholder="0.00" step="0.01" type="number" value={form.unitPrice} />
            <FormField label={`MRP (₹ / ${activeUnit})`} min="0" name="mrp" onChange={updateForm} placeholder="0.00" step="0.01" type="number" value={form.mrp} />
            <FormField label="Offer percentage (%)" max="100" min="0" name="offerPercentage" onChange={updateForm} placeholder="0" step="0.01" type="number" value={form.offerPercentage} />
            <FormField label={`Selling price (₹ / ${activeUnit})`} min="0" name="sellingPrice" onChange={updateForm} placeholder="0.00" step="0.01" type="number" value={form.sellingPrice} />
            <FormField label="Manufacturing date" name="manufacturingDate" onChange={updateForm} required type="date" value={form.manufacturingDate} />
            <FormField label="Expiry date" name="expiryDate" onChange={updateForm} required type="date" value={form.expiryDate} />
            <FormField label="Purchase date" name="purchaseDate" onChange={updateForm} required type="date" value={form.purchaseDate} />
          </div>
        </section>

        <section
          className="rounded-[20px] border border-white/90 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
          style={glassSectionStyle}
        >
          <SectionHeader
            badge={`Counted in ${activeUnitPlural}`}
            description={`Inventory is tracked directly in sellable ${activeUnitPlural} (works for tablets, bottles, tubes, drops, feeding bottles, etc.).`}
            icon={Boxes}
            title="Stock Details"
          />
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="w-full max-w-sm">
              <FormField
                label={`Opening stock (${activeUnitPlural})`}
                min="0"
                name="stockQuantity"
                onChange={updateForm}
                placeholder={`Enter number of ${activeUnitPlural}`}
                step="1"
                type="number"
                value={form.stockQuantity}
              />
            </div>

            <div className="w-full max-w-xl rounded-2xl border border-[#087EBD]/20 bg-[#f2f8fd]/80 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#082B59]">
                    Adding stock by packs / boxes? <span className="font-normal text-slate-500">(optional)</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Multiply packs × {activeUnitPlural} per pack to fill Opening stock automatically.
                  </p>
                </div>
                <button
                  className="inline-flex h-8 cursor-pointer items-center rounded-full border border-[#087EBD]/30 bg-white px-3 text-[11px] font-bold text-[#087EBD] transition hover:bg-[#087EBD] hover:text-white"
                  onClick={() => setShowPackHelper((open) => !open)}
                  type="button"
                >
                  {showPackHelper ? "Hide calculator" : "Open calculator"}
                </button>
              </div>

              {showPackHelper && (
                <div className="mt-3.5 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <label className="block text-[11px] font-semibold text-[#082B59]">
                    Number of packs / boxes
                    <input
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#00877F]"
                      min="1"
                      onChange={(event) => setHelperPackCount(event.target.value)}
                      placeholder="e.g. 5"
                      step="1"
                      type="number"
                      value={helperPackCount}
                    />
                  </label>
                  <label className="block text-[11px] font-semibold text-[#082B59]">
                    {activeUnitPlural} per pack / box
                    <input
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#00877F]"
                      min="1"
                      onChange={(event) => setHelperUnitsPerPack(event.target.value)}
                      placeholder="e.g. 10"
                      step="1"
                      type="number"
                      value={helperUnitsPerPack}
                    />
                  </label>
                  <button
                    className="h-10 cursor-pointer whitespace-nowrap rounded-xl bg-gradient-to-r from-[#00877F] to-[#00A99D] px-4 text-xs font-bold text-white shadow-sm transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={!helperTotalUnits}
                    onClick={applyPackHelper}
                    type="button"
                  >
                    {helperTotalUnits ? `Use ${helperTotalUnits} ${pluralizeUnit(activeUnit, helperTotalUnits)}` : "Apply"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        <section
          className="rounded-[20px] border border-white/90 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
          style={glassBlueSectionStyle}
        >
          <SectionHeader
            description="Add dosage guidance, known side effects, status, and prescription requirements."
            icon={ShieldCheck}
            title="Usage & Precautions"
            tone="blue"
          />
          <label className="block text-xs font-semibold text-[#082B59]">
            Dosage instruction
            <textarea
              className="mt-2 min-h-20 w-full resize-y rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-3 text-sm font-normal text-slate-800 shadow-[0_2px_6px_-4px_rgba(8,43,89,0.08)] outline-none transition placeholder:text-slate-400 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
              name="dosageInstruction"
              onChange={updateForm}
              placeholder="Enter dosage instructions..."
              value={form.dosageInstruction}
            />
          </label>
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#082B59]">Side effects</span>
              <button
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#00877F]/30 bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#00877F] transition hover:bg-[#e5f6f3]"
                onClick={() => setSideEffects((current) => [...current, ""])}
                type="button"
              >
                <Plus className="h-3.5 w-3.5" /> Add side effect
              </button>
            </div>
            <div className="space-y-2">
              {sideEffects.map((effect, index) => (
                <div className="flex items-center gap-2" key={index}>
                  <input
                    className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm text-slate-800 shadow-[0_2px_6px_-4px_rgba(8,43,89,0.08)] outline-none transition placeholder:text-slate-400 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                    onChange={(event) => {
                      const { value } = event.target;
                      setSideEffects((current) => current.map((item, itemIndex) => (itemIndex === index ? value : item)));
                      setSaved("");
                    }}
                    placeholder={`Side effect ${index + 1}`}
                    value={effect}
                  />
                  {sideEffects.length > 1 && (
                    <button
                      aria-label={`Remove side effect ${index + 1}`}
                      className="cursor-pointer rounded-xl bg-[#eaf1fa] p-2.5 text-[#082B59] transition hover:bg-[#082B59] hover:text-white"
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
            <div className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-white/95 px-4 py-3 shadow-[0_2px_6px_-4px_rgba(8,43,89,0.08)]">
              <span>
                <span className="block text-xs font-semibold text-[#082B59]">Prescription required</span>
                <span className="mt-1 block text-[10px] text-slate-500">
                  {prescriptionRequired ? "Prescription required to dispense" : "Can be dispensed without prescription"}
                </span>
              </span>
              <button
                aria-checked={prescriptionRequired}
                aria-label="Prescription required"
                className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition ${prescriptionRequired ? "bg-[#00877F]" : "bg-slate-300"}`}
                onClick={() => { setPrescriptionRequired((current) => !current); setSaved(""); }}
                role="switch"
                type="button"
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all ${prescriptionRequired ? "left-[22px]" : "left-0.5"}`} />
              </button>
            </div>
          </div>
        </section>

        <section
          className="rounded-[20px] border border-white/90 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
          style={glassSectionStyle}
        >
          <SectionHeader
            description="Upload one or more images for this medicine."
            icon={ImagePlus}
            title="Medicine Images"
          />
          <ImageGalleryUpload
            existingImages={existingImages}
            images={images}
            onChange={(update) => { setImages(update); setError(""); }}
            onRemoveExisting={(removeIndex) => {
              setExistingImages((current) => current.filter((_, idx) => idx !== removeIndex));
              setError("");
            }}
          />
        </section>

        <section
          className="rounded-[20px] border border-white/90 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:px-6 sm:py-4"
          style={glassBlueSectionStyle}
        >
          {error && (
            <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700" role="alert">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p aria-live="polite" className="text-xs font-medium text-[#00877F]">
              {saved || (isSubmitting ? (isEditMode ? "Updating medicine…" : "Saving medicine…") : "Fields marked with * are required.")}
            </p>
            <div className="flex gap-2.5">
              <button
                className="flex-1 cursor-pointer rounded-full border border-[#082B59]/25 bg-white px-5 py-2.5 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
                disabled={isSubmitting || isLoadingOptions || (isEditMode && !loadedMedicine)}
                onClick={resetForm}
                type="button"
              >
                Reset
              </button>
              <button
                className="flex-1 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 py-2.5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.65)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
                disabled={isSubmitting || isLoadingOptions || (isEditMode && !loadedMedicine)}
                type="submit"
              >
                {isSubmitting ? (isEditMode ? "Updating…" : "Saving…") : (isEditMode ? "Update medicine" : "Save medicine")}
              </button>
            </div>
          </div>
        </section>
      </form>
    </div>
  );
}
