import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Boxes, Package, PackagePlus, PackageX, Pill, Search } from "lucide-react";
import api from "../../api";
import { MetricCard, PageHeading } from "../components/SectionPage";

const MAX_STOCK = 4294967295;
const LOW_STOCK_THRESHOLD = 20;

export default function InventoryManagement() {
  const [medicines, setMedicines] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [query, setQuery] = useState("");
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
      .filter((medicine) => !normalizedQuery || [
        medicine.name,
        medicine.code,
        medicine.genericName,
        medicine.category,
      ].some((value) => String(value || "").toLowerCase().includes(normalizedQuery)))
      .sort((first, second) => (
        Number(first.stockQuantity || 0) - Number(second.stockQuantity || 0)
        || String(first.name).localeCompare(String(second.name))
      ));
  }, [medicines, query]);

  const totalStock = medicines.reduce((total, medicine) => total + Number(medicine.stockQuantity || 0), 0);
  const activeMedicines = medicines.filter((medicine) => medicine.status === "active");
  const lowStockCount = activeMedicines.filter((medicine) => (
    Number(medicine.stockQuantity || 0) < LOW_STOCK_THRESHOLD
  )).length;
  const outOfStockCount = activeMedicines.filter((medicine) => (
    Number(medicine.stockQuantity || 0) === 0
  )).length;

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
      setNotice(`${data.medicine.name} stock updated to ${data.medicine.stockQuantity} units.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update stock.");
    } finally {
      setSavingId("");
    }
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <PageHeading
        title="Inventory Management"
        description="Stock is counted in individual tablets/units, not packs. For 5 packs of 10 tablets, enter 50 units."
      />

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total stock units" value={totalStock.toLocaleString()} change={`Across ${medicines.length} medicines`} icon={Boxes} tone="teal" />
        <MetricCard label="Active medicines" value={activeMedicines.length} change="In the inventory" icon={Pill} tone="blue" />
        <MetricCard label="Low stock items" value={lowStockCount} change={`Below ${LOW_STOCK_THRESHOLD} units`} icon={AlertTriangle} tone="amber" />
        <MetricCard label="Out of stock" value={outOfStockCount} change="Replenishment recommended" icon={PackageX} tone="rose" />
      </section>

      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">{error}</p>}
      {notice && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700" role="status">{notice}</p>}

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Medicine stock</h3>
            <p className="mt-1 text-xs text-slate-500">{filteredMedicines.length} medicines · Stock shown as individual units</p>
          </div>
          <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-slate-200 px-3 sm:max-w-xs">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              aria-label="Search inventory"
              className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search medicine or code"
              value={query}
            />
          </label>
        </div>

        {isLoading ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading inventory…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left">
              <thead className="bg-slate-50/80">
                <tr>
                  {["Medicine", "Code", "Category", "Current stock (units)", "Add stock"].map((heading) => (
                    <th key={heading} className="px-4 py-3 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500 sm:px-5">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMedicines.map((medicine) => {
                  const stock = Number(medicine.stockQuantity || 0);
                  const isLowStock = medicine.status === "active" && stock < LOW_STOCK_THRESHOLD;
                  return (
                    <tr key={medicine.id} className="transition hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 sm:px-5">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700"><Pill className="h-4 w-4" /></span>
                          <div>
                            <p className="text-xs font-semibold text-slate-800">{medicine.name}</p>
                            {medicine.genericName && <p className="mt-0.5 text-[10px] text-slate-500">{medicine.genericName}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 sm:px-5">{medicine.code}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 sm:px-5">{medicine.category || "—"}</td>
                      <td className={`px-4 py-3.5 text-xs font-semibold sm:px-5 ${isLowStock ? "text-amber-700" : "text-slate-700"}`}>
                        <span className="inline-flex items-center gap-2">
                          <Package className="h-3.5 w-3.5" />
                          {stock} units
                          {isLowStock && <span className="rounded-full bg-amber-50 px-2 py-1 text-[9px] font-semibold text-amber-700">Low stock</span>}
                          {medicine.status === "inactive" && <span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-semibold text-slate-600">Inactive</span>}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 sm:px-5">
                        <form className="flex items-center gap-2" onSubmit={(event) => addStock(event, medicine)}>
                          <input
                            aria-label={`Units to add for ${medicine.name}`}
                            className="h-9 w-24 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-700 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                            max={MAX_STOCK - stock}
                            min="1"
                            onChange={(event) => setQuantities((current) => ({ ...current, [medicine.id]: event.target.value }))}
                            placeholder="Units"
                            required
                            step="1"
                            type="number"
                            value={quantities[medicine.id] || ""}
                          />
                          <button
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-600 px-3 text-[10px] font-bold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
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
                {!filteredMedicines.length && (
                  <tr><td className="px-5 py-12 text-center text-sm text-slate-500" colSpan={5}>No medicines found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
