import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  Box,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  FileUp,
  LayoutGrid,
  Package,
  Pill,
  Search,
  Table2,
  Trash2,
  TrendingUp,
  TriangleAlert,
  X,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

const statusStyles = {
  Active: "bg-emerald-50 text-emerald-700",
  "Low Stock": "bg-amber-50 text-amber-700",
  Expired: "bg-rose-50 text-rose-700",
  Inactive: "bg-slate-100 text-slate-600",
};

function StatusBadge({ status }) {
  const dotColor = status === "Active" ? "bg-emerald-500" : status === "Low Stock" ? "bg-amber-500" : status === "Expired" ? "bg-rose-500" : "bg-slate-400";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[status]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />{status}
    </span>
  );
}

function formatPackSize(packSize) {
  const units = Number(packSize);
  return Number.isInteger(units) && units > 0 ? `${units} units / pack` : packSize || "—";
}

function MedicineThumbnail({ medicine }) {
  return (
    <span className="flex h-9 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-teal-50 text-teal-700">
      {medicine.images[0]
        ? <img alt="" className="h-full w-full object-cover" src={resolveMediaUrl(medicine.images[0])} />
        : <Pill className="h-5 w-5" />}
    </span>
  );
}

function Metric({ label, value, trend, icon: Icon, tone, direction = "up" }) {
  const tones = {
    teal: {
      cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(204,244,237,0.52) 100%)",
      cardShadow: "0 14px 32px -18px rgba(13, 148, 136, 0.28), 0 4px 14px -6px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
      ring: "ring-teal-100/70",
      iconWrap: "bg-gradient-to-br from-[#e2faf5] to-[#b8ece3] text-[#0d9488] shadow-[0_8px_16px_-8px_rgba(13,148,136,0.45),inset_0_1px_0_rgba(255,255,255,0.95)]",
      footer: "text-[#0f766e]",
      waveOuter: "rgba(153, 230, 219, 0.40)",
      waveInner: "rgba(193, 240, 232, 0.56)",
    },
    blue: {
      cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(212,231,255,0.56) 100%)",
      cardShadow: "0 14px 32px -18px rgba(37, 99, 235, 0.26), 0 4px 14px -6px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
      ring: "ring-blue-100/70",
      iconWrap: "bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#1d4ed8] shadow-[0_8px_16px_-8px_rgba(37,99,235,0.42),inset_0_1px_0_rgba(255,255,255,0.95)]",
      footer: "text-[#1d4ed8]",
      waveOuter: "rgba(166, 203, 255, 0.40)",
      waveInner: "rgba(202, 224, 255, 0.56)",
    },
    amber: {
      cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(255,233,209,0.56) 100%)",
      cardShadow: "0 14px 32px -18px rgba(217, 119, 6, 0.24), 0 4px 14px -6px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
      ring: "ring-amber-100/75",
      iconWrap: "bg-gradient-to-br from-[#fff3e2] to-[#ffdfbc] text-[#b45309] shadow-[0_8px_16px_-8px_rgba(217,119,6,0.38),inset_0_1px_0_rgba(255,255,255,0.95)]",
      footer: "text-[#b45309]",
      waveOuter: "rgba(253, 212, 170, 0.44)",
      waveInner: "rgba(254, 231, 204, 0.58)",
    },
    rose: {
      cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(255,220,231,0.56) 100%)",
      cardShadow: "0 14px 32px -18px rgba(225, 29, 72, 0.24), 0 4px 14px -6px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
      ring: "ring-rose-100/75",
      iconWrap: "bg-gradient-to-br from-[#ffe6ec] to-[#ffc9d6] text-[#e11d48] shadow-[0_8px_16px_-8px_rgba(225,29,72,0.38),inset_0_1px_0_rgba(255,255,255,0.95)]",
      footer: "text-[#be123c]",
      waveOuter: "rgba(251, 182, 201, 0.42)",
      waveInner: "rgba(253, 212, 224, 0.56)",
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
            <p className="mt-1.5 text-3xl font-extrabold leading-none tracking-tight text-[#0f1f3d]">{value}</p>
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

function FilterSelect({ label, value, options, onChange }) {
  return (
    <label className="min-w-[135px] flex-1 text-[10px] font-semibold text-slate-500">
      {label}
      <select
        className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
        onChange={onChange}
        value={value}
      >
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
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
  const [pageSize, setPageSize] = useState(5);
  const [selectedIds, setSelectedIds] = useState([]);
  const [notice, setNotice] = useState("");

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
        generic: medicine.genericName || "—",
        type: medicine.medicineType || "—",
        strength: formatPackSize(medicine.packSize),
        stock,
        price: Number(medicine.sellingPrice ?? medicine.packPrice ?? 0),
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
    const rows = [
      ["Medicine Code", "Medicine Name", "Generic Name", "Category", "Type", "Units per Pack", "Stock Units", "Price per Pack", "Status"],
      ...filteredMedicines.map(({ code, name, generic, category: itemCategory, type: itemType, strength, stock, price, status: itemStatus }) => [
        code, name, generic, itemCategory, itemType, strength, stock, price, itemStatus,
      ]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "medicine-list.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (event) => {
    const file = event.target.files?.[0];
    if (file) setNotice(`${file.name} selected. CSV import is not available yet.`);
    event.target.value = "";
  };

  const showActionNotice = (action, medicine) => {
    setNotice(`${action} is not available for ${medicine.name} yet.`);
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-teal-100 bg-gradient-to-r from-[#effbfc] via-[#f3fbff] to-white p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-6 -top-20 h-52 w-52 rounded-full border-[26px] border-teal-100/50" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-100 text-teal-700"><Pill className="h-7 w-7" /></span>
            <div>
              <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wider text-teal-700 ring-1 ring-teal-100">Live database</div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">All Medicines</h2>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">Manage and view medicines in the pharmacy inventory.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 self-start sm:self-center">
            <Link to="/pharmacist/inventory" className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-xs font-bold text-teal-700 transition hover:bg-teal-50">
              Manage Stock
            </Link>
            <Link to="/pharmacist/medicines/add" className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-teal-700/20 transition hover:bg-teal-700">
              <span className="text-base leading-none">+</span> Add Medicine
            </Link>
          </div>
        </div>
      </section>

      {loadError && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">{loadError}</p>}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Total Medicines" value={medicines.length} trend="+ records" icon={Pill} tone="teal" />
        <Metric label="In Stock" value={inStockCount} trend="+ with stock" icon={Box} tone="blue" />
        <Metric label="Low Stock" value={lowStockCount} trend="below 20 units" icon={AlertTriangle} tone="amber" direction="down" />
        <Metric label="Expired" value={expiredCount} trend="past expiry date" icon={CalendarDays} tone="rose" direction="down" />
      </section>

      <section className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm shadow-slate-200/40 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end">
          <label className="flex h-10 min-w-[210px] flex-[1.5] items-center gap-2 rounded-xl border border-slate-200 px-3">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              aria-label="Search medicines"
              className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
              onChange={updateFilter(setQuery)}
              placeholder="Search by name, generic name..."
              value={query}
            />
            {query && <button aria-label="Clear search" className="text-slate-400 hover:text-slate-700" onClick={() => setQuery("")} type="button"><X className="h-3.5 w-3.5" /></button>}
          </label>
          <FilterSelect label="CATEGORY" value={category} onChange={updateFilter(setCategory)} options={[
            { value: "", label: "All Categories" },
            ...Array.from(new Set(medicines.map((medicine) => medicine.category).filter(Boolean))).sort().map((value) => ({ value, label: value })),
          ]} />
          <FilterSelect label="TYPE" value={type} onChange={updateFilter(setType)} options={[
            { value: "", label: "All Types" },
            ...Array.from(new Set(medicines.map((medicine) => medicine.medicineType).filter(Boolean))).sort().map((value) => ({ value, label: value })),
          ]} />
          <FilterSelect label="STATUS" value={status} onChange={updateFilter(setStatus)} options={[
            { value: "", label: "All Status" },
            { value: "Active", label: "Active" },
            { value: "Low Stock", label: "Low Stock" },
            { value: "Expired", label: "Expired" },
            { value: "Inactive", label: "Inactive" },
          ]} />
          <FilterSelect label="SORT BY" value={sort} onChange={updateFilter(setSort)} options={[
            { value: "recent", label: "Recently Added" },
            { value: "name", label: "Name (A–Z)" },
            { value: "stock", label: "Stock (low first)" },
          ]} />
          <div className="flex h-10 shrink-0 items-center self-end rounded-xl border border-slate-200 p-1">
            <button aria-label="Table view" aria-pressed={view === "table"} title="Table view" className={`flex h-8 w-9 items-center justify-center rounded-lg transition ${view === "table" ? "bg-teal-600 text-white" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setView("table")}><Table2 className="h-4 w-4" /></button>
            <button aria-label="Card view" aria-pressed={view === "cards"} title="Card view" className={`flex h-8 w-9 items-center justify-center rounded-lg transition ${view === "cards" ? "bg-teal-600 text-white" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setView("cards")}><LayoutGrid className="h-4 w-4" /></button>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="rounded-lg bg-teal-50 p-2 text-teal-700"><Package className="h-4 w-4" /></span>
            <div><h3 className="text-sm font-bold text-slate-800">Medicine List <span className="font-medium text-slate-500">({filteredMedicines.length} records)</span></h3><p className="mt-0.5 text-[10px] text-slate-500">{selectedIds.length ? `${selectedIds.length} selected` : "Medicine catalogue"}</p></div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-teal-200 px-3 py-2 text-[10px] font-semibold text-teal-700 transition hover:bg-teal-50">
              <FileUp className="h-3.5 w-3.5" /> Import CSV
              <input accept=".csv,text/csv" className="sr-only" onChange={handleImport} type="file" />
            </label>
            <button onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 px-3 py-2 text-[10px] font-semibold text-teal-700 transition hover:bg-teal-50"><Download className="h-3.5 w-3.5" /> Export CSV</button>
            <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 px-3 py-2 text-[10px] font-semibold text-teal-700 transition hover:bg-teal-50"><FileDown className="h-3.5 w-3.5" /> Export PDF</button>
          </div>
        </div>

        {notice && (
          <div className="flex items-center justify-between gap-3 border-b border-blue-100 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-800">
            <span>{notice}</span><button aria-label="Dismiss message" onClick={() => setNotice("")}><X className="h-3.5 w-3.5" /></button>
          </div>
        )}

        {isLoading ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading medicines…</p>
        ) : view === "table" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left">
              <thead className="bg-slate-50/80">
                <tr>
                  <th className="w-10 px-4 py-3"><input aria-label="Select all medicines on page" checked={allVisibleSelected} className="h-4 w-4 rounded border-slate-300 accent-teal-600" onChange={toggleAllVisible} type="checkbox" /></th>
                  {["Image", "Medicine name", "Generic name", "Category", "Type", "Units per pack", "Stock units", "Price / pack (₹)", "Status", "Actions"].map((heading) => <th key={heading} className="whitespace-nowrap px-3 py-3 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">{heading}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageMedicines.map((medicine) => (
                  <tr key={medicine.id} className="transition hover:bg-slate-50/70">
                    <td className="px-4 py-3"><input aria-label={`Select ${medicine.name}`} checked={selectedIds.includes(medicine.id)} className="h-4 w-4 rounded border-slate-300 accent-teal-600" onChange={() => setSelectedIds((current) => current.includes(medicine.id) ? current.filter((id) => id !== medicine.id) : [...current, medicine.id])} type="checkbox" /></td>
                    <td className="px-3 py-2.5"><MedicineThumbnail medicine={medicine} /></td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs font-semibold text-slate-800">{medicine.name}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600">{medicine.generic}</td>
                    <td className="px-3 py-2.5"><span className="inline-flex whitespace-nowrap rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-semibold text-teal-700">{medicine.category}</span></td>
                    <td className="px-3 py-2.5"><span className="inline-flex whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">{medicine.type}</span></td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600">{medicine.strength}</td>
                    <td className={`px-3 py-2.5 text-xs font-semibold ${medicine.stock < 20 ? "text-amber-700" : "text-slate-700"}`}>{medicine.stock}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs font-medium text-slate-700">{medicine.price.toFixed(2)}</td>
                    <td className="px-3 py-2.5"><StatusBadge status={medicine.status} /></td>
                    <td className="px-3 py-2.5"><div className="flex items-center gap-1.5">
                      <button aria-label={`Edit ${medicine.name}`} className="rounded-lg bg-teal-50 p-2 text-teal-700 transition hover:bg-teal-100" onClick={() => showActionNotice("Edit", medicine)}><Pill className="h-3.5 w-3.5" /></button>
                      <button aria-label={`Delete ${medicine.name}`} className="rounded-lg bg-rose-50 p-2 text-rose-600 transition hover:bg-rose-100" onClick={() => showActionNotice("Delete", medicine)}><Trash2 className="h-3.5 w-3.5" /></button>
                    </div></td>
                  </tr>
                ))}
                {pageMedicines.length === 0 && <tr><td className="px-5 py-14 text-center text-sm text-slate-500" colSpan={11}><TriangleAlert className="mx-auto mb-2 h-5 w-5 text-slate-400" />No medicines match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {pageMedicines.map((medicine) => (
              <article key={medicine.id} className="rounded-xl border border-slate-200 p-4 transition hover:border-teal-200 hover:shadow-sm">
                <div className="flex items-start gap-3">
                  <MedicineThumbnail medicine={medicine} />
                  <div className="min-w-0 flex-1"><h4 className="truncate text-sm font-semibold text-slate-800">{medicine.name}</h4><p className="mt-1 truncate text-xs text-slate-500">{medicine.generic}</p></div>
                  <StatusBadge status={medicine.status} />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
                  <div><p className="text-[10px] text-slate-400">Category / Type</p><p className="mt-1 font-medium text-slate-700">{medicine.category} · {medicine.type}</p></div>
                  <div><p className="text-[10px] text-slate-400">Units per pack / Stock units</p><p className="mt-1 font-medium text-slate-700">{medicine.strength} · {medicine.stock}</p></div>
                  <div className="col-span-2"><p className="text-[10px] text-slate-400">Price / pack</p><p className="mt-1 font-semibold text-slate-800">₹{medicine.price.toFixed(2)}</p></div>
                </div>
              </article>
            ))}
            {pageMedicines.length === 0 && <p className="col-span-full py-12 text-center text-sm text-slate-500">No medicines match these filters.</p>}
          </div>
        )}

        <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-[10px] text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span>Showing {firstRecord}–{lastRecord} of {filteredMedicines.length} records</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button aria-label="Previous page" disabled={currentPage === 1} className="rounded-lg border border-slate-200 p-1.5 disabled:cursor-not-allowed disabled:opacity-40" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}><ChevronLeft className="h-3.5 w-3.5" /></button>
            <span className="min-w-7 rounded-lg bg-teal-600 px-2 py-1.5 text-center font-bold text-white">{currentPage}</span>
            <span className="px-1">of {pageCount}</span>
            <button aria-label="Next page" disabled={currentPage >= pageCount} className="rounded-lg border border-slate-200 p-1.5 disabled:cursor-not-allowed disabled:opacity-40" onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}><ChevronRight className="h-3.5 w-3.5" /></button>
            <label className="ml-2 flex items-center gap-1.5">Items per page
              <select className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] text-slate-700 outline-none" onChange={(event) => { setPageSize(Number(event.target.value)); setCurrentPage(1); }} value={pageSize}>
                <option value={5}>5</option><option value={10}>10</option>
              </select>
            </label>
          </div>
        </div>
      </section>
      <p className="text-center text-[10px] text-slate-400">Medicine details, stock counts, and pricing are loaded from the database.</p>
    </div>
  );
}
