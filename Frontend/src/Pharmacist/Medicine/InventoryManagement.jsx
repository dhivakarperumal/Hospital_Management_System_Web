import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpDown,
  Boxes,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Package,
  PackagePlus,
  PackageX,
  Pill,
  Search,
  TriangleAlert,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../api";
import {
  CustomFilterSelect,
  GlassMetric,
  PageSizePicker,
  RecordThumbnail,
} from "./CatalogueUI";
import { formatUnitCount, pluralizeUnit } from "../Utils/medicineUnits";

const MAX_STOCK = 4294967295;
const LOW_STOCK_THRESHOLD = 20;

export default function InventoryManagement() {
  const [medicines, setMedicines] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("stock-asc");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isLoading, setIsLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    api.get("/medicines")
      .then(({ data }) => {
        if (!cancelled) setMedicines(data.medicines || []);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.response?.data?.message || "Could not load inventory.");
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
    return [...medicines]
      .filter((medicine) => {
        const stock = Number(medicine.stockQuantity || 0);
        const matchesSearch = !normalizedQuery || [
          medicine.name,
          medicine.code,
          medicine.genericName,
          medicine.category,
        ].some((value) => String(value || "").toLowerCase().includes(normalizedQuery));
        if (!matchesSearch) return false;
        if (statusFilter === "low") return medicine.status === "active" && stock > 0 && stock < LOW_STOCK_THRESHOLD;
        if (statusFilter === "out") return medicine.status === "active" && stock === 0;
        if (statusFilter === "healthy") return medicine.status === "active" && stock >= LOW_STOCK_THRESHOLD;
        if (statusFilter === "inactive") return medicine.status === "inactive";
        return true;
      })
      .sort((first, second) => {
        if (sortBy === "stock-desc") return Number(second.stockQuantity || 0) - Number(first.stockQuantity || 0);
        if (sortBy === "name") return String(first.name).localeCompare(String(second.name));
        return (
          Number(first.stockQuantity || 0) - Number(second.stockQuantity || 0)
          || String(first.name).localeCompare(String(second.name))
        );
      });
  }, [medicines, query, sortBy, statusFilter]);

  const totalStock = medicines.reduce((total, medicine) => total + Number(medicine.stockQuantity || 0), 0);
  const activeMedicines = medicines.filter((medicine) => medicine.status === "active");
  const lowStockCount = activeMedicines.filter((medicine) => (
    Number(medicine.stockQuantity || 0) < LOW_STOCK_THRESHOLD
  )).length;
  const outOfStockCount = activeMedicines.filter((medicine) => (
    Number(medicine.stockQuantity || 0) === 0
  )).length;

  const pageCount = Math.max(1, Math.ceil(filteredMedicines.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageMedicines = filteredMedicines.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredMedicines.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredMedicines.length);

  const addStock = async (event, medicine) => {
    event.preventDefault();
    const quantity = Number(quantities[medicine.id]);
    if (!Number.isInteger(quantity) || quantity < 1) {
      setError("Enter a positive whole number of units to add.");
      setNotice("");
      return;
    }

    setSavingId(medicine.id);
    setError("");
    setNotice("");
    try {
      const { data } = await api.patch(`/medicines/${encodeURIComponent(medicine.id)}/stock`, { quantity });
      setMedicines((current) => current.map((item) => (
        item.id === data.medicine.id ? data.medicine : item
      )));
      setQuantities((current) => ({ ...current, [medicine.id]: "" }));
      setNotice(`${data.medicine.name} stock updated to ${formatUnitCount(data.medicine.stockQuantity, data.medicine.unitLabel || "unit")}.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update stock.");
    } finally {
      setSavingId("");
    }
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={Boxes}
          label="Total Stock Units"
          tone="teal"
          trend={`Across ${medicines.length} medicines`}
          value={totalStock.toLocaleString()}
        />
        <GlassMetric
          icon={Pill}
          label="Active Medicines"
          tone="blue"
          trend="+ in the inventory"
          value={activeMedicines.length}
        />
        <GlassMetric
          direction={lowStockCount > 0 ? "down" : "up"}
          icon={AlertTriangle}
          label="Low Stock Items"
          tone="cyan"
          trend={`Below ${LOW_STOCK_THRESHOLD} units`}
          value={lowStockCount}
        />
        <GlassMetric
          direction={outOfStockCount > 0 ? "down" : "up"}
          icon={PackageX}
          label="Out of Stock"
          tone="navyTeal"
          trend="Replenishment needed"
          value={outOfStockCount}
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
                aria-label="Search inventory"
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
                to="/pharmacist/medicines/all"
              >
                <Pill className="h-4 w-4" strokeWidth={2} />
                All Medicines
              </Link>
              <Link
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
                to="/pharmacist/medicines/add"
              >
                <PackagePlus className="h-4 w-4" strokeWidth={2.2} />
                Add Medicine
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3.5">
              <CustomFilterSelect
                icon={Activity}
                label="Stock Status"
                onChange={(nextValue) => {
                  setStatusFilter(nextValue);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "all", label: "All Items" },
                  { value: "healthy", label: "Healthy Stock" },
                  { value: "low", label: "Low Stock" },
                  { value: "out", label: "Out of Stock" },
                  { value: "inactive", label: "Inactive" },
                ]}
                value={statusFilter}
              />
              <CustomFilterSelect
                icon={ArrowUpDown}
                label="Sort By"
                onChange={(nextValue) => {
                  setSortBy(nextValue);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "stock-asc", label: "Stock (Low First)" },
                  { value: "stock-desc", label: "Stock (High First)" },
                  { value: "name", label: "Name (A–Z)" },
                ]}
                value={sortBy}
              />
            </div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-[#087EBD]/20 bg-[#e9f5fc]/90 px-3.5 py-2 text-[11px] font-medium text-[#082B59]">
              <Package className="h-3.5 w-3.5 text-[#087EBD]" />
              Stock tracked per sellable unit (tablets, bottles, tubes, pieces)
            </p>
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
              <Boxes className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Medicine Stock</h3>
              <span className="text-xs font-medium text-slate-500">({filteredMedicines.length} records)</span>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#00877F]/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#007a73]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00A99D]" />
            Individual unit tracking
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
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading inventory…</p>
        ) : (
          <div className="px-4 pb-4 sm:px-5">
            <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] border-separate border-spacing-0 text-left">
                  <thead className="bg-[#082B59]">
                    <tr>
                      {[
                        { label: "Medicine", sortable: true },
                        { label: "Code", sortable: false },
                        { label: "Category", sortable: true },
                        { label: "Current stock", sortable: true },
                        { label: "Add stock", sortable: false },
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
                      const stock = Number(medicine.stockQuantity || 0);
                      const isLowStock = medicine.status === "active" && stock < LOW_STOCK_THRESHOLD;
                      const isOut = medicine.status === "active" && stock === 0;
                      const firstImage = Array.isArray(medicine.images) ? medicine.images[0] : "";
                      return (
                        <tr className="group transition hover:bg-[#f2f6fb]" key={medicine.id}>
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
                            {medicine.code}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                            {medicine.category ? (
                              <span className="inline-flex rounded-full bg-[#dff5f0] px-3 py-1 text-[11px] font-semibold text-[#0f766e]">
                                {medicine.category}
                              </span>
                            ) : "—"}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                            <span className={`inline-flex items-center gap-2 text-xs font-bold ${isLowStock ? "text-[#087EBD]" : "text-[#082B59]"}`}>
                              <Package className="h-3.5 w-3.5" />
                              {formatUnitCount(stock, medicine.unitLabel || "unit")}
                              {isOut ? (
                                <span className="rounded-full bg-[#eaf1fa] px-2.5 py-0.5 text-[10px] font-semibold text-[#082B59]">
                                  Out of stock
                                </span>
                              ) : isLowStock ? (
                                <span className="rounded-full bg-[#e3f5fc] px-2.5 py-0.5 text-[10px] font-semibold text-[#087EBD]">
                                  Low stock
                                </span>
                              ) : medicine.status === "inactive" ? (
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                  Inactive
                                </span>
                              ) : null}
                            </span>
                          </td>
                          <td className="border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                            <form className="flex items-center gap-2" onSubmit={(event) => addStock(event, medicine)}>
                              <input
                                aria-label={`${pluralizeUnit(medicine.unitLabel || "unit", 2)} to add for ${medicine.name}`}
                                className="h-9 w-24 rounded-full border border-slate-200/90 bg-white px-3 text-xs font-semibold text-[#082B59] outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                                max={MAX_STOCK - stock}
                                min="1"
                                onChange={(event) => setQuantities((current) => ({ ...current, [medicine.id]: event.target.value }))}
                                placeholder={pluralizeUnit(medicine.unitLabel || "unit", 2)}
                                required
                                step="1"
                                type="number"
                                value={quantities[medicine.id] || ""}
                              />
                              <button
                                className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#00877F] bg-[#00877F] px-3.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-white hover:text-[#00877F] disabled:cursor-not-allowed disabled:opacity-60"
                                disabled={Boolean(savingId) || stock >= MAX_STOCK}
                                type="submit"
                              >
                                <PackagePlus className="h-3.5 w-3.5" />
                                {savingId === medicine.id ? "Saving…" : "Add stock"}
                              </button>
                            </form>
                          </td>
                        </tr>
                      );
                    })}
                    {!pageMedicines.length && (
                      <tr>
                        <td className="px-5 py-14 text-center text-sm text-slate-500" colSpan={5}>
                          <TriangleAlert className="mx-auto mb-2 h-5 w-5 text-[#00877F]" />
                          No medicines match your search or filter.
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
    </div>
  );
}
