import { useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Clock3,
  ClipboardList,
  Eye,
  Plus,
  Search,
  X,
} from "lucide-react";
import FormModal from "../Pharmacist/FormModal";
import {
  CustomFilterSelect,
  GlassMetric,
  PageSizePicker,
} from "../Pharmacist/Medicine/CatalogueUI";

const STATUS_BADGE_MAP = {
  completed: { label: "Completed", className: "bg-[#e0f7ee] text-[#0f7a4f]", dot: "bg-[#00A99D]" },
  in_progress: { label: "In Progress", className: "bg-[#e3f5fc] text-[#087EBD]", dot: "bg-[#087EBD]" },
  pending: { label: "Pending", className: "bg-[#eaf1fa] text-[#082B59]", dot: "bg-[#082B59]" },
};

function StatusBadge({ status }) {
  const style = STATUS_BADGE_MAP[status] || STATUS_BADGE_MAP.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold ${style.className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

export default function LabTestWorkspace({
  sectionLabel,
  title,
  subtitle,
  icon: Icon,
  addButtonLabel,
  codeLabel = "Test ID",
  specimenLabel = "Specimen / Type",
  parameterOptions = [],
}) {
  const [records, setRecords] = useState([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [viewingRecord, setViewingRecord] = useState(null);
  const [form, setForm] = useState({
    patientName: "",
    patientId: "",
    doctorName: "",
    parameter: parameterOptions[0] || "",
    notes: "",
  });

  const filteredRecords = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return records.filter((item) => {
      const matchesQuery = !normalized || [
        item.code,
        item.patientName,
        item.patientId,
        item.doctorName,
        item.parameter,
      ].some((value) => String(value || "").toLowerCase().includes(normalized));
      const matchesStatus = statusFilter === "all" || item.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [query, records, statusFilter]);

  const completedCount = records.filter((item) => item.status === "completed").length;
  const inProgressCount = records.filter((item) => item.status === "in_progress").length;
  const pendingCount = records.filter((item) => item.status === "pending").length;

  const pageCount = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageRecords = filteredRecords.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredRecords.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredRecords.length);

  const openAddModal = () => {
    setForm({
      patientName: "",
      patientId: "",
      doctorName: "",
      parameter: parameterOptions[0] || "",
      notes: "",
    });
    setIsAddOpen(true);
  };

  const handleCreateDraft = (event) => {
    event.preventDefault();
    const nextNumber = String(records.length + 1).padStart(4, "0");
    const prefix = title.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "LAB";
    const nextRecord = {
      id: `${Date.now()}`,
      code: `${prefix}-${nextNumber}`,
      patientName: form.patientName.trim(),
      patientId: form.patientId.trim() || "—",
      doctorName: form.doctorName.trim() || "—",
      parameter: form.parameter || title,
      notes: form.notes.trim(),
      status: "pending",
      requestedAt: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
    };
    setRecords((current) => [nextRecord, ...current]);
    setIsAddOpen(false);
    setCurrentPage(1);
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={ClipboardList}
          label={`Total ${title}`}
          tone="teal"
          trend="+ workspace records"
          value={records.length}
        />
        <GlassMetric
          icon={Clock3}
          label="Pending"
          tone="blue"
          trend="Awaiting processing"
          value={pendingCount}
        />
        <GlassMetric
          icon={Activity}
          label="In Progress"
          tone="cyan"
          trend="Currently being processed"
          value={inProgressCount}
        />
        <GlassMetric
          icon={CheckCircle2}
          label="Completed"
          tone="navyTeal"
          trend="Reports ready"
          value={completedCount}
        />
      </section>

      <section
        className="relative z-20 rounded-[20px] border border-white/90 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-5"
        style={{
          background: "linear-gradient(135deg, rgba(232,241,252,0.48) 0%, rgba(255,255,255,0.97) 50%, rgba(215,245,240,0.58) 100%)",
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -10px rgba(0, 135, 127, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
            <label className="flex h-10 w-full min-w-[220px] items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/95 px-4 shadow-[0_2px_8px_-4px_rgba(8,43,89,0.09)] transition focus-within:border-[#00877F] focus-within:ring-4 focus-within:ring-[#00A99D]/15 sm:w-72">
              <Search className="h-4 w-4 shrink-0 text-[#00877F]" strokeWidth={2} />
              <input
                aria-label={`Search ${title}`}
                className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search ID, patient, doctor..."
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

            <CustomFilterSelect
              icon={Activity}
              label="Status"
              onChange={(nextValue) => {
                setStatusFilter(nextValue);
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All Status" },
                { value: "pending", label: "Pending" },
                { value: "in_progress", label: "In Progress" },
                { value: "completed", label: "Completed" },
              ]}
              value={statusFilter}
            />
          </div>

          <button
            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
            onClick={openAddModal}
            type="button"
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            {addButtonLabel}
          </button>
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
              <Icon className="h-5 w-5" strokeWidth={2} />
            </span>
            <div>
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">{title} Records</h3>
                <span className="text-xs font-medium text-slate-500">({filteredRecords.length} records)</span>
              </div>
              <p className="text-[11px] text-slate-500">{subtitle}</p>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#087EBD]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#082B59]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#087EBD]" />
            {sectionLabel}
          </span>
        </div>

        <div className="px-4 pb-4 sm:px-5">
          <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-separate border-spacing-0 text-left">
                <thead className="bg-[#082B59]">
                  <tr>
                    {[
                      { label: codeLabel, sortable: true },
                      { label: "Patient", sortable: true },
                      { label: specimenLabel, sortable: false },
                      { label: "Requested By", sortable: false },
                      { label: "Date", sortable: true },
                      { label: "Status", sortable: false },
                      { label: "Action", sortable: false },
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
                  {pageRecords.map((record) => (
                    <tr className="group transition hover:bg-[#f2f6fb]" key={record.id}>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] font-bold text-[#00877F] group-last:border-b-0 sm:px-5">
                        {record.code}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                        <p className="text-xs font-bold text-[#082B59]">{record.patientName}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">ID: {record.patientId}</p>
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-medium text-slate-700 group-last:border-b-0 sm:px-5">
                        {record.parameter}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600 group-last:border-b-0 sm:px-5">
                        {record.doctorName}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600 group-last:border-b-0 sm:px-5">
                        {record.requestedAt}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                        <StatusBadge status={record.status} />
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                        <button
                          aria-label={`View ${record.code}`}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-[#00877F] text-white transition hover:bg-white hover:text-[#00877F]"
                          onClick={() => setViewingRecord(record)}
                          type="button"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!pageRecords.length && (
                    <tr>
                      <td className="px-5 py-14 text-center text-sm text-slate-500" colSpan={7}>
                        {records.length
                          ? `No ${title.toLowerCase()} records match your search or filter.`
                          : `No ${title.toLowerCase()} records yet. Backend integration is ready to be connected.`}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="font-medium">
            Showing {firstRecord}–{lastRecord} of {filteredRecords.length} records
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

      {isAddOpen && (
        <FormModal
          className="max-w-lg"
          footer={(
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-slate-200/90 bg-white px-5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                onClick={() => setIsAddOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="h-10 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
                form="lab-record-create-form"
                type="submit"
              >
                Save Record
              </button>
            </div>
          )}
          icon={Icon}
          kicker={sectionLabel}
          onClose={() => setIsAddOpen(false)}
          subtitle="Saved locally in this UI preview until backend APIs are added."
          title={addButtonLabel}
        >
          <form className="space-y-4 p-5 sm:p-6" id="lab-record-create-form" onSubmit={handleCreateDraft}>
            <label className="block text-xs font-semibold text-[#082B59]">
              Patient Name<span className="ml-1 text-[#00877F]">*</span>
              <input
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                onChange={(event) => setForm((current) => ({ ...current, patientName: event.target.value }))}
                placeholder="Enter patient name"
                required
                value={form.patientName}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#082B59]">
                Patient ID
                <input
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  onChange={(event) => setForm((current) => ({ ...current, patientId: event.target.value }))}
                  placeholder="Optional patient ID"
                  value={form.patientId}
                />
              </label>
              <label className="block text-xs font-semibold text-[#082B59]">
                Requested By
                <input
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  onChange={(event) => setForm((current) => ({ ...current, doctorName: event.target.value }))}
                  placeholder="Doctor name"
                  value={form.doctorName}
                />
              </label>
            </div>
            {parameterOptions.length > 0 && (
              <label className="block text-xs font-semibold text-[#082B59]">
                {specimenLabel}
                <select
                  className="mt-1.5 h-10 w-full cursor-pointer rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  onChange={(event) => setForm((current) => ({ ...current, parameter: event.target.value }))}
                  value={form.parameter}
                >
                  {parameterOptions.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="block text-xs font-semibold text-[#082B59]">
              Clinical Notes
              <textarea
                className="mt-1.5 min-h-24 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                placeholder="Add sample notes or observations..."
                value={form.notes}
              />
            </label>
          </form>
        </FormModal>
      )}

      {viewingRecord && (
        <FormModal
          className="max-w-lg"
          footer={(
            <div className="flex justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-[#082B59]/25 bg-white px-5 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
                onClick={() => setViewingRecord(null)}
                type="button"
              >
                Close
              </button>
            </div>
          )}
          icon={Icon}
          kicker={sectionLabel}
          onClose={() => setViewingRecord(null)}
          subtitle={viewingRecord.requestedAt}
          title={viewingRecord.code}
        >
          <div className="space-y-3 p-5 text-sm sm:p-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#082B59]/10 bg-white/90 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Patient</p>
                <p className="mt-1 font-bold text-[#082B59]">{viewingRecord.patientName}</p>
              </div>
              <div className="rounded-xl border border-[#082B59]/10 bg-white/90 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Patient ID</p>
                <p className="mt-1 font-semibold text-[#082B59]">{viewingRecord.patientId}</p>
              </div>
              <div className="rounded-xl border border-[#082B59]/10 bg-white/90 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{specimenLabel}</p>
                <p className="mt-1 font-semibold text-[#00877F]">{viewingRecord.parameter}</p>
              </div>
              <div className="rounded-xl border border-[#082B59]/10 bg-white/90 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</p>
                <div className="mt-1.5"><StatusBadge status={viewingRecord.status} /></div>
              </div>
            </div>
            <div className="rounded-xl border border-[#082B59]/10 bg-white/90 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Requested By</p>
              <p className="mt-1 font-semibold text-[#082B59]">{viewingRecord.doctorName}</p>
            </div>
            <div className="rounded-xl border border-[#082B59]/10 bg-white/90 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Clinical Notes</p>
              <p className="mt-1 text-xs leading-5 text-slate-600">{viewingRecord.notes || "No notes recorded."}</p>
            </div>
          </div>
        </FormModal>
      )}
    </div>
  );
}
