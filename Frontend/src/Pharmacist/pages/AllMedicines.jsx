import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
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
  TriangleAlert,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";

const demoMedicines = [
  { id: 1, name: "Amoxicillin", generic: "Amoxicillin", category: "Antibiotics", type: "Capsule", strength: "500 mg", stock: 320, price: 120, status: "Active", tone: "bg-rose-100 text-rose-700" },
  { id: 2, name: "Paracetamol", generic: "Paracetamol", category: "Pain Relief", type: "Tablet", strength: "650 mg", stock: 540, price: 45, status: "Active", tone: "bg-blue-100 text-blue-700" },
  { id: 3, name: "Metformin", generic: "Metformin", category: "Antidiabetic", type: "Tablet", strength: "500 mg", stock: 210, price: 60, status: "Active", tone: "bg-violet-100 text-violet-700" },
  { id: 4, name: "Vitamin D3", generic: "Cholecalciferol", category: "Vitamins", type: "Tablet", strength: "1000 IU", stock: 180, price: 75, status: "Active", tone: "bg-amber-100 text-amber-700" },
  { id: 5, name: "Cefixime", generic: "Cefixime", category: "Antibiotics", type: "Suspension", strength: "100 mg/5ml", stock: 15, price: 98, status: "Low Stock", tone: "bg-sky-100 text-sky-700" },
  { id: 6, name: "Cetirizine", generic: "Cetirizine", category: "Allergy Relief", type: "Tablet", strength: "10 mg", stock: 68, price: 32, status: "Low Stock", tone: "bg-fuchsia-100 text-fuchsia-700" },
  { id: 7, name: "Azithromycin", generic: "Azithromycin", category: "Antibiotics", type: "Tablet", strength: "500 mg", stock: 110, price: 86, status: "Active", tone: "bg-orange-100 text-orange-700" },
  { id: 8, name: "Omeprazole", generic: "Omeprazole", category: "Gastro Care", type: "Capsule", strength: "20 mg", stock: 154, price: 55, status: "Active", tone: "bg-indigo-100 text-indigo-700" },
  { id: 9, name: "Insulin Glargine", generic: "Insulin Glargine", category: "Diabetes Care", type: "Injection", strength: "100 IU/ml", stock: 8, price: 640, status: "Low Stock", tone: "bg-cyan-100 text-cyan-700" },
  { id: 10, name: "Aspirin", generic: "Acetylsalicylic acid", category: "Pain Relief", type: "Tablet", strength: "75 mg", stock: 0, price: 24, status: "Expired", tone: "bg-emerald-100 text-emerald-700" },
];

const statusStyles = {
  Active: "bg-emerald-50 text-emerald-700",
  "Low Stock": "bg-amber-50 text-amber-700",
  Expired: "bg-rose-50 text-rose-700",
};

function StatusBadge({ status }) {
  const dotColor = status === "Active" ? "bg-emerald-500" : status === "Low Stock" ? "bg-amber-500" : "bg-rose-500";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[status]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />{status}
    </span>
  );
}

function MedicineThumbnail({ medicine }) {
  return (
    <span className={`flex h-9 w-11 shrink-0 items-center justify-center rounded-lg ${medicine.tone}`}>
      <Pill className="h-5 w-5" />
    </span>
  );
}

function Metric({ label, value, trend, icon: Icon, tone, direction = "up" }) {
  const tones = {
    teal: "bg-teal-50 text-teal-700",
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
  };
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-200/40 sm:p-5">
      <div className="pointer-events-none absolute -bottom-8 -right-6 h-24 w-24 rounded-full bg-slate-50" />
      <div className="relative flex items-center gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tones[tone]}`}><Icon className="h-5 w-5" /></span>
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium text-slate-500">{label}</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-2">
            <span className="text-xl font-bold tracking-tight text-slate-900">{value}</span>
            <span className={`inline-flex items-center text-[10px] font-semibold ${direction === "down" ? "text-rose-600" : "text-emerald-600"}`}>
              {direction === "down" ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />}{trend}
            </span>
          </div>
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

  const filteredMedicines = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const medicines = demoMedicines.filter((medicine) => {
      const matchesSearch = !normalizedQuery || [
        medicine.name,
        medicine.generic,
        medicine.category,
        medicine.type,
        medicine.strength,
      ].some((value) => value.toLowerCase().includes(normalizedQuery));
      return matchesSearch
        && (!category || medicine.category === category)
        && (!type || medicine.type === type)
        && (!status || medicine.status === status);
    });

    if (sort === "name") medicines.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "stock") medicines.sort((a, b) => a.stock - b.stock);
    return medicines;
  }, [category, query, sort, status, type]);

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
      ["Medicine Name", "Generic Name", "Category", "Type", "Strength", "Stock", "Price", "Status"],
      ...filteredMedicines.map(({ name, generic, category: itemCategory, type: itemType, strength, stock, price, status: itemStatus }) => [
        name, generic, itemCategory, itemType, strength, stock, price, itemStatus,
      ]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "medicine-list-preview.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (event) => {
    const file = event.target.files?.[0];
    if (file) setNotice(`${file.name} selected. Import is UI preview only.`);
    event.target.value = "";
  };

  const showActionNotice = (action, medicine) => {
    setNotice(`${action} for ${medicine.name} is a UI preview only.`);
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-teal-100 bg-gradient-to-r from-[#effbfc] via-[#f3fbff] to-white p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-6 -top-20 h-52 w-52 rounded-full border-[26px] border-teal-100/50" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-100 text-teal-700"><Pill className="h-7 w-7" /></span>
            <div>
              <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wider text-teal-700 ring-1 ring-teal-100">Sample data · UI preview</div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">All Medicines</h2>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">Manage and view medicines in the pharmacy inventory.</p>
            </div>
          </div>
          <Link to="/pharmacist/medicines/add" className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-teal-700/20 transition hover:bg-teal-700 sm:self-center">
            <span className="text-base leading-none">+</span> Add Medicine
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Total Medicines" value="2,450" trend="8.2%" icon={Pill} tone="teal" />
        <Metric label="In Stock" value="1,820" trend="5.1%" icon={Package} tone="blue" />
        <Metric label="Low Stock" value="28" trend="12%" icon={AlertTriangle} tone="amber" direction="down" />
        <Metric label="Expired" value="12" trend="0%" icon={CalendarDays} tone="rose" direction="down" />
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
            ...Array.from(new Set(demoMedicines.map((medicine) => medicine.category))).sort().map((value) => ({ value, label: value })),
          ]} />
          <FilterSelect label="TYPE" value={type} onChange={updateFilter(setType)} options={[
            { value: "", label: "All Types" },
            ...Array.from(new Set(demoMedicines.map((medicine) => medicine.type))).sort().map((value) => ({ value, label: value })),
          ]} />
          <FilterSelect label="STATUS" value={status} onChange={updateFilter(setStatus)} options={[
            { value: "", label: "All Status" },
            { value: "Active", label: "Active" },
            { value: "Low Stock", label: "Low Stock" },
            { value: "Expired", label: "Expired" },
          ]} />
          <FilterSelect label="SORT BY" value={sort} onChange={updateFilter(setSort)} options={[
            { value: "recent", label: "Recently Added" },
            { value: "name", label: "Name (A–Z)" },
            { value: "stock", label: "Stock (low first)" },
          ]} />
          <div className="flex h-10 shrink-0 items-center self-end rounded-xl border border-slate-200 p-1">
            <button aria-label="Table view" aria-pressed={view === "table"} className={`flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold transition ${view === "table" ? "bg-teal-600 text-white" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setView("table")}><Table2 className="h-3.5 w-3.5" /> Table</button>
            <button aria-label="Card view" aria-pressed={view === "cards"} className={`flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold transition ${view === "cards" ? "bg-teal-600 text-white" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setView("cards")}><LayoutGrid className="h-3.5 w-3.5" /> Cards</button>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="rounded-lg bg-teal-50 p-2 text-teal-700"><Package className="h-4 w-4" /></span>
            <div><h3 className="text-sm font-bold text-slate-800">Medicine List <span className="font-medium text-slate-500">({filteredMedicines.length} preview records)</span></h3><p className="mt-0.5 text-[10px] text-slate-500">{selectedIds.length ? `${selectedIds.length} selected` : "Medicine catalogue preview"}</p></div>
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

        {view === "table" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left">
              <thead className="bg-slate-50/80">
                <tr>
                  <th className="w-10 px-4 py-3"><input aria-label="Select all medicines on page" checked={allVisibleSelected} className="h-4 w-4 rounded border-slate-300 accent-teal-600" onChange={toggleAllVisible} type="checkbox" /></th>
                  {["Image", "Medicine name", "Generic name", "Category", "Type", "Strength", "Stock", "Price (₹)", "Status", "Actions"].map((heading) => <th key={heading} className="whitespace-nowrap px-3 py-3 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">{heading}</th>)}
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
                  <div><p className="text-[10px] text-slate-400">Strength / Stock</p><p className="mt-1 font-medium text-slate-700">{medicine.strength} · {medicine.stock}</p></div>
                  <div className="col-span-2"><p className="text-[10px] text-slate-400">Price</p><p className="mt-1 font-semibold text-slate-800">₹{medicine.price.toFixed(2)}</p></div>
                </div>
              </article>
            ))}
            {pageMedicines.length === 0 && <p className="col-span-full py-12 text-center text-sm text-slate-500">No medicines match these filters.</p>}
          </div>
        )}

        <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-[10px] text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span>Showing {firstRecord}–{lastRecord} of {filteredMedicines.length} demo records</span>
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
      <p className="text-center text-[10px] text-slate-400">All medicines, stock counts, and pricing shown are illustrative preview data only.</p>
    </div>
  );
}
