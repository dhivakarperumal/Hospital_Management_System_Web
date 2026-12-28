import { useMemo, useState } from "react";
import { ArrowDownToLine, Plus, Search } from "lucide-react";

export function PageHeading({ title, description, action }) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-700">Pharmacy workspace</p>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h2>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-500">{description}</p>
      </div>
      {action && (
        <button
          onClick={action.onClick}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-teal-700/20 transition hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" />
          {action.label}
        </button>
      )}
    </div>
  );
}

export function MetricCard({ label, value, change, icon: Icon, tone = "teal" }) {
  const tones = {
    teal: "bg-teal-50 text-teal-700",
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-200/40 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
          {change && <p className="mt-1 text-[11px] font-medium text-slate-500">{change}</p>}
        </div>
        {Icon && <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}><Icon className="h-5 w-5" /></span>}
      </div>
    </div>
  );
}

export function DataTable({ columns, rows, searchPlaceholder = "Search records..." }) {
  const [query, setQuery] = useState("");
  const filteredRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return rows;
    return rows.filter((row) => row.join(" ").toLowerCase().includes(normalized));
  }, [query, rows]);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-800">Recent records</h3>
          <p className="mt-0.5 text-xs text-slate-500">{filteredRows.length} records shown</p>
        </div>
        <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-slate-200 px-3 sm:w-60">
          <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <input
            aria-label={searchPlaceholder}
            className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400"
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder}
            value={query}
          />
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left">
          <thead className="bg-slate-50/80">
            <tr>
              {columns.map((column) => <th key={column} className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">{column}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRows.length ? filteredRows.map((row, index) => (
              <tr key={`${row[0]}-${index}`} className="transition hover:bg-slate-50/70">
                {row.map((cell, cellIndex) => (
                  <td key={`${cell}-${cellIndex}`} className={`px-5 py-3.5 text-xs ${cellIndex === 0 ? "font-semibold text-slate-800" : "text-slate-600"}`}>
                    {cell}
                  </td>
                ))}
              </tr>
            )) : (
              <tr><td className="px-5 py-10 text-center text-sm text-slate-500" colSpan={columns.length}>No records match your search.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-[11px] text-slate-500">
        <span>Showing {filteredRows.length} of {rows.length} records</span>
        <button className="inline-flex items-center gap-1.5 font-semibold text-teal-700 hover:text-teal-800" onClick={() => window.print()}>
          <ArrowDownToLine className="h-3.5 w-3.5" /> Export
        </button>
      </div>
    </div>
  );
}

export default function SectionPage({ title, description, action, metrics = [], columns, rows, children }) {
  return (
    <div className="animate-in fade-in">
      <PageHeading title={title} description={description} action={action} />
      {metrics.length > 0 && (
        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => <MetricCard key={metric.label} {...metric} />)}
        </div>
      )}
      {children}
      {columns && rows && <DataTable columns={columns} rows={rows} />}
    </div>
  );
}
