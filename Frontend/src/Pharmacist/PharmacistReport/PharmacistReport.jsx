import { useMemo, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  ChevronsUpDown,
  FileSpreadsheet,
  IndianRupee,
  PackageSearch,
  Printer,
  Search,
  TrendingUp,
  X,
} from "lucide-react";
import { CustomFilterSelect, GlassMetric } from "../Medicine/CatalogueUI";

const REPORTS = [
  {
    name: "Sales summary",
    description: "Revenue, discounts and transaction totals",
    period: "Daily · Weekly · Monthly",
    availability: "Updated today",
    category: "today",
  },
  {
    name: "Medicine movement",
    description: "Fast-moving and slow-moving products",
    period: "Last 30 days",
    availability: "Updated today",
    category: "today",
  },
  {
    name: "Inventory valuation",
    description: "Current stock value by medicine category",
    period: "As of today",
    availability: "Updated today",
    category: "today",
  },
  {
    name: "Expiry & wastage",
    description: "Expiring batches and recorded stock write-offs",
    period: "Last 90 days",
    availability: "Updated yesterday",
    category: "yesterday",
  },
  {
    name: "Supplier performance",
    description: "Order fulfilment and supplier lead times",
    period: "Last 6 months",
    availability: "Updated yesterday",
    category: "yesterday",
  },
];

export default function PharmacistReport() {
  const [query, setQuery] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");

  const filteredReports = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return REPORTS.filter((report) => {
      const matchesQuery = !normalizedQuery || [
        report.name,
        report.description,
        report.period,
        report.availability,
      ].some((value) => value.toLowerCase().includes(normalizedQuery));
      const matchesFilter = availabilityFilter === "all" || report.category === availabilityFilter;
      return matchesQuery && matchesFilter;
    });
  }, [availabilityFilter, query]);

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={IndianRupee}
          label="Sales This Month"
          tone="teal"
          trend="+9.2% vs last month"
          value="₹6.42L"
        />
        <GlassMetric
          icon={BarChart3}
          label="Orders Fulfilled"
          tone="blue"
          trend="Across 26 operating days"
          value="1,248"
        />
        <GlassMetric
          icon={TrendingUp}
          label="Stock Turnover"
          tone="cyan"
          trend="+0.6× this quarter"
          value="4.8×"
        />
        <GlassMetric
          icon={PackageSearch}
          label="Inventory Value"
          tone="navyTeal"
          trend="Current on-hand stock"
          value="₹3.86L"
        />
      </section>

      <section
        className="relative z-20 rounded-[20px] border border-white/90 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md print:hidden sm:p-5"
        style={{
          background: "linear-gradient(135deg, rgba(232,241,252,0.48) 0%, rgba(255,255,255,0.97) 50%, rgba(215,245,240,0.58) 100%)",
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -10px rgba(0, 135, 127, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[20px]">
          <div className="absolute -bottom-24 -right-12 h-48 w-72 rounded-full bg-teal-100/45 blur-sm" />
        </div>
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:flex-wrap">
            <label className="flex h-10 w-full min-w-[220px] items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/95 px-4 shadow-[0_2px_8px_-4px_rgba(8,43,89,0.09)] transition focus-within:border-[#00877F] focus-within:ring-4 focus-within:ring-[#00A99D]/15 sm:w-80">
              <Search className="h-4 w-4 shrink-0 text-[#00877F]" strokeWidth={2} />
              <input
                aria-label="Search reports"
                className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search report name, description, period..."
                value={query}
              />
              {query && (
                <button
                  aria-label="Clear search"
                  className="cursor-pointer text-slate-400 hover:text-[#082B59]"
                  onClick={() => setQuery("")}
                  type="button"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>

            <CustomFilterSelect
              icon={CalendarDays}
              label="Availability"
              onChange={setAvailabilityFilter}
              options={[
                { value: "all", label: "All Updates" },
                { value: "today", label: "Updated Today" },
                { value: "yesterday", label: "Updated Yesterday" },
              ]}
              value={availabilityFilter}
            />
          </div>

          <button
            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
            onClick={() => window.print()}
            type="button"
          >
            <Printer className="h-4 w-4" strokeWidth={2} />
            Export Report
          </button>
        </div>
      </section>

      <section
        className="relative z-10 rounded-[20px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 backdrop-blur-md print:shadow-none"
        style={{
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div className="flex flex-col justify-between gap-3 rounded-t-[20px] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73] shadow-[0_6px_12px_-6px_rgba(0,135,127,0.35)]">
              <FileSpreadsheet className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Reports & Analytics</h3>
              <span className="text-xs font-medium text-slate-500">({filteredReports.length} reports)</span>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#087EBD]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#082B59]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#087EBD]" />
            Pharmacy performance summaries
          </span>
        </div>

        <div className="px-4 pb-4 sm:px-5">
          <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-separate border-spacing-0 text-left">
                <thead className="bg-[#082B59]">
                  <tr>
                    {[
                      { label: "Report", sortable: true },
                      { label: "Description", sortable: false },
                      { label: "Reporting Period", sortable: true },
                      { label: "Availability", sortable: true },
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
                  {filteredReports.map((report) => {
                    const isToday = report.category === "today";
                    return (
                      <tr className="group transition hover:bg-[#f2f6fb]" key={report.name}>
                        <td className="border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59]">
                              <BarChart3 className="h-4 w-4" strokeWidth={2} />
                            </span>
                            <span className="text-xs font-bold text-[#082B59]">{report.name}</span>
                          </div>
                        </td>
                        <td className="border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600 group-last:border-b-0 sm:px-5">
                          {report.description}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <span className="inline-flex rounded-full bg-[#e9f5fc] px-3 py-1 text-[11px] font-semibold text-[#087EBD]">
                            {report.period}
                          </span>
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
                              isToday ? "bg-[#e0f7ee] text-[#0f7a4f]" : "bg-[#eaf1fa] text-[#082B59]"
                            }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${isToday ? "bg-[#00A99D]" : "bg-[#082B59]"}`} />
                            {report.availability}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {!filteredReports.length && (
                    <tr>
                      <td className="px-5 py-12 text-center text-sm text-slate-500" colSpan={4}>
                        No reports match your search or filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs font-medium text-slate-500 sm:px-5">
          <span>Showing {filteredReports.length} of {REPORTS.length} reports</span>
          <span className="text-[#00877F]">Ready to print / export</span>
        </div>
      </section>
    </div>
  );
}
