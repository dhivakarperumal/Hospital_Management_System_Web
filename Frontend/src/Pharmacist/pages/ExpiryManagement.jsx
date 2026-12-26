import { useEffect, useMemo, useState } from "react";
import { CalendarClock, CircleAlert, PackageX, Search } from "lucide-react";
import api from "../../api";
import { MetricCard, PageHeading } from "../components/SectionPage";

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
  Expired: "bg-rose-50 text-rose-700",
  Critical: "bg-rose-50 text-rose-700",
  "Expiring soon": "bg-amber-50 text-amber-700",
  Monitor: "bg-blue-50 text-blue-700",
  "Missing date": "bg-slate-100 text-slate-600",
};

export default function ExpiryManagement() {
  const [medicines, setMedicines] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const today = localDateString();

  useEffect(() => {
    let cancelled = false;
    api.get("/medicines")
      .then(({ data }) => {
        if (!cancelled) setMedicines(data.medicines || []);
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

  return (
    <div className="animate-in fade-in space-y-5">
      <PageHeading
        title="Expiry Management"
        description="Review stocked medicines by expiry date and find expired stock, upcoming expiries, and missing dates."
        action={{ label: "Expiry report", onClick: () => window.print() }}
      />

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Expiring in 30 days" value={within30Days} change="Prioritise for review" icon={CircleAlert} tone="rose" />
        <MetricCard label="Expiring in 90 days" value={within90Days} change="Includes the next 30 days" icon={CalendarClock} tone="amber" />
        <MetricCard label="Expired medicines" value={expiredCount} change="Stock with past expiry dates" icon={PackageX} tone="teal" />
        <MetricCard label="Missing expiry date" value={missingExpiryCount} change="Stock requiring date details" icon={CalendarClock} tone="blue" />
      </section>

      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">{error}</p>}

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Stock expiry schedule</h3>
            <p className="mt-1 text-xs text-slate-500">{filteredMedicines.length} of {expiringMedicines.length} stocked medicines</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 sm:w-56">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                aria-label="Search expiry records"
                className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search medicine or code"
                value={query}
              />
            </label>
            <select
              aria-label="Filter expiry records"
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
              onChange={(event) => setFilter(event.target.value)}
              value={filter}
            >
              <option value="all">All stocked medicines</option>
              <option value="expired">Expired</option>
              <option value="30">Expiring within 30 days</option>
              <option value="90">Expiring within 90 days</option>
              <option value="later">Beyond 90 days</option>
              <option value="missing">Missing expiry date</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading expiry details…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-slate-50/80">
                <tr>
                  {["Medicine", "Medicine code", "Stock units (individual)", "Expiry date", "Time left", "Priority"].map((heading) => (
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500 sm:px-5" key={heading}>{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMedicines.map((medicine) => (
                  <tr className="transition hover:bg-slate-50/70" key={medicine.id}>
                    <td className="px-4 py-3.5 sm:px-5">
                      <p className="text-xs font-semibold text-slate-800">{medicine.name}</p>
                      {medicine.genericName && <p className="mt-0.5 text-[10px] text-slate-500">{medicine.genericName}</p>}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 sm:px-5">{medicine.code || "—"}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 sm:px-5">{Number(medicine.stockQuantity || 0).toLocaleString()}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 sm:px-5">{formatDate(medicine.expiryDate)}</td>
                    <td className={`px-4 py-3.5 text-xs font-medium sm:px-5 ${medicine.days !== null && medicine.days <= 30 ? "text-rose-700" : "text-slate-600"}`}>{getTimeLeft(medicine.days)}</td>
                    <td className="px-4 py-3.5 sm:px-5">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${priorityStyles[medicine.priority]}`}>{medicine.priority}</span>
                    </td>
                  </tr>
                ))}
                {!filteredMedicines.length && (
                  <tr>
                    <td className="px-5 py-12 text-center text-sm text-slate-500" colSpan={6}>
                      {expiringMedicines.length
                        ? "No stocked medicines match this search or filter."
                        : "No stocked medicines are available to track."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
