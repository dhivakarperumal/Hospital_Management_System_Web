import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpDown,
  Box,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Download,
  Eye,
  FileDown,
  LayoutGrid,
  Pencil,
  Pill,
  PillBottle,
  Plus,
  Search,
  Table2,
  Tag,
  Trash2,
  TrendingUp,
  TriangleAlert,
  Upload,
  X,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { MedicineDeleteModal } from "./MedicineModals";
import { exportMedicinesPdf } from "../Utils/medicinePdfExport";
import {
  effectiveUnitPrice,
  formatUnitCount,
  formatUnitLabelSummary,
} from "../Utils/medicineUnits";

const statusStyles = {
  Active: "bg-[#e0f7ee] text-[#0f7a4f]",
  "Low Stock": "bg-[#fff1dc] text-[#b45309]",
  Expired: "bg-[#ffe4e8] text-[#be123c]",
  Inactive: "bg-slate-100 text-slate-600",
};

function StatusBadge({ status }) {
  const dotColor = status === "Active" ? "bg-[#16a36a]" : status === "Low Stock" ? "bg-[#f59e0b]" : status === "Expired" ? "bg-[#e11d48]" : "bg-slate-400";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold ${statusStyles[status]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />{status}
    </span>
  );
}

function MedicineThumbnail({ medicine }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/80 bg-gradient-to-br from-[#e2faf5] to-[#c7f0e9] text-[#007a73] shadow-[0_4px_10px_-6px_rgba(0,122,115,0.35)]">
      {medicine.images[0]
        ? <img alt="" className="h-full w-full object-cover" src={resolveMediaUrl(medicine.images[0])} />
        : <Pill className="h-5 w-5" strokeWidth={2} />}
    </span>
  );
}

function Metric({ label, value, trend, icon: Icon, tone, direction = "up" }) {
  const tones = {
    teal: {
      cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(204,244,237,0.52) 100%)",
      cardShadow: "0 14px 32px -18px rgba(0, 135, 127, 0.28), 0 4px 14px -6px rgba(8, 43, 89, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
      ring: "ring-[#00A99D]/20",
      iconWrap: "bg-gradient-to-br from-[#e2faf5] to-[#b8ece3] text-[#00877F] shadow-[0_8px_16px_-8px_rgba(0,135,127,0.45),inset_0_1px_0_rgba(255,255,255,0.95)]",
      footer: "text-[#00877F]",
      waveOuter: "rgba(153, 230, 219, 0.42)",
      waveInner: "rgba(193, 240, 232, 0.58)",
    },
    blue: {
      cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(212,231,255,0.56) 100%)",
      cardShadow: "0 14px 32px -18px rgba(8, 43, 89, 0.26), 0 4px 14px -6px rgba(8, 43, 89, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
      ring: "ring-[#082B59]/15",
      iconWrap: "bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59] shadow-[0_8px_16px_-8px_rgba(8,43,89,0.4),inset_0_1px_0_rgba(255,255,255,0.95)]",
      footer: "text-[#082B59]",
      waveOuter: "rgba(166, 203, 255, 0.42)",
      waveInner: "rgba(202, 224, 255, 0.58)",
    },
    cyan: {
      cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(209,240,247,0.56) 100%)",
      cardShadow: "0 14px 32px -18px rgba(8, 126, 189, 0.24), 0 4px 14px -6px rgba(8, 43, 89, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
      ring: "ring-[#087EBD]/20",
      iconWrap: "bg-gradient-to-br from-[#e3f5fc] to-[#bce4f5] text-[#087EBD] shadow-[0_8px_16px_-8px_rgba(8,126,189,0.4),inset_0_1px_0_rgba(255,255,255,0.95)]",
      footer: "text-[#087EBD]",
      waveOuter: "rgba(165, 218, 240, 0.44)",
      waveInner: "rgba(200, 234, 247, 0.58)",
    },
    navyTeal: {
      cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(214,234,244,0.56) 100%)",
      cardShadow: "0 14px 32px -18px rgba(8, 43, 89, 0.24), 0 4px 14px -6px rgba(0, 135, 127, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
      ring: "ring-[#082B59]/15",
      iconWrap: "bg-gradient-to-br from-[#e0f2f2] to-[#c5dfef] text-[#082B59] shadow-[0_8px_16px_-8px_rgba(8,43,89,0.38),inset_0_1px_0_rgba(255,255,255,0.95)]",
      footer: "text-[#00877F]",
      waveOuter: "rgba(154, 206, 224, 0.42)",
      waveInner: "rgba(192, 227, 236, 0.58)",
    },
  };
  const style = tones[tone] || tones.teal;
  const TrendIcon = direction === "down" ? ArrowDownRight : TrendingUp;

  return (
    <div
      className={`group relative overflow-hidden rounded-[20px] border border-white/90 ring-1 ${style.ring} backdrop-blur-md transition duration-200 hover:-translate-y-0.5`}
      style={{ background: style.cardBg, boxShadow: style.cardShadow }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,rgba(255,255,255,0.85)_0%,rgba(255,255,255,0.18)_42%,rgba(255,255,255,0)_70%)]"
      />
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 h-full w-full"
        preserveAspectRatio="none"
        viewBox="0 0 320 156"
      >
        <path
          d="M198 156 C206 106, 252 68, 320 62 L320 156 Z"
          fill={style.waveOuter}
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="1.2"
        />
        <path
          d="M226 156 C236 112, 272 84, 320 80 L320 156 Z"
          fill={style.waveInner}
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="1"
        />
        <path
          d="M192 156 C220 112, 266 96, 320 100 L320 156 Z"
          fill="rgba(255,255,255,0.22)"
        />
      </svg>

      <div className="relative px-5 pb-3.5 pt-5">
        <div className="flex items-center gap-4">
          <span
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] border border-white/90 ${style.iconWrap}`}
          >
            <Icon className="h-7 w-7" strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold leading-tight text-slate-600">{label}</p>
            <p className="mt-1.5 text-3xl font-extrabold leading-none tracking-tight text-[#082B59]">{value}</p>
          </div>
        </div>

        <div className="mt-4 border-t border-slate-200/60 pt-2.5">
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${style.footer}`}>
            <TrendIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />
            <span>{trend}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

function FilterSelect({ label, value, options, onChange, icon: Icon }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const selectedOption = options.find((option) => option.value === value) || options[0];

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const handleSelect = (nextValue) => {
    onChange({ target: { value: nextValue } });
    setIsOpen(false);
  };

  return (
    <div className="relative flex shrink-0 flex-col gap-1.5 text-xs font-semibold text-[#082B59]" ref={containerRef}>
      <span className="inline-flex items-center gap-1.5 px-1">
        {Icon && <Icon className="h-3.5 w-3.5 text-[#00877F]" strokeWidth={2} />}
        <span>{label}</span>
      </span>
      <button
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={label}
        className={`flex h-10 min-w-[160px] max-w-[240px] cursor-pointer items-center justify-between gap-2.5 rounded-full border bg-white/95 pl-4 pr-3.5 text-xs font-semibold text-[#082B59] shadow-[0_2px_8px_-4px_rgba(8,43,89,0.1)] outline-none transition ${
          isOpen
            ? "border-[#00877F] ring-4 ring-[#00A99D]/15"
            : "border-slate-200/90 hover:border-[#00877F]/50"
        }`}
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        <span className="truncate">{selectedOption?.label}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#082B59]/70 transition-transform duration-200 ${isOpen ? "rotate-180 text-[#00877F]" : ""}`}
          strokeWidth={2}
        />
      </button>

      {isOpen && (
        <ul
          aria-label={label}
          className="absolute left-0 top-full z-40 mt-2 max-h-60 min-w-full overflow-y-auto rounded-2xl border border-[#00877F]/20 bg-white/98 p-1.5 shadow-[0_18px_40px_-14px_rgba(8,43,89,0.2),0_4px_12px_-4px_rgba(0,135,127,0.14)] backdrop-blur-md"
          role="listbox"
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <li key={option.value} role="none">
                <button
                  aria-selected={isSelected}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-left text-xs transition ${
                    isSelected
                      ? "bg-[#e5f6f3] font-semibold text-[#007a73]"
                      : "font-medium text-slate-700 hover:bg-[#eef4fb] hover:text-[#082B59]"
                  }`}
                  onClick={() => handleSelect(option.value)}
                  role="option"
                  type="button"
                >
                  <span>{option.label}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#00877F]" strokeWidth={2.5} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function PageSizePicker({ value, onChange }) {
  const presets = [10, 20, 30];
  const [isOpen, setIsOpen] = useState(false);
  const [customValue, setCustomValue] = useState("");
  const [customError, setCustomError] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setIsOpen(false);
        setCustomError("");
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        setCustomError("");
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const applyCustom = (event) => {
    event.preventDefault();
    const parsed = Number(customValue.trim());
    if (!Number.isInteger(parsed) || parsed < 1) {
      setCustomError("Enter a whole number ≥ 1");
      return;
    }
    onChange(parsed);
    setCustomValue("");
    setCustomError("");
    setIsOpen(false);
  };

  return (
    <div className="relative ml-2 flex items-center gap-2 font-medium" ref={containerRef}>
      <span>Items per page</span>
      <button
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label="Items per page"
        className={`inline-flex h-8 min-w-[64px] cursor-pointer items-center justify-between gap-2 rounded-lg border bg-white px-2.5 text-xs font-semibold text-[#082B59] outline-none transition ${
          isOpen
            ? "border-[#00877F] ring-4 ring-[#00A99D]/15"
            : "border-slate-200/90 hover:border-[#00877F]/50"
        }`}
        onClick={() => {
          setIsOpen((open) => !open);
          setCustomError("");
        }}
        type="button"
      >
        <span>{value}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-[#00877F] transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div
          aria-label="Items per page options"
          className="absolute bottom-full right-0 z-40 mb-2 w-44 rounded-2xl border border-[#00877F]/20 bg-white/98 p-1.5 shadow-[0_18px_40px_-14px_rgba(8,43,89,0.2),0_4px_12px_-4px_rgba(0,135,127,0.14)] backdrop-blur-md"
          role="listbox"
        >
          {presets.map((preset) => {
            const isSelected = value === preset;
            return (
              <button
                aria-selected={isSelected}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                  isSelected
                    ? "bg-[#e5f6f3] font-semibold text-[#007a73]"
                    : "font-medium text-slate-700 hover:bg-[#eef4fb] hover:text-[#082B59]"
                }`}
                key={preset}
                onClick={() => {
                  onChange(preset);
                  setCustomError("");
                  setIsOpen(false);
                }}
                role="option"
                type="button"
              >
                <span>{preset}</span>
                {isSelected && <Check className="h-3.5 w-3.5 text-[#00877F]" strokeWidth={2.5} />}
              </button>
            );
          })}
          <form className="mt-1 border-t border-slate-100 px-1.5 pb-1 pt-2" onSubmit={applyCustom}>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">Custom</p>
            <div className="flex items-center gap-1.5">
              <input
                aria-label="Custom items per page"
                className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#082B59] outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-[#00877F] focus:ring-2 focus:ring-[#00A99D]/15"
                min="1"
                onChange={(event) => {
                  setCustomValue(event.target.value);
                  if (customError) setCustomError("");
                }}
                placeholder="Enter..."
                step="1"
                type="number"
                value={customValue}
              />
              <button
                aria-label="Apply custom items per page"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#082B59] text-white transition hover:bg-[#051F42]"
                type="submit"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
              </button>
            </div>
            {customError && <p className="mt-1 text-[10px] font-medium text-rose-600">{customError}</p>}
          </form>
        </div>
      )}
    </div>
  );
}

export default function AllMedicines() {
  const location = useLocation();
  const [medicines, setMedicines] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("recent");
  const [view, setView] = useState("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState([]);
  const [notice, setNotice] = useState("");
  const [deletingMedicine, setDeletingMedicine] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (location.state?.notice) {
      setNotice(location.state.notice);
    }
  }, [location.state]);

  useEffect(() => {
    let cancelled = false;
    api.get("/medicines")
      .then(({ data }) => {
        if (!cancelled) setMedicines(data.medicines || []);
      })
      .catch((requestError) => {
        if (!cancelled) setLoadError(requestError.response?.data?.message || "Could not load medicines.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredMedicines = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const today = new Date().toISOString().slice(0, 10);
    const displayMedicines = medicines.map((medicine) => {
      const stock = Number(medicine.stockQuantity || 0);
      const expiryDate = medicine.expiryDate ? String(medicine.expiryDate).slice(0, 10) : "";
      let displayStatus = medicine.status === "inactive" ? "Inactive" : "Active";
      if (displayStatus === "Active" && expiryDate && expiryDate < today) displayStatus = "Expired";
      else if (displayStatus === "Active" && stock < 20) displayStatus = "Low Stock";
      return {
        ...medicine,
        rawStatus: medicine.status,
        generic: medicine.genericName || "—",
        type: medicine.medicineType || "—",
        unitLabel: medicine.unitLabel || "unit",
        strength: formatUnitLabelSummary(medicine),
        stock,
        price: effectiveUnitPrice(medicine),
        status: displayStatus,
        images: Array.isArray(medicine.images) ? medicine.images : [],
      };
    });
    const matchingMedicines = displayMedicines.filter((medicine) => {
      const matchesSearch = !normalizedQuery || [
        medicine.name,
        medicine.generic,
        medicine.category,
        medicine.type,
        medicine.strength,
      ].some((value) => String(value || "").toLowerCase().includes(normalizedQuery));
      return matchesSearch
        && (!category || medicine.category === category)
        && (!type || medicine.type === type)
        && (!status || medicine.status === status);
    });

    if (sort === "name") matchingMedicines.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "stock") matchingMedicines.sort((a, b) => a.stock - b.stock);
    return matchingMedicines;
  }, [category, medicines, query, sort, status, type]);

  const lowStockCount = medicines.filter((medicine) => (
    medicine.status === "active" && Number(medicine.stockQuantity || 0) < 20
  )).length;
  const expiredCount = medicines.filter((medicine) => (
    medicine.expiryDate && String(medicine.expiryDate).slice(0, 10) < new Date().toISOString().slice(0, 10)
  )).length;
  const inStockCount = medicines.filter((medicine) => Number(medicine.stockQuantity || 0) > 0).length;

  const pageCount = Math.max(1, Math.ceil(filteredMedicines.length / pageSize));
  const pageMedicines = filteredMedicines.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const visibleIds = pageMedicines.map((medicine) => medicine.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
  const firstRecord = filteredMedicines.length ? (currentPage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(currentPage * pageSize, filteredMedicines.length);

  const updateFilter = (setter) => (event) => {
    setter(event.target.value);
    setCurrentPage(1);
  };

  const toggleAllVisible = () => {
    setSelectedIds((current) => allVisibleSelected
      ? current.filter((id) => !visibleIds.includes(id))
      : [...new Set([...current, ...visibleIds])]);
  };

  const exportCsv = () => {
    if (!filteredMedicines.length) {
      setNotice("No medicines available to export.");
      return;
    }
    const formatCsvDate = (value) => (value ? String(value).slice(0, 10) : "");
    const formatCsvMoney = (value) => (value === null || value === undefined || value === "" ? "" : Number(value).toFixed(2));
    const rows = [
      [
        "Medicine Code",
        "Medicine Name",
        "Generic Name",
        "Brand Name",
        "Category",
        "Medicine Type",
        "Hospital ID",
        "Hospital Name",
        "Supplier Name",
        "Unit Type",
        "Size / Strength",
        "Stock",
        "Unit Price (₹)",
        "MRP / Unit (₹)",
        "Offer Percentage (%)",
        "Selling Price / Unit (₹)",
        "Manufacturing Date",
        "Purchase Date",
        "Expiry Date",
        "Status",
        "Record Status",
        "Prescription Required",
        "Description",
        "Dosage Instruction",
        "Side Effects",
        "Image URLs",
      ],
      ...filteredMedicines.map((medicine) => [
        medicine.code || "",
        medicine.name || "",
        medicine.genericName || "",
        medicine.brandName || "",
        medicine.category || "",
        medicine.medicineType || "",
        medicine.hospitalId || "",
        medicine.hospitalName || "",
        medicine.supplierName || "",
        medicine.unitLabel || "unit",
        medicine.unitMeasure || "",
        medicine.stock ?? 0,
        formatCsvMoney(medicine.unitPrice ?? medicine.packPrice),
        formatCsvMoney(medicine.mrp),
        medicine.offerPercentage ?? "",
        formatCsvMoney(medicine.sellingPrice ?? medicine.price),
        formatCsvDate(medicine.manufacturingDate),
        formatCsvDate(medicine.purchaseDate),
        formatCsvDate(medicine.expiryDate),
        medicine.status || "",
        medicine.rawStatus || "",
        medicine.prescriptionRequired ? "Yes" : "No",
        medicine.description || "",
        medicine.dosageInstruction || "",
        Array.isArray(medicine.sideEffects) ? medicine.sideEffects.filter(Boolean).join("; ") : "",
        Array.isArray(medicine.images) ? medicine.images.map((img) => resolveMediaUrl(img)).filter(Boolean).join("; ") : "",
      ]),
    ];
    const csv = rows
      .map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "medicine-details.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = async () => {
    if (!filteredMedicines.length) {
      setNotice("No medicines available to export.");
      return;
    }
    try {
      await exportMedicinesPdf(filteredMedicines);
    } catch (requestError) {
      setNotice(requestError.response?.data?.message || "Could not export the medicine report.");
    }
  };

  const handleImport = (event) => {
    const file = event.target.files?.[0];
    if (file) setNotice(`${file.name} selected. CSV import is not available yet.`);
    event.target.value = "";
  };

  const openDeleteModal = (medicine) => {
    setDeleteError("");
    setDeletingMedicine(medicine);
  };

  const handleConfirmDelete = async () => {
    if (!deletingMedicine) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await api.delete(`/medicines/${deletingMedicine.id}`);
      const deletedId = deletingMedicine.id;
      const deletedName = deletingMedicine.name;
      setMedicines((current) => current.filter((item) => item.id !== deletedId));
      setSelectedIds((current) => current.filter((id) => id !== deletedId));
      setDeletingMedicine(null);
      setCurrentPage((page) => Math.max(1, Math.min(page, Math.ceil((filteredMedicines.length - 1) / pageSize) || 1)));
      setNotice(`Medicine ${deletedName} deleted successfully.`);
    } catch (requestError) {
      setDeleteError(requestError.response?.data?.message || "Could not delete the medicine.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Total Medicines" value={medicines.length} trend="+ records" icon={Pill} tone="teal" />
        <Metric label="In Stock" value={inStockCount} trend="+ with stock" icon={Box} tone="blue" />
        <Metric label="Low Stock" value={lowStockCount} trend="below 20 units" icon={AlertTriangle} tone="cyan" direction="down" />
        <Metric label="Expired" value={expiredCount} trend="past expiry date" icon={CalendarDays} tone="navyTeal" direction="down" />
      </section>

      {loadError && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">{loadError}</p>}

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
                aria-label="Search medicines"
                className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                onChange={updateFilter(setQuery)}
                placeholder="Search by name, generic name..."
                value={query}
              />
              {query && <button aria-label="Clear search" className="cursor-pointer text-slate-400 hover:text-[#082B59]" onClick={() => setQuery("")} type="button"><X className="h-3.5 w-3.5" /></button>}
            </label>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <Link
                to="/pharmacist/inventory"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#082B59]/30 bg-white/95 px-4 text-xs font-semibold text-[#082B59] shadow-[0_2px_8px_-4px_rgba(8,43,89,0.16)] transition hover:border-[#082B59]/50 hover:bg-[#eef4fb]"
              >
                <Box className="h-4 w-4 text-[#082B59]" strokeWidth={2} />
                Manage Stock
              </Link>
              <Link
                to="/pharmacist/medicines/add"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
              >
                <Plus className="h-4 w-4" strokeWidth={2.25} />
                Add Medicine
              </Link>
            </div>
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-1 flex-wrap items-end gap-3.5">
              <FilterSelect icon={LayoutGrid} label="Category" value={category} onChange={updateFilter(setCategory)} options={[
                { value: "", label: "All Categories" },
                ...Array.from(new Set(medicines.map((medicine) => medicine.category).filter(Boolean))).sort().map((value) => ({ value, label: value })),
              ]} />
              <FilterSelect icon={Tag} label="Type" value={type} onChange={updateFilter(setType)} options={[
                { value: "", label: "All Types" },
                ...Array.from(new Set(medicines.map((medicine) => medicine.medicineType).filter(Boolean))).sort().map((value) => ({ value, label: value })),
              ]} />
              <FilterSelect icon={Activity} label="Status" value={status} onChange={updateFilter(setStatus)} options={[
                { value: "", label: "All Status" },
                { value: "Active", label: "Active" },
                { value: "Low Stock", label: "Low Stock" },
                { value: "Expired", label: "Expired" },
                { value: "Inactive", label: "Inactive" },
              ]} />
              <FilterSelect icon={ArrowUpDown} label="Sort By" value={sort} onChange={updateFilter(setSort)} options={[
                { value: "recent", label: "Recently Added" },
                { value: "name", label: "Name (A–Z)" },
                { value: "stock", label: "Stock (low first)" },
              ]} />
            </div>
            <div className="flex h-10 shrink-0 items-center gap-0.5 self-end rounded-xl border border-[#082B59]/15 bg-white/95 p-1 shadow-[0_2px_8px_-4px_rgba(8,43,89,0.1)]">
              <button
                aria-label="Card view"
                aria-pressed={view === "cards"}
                title="Card view"
                className={`flex h-8 w-9 cursor-pointer items-center justify-center rounded-lg transition ${view === "cards" ? "bg-[#082B59] text-white shadow-sm" : "text-[#082B59]/75 hover:bg-[#e5f6f3] hover:text-[#007a73]"}`}
                onClick={() => setView("cards")}
              >
                <LayoutGrid className="h-4 w-4" strokeWidth={2} />
              </button>
              <button
                aria-label="Table view"
                aria-pressed={view === "table"}
                title="Table view"
                className={`flex h-8 w-9 cursor-pointer items-center justify-center rounded-lg transition ${view === "table" ? "bg-[#082B59] text-white shadow-sm" : "text-[#082B59]/75 hover:bg-[#e5f6f3] hover:text-[#007a73]"}`}
                onClick={() => setView("table")}
              >
                <Table2 className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>
      </section>

      <section
        className="relative z-10 rounded-[20px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 backdrop-blur-md"
        style={{
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div className="flex flex-col justify-between gap-3 rounded-t-[20px] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73] shadow-[0_6px_12px_-6px_rgba(0,135,127,0.35)]">
              <PillBottle className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Medicine List</h3>
              <span className="text-xs font-medium text-slate-500">({filteredMedicines.length} records)</span>
              {selectedIds.length > 0 && (
                <span className="rounded-full bg-[#e5f6f3] px-2.5 py-0.5 text-[11px] font-semibold text-[#007a73]">
                  {selectedIds.length} selected
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#00877F]/30 bg-white px-3.5 py-2 text-xs font-semibold text-[#007a73] shadow-[0_2px_6px_-4px_rgba(0,135,127,0.2)] transition hover:border-[#00877F]/55 hover:bg-[#e8f8f5]">
              <Upload className="h-3.5 w-3.5 text-[#082B59]" strokeWidth={2} /> Import CSV
              <input accept=".csv,text/csv" className="sr-only" onChange={handleImport} type="file" />
            </label>
            <button onClick={exportCsv} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#00877F]/30 bg-white px-3.5 py-2 text-xs font-semibold text-[#007a73] shadow-[0_2px_6px_-4px_rgba(0,135,127,0.2)] transition hover:border-[#00877F]/55 hover:bg-[#e8f8f5]">
              <Download className="h-3.5 w-3.5 text-[#082B59]" strokeWidth={2} /> Export CSV
            </button>
            <button onClick={exportPdf} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#00877F]/30 bg-white px-3.5 py-2 text-xs font-semibold text-[#007a73] shadow-[0_2px_6px_-4px_rgba(0,135,127,0.2)] transition hover:border-[#00877F]/55 hover:bg-[#e8f8f5]">
              <FileDown className="h-3.5 w-3.5 text-[#082B59]" strokeWidth={2} /> Export PDF
            </button>
          </div>
        </div>

        {notice && (
          <div className="flex items-center justify-between gap-3 border-y border-blue-100 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-800">
            <span>{notice}</span><button aria-label="Dismiss message" className="cursor-pointer" onClick={() => setNotice("")}><X className="h-3.5 w-3.5" /></button>
          </div>
        )}

        {isLoading ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading medicines…</p>
        ) : view === "table" ? (
          <div className="px-4 pb-4 sm:px-5">
            <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1040px] border-separate border-spacing-0 text-left">
                  <thead className="bg-[#082B59]">
                    <tr>
                      <th className="w-12 border-b-[3px] border-[#00A99D] px-5 py-3.5 first:rounded-tl-2xl"><input aria-label="Select all medicines on page" checked={allVisibleSelected} className="h-4 w-4 cursor-pointer rounded border-white/40 accent-[#00A99D]" onChange={toggleAllVisible} type="checkbox" /></th>
                      {[
                        { label: "Image", sortable: false },
                        { label: "Medicine name", sortable: true },
                        { label: "Generic name", sortable: true },
                        { label: "Category", sortable: true },
                        { label: "Type", sortable: true },
                        { label: "Unit / size", sortable: true },
                        { label: "Stock", sortable: true },
                        { label: "Price / unit (₹)", sortable: true },
                        { label: "Status", sortable: false },
                        { label: "Actions", sortable: false },
                      ].map(({ label, sortable }) => (
                        <th key={label} className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-3 py-3.5 text-[10px] font-bold uppercase tracking-[0.07em] text-white last:rounded-tr-2xl">
                          <span className="inline-flex items-center gap-1">
                            {label}
                            {sortable && <ChevronsUpDown className="h-3 w-3 text-[#5FE3D4]" strokeWidth={2} />}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pageMedicines.map((medicine) => (
                      <tr key={medicine.id} className="group transition hover:bg-[#f2f6fb]">
                        <td className="border-b border-slate-100 px-5 py-3.5 group-last:border-b-0"><input aria-label={`Select ${medicine.name}`} checked={selectedIds.includes(medicine.id)} className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#00877F]" onChange={() => setSelectedIds((current) => current.includes(medicine.id) ? current.filter((id) => id !== medicine.id) : [...current, medicine.id])} type="checkbox" /></td>
                        <td className="border-b border-slate-100 px-3 py-3 group-last:border-b-0"><MedicineThumbnail medicine={medicine} /></td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-xs font-bold text-[#082B59] group-last:border-b-0">
                          <Link
                            className="transition hover:text-[#00877F]"
                            to={`/pharmacist/medicines/${medicine.id}`}
                          >
                            {medicine.name}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-xs text-slate-500 group-last:border-b-0">{medicine.generic}</td>
                        <td className="border-b border-slate-100 px-3 py-3 group-last:border-b-0"><span className="inline-flex whitespace-nowrap rounded-full bg-[#dff5f0] px-3 py-1 text-[11px] font-semibold text-[#0f766e]">{medicine.category}</span></td>
                        <td className="border-b border-slate-100 px-3 py-3 group-last:border-b-0"><span className="inline-flex whitespace-nowrap rounded-full bg-[#e4efff] px-3 py-1 text-[11px] font-semibold text-[#1d4ed8]">{medicine.type}</span></td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-xs font-medium text-slate-600 group-last:border-b-0">{medicine.strength}</td>
                        <td className={`whitespace-nowrap border-b border-slate-100 px-3 py-3 text-xs font-bold group-last:border-b-0 ${medicine.stock < 20 ? "text-[#d97706]" : "text-slate-800"}`}>{formatUnitCount(medicine.stock, medicine.unitLabel)}</td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-xs font-bold text-[#082B59] group-last:border-b-0">₹{medicine.price.toFixed(2)} <span className="font-normal text-slate-400">/ {medicine.unitLabel}</span></td>
                        <td className="border-b border-slate-100 px-3 py-3 group-last:border-b-0"><StatusBadge status={medicine.status} /></td>
                        <td className="border-b border-slate-100 px-3 py-3 group-last:border-b-0"><div className="flex items-center gap-1.5">
                          <Link aria-label={`View ${medicine.name}`} title="View details" className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#00877F] bg-[#00877F] text-white shadow-xs transition hover:bg-white hover:text-[#00877F]" to={`/pharmacist/medicines/${medicine.id}`}><Eye className="h-3.5 w-3.5" strokeWidth={2} /></Link>
                          <Link aria-label={`Edit ${medicine.name}`} title="Edit medicine" className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#00877F]/50 bg-white text-[#00877F] transition hover:border-[#00877F] hover:bg-[#00877F] hover:text-white" to={`/pharmacist/medicines/edit/${medicine.id}`}><Pencil className="h-3.5 w-3.5" strokeWidth={2} /></Link>
                          <button aria-label={`Delete ${medicine.name}`} title="Delete medicine" className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#00877F] bg-[#00877F] text-white shadow-xs transition hover:bg-white hover:text-[#00877F]" onClick={() => openDeleteModal(medicine)} type="button"><Trash2 className="h-3.5 w-3.5" strokeWidth={2} /></button>
                        </div></td>
                      </tr>
                    ))}
                    {pageMedicines.length === 0 && <tr><td className="px-5 py-14 text-center text-sm text-slate-500" colSpan={11}><TriangleAlert className="mx-auto mb-2 h-5 w-5 text-[#00877F]" />No medicines match these filters.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid gap-3.5 border-t border-slate-100 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
            {pageMedicines.map((medicine) => (
              <article key={medicine.id} className="rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:border-teal-200 hover:shadow-[0_10px_24px_-16px_rgba(0,122,115,0.3)]">
                <div className="flex items-start gap-3">
                  <MedicineThumbnail medicine={medicine} />
                  <div className="min-w-0 flex-1"><h4 className="truncate text-sm font-bold text-[#082B59]">{medicine.name}</h4><p className="mt-1 truncate text-xs text-slate-500">{medicine.generic}</p></div>
                  <StatusBadge status={medicine.status} />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
                  <div><p className="text-[10px] font-medium text-slate-400">Category / Type</p><p className="mt-1 font-semibold text-slate-700">{medicine.category} · {medicine.type}</p></div>
                  <div><p className="text-[10px] font-medium text-slate-400">Unit / Stock</p><p className="mt-1 font-semibold text-slate-700">{medicine.strength} · <span className={medicine.stock < 20 ? "text-[#d97706]" : ""}>{formatUnitCount(medicine.stock, medicine.unitLabel)}</span></p></div>
                  <div className="col-span-2 flex items-center justify-between"><span className="text-[10px] font-medium text-slate-400">Price / {medicine.unitLabel}</span><span className="text-sm font-bold text-[#082B59]">₹{medicine.price.toFixed(2)}</span></div>
                </div>
                <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-3">
                  <Link aria-label={`View ${medicine.name}`} className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#00877F] bg-[#00877F] px-2.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-white hover:text-[#00877F]" to={`/pharmacist/medicines/${medicine.id}`}><Eye className="h-3.5 w-3.5" strokeWidth={2} /> View</Link>
                  <Link aria-label={`Edit ${medicine.name}`} className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#00877F]/50 bg-white px-2.5 text-[11px] font-semibold text-[#00877F] transition hover:border-[#00877F] hover:bg-[#00877F] hover:text-white" to={`/pharmacist/medicines/edit/${medicine.id}`}><Pencil className="h-3.5 w-3.5" strokeWidth={2} /> Edit</Link>
                  <button aria-label={`Delete ${medicine.name}`} className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#00877F] bg-[#00877F] px-2.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-white hover:text-[#00877F]" onClick={() => openDeleteModal(medicine)} type="button"><Trash2 className="h-3.5 w-3.5" strokeWidth={2} /> Delete</button>
                </div>
              </article>
            ))}
            {pageMedicines.length === 0 && <p className="col-span-full py-12 text-center text-sm text-slate-500">No medicines match these filters.</p>}
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="font-medium">Showing {firstRecord}–{lastRecord} of {filteredMedicines.length} records</span>
          <div className="flex flex-wrap items-center gap-2">
            <button aria-label="Previous page" disabled={currentPage === 1} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}><ChevronLeft className="h-4 w-4" /></button>
            <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#00877F] to-[#00A99D] px-2.5 text-xs font-bold text-white shadow-sm">{currentPage}</span>
            <span className="px-0.5 text-xs font-medium text-slate-500">of {pageCount}</span>
            <button aria-label="Next page" disabled={currentPage >= pageCount} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40" onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}><ChevronRight className="h-4 w-4" /></button>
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
      <p className="text-center text-[10px] text-slate-400">Medicine details, stock counts, and pricing are loaded from the database.</p>

      {deletingMedicine && (
        <MedicineDeleteModal
          error={deleteError}
          isDeleting={isDeleting}
          medicine={deletingMedicine}
          onClose={() => {
            if (!isDeleting) {
              setDeletingMedicine(null);
              setDeleteError("");
            }
          }}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
