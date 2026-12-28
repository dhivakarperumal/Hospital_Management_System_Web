import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { ChevronDown, ChevronLeft, ChevronRight, ClipboardList, Eye, LoaderCircle, Pencil, Plus, Search, Trash2, Wrench } from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

const STATUSES = ["Available", "Assigned", "In Use", "Under Maintenance", "Under Repair", "Out of Service"];

function StatusBadge({ children }) {
  const tone = children === "Available" ? "bg-emerald-50 text-emerald-700"
    : children === "In Use" || children === "Assigned" ? "bg-blue-50 text-blue-700"
      : children === "Under Maintenance" || children === "Under Repair" ? "bg-amber-50 text-amber-700"
        : "bg-rose-50 text-rose-700";
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${tone}`}>{children}</span>;
}

export default function AllEquipment({ basePath = "/admin/equipment" }) {
  const [hospitals, setHospitals] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState({ search: "", hospitalId: "", categoryId: "", department: "", status: "", purchaseFrom: "", purchaseTo: "" });
  const [applied, setApplied] = useState(filters);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ sortBy: "createdAt", sortOrder: "desc" });
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/equipment/hospitals")
      .then(({ data }) => {
        if (!active) return;
        const available = data?.data || [];
        setHospitals(available);
        if (available.length === 1) {
          setFilters((current) => ({ ...current, hospitalId: available[0].id }));
          setApplied((current) => ({ ...current, hospitalId: available[0].id }));
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Hospitals could not be loaded.");
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    api.get("/equipment/categories", { params: applied.hospitalId ? { hospitalId: applied.hospitalId } : {} })
      .then(({ data }) => active && setCategories(data?.data?.categories || []))
      .catch((requestError) => active && setError(requestError.response?.data?.message || "Categories could not be loaded."));
    return () => { active = false; };
  }, [applied.hospitalId]);

  const loadEquipment = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/equipment", {
        params: { ...applied, ...sort, page, pageSize: 10 },
      });
      setRows(data?.data?.equipment || []);
      setPagination(data?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Equipment list could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [applied, page, sort]);

  useEffect(() => { loadEquipment(); }, [loadEquipment]);

  function applyFilters(event) {
    event.preventDefault();
    setPage(1);
    setApplied({ ...filters });
  }

  function changeSort(sortBy) {
    setSort((current) => ({
      sortBy,
      sortOrder: current.sortBy === sortBy && current.sortOrder === "asc" ? "desc" : "asc",
    }));
  }

  async function removeEquipment(equipment) {
    if (!window.confirm(`Remove ${equipment.name} (${equipment.equipmentCode}) from the active equipment list?`)) return;
    setDeleting(equipment.id);
    try {
      const { data } = await api.delete(`/equipment/${equipment.id}`);
      toast.success(data?.message || "Equipment removed.");
      await loadEquipment();
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Equipment could not be removed.");
    } finally {
      setDeleting("");
    }
  }

  const sortButton = (label, key) => (
    <button type="button" onClick={() => changeSort(key)} className="inline-flex items-center gap-1 font-bold hover:text-teal-700">
      {label}<ChevronDown className={`h-3.5 w-3.5 transition ${sort.sortBy === key && sort.sortOrder === "asc" ? "rotate-180" : ""}`} />
    </button>
  );

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <header className="rounded-3xl bg-gradient-to-r from-[#082B59] via-[#086A83] to-[#009F96] p-5 text-white shadow-lg sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15"><Wrench className="h-5 w-5" /></span>
            <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-100">Hospital operations</p><h1 className="mt-1 text-xl font-extrabold sm:text-2xl">Equipment management</h1><p className="mt-1 text-sm text-white/75">Search, review and manage medical and facility assets.</p></div>
          </div>
          <Link to={`${basePath}/add`} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-[#082B59] shadow transition hover:bg-teal-50"><Plus className="h-4 w-4" />Add equipment</Link>
        </div>
      </header>

      <form onSubmit={applyFilters} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-6">
        <label className="relative block xl:col-span-2"><span className="sr-only">Search equipment</span><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} placeholder="Search ID, name, serial, manufacturer" className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10" /></label>
        {hospitals.length > 1 && <select aria-label="Hospital" value={filters.hospitalId} onChange={(e) => setFilters({ ...filters, hospitalId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="">All hospitals</option>{hospitals.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select>}
        <select aria-label="Category" value={filters.categoryId} onChange={(e) => setFilters({ ...filters, categoryId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.hospitalName ? ` · ${c.hospitalName}` : ""}</option>)}</select>
        <input aria-label="Department" value={filters.department} onChange={(e) => setFilters({ ...filters, department: e.target.value })} placeholder="Department" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
        <select aria-label="Equipment status" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="">All statuses</option>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select>
        <div className="flex gap-2"><input aria-label="Purchase date from" type="date" value={filters.purchaseFrom} onChange={(e) => setFilters({ ...filters, purchaseFrom: e.target.value })} className="min-w-0 w-full rounded-xl border border-slate-200 px-2 py-2.5 text-xs" /><input aria-label="Purchase date to" type="date" value={filters.purchaseTo} onChange={(e) => setFilters({ ...filters, purchaseTo: e.target.value })} className="min-w-0 w-full rounded-xl border border-slate-200 px-2 py-2.5 text-xs" /></div>
        <div className="flex gap-2 md:col-span-2 xl:col-span-6">
          <button type="submit" className="rounded-xl bg-[#082B59] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0b3a73]">Apply filters</button>
          <button type="button" onClick={() => { const clean = { search: "", hospitalId: hospitals.length === 1 ? hospitals[0].id : "", categoryId: "", department: "", status: "", purchaseFrom: "", purchaseTo: "" }; setFilters(clean); setApplied(clean); setPage(1); }} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50">Clear</button>
        </div>
      </form>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-800">{error}</div>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5"><div className="flex items-center gap-2 text-sm font-extrabold text-slate-800"><ClipboardList className="h-4 w-4 text-teal-700" />Equipment records</div><span className="text-xs font-semibold text-slate-500">{pagination.total} total</span></div>
        {loading ? <div className="flex min-h-56 items-center justify-center text-sm font-semibold text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin text-teal-700" />Loading equipment...</div>
          : rows.length === 0 ? <div className="flex min-h-56 flex-col items-center justify-center px-6 text-center"><Wrench className="h-8 w-8 text-slate-300" /><p className="mt-3 text-sm font-extrabold text-slate-700">No equipment found</p><p className="mt-1 text-xs text-slate-500">Add a new asset or adjust your filters.</p></div>
            : <div className="overflow-x-auto"><table className="min-w-[1180px] w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr>
                <th className="px-4 py-3">{sortButton("Equipment", "name")}</th>{hospitals.length > 1 && <th className="px-4 py-3">Hospital</th>}<th className="px-4 py-3">{sortButton("Category", "category")}</th><th className="px-4 py-3">{sortButton("Manufacturer", "manufacturer")}</th><th className="px-4 py-3">Serial number</th><th className="px-4 py-3">Department / location</th><th className="px-4 py-3">{sortButton("Purchase date", "purchaseDate")}</th><th className="px-4 py-3">Warranty</th><th className="px-4 py-3">{sortButton("Status", "status")}</th><th className="px-4 py-3 text-right">Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">{rows.map((row) => <tr key={row.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3"><div className="flex items-center gap-3">{row.imageUrl ? <img src={resolveMediaUrl(row.imageUrl)} alt="" className="h-10 w-10 rounded-xl border border-slate-200 object-cover" /> : <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Wrench className="h-4 w-4" /></span>}<div className="min-w-0"><span className="block truncate font-extrabold text-slate-800">{row.name}</span><span className="mt-0.5 block font-mono text-[10px] text-slate-500">{row.equipmentCode}</span></div></div></td>
                {hospitals.length > 1 && <td className="px-4 py-3 font-semibold text-slate-700">{row.hospitalName}</td>}<td className="px-4 py-3 font-semibold text-slate-700">{row.category}</td><td className="px-4 py-3 text-slate-600">{row.manufacturer}</td><td className="px-4 py-3 font-mono text-slate-600">{row.serialNumber}</td>
                <td className="px-4 py-3 text-slate-600"><span className="block">{row.department}</span><span className="mt-0.5 block text-[10px] text-slate-400">{row.location}</span></td><td className="px-4 py-3 text-slate-600">{row.purchaseDate || "—"}</td>
                <td className="px-4 py-3"><span className={`font-bold ${row.warrantyStatus === "Expired" ? "text-rose-600" : row.warrantyStatus === "Active" ? "text-emerald-700" : "text-slate-500"}`}>{row.warrantyStatus}</span></td><td className="px-4 py-3"><StatusBadge>{row.status}</StatusBadge></td>
                <td className="px-4 py-3"><div className="flex justify-end gap-1"><Link title="View equipment" to={`${basePath}/${row.id}`} className="rounded-lg p-2 text-slate-500 hover:bg-teal-50 hover:text-teal-700"><Eye className="h-4 w-4" /></Link><Link title="Edit equipment" to={`${basePath}/${row.id}/edit`} className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Pencil className="h-4 w-4" /></Link><button title="Delete equipment" type="button" disabled={deleting === row.id} onClick={() => removeEquipment(row)} className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50">{deleting === row.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}</button></div></td>
              </tr>)}</tbody>
            </table></div>}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3"><span className="text-xs text-slate-500">Page {pagination.page} of {pagination.totalPages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button><button type="button" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button></div></div>
      </section>
    </div>
  );
}
