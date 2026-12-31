import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  CircleAlert,
  Eye,
  FileDown,
  PackageX,
  Pill,
  Search,
  TriangleAlert,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../api";
import FormModal from "../FormModal";
import {
  CustomFilterSelect,
  GlassMetric,
  PageSizePicker,
  RecordThumbnail,
} from "./CatalogueUI";
import { formatUnitCount } from "../Utils/medicineUnits";

const DAY_MS = 24 * 60 * 60 * 1000;

function localDateString() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function daysUntil(expiryDate, today) {
  if (!expiryDate) return null;
  const expiry = new Date(`${expiryDate}T00:00:00.000Z`).getTime();
  const current = new Date(`${today}T00:00:00.000Z`).getTime();
  return Math.round((expiry - current) / DAY_MS);
}

function formatDate(date) {
  if (!date) return "Not recorded";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00.000Z`));
}

function getPriority(days) {
  if (days === null) return "Missing date";
  if (days < 0) return "Expired";
  if (days <= 30) return "Critical";
  if (days <= 90) return "Expiring soon";
  return "Monitor";
}

function getTimeLeft(days) {
  if (days === null) return "Add expiry date";
  if (days < 0) return `Expired ${Math.abs(days)} ${Math.abs(days) === 1 ? "day" : "days"} ago`;
  if (days === 0) return "Expires today";
  return `${days} ${days === 1 ? "day" : "days"}`;
}

const priorityStyles = {
  Expired: { wrap: "bg-[#eaf1fa] text-[#082B59]", dot: "bg-[#082B59]" },
  Critical: { wrap: "bg-[#d8eaf6] text-[#075B91]", dot: "bg-[#087EBD]" },
  "Expiring soon": { wrap: "bg-[#e3f5fc] text-[#087EBD]", dot: "bg-[#40A9DD]" },
  Monitor: { wrap: "bg-[#e0f7ee] text-[#0f7a4f]", dot: "bg-[#00877F]" },
  "Missing date": { wrap: "bg-slate-100 text-slate-600", dot: "bg-slate-400" },
};

export default function ExpiryManagement() {
  const [medicines, setMedicines] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [batchModal, setBatchModal] = useState(null);
  const [batchInput, setBatchInput] = useState("");
  const [batchModalError, setBatchModalError] = useState("");
  const [batchSaving, setBatchSaving] = useState(false);
  const today = localDateString();

  useEffect(() => {
    let cancelled = false;
    api.get("/medicine-batches")
      .then(({ data }) => {
        if (!cancelled) {
          setMedicines((data.batches || []).map((batch) => ({
            ...batch,
            id: batch.medicine_id,
            batchId: batch.id,
            name: batch.medicine_name,
            code: batch.medicine_code,
            stockQuantity: batch.remaining_quantity,
            expiryDate: batch.expiry_date,
            images: [],
            batchNumber: batch.batch_number,
          })));
        }
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.response?.data?.message || "Could not load medicine expiry details.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const expiringMedicines = useMemo(() => medicines
    .filter((medicine) => Number(medicine.stockQuantity || 0) > 0)
    .map((medicine) => {
      const expiryDate = medicine.expiryDate ? String(medicine.expiryDate).slice(0, 10) : "";
      const days = daysUntil(expiryDate, today);
      return {
        ...medicine,
        expiryDate,
        days,
        priority: getPriority(days),
      };
    }), [medicines, today]);

  const normalizedQuery = query.trim().toLowerCase();
  const filteredMedicines = expiringMedicines
    .filter((medicine) => {
      const matchesSearch = !normalizedQuery || [
        medicine.name,
        medicine.genericName,
        medicine.code,
        medicine.category,
      ].some((value) => String(value || "").toLowerCase().includes(normalizedQuery));
      if (!matchesSearch) return false;
      if (filter === "expired") return medicine.days !== null && medicine.days < 0;
      if (filter === "30") return medicine.days !== null && medicine.days >= 0 && medicine.days <= 30;
      if (filter === "90") return medicine.days !== null && medicine.days >= 0 && medicine.days <= 90;
      if (filter === "later") return medicine.days !== null && medicine.days > 90;
      if (filter === "missing") return medicine.days === null;
      return true;
    })
    .sort((first, second) => {
      const firstDays = first.days ?? Number.MAX_SAFE_INTEGER;
      const secondDays = second.days ?? Number.MAX_SAFE_INTEGER;
      return firstDays - secondDays || String(first.name).localeCompare(String(second.name));
    });

  const expiredCount = expiringMedicines.filter((medicine) => medicine.days !== null && medicine.days < 0).length;
  const within30Days = expiringMedicines.filter((medicine) => medicine.days !== null && medicine.days >= 0 && medicine.days <= 30).length;
  const within90Days = expiringMedicines.filter((medicine) => medicine.days !== null && medicine.days >= 0 && medicine.days <= 90).length;
  const missingExpiryCount = expiringMedicines.filter((medicine) => medicine.days === null).length;

  const reloadBatches = async () => {
    const { data } = await api.get("/medicine-batches");
    setMedicines((data.batches || []).map((batch) => ({
      ...batch,
      id: batch.medicine_id,
      batchId: batch.id,
      name: batch.medicine_name,
      code: batch.medicine_code,
      stockQuantity: batch.remaining_quantity,
      expiryDate: batch.expiry_date,
      images: [],
      batchNumber: batch.batch_number,
    })));
  };

  const executeBatchAction = async (medicine, action, value) => {
    try {
      if (action === "quarantine") {
        await api.patch(`/medicine-batches/${medicine.batchId}`, { status: "quarantined" });
      } else if (action === "writeoff") {
        await api.patch(`/medicine-batches/${medicine.batchId}`, {
          status: "written_off",
          remainingQuantity: 0,
        });
      } else if (action === "expiry") {
        await api.patch(`/medicine-batches/${medicine.batchId}`, { expiryDate: value });
      } else if (action === "quantity") {
        await api.patch(`/medicine-batches/${medicine.batchId}`, { remainingQuantity: value });
      }
      await reloadBatches();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update the batch.");
      throw requestError;
    }
  };

  const openBatchModal = (medicine, action) => {
    setBatchModal({ medicine, action });
    setBatchInput(action === "expiry"
      ? medicine.expiryDate || ""
      : action === "quantity"
        ? String(medicine.stockQuantity || 0)
        : "");
    setBatchModalError("");
  };

  const closeBatchModal = () => {
    if (batchSaving) return;
    setBatchModal(null);
    setBatchInput("");
    setBatchModalError("");
  };

  const submitBatchModal = async (event) => {
    event?.preventDefault?.();
    if (!batchModal) return;
    const { medicine, action } = batchModal;
    let value = batchInput;
    if (action === "expiry") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        setBatchModalError("Enter a valid expiry date in YYYY-MM-DD format.");
        return;
      }
    }
    if (action === "quantity") {
      value = Number(batchInput);
      if (!Number.isInteger(value) || value < 0) {
        setBatchModalError("Enter a non-negative whole number.");
        return;
      }
    }
    setBatchSaving(true);
    setBatchModalError("");
    try {
      await executeBatchAction(medicine, action, value);
      setBatchModal(null);
      setBatchInput("");
    } catch (requestError) {
      setBatchModalError(requestError.response?.data?.message || "Could not update the batch.");
    } finally {
      setBatchSaving(false);
    }
  };

  const pageCount = Math.max(1, Math.ceil(filteredMedicines.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageMedicines = filteredMedicines.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredMedicines.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredMedicines.length);

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          direction={within30Days > 0 ? "down" : "up"}
          icon={CircleAlert}
          label="Expiring in 30 Days"
          tone="cyan"
          trend="Prioritise for review"
          value={within30Days}
        />
        <GlassMetric
          direction={within90Days > 0 ? "down" : "up"}
          icon={CalendarClock}
          label="Expiring in 90 Days"
          tone="blue"
          trend="Includes next 30 days"
          value={within90Days}
        />
        <GlassMetric
          direction={expiredCount > 0 ? "down" : "up"}
          icon={PackageX}
          label="Expired Medicines"
          tone="navyTeal"
          trend="Past expiry date"
          value={expiredCount}
        />
        <GlassMetric
          icon={CalendarClock}
          label="Missing Expiry Date"
          tone="teal"
          trend="Needs date details"
          value={missingExpiryCount}
        />
      </section>

      {error && (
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
                aria-label="Search expiry records"
                className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search medicine, code, category..."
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
              <Link
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#082B59]/30 bg-white/95 px-4 text-xs font-semibold text-[#082B59] shadow-[0_2px_8px_-4px_rgba(8,43,89,0.16)] transition hover:border-[#082B59]/50 hover:bg-[#eef4fb]"
                to="/pharmacist/inventory"
              >
                <Pill className="h-4 w-4" strokeWidth={2} />
                Manage Stock
              </Link>
              <button
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
                onClick={() => window.print()}
                type="button"
              >
                <FileDown className="h-4 w-4" strokeWidth={2.2} />
                Expiry Report
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <CustomFilterSelect
              icon={Activity}
              label="Expiry Window"
              onChange={(nextValue) => {
                setFilter(nextValue);
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All Stocked Medicines" },
                { value: "expired", label: "Expired" },
                { value: "30", label: "Within 30 Days" },
                { value: "90", label: "Within 90 Days" },
                { value: "later", label: "Beyond 90 Days" },
                { value: "missing", label: "Missing Expiry Date" },
              ]}
              value={filter}
            />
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
              <CalendarClock className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Stock Expiry Schedule</h3>
              <span className="text-xs font-medium text-slate-500">
                ({filteredMedicines.length} of {expiringMedicines.length} stocked medicines)
              </span>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#00877F]/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#007a73]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00A99D]" />
            Live expiry monitor
          </span>
        </div>

        {isLoading ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading expiry details…</p>
        ) : (
          <div className="px-4 pb-4 sm:px-5">
            <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] border-separate border-spacing-0 text-left">
                  <thead className="bg-[#082B59]">
                    <tr>
                      {[
                        { label: "Medicine", sortable: true },
                        { label: "Batch / Lot", sortable: false },
                        { label: "Medicine code", sortable: false },
                        { label: "Stock", sortable: true },
                        { label: "Expiry date", sortable: true },
                        { label: "Time left", sortable: false },
                        { label: "Priority", sortable: false },
                        { label: "Actions", sortable: false },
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
                    {pageMedicines.map((medicine) => {
                      const firstImage = Array.isArray(medicine.images) ? medicine.images[0] : "";
                      const pStyle = priorityStyles[medicine.priority] || priorityStyles["Missing date"];
                      return (
                        <tr className="group transition hover:bg-[#f2f6fb]" key={medicine.batchId}>
                          <td className="border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                            <div className="flex items-center gap-3">
                              <RecordThumbnail alt={medicine.name} icon={Pill} image={firstImage} />
                              <div className="min-w-0">
                                <Link
                                  className="block truncate text-xs font-bold text-[#082B59] transition hover:text-[#00877F]"
                                  to={`/pharmacist/medicines/${medicine.id}`}
                                >
                                  {medicine.name}
                                </Link>
                                {medicine.genericName && (
                                  <p className="mt-0.5 truncate text-[11px] text-slate-500">{medicine.genericName}</p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] font-medium text-[#00877F] group-last:border-b-0 sm:px-5">
                            {medicine.batchNumber || "—"}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] font-medium text-[#00877F] group-last:border-b-0 sm:px-5">
                            {medicine.code || "—"}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-bold text-[#082B59] group-last:border-b-0 sm:px-5">
                            {formatUnitCount(medicine.stockQuantity || 0, medicine.unitLabel || "unit")}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-medium text-slate-600 group-last:border-b-0 sm:px-5">
                            {formatDate(medicine.expiryDate)}
                          </td>
                          <td className={`whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold group-last:border-b-0 sm:px-5 ${medicine.days !== null && medicine.days <= 30 ? "text-[#082B59]" : "text-slate-600"}`}>
                            {getTimeLeft(medicine.days)}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${pStyle.wrap}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${pStyle.dot}`} />
                              {medicine.priority}
                            </span>
                          </td>
                          <td className="border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                            <div className="flex items-center gap-1.5">
                              <Link
                                aria-label={`View ${medicine.name}`}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#00877F] bg-[#00877F] text-white shadow-xs transition hover:bg-white hover:text-[#00877F]"
                                title="View details"
                                to={`/pharmacist/medicines/${medicine.id}`}
                              >
                                <Eye className="h-3.5 w-3.5" strokeWidth={2} />
                              </Link>
                              <button
                                className="h-8 cursor-pointer rounded-lg border border-amber-200 bg-amber-50 px-2 text-[10px] font-bold text-amber-700"
                                onClick={() => openBatchModal(medicine, "quarantine")}
                                type="button"
                              >
                                Quarantine
                              </button>
                              <button
                                className="h-8 cursor-pointer rounded-lg border border-rose-200 bg-rose-50 px-2 text-[10px] font-bold text-rose-700"
                                onClick={() => openBatchModal(medicine, "writeoff")}
                                type="button"
                              >
                                Write Off
                              </button>
                              <button
                                className="h-8 cursor-pointer rounded-lg border border-[#00877F]/30 bg-white px-2 text-[10px] font-bold text-[#007a73]"
                                onClick={() => openBatchModal(medicine, "expiry")}
                                type="button"
                              >
                                Fix Expiry
                              </button>
                              <button
                                className="h-8 cursor-pointer rounded-lg border border-[#082B59]/30 bg-white px-2 text-[10px] font-bold text-[#082B59]"
                                onClick={() => openBatchModal(medicine, "quantity")}
                                type="button"
                              >
                                Fix Qty
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {!pageMedicines.length && (
                      <tr>
                        <td className="px-5 py-14 text-center text-sm text-slate-500" colSpan={8}>
                          <TriangleAlert className="mx-auto mb-2 h-5 w-5 text-[#00877F]" />
                          {expiringMedicines.length
                            ? "No stocked medicines match this search or filter."
                            : "No stocked medicines are available to track."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="font-medium">
            Showing {firstRecord}–{lastRecord} of {filteredMedicines.length} records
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
      {batchModal && (
        <FormModal
          className="max-w-lg"
          footer={
            <div className="flex items-center justify-end gap-2.5">
              <button
                className="h-10 cursor-pointer rounded-full border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                disabled={batchSaving}
                onClick={closeBatchModal}
                type="button"
              >
                Cancel
              </button>
              <button
                className={`inline-flex h-10 cursor-pointer items-center justify-center rounded-full px-6 text-xs font-bold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-55 ${
                  batchModal.action === "writeoff"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-gradient-to-r from-[#082B59] to-[#00877F] hover:opacity-95"
                }`}
                disabled={batchSaving}
                form={["expiry", "quantity"].includes(batchModal.action) ? "batch-action-form" : undefined}
                onClick={!["expiry", "quantity"].includes(batchModal.action) ? submitBatchModal : undefined}
                type={["expiry", "quantity"].includes(batchModal.action) ? "submit" : "button"}
              >
                {batchSaving
                  ? "Updating..."
                  : batchModal.action === "quarantine"
                    ? "Quarantine"
                    : batchModal.action === "writeoff"
                      ? "Write Off"
                      : batchModal.action === "expiry"
                        ? "Save Expiry"
                        : "Save Quantity"}
              </button>
            </div>
          }
          icon={batchModal.action === "expiry"
            ? CalendarClock
            : batchModal.action === "quantity"
              ? PackageX
              : TriangleAlert}
          kicker="Batch / Lot Action"
          onClose={closeBatchModal}
          subtitle={batchModal.medicine.batchNumber || batchModal.medicine.code}
          title={batchModal.action === "quarantine"
            ? "Quarantine Batch?"
            : batchModal.action === "writeoff"
              ? "Write Off Batch?"
              : batchModal.action === "expiry"
                ? "Correct Expiry Date"
                : "Correct Remaining Quantity"}
        >
          {["expiry", "quantity"].includes(batchModal.action) ? (
            <form className="space-y-4 p-5 sm:p-6" id="batch-action-form" onSubmit={submitBatchModal}>
              <p className="text-sm text-slate-600">
                {batchModal.action === "expiry"
                  ? `Enter the corrected expiry date for ${batchModal.medicine.name} — batch ${batchModal.medicine.batchNumber}.`
                  : `Enter the corrected remaining quantity for ${batchModal.medicine.name} — batch ${batchModal.medicine.batchNumber}.`}
              </p>
              <label className="block text-xs font-semibold text-slate-600">
                {batchModal.action === "expiry" ? "Expiry Date" : "Remaining Quantity"}
                <input
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-[#082B59] outline-none focus:border-[#00877F]"
                  min={batchModal.action === "quantity" ? "0" : undefined}
                  onChange={(event) => setBatchInput(event.target.value)}
                  step={batchModal.action === "quantity" ? "1" : undefined}
                  type={batchModal.action === "expiry" ? "date" : "number"}
                  value={batchInput}
                />
              </label>
              {batchModalError && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">
                  {batchModalError}
                </p>
              )}
            </form>
          ) : (
            <div className="space-y-4 p-5 sm:p-6">
              <p className="text-sm leading-6 text-slate-600">
                {batchModal.action === "quarantine"
                  ? `Quarantine batch ${batchModal.medicine.batchNumber} for ${batchModal.medicine.name}? This batch will not be used for future sales.`
                  : `Write off batch ${batchModal.medicine.batchNumber} for ${batchModal.medicine.name}? Remaining quantity will be set to zero.`}
              </p>
              {batchModalError && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">
                  {batchModalError}
                </p>
              )}
            </div>
          )}
        </FormModal>
      )}
    </div>
  );
}
