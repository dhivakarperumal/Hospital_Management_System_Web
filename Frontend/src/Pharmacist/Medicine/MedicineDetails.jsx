import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  FileText,
  Package,
  Pencil,
  Pill,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { MedicineDeleteModal } from "./MedicineModals";
import {
  effectiveUnitPrice,
  formatUnitCount,
  pluralizeUnit,
} from "../Utils/medicineUnits";

const statusStyles = {
  Active: "bg-[#e0f7ee] text-[#0f7a4f]",
  "Low Stock": "bg-[#fff1dc] text-[#b45309]",
  Expired: "bg-[#ffe4e8] text-[#be123c]",
  Inactive: "bg-slate-100 text-slate-600",
};

const statusDots = {
  Active: "bg-[#16a36a]",
  "Low Stock": "bg-[#f59e0b]",
  Expired: "bg-[#e11d48]",
  Inactive: "bg-slate-400",
};

function computeDisplayStatus(medicine) {
  if (!medicine) return "Inactive";
  if (medicine.status === "inactive") return "Inactive";
  const today = new Date().toISOString().slice(0, 10);
  const expiryDate = medicine.expiryDate ? String(medicine.expiryDate).slice(0, 10) : "";
  if (expiryDate && expiryDate < today) return "Expired";
  if (Number(medicine.stockQuantity || 0) < 20) return "Low Stock";
  return "Active";
}

function formatDisplayDate(value) {
  if (!value) return "—";
  const key = String(value).slice(0, 10);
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

function DetailTile({ label, value, accentClass = "text-[#0f1f3d]" }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">{label}</p>
      <p className={`mt-1 break-words text-sm font-semibold ${accentClass}`}>{value || "—"}</p>
    </div>
  );
}

export default function MedicineDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [medicine, setMedicine] = useState(null);
  const [batches, setBatches] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError("");
    setSelectedImageIndex(0);
    Promise.all([
      api.get(`/medicines/${id}`),
      api.get(`/medicine-batches?medicineId=${encodeURIComponent(id)}`),
    ])
      .then(([medicineResponse, batchesResponse]) => {
        if (!cancelled) {
          setMedicine(medicineResponse.data.medicine || null);
          setBatches(batchesResponse.data.batches || []);
        }
      })
      .catch((requestError) => {
        if (!cancelled) {
          setLoadError(requestError.response?.data?.message || "Could not load medicine details.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleConfirmDelete = async () => {
    if (!medicine) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await api.delete(`/medicines/${medicine.id}`);
      navigate("/pharmacist/medicines/all", {
        replace: true,
        state: { notice: `Medicine ${medicine.name} deleted successfully.` },
      });
    } catch (requestError) {
      setDeleteError(requestError.response?.data?.message || "Could not delete the medicine.");
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="animate-in fade-in space-y-5">
        <Link
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#0b6e69] transition hover:text-[#006660]"
          to="/pharmacist/medicines/all"
        >
          <ArrowLeft className="h-4 w-4" /> Back to All Medicines
        </Link>
        <div className="rounded-[20px] border border-white/90 bg-white/95 p-14 text-center text-sm text-slate-500 ring-1 ring-teal-100/60">
          Loading medicine details…
        </div>
      </div>
    );
  }

  if (loadError || !medicine) {
    return (
      <div className="animate-in fade-in space-y-5">
        <Link
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#0b6e69] transition hover:text-[#006660]"
          to="/pharmacist/medicines/all"
        >
          <ArrowLeft className="h-4 w-4" /> Back to All Medicines
        </Link>
        <div className="rounded-[20px] border border-rose-200 bg-rose-50/80 p-8 text-center">
          <p className="text-sm font-semibold text-rose-700" role="alert">
            {loadError || "Medicine not found."}
          </p>
          <Link
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#007a73] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#006660]"
            to="/pharmacist/medicines/all"
          >
            Return to All Medicines
          </Link>
        </div>
      </div>
    );
  }

  const displayStatus = computeDisplayStatus(medicine);
  const images = Array.isArray(medicine.images) ? medicine.images : [];
  const sideEffects = Array.isArray(medicine.sideEffects) ? medicine.sideEffects.filter(Boolean) : [];
  const stock = Number(medicine.stockQuantity || 0);
  const activeImage = images[selectedImageIndex] || images[0] || "";

  return (
    <div className="animate-in fade-in space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200/90 bg-white/95 px-4 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-teal-300 hover:text-[#0b6e69]"
          to="/pharmacist/medicines/all"
        >
          <ArrowLeft className="h-4 w-4" /> Back to All Medicines
        </Link>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#ffe6ec] px-4 text-xs font-semibold text-[#be123c] transition hover:bg-[#ffd4de]"
            onClick={() => {
              setDeleteError("");
              setShowDeleteConfirm(true);
            }}
            type="button"
          >
            <Trash2 className="h-4 w-4" /> Delete
          </button>
          <Link
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#007a73] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,122,115,0.65)] transition hover:bg-[#006660]"
            to={`/pharmacist/medicines/edit/${medicine.id}`}
          >
            <Pencil className="h-4 w-4" /> Edit Medicine
          </Link>
        </div>
      </div>

      <section
        className="relative overflow-hidden rounded-[20px] border border-white/90 p-5 ring-1 ring-teal-100/60 backdrop-blur-md sm:p-6"
        style={{
          background: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.92) 60%, rgba(212,245,239,0.58) 100%)",
          boxShadow: "0 14px 32px -20px rgba(13, 148, 136, 0.24), 0 4px 14px -6px rgba(15, 23, 42, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -right-12 h-48 w-64 rounded-full bg-teal-100/40 blur-sm" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white bg-gradient-to-br from-[#e2faf5] to-[#c4f0e8] text-[#007a73] shadow-[0_10px_20px_-10px_rgba(0,122,115,0.45)] sm:h-28 sm:w-28">
            {activeImage ? (
              <img alt={medicine.name} className="h-full w-full object-cover" src={resolveMediaUrl(activeImage)} />
            ) : (
              <Pill className="h-11 w-11" strokeWidth={1.8} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${statusStyles[displayStatus]}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${statusDots[displayStatus]}`} />
                {displayStatus}
              </span>
              {medicine.category && (
                <span className="rounded-full bg-[#dff5f0] px-3 py-1 text-[11px] font-semibold text-[#0f766e]">
                  {medicine.category}
                </span>
              )}
              {medicine.medicineType && (
                <span className="rounded-full bg-[#e4efff] px-3 py-1 text-[11px] font-semibold text-[#1d4ed8]">
                  {medicine.medicineType}
                </span>
              )}
              {medicine.prescriptionRequired && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-3 py-1 text-[11px] font-semibold text-violet-700">
                  <ShieldCheck className="h-3.5 w-3.5" /> Prescription Required
                </span>
              )}
            </div>
            <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-[#0f1f3d] sm:text-3xl">
              {medicine.name}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {medicine.genericName || "Generic name not specified"}
              {medicine.brandName ? ` · Brand: ${medicine.brandName}` : ""}
            </p>
            <p className="mt-1.5 font-mono text-[11px] text-slate-400">{medicine.code}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:shrink-0">
            <div className="rounded-2xl border border-white/90 bg-white/80 px-4 py-3 text-center shadow-xs">
              <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                Stock ({pluralizeUnit(medicine.unitLabel || "unit", stock)})
              </p>
              <p className={`mt-1 text-2xl font-extrabold ${stock < 20 ? "text-[#d97706]" : "text-[#0f1f3d]"}`}>{stock}</p>
            </div>
            <div className="rounded-2xl border border-white/90 bg-white/80 px-4 py-3 text-center shadow-xs">
              <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                Price / {medicine.unitLabel || "unit"}
              </p>
              <p className="mt-1 text-2xl font-extrabold text-[#007a73]">
                {formatMoney(effectiveUnitPrice(medicine))}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-[20px] border border-white/90 bg-white/95 p-5 ring-1 ring-teal-100/60 shadow-[0_12px_28px_-20px_rgba(15,23,42,0.16)] sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e2faf5] text-[#007a73]">
              <Package className="h-4.5 w-4.5" />
            </span>
            <h3 className="text-sm font-bold text-[#0f1f3d]">Catalogue & Inventory Details</h3>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <DetailTile label="Medicine Code" value={medicine.code} />
            <DetailTile
              label="Unit / Size"
              value={medicine.unitMeasure ? `${medicine.unitMeasure} / ${medicine.unitLabel || "unit"}` : (medicine.unitLabel || "unit")}
            />
            <DetailTile label="Available Stock" value={formatUnitCount(stock, medicine.unitLabel || "unit")} />
            <DetailTile label="Category" value={medicine.category} />
            <DetailTile label="Medicine Type" value={medicine.medicineType} />
            <DetailTile label="Brand Name" value={medicine.brandName} />
            <DetailTile label="Supplier Name" value={medicine.supplierName} />
            <DetailTile label="Hospital ID" value={medicine.hospitalId} />
            <DetailTile label="Hospital Name" value={medicine.hospitalName} />
          </div>
        </section>

        <section className="rounded-[20px] border border-white/90 bg-white/95 p-5 ring-1 ring-teal-100/60 shadow-[0_12px_28px_-20px_rgba(15,23,42,0.16)] sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e0f7ee] text-[#007a73]">
              <Package className="h-4.5 w-4.5" />
            </span>
            <h3 className="text-sm font-bold text-[#0f1f3d]">Batch / Lot Details</h3>
          </div>
          {batches.length ? (
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="bg-[#082B59] text-white">
                  <tr>
                    {["Batch / Lot", "Expiry Date", "Remaining", "Received", "Supplier", "Status"].map((label) => (
                      <th key={label} className="px-3 py-2.5 text-[10px] uppercase">{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {batches.map((batch) => (
                    <tr key={batch.id} className="border-b border-slate-100">
                      <td className="px-3 py-3 font-mono font-semibold text-[#00877F]">{batch.batch_number}</td>
                      <td className="px-3 py-3">{formatDisplayDate(batch.expiry_date)}</td>
                      <td className="px-3 py-3 font-semibold">{formatUnitCount(batch.remaining_quantity || 0, medicine.unitLabel || "unit")}</td>
                      <td className="px-3 py-3">{formatUnitCount(batch.received_quantity || 0, medicine.unitLabel || "unit")}</td>
                      <td className="px-3 py-3">{batch.supplier_name || "—"}</td>
                      <td className="px-3 py-3">{batch.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
              No batch records. Receive stock through Inventory Management.
            </p>
          )}
        </section>

        <section className="rounded-[20px] border border-white/90 bg-white/95 p-5 ring-1 ring-teal-100/60 shadow-[0_12px_28px_-20px_rgba(15,23,42,0.16)] sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e4efff] text-[#1d4ed8]">
              <CalendarDays className="h-4.5 w-4.5" />
            </span>
            <h3 className="text-sm font-bold text-[#0f1f3d]">Pricing & Dates</h3>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <DetailTile label={`Unit Price (per ${medicine.unitLabel || "unit"})`} value={formatMoney(medicine.unitPrice ?? medicine.packPrice)} />
            <DetailTile label={`MRP (per ${medicine.unitLabel || "unit"})`} value={formatMoney(medicine.mrp)} />
            <DetailTile
              label="Offer Percentage"
              value={medicine.offerPercentage != null && medicine.offerPercentage !== "" ? `${Number(medicine.offerPercentage)}%` : "—"}
            />
            <DetailTile
              accentClass="text-[#007a73]"
              label={`Selling Price (per ${medicine.unitLabel || "unit"})`}
              value={formatMoney(medicine.sellingPrice)}
            />
            <DetailTile label="Manufacturing Date" value={formatDisplayDate(medicine.manufacturingDate)} />
            <DetailTile label="Purchase Date" value={formatDisplayDate(medicine.purchaseDate)} />
            <DetailTile
              accentClass={displayStatus === "Expired" ? "text-[#be123c]" : "text-[#0f1f3d]"}
              label="Expiry Date"
              value={formatDisplayDate(medicine.expiryDate)}
            />
            <DetailTile label="Prescription Required" value={medicine.prescriptionRequired ? "Yes" : "No"} />
          </div>
        </section>
      </div>

      <section className="rounded-[20px] border border-white/90 bg-white/95 p-5 ring-1 ring-teal-100/60 shadow-[0_12px_28px_-20px_rgba(15,23,42,0.16)] sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fff3e2] text-[#b45309]">
            <FileText className="h-4.5 w-4.5" />
          </span>
          <h3 className="text-sm font-bold text-[#0f1f3d]">Description, Usage & Precautions</h3>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <DetailTile label="Description" value={medicine.description || "No description provided."} />
          <DetailTile label="Dosage Instruction" value={medicine.dosageInstruction || "No dosage instruction provided."} />
        </div>
        <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">Side Effects</p>
          {sideEffects.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {sideEffects.map((effect, index) => (
                <span
                  key={`${effect}-${index}`}
                  className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200/80"
                >
                  {effect}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-xs font-medium text-slate-500">No side effects listed.</p>
          )}
        </div>
      </section>

      {images.length > 0 && (
        <section className="rounded-[20px] border border-white/90 bg-white/95 p-5 ring-1 ring-teal-100/60 shadow-[0_12px_28px_-20px_rgba(15,23,42,0.16)] sm:p-6">
          <h3 className="mb-4 text-sm font-bold text-[#0f1f3d]">Medicine Images ({images.length})</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            {images.map((src, index) => {
              const isSelected = index === selectedImageIndex;
              return (
                <button
                  key={`${src}-${index}`}
                  className={`overflow-hidden rounded-xl border-2 bg-white transition ${
                    isSelected ? "border-[#007a73] shadow-md" : "border-slate-200 hover:border-teal-300"
                  }`}
                  onClick={() => setSelectedImageIndex(index)}
                  type="button"
                >
                  <img alt={`${medicine.name} ${index + 1}`} className="h-28 w-full object-cover" src={resolveMediaUrl(src)} />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {showDeleteConfirm && (
        <MedicineDeleteModal
          error={deleteError}
          isDeleting={isDeleting}
          medicine={medicine}
          onClose={() => {
            if (!isDeleting) {
              setShowDeleteConfirm(false);
              setDeleteError("");
            }
          }}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
