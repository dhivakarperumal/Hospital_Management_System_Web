import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ClipboardList,
  Clock3,
  CreditCard,
  Droplets,
  Eye,
  FileCheck2,
  FlaskConical,
  HeartPulse,
  Printer,
  RefreshCw,
  Scan,
  ScanLine,
  Search,
  TestTube2,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../api";
import FormModal from "../Pharmacist/FormModal";
import {
  CollectSampleModal,
  EnterResultModal,
  HandoverReportModal,
  LabPaymentModal,
} from "./LabWorkflowModals";
import { printLabReport } from "./Utils/printLabReport";
import {
  CustomFilterSelect,
  GlassMetric,
  PageSizePicker,
} from "../Pharmacist/Medicine/CatalogueUI";

const CATEGORY_TABS = [
  { key: "", label: "All Requests", icon: ClipboardList },
  { key: "Blood", label: "Blood Test", icon: Droplets },
  { key: "Urine", label: "Urine Test", icon: TestTube2 },
  { key: "Scan", label: "Scan", icon: Scan },
  { key: "X-Ray", label: "X-Ray", icon: ScanLine },
  { key: "ECG", label: "ECG", icon: HeartPulse },
];

const STATUS_BADGE = {
  Assigned: "bg-[#eaf1fa] text-[#082B59]",
  Accepted: "bg-[#e3f5fc] text-[#087EBD]",
  "Sample Collected": "bg-[#dff5f7] text-[#0b6f7a]",
  Processing: "bg-amber-50 text-amber-700",
  Completed: "bg-[#e0f7ee] text-[#0f7a4f]",
  "Report Uploaded": "bg-[#e0f7ee] text-[#00877F]",
  "Reviewed by Doctor": "bg-[#d4f5e9] text-[#0f7a4f]",
  Rejected: "bg-rose-50 text-rose-700",
  Cancelled: "bg-slate-100 text-slate-600",
};

const PRIORITY_BADGE = {
  Normal: "bg-slate-100 text-slate-700",
  Urgent: "bg-amber-100 text-amber-800",
  Emergency: "bg-rose-100 text-rose-800",
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value,
  );
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function TestRequests() {
  const [requests, setRequests] = useState([]);
  const [category, setCategory] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [query, setQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);
  const [viewing, setViewing] = useState(null);
  const [collectingItem, setCollectingItem] = useState(null);
  const [resultItem, setResultItem] = useState(null);
  const [handoverItem, setHandoverItem] = useState(null);
  const [paymentItem, setPaymentItem] = useState(null);

  const reloadRequests = () => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  };

  const handlePrint = (item) => {
    const opened = printLabReport(item);
    if (!opened) toast.error("Please allow pop-ups in your browser to print the lab report.");
  };

  useEffect(() => {
    const controller = new AbortController();
    api.get("/lab-tests/employee/assigned", {
      params: { page: 1, pageSize: 100 },
      signal: controller.signal,
    })
      .then(({ data }) => {
        setRequests(Array.isArray(data?.assignments) ? data.assignments : []);
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.response?.data?.message || "Could not load test requests.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [refreshTick]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return requests.filter((item) => {
      const matchesCategory = !category
        || String(item.sampleType || "").toLowerCase() === category.toLowerCase();
      const matchesStatus = !statusFilter || item.status === statusFilter;
      const patientName = [item.patientFirstName, item.patientLastName].filter(Boolean).join(" ");
      const matchesQuery = !normalized || [
        item.patientId,
        patientName,
        item.doctorId,
        item.doctorName,
        item.testName,
        item.sampleType,
        item.department,
      ].some((value) => String(value || "").toLowerCase().includes(normalized));
      return matchesCategory && matchesStatus && matchesQuery;
    });
  }, [category, query, requests, statusFilter]);

  const bloodCount = requests.filter((r) => String(r.sampleType || "").toLowerCase() === "blood").length;
  const urineCount = requests.filter((r) => String(r.sampleType || "").toLowerCase() === "urine").length;
  const diagCount = requests.filter((r) =>
    ["scan", "x-ray", "ecg"].includes(String(r.sampleType || "").toLowerCase()),
  ).length;
  const pendingCount = requests.filter((r) =>
    ["Assigned", "Accepted", "Sample Collected", "Processing"].includes(r.status),
  ).length;

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filtered.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filtered.length);

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={ClipboardList}
          label="Total Test Requests"
          tone="teal"
          trend={`${pendingCount} active`}
          value={requests.length}
        />
        <GlassMetric
          icon={Droplets}
          label="Blood Tests"
          tone="blue"
          trend="Doctor referred"
          value={bloodCount}
        />
        <GlassMetric
          icon={TestTube2}
          label="Urine Tests"
          tone="cyan"
          trend="Doctor referred"
          value={urineCount}
        />
        <GlassMetric
          icon={Scan}
          label="Diagnostics"
          tone="navyTeal"
          trend="Scan · X-Ray · ECG"
          value={diagCount}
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
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {CATEGORY_TABS.map(({ key, label, icon: Icon }) => {
              const active = category === key;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setCategory(key);
                    setCurrentPage(1);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? "bg-gradient-to-r from-[#082B59] to-[#00877F] text-white shadow-sm"
                      : "border border-slate-200/80 bg-white/90 text-[#082B59] hover:border-[#00877F]/50 hover:bg-[#eefaf7]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
              <label className="flex h-10 w-full min-w-[240px] items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/95 px-4 shadow-[0_2px_8px_-4px_rgba(8,43,89,0.09)] transition focus-within:border-[#00877F] focus-within:ring-4 focus-within:ring-[#00A99D]/15 sm:w-80">
                <Search className="h-4 w-4 shrink-0 text-[#00877F]" />
                <input
                  aria-label="Search test requests"
                  className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Patient ID, name, doctor ID, test..."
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
                  { value: "", label: "All Status" },
                  { value: "Assigned", label: "Assigned" },
                  { value: "Accepted", label: "Accepted" },
                  { value: "Sample Collected", label: "Sample Collected" },
                  { value: "Processing", label: "Processing" },
                  { value: "Completed", label: "Completed" },
                  { value: "Report Uploaded", label: "Report Uploaded" },
                ]}
                value={statusFilter}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setRefreshTick((t) => t + 1);
                }}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[#082B59]/25 bg-white px-4 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <Link
                to="/lab-technician/assigned-tests"
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-bold text-white shadow-sm transition hover:opacity-95"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Process Tests
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section
        className="relative z-10 rounded-[20px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 backdrop-blur-md"
        style={{
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59]">
              <Clock3 className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">
                Doctor Test Requests <span className="text-xs font-medium text-slate-500">({filtered.length})</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Patient details and test orders referred by doctors
              </p>
            </div>
          </div>
        </div>

        <div className="px-4 pb-4 sm:px-5">
          <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-separate border-spacing-0 text-left">
                <thead className="bg-[#082B59]">
                  <tr>
                    {[
                      { label: "Patient ID", sortable: true },
                      { label: "Patient Name", sortable: true },
                      { label: "Referred By Doctor ID", sortable: false },
                      { label: "Doctor Name", sortable: false },
                      { label: "Test Name", sortable: true },
                      { label: "Sample / Container", sortable: false },
                      { label: "Priority", sortable: false },
                      { label: "Status", sortable: false },
                      { label: "Actions", sortable: false },
                    ].map(({ label, sortable }) => (
                      <th
                        key={label}
                        className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.07em] text-white first:rounded-tl-2xl last:rounded-tr-2xl"
                      >
                        <span className="inline-flex items-center gap-1">
                          {label}
                          {sortable && <ChevronsUpDown className="h-3 w-3 text-[#5FE3D4]" />}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((item) => {
                    const patientName = [item.patientFirstName, item.patientLastName].filter(Boolean).join(" ") || "—";
                    return (
                      <tr className="group transition hover:bg-[#f2f6fb]" key={item.id}>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] font-bold text-[#082B59] group-last:border-b-0">
                          {item.patientId || "—"}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-3.5 group-last:border-b-0">
                          <p className="text-xs font-bold text-[#082B59]">{patientName}</p>
                          {item.patientMobile && (
                            <p className="mt-0.5 text-[11px] text-slate-500">{item.patientMobile}</p>
                          )}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] text-slate-700 group-last:border-b-0">
                          {item.doctorId || "—"}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-[#082B59] group-last:border-b-0">
                          {item.doctorName || "—"}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-[#00877F] group-last:border-b-0">
                          <span className="block">{item.testName || "—"}</span>
                          <span className="mt-0.5 inline-flex rounded-full bg-[#e2faf5] px-2 py-0.5 text-[10px] font-semibold text-[#007a73]">
                            {item.sampleType || "Lab"}
                          </span>
                          {item.isCriticalValue ? (
                            <span className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              <AlertTriangle className="h-2.5 w-2.5" /> Critical
                            </span>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-[11px] group-last:border-b-0">
                          {item.containerId ? (
                            <div>
                              <span className="block font-mono font-bold text-[#082B59]">{item.containerId}</span>
                              <span className="block text-slate-500">
                                {item.sampleVolumeMl ? `${item.sampleVolumeMl} mL` : ""}
                                {item.collectedAt ? ` · ${formatDate(item.collectedAt)}` : ""}
                              </span>
                              <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                                item.paymentStatus === "Paid"
                                  ? "bg-[#e0f7ee] text-[#0f7a4f]"
                                  : item.paymentStatus === "Partial"
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-rose-50 text-rose-700"
                              }`}>
                                {item.reportAmount ? `₹${Number(item.reportAmount).toFixed(0)} · ` : ""}
                                {item.paymentStatus || "Unpaid"}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">Not collected</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${PRIORITY_BADGE[item.priority] || PRIORITY_BADGE.Normal}`}>
                            {item.priority || "Normal"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${STATUS_BADGE[item.status] || STATUS_BADGE.Assigned}`}>
                            {item.status || "Assigned"}
                          </span>
                          {item.handoverStatus === "Handed Over" && (
                            <span className="mt-1 block text-[10px] font-bold text-[#00877F]">Handed over</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0">
                          <div className="flex items-center gap-1.5">
                            <button
                              aria-label={`View request ${item.id}`}
                              title="View details"
                              type="button"
                              onClick={() => setViewing(item)}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-[#00877F] text-white transition hover:bg-white hover:text-[#00877F]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              aria-label={`Collect sample for ${item.testName}`}
                              title="Collect sample (mL / Container ID)"
                              type="button"
                              onClick={() => setCollectingItem(item)}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#087EBD] bg-white text-[#087EBD] transition hover:bg-[#087EBD] hover:text-white"
                            >
                              <Droplets className="h-3.5 w-3.5" />
                            </button>
                            {item.containerId && (
                              <>
                                <button
                                  aria-label={`Payment for ${item.testName}`}
                                  title="Test Fee & Payment Status"
                                  type="button"
                                  onClick={() => setPaymentItem(item)}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-white text-[#00877F] transition hover:bg-[#00877F] hover:text-white"
                                >
                                  <CreditCard className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  aria-label={`Enter result for ${item.testName}`}
                                  title="Enter test results"
                                  type="button"
                                  onClick={() => setResultItem(item)}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#082B59] bg-white text-[#082B59] transition hover:bg-[#082B59] hover:text-white"
                                >
                                  <FlaskConical className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            {(item.resultDate || item.sampleResultSummary) && (
                              <>
                                <button
                                  aria-label={`Print report for ${item.testName}`}
                                  title="Print Lab Report PDF"
                                  type="button"
                                  onClick={() => handlePrint(item)}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#082B59] bg-[#082B59] text-white transition hover:bg-white hover:text-[#082B59]"
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  aria-label={`Hand over report for ${item.testName}`}
                                  title="Hand over report to patient"
                                  type="button"
                                  onClick={() => setHandoverItem(item)}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-white text-[#00877F] transition hover:bg-[#00877F] hover:text-white"
                                >
                                  <FileCheck2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {!pageItems.length && (
                    <tr>
                      <td className="px-5 py-14 text-center text-sm text-slate-500" colSpan={9}>
                        {loading
                          ? "Loading test requests…"
                          : requests.length
                            ? "No test requests match your selected filter."
                            : "No test requests have been assigned by doctors yet."}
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
            Showing {firstRecord}–{lastRecord} of {filtered.length} records
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label="Previous page"
              type="button"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#00877F] to-[#00A99D] px-2.5 text-xs font-bold text-white shadow-sm">
              {safePage}
            </span>
            <span className="px-0.5 text-xs font-medium text-slate-500">of {pageCount}</span>
            <button
              aria-label="Next page"
              type="button"
              disabled={safePage >= pageCount}
              onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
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

      {viewing && (
        <FormModal
          className="max-w-xl"
          footer={(
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <Link
                to="/lab-technician/assigned-tests"
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-bold text-white transition hover:opacity-95"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Open in My Assigned Tests
              </Link>
              <button
                type="button"
                onClick={() => setViewing(null)}
                className="h-10 cursor-pointer rounded-full border border-[#082B59]/25 bg-white px-5 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
              >
                Close
              </button>
            </div>
          )}
          icon={ClipboardList}
          kicker={viewing.sampleType || "Lab Request"}
          onClose={() => setViewing(null)}
          subtitle={`Assigned ${formatDate(viewing.assignedAt)} · Due ${formatDate(viewing.dueDate)}`}
          title={viewing.testName || "Test Request"}
        >
          <div className="grid gap-3 p-5 text-sm sm:grid-cols-2 sm:p-6">
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Patient ID</p>
              <p className="mt-1 font-mono font-bold text-[#082B59]">{viewing.patientId || "—"}</p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Patient Name</p>
              <p className="mt-1 font-bold text-[#082B59]">
                {[viewing.patientFirstName, viewing.patientLastName].filter(Boolean).join(" ") || "—"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Referred by Doctor ID</p>
              <p className="mt-1 font-mono font-semibold text-[#082B59]">{viewing.doctorId || "—"}</p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Doctor Name</p>
              <p className="mt-1 font-semibold text-[#082B59]">{viewing.doctorName || "—"}</p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 sm:col-span-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Test Name</p>
              <p className="mt-1 font-bold text-[#00877F]">{viewing.testName || "—"}</p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Priority</p>
              <span className={`mt-1.5 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${PRIORITY_BADGE[viewing.priority] || PRIORITY_BADGE.Normal}`}>
                {viewing.priority || "Normal"}
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</p>
              <span className={`mt-1.5 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STATUS_BADGE[viewing.status] || STATUS_BADGE.Assigned}`}>
                {viewing.status || "Assigned"}
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 sm:col-span-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Sample &amp; Result Tracking</p>
              <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                <p>Container ID: <strong className="font-mono text-[#082B59]">{viewing.containerId || "—"}</strong></p>
                <p>Volume: <strong className="text-[#082B59]">{viewing.sampleVolumeMl ? `${viewing.sampleVolumeMl} mL` : "—"}</strong></p>
                <p>Collected: <strong className="text-[#082B59]">{formatDate(viewing.collectedAt)}</strong></p>
                <p>Result Date: <strong className="text-[#082B59]">{formatDate(viewing.resultDate)}</strong></p>
                <p>Handover: <strong className="text-[#00877F]">{viewing.handoverStatus || "Pending"}</strong></p>
                {viewing.receivedByName && (
                  <p>Received By: <strong className="text-[#082B59]">{viewing.receivedByName} ({viewing.receivedByRelation || "Self"})</strong></p>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 sm:col-span-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Doctor Instructions / Notes</p>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                {viewing.additionalNotes || viewing.instructions || "No additional notes provided."}
              </p>
            </div>
          </div>
        </FormModal>
      )}

      {collectingItem && (
        <CollectSampleModal
          item={collectingItem}
          onClose={() => setCollectingItem(null)}
          onSaved={reloadRequests}
        />
      )}
      {resultItem && (
        <EnterResultModal
          item={resultItem}
          onClose={() => setResultItem(null)}
          onSaved={reloadRequests}
        />
      )}
      {handoverItem && (
        <HandoverReportModal
          item={handoverItem}
          onClose={() => setHandoverItem(null)}
          onSaved={reloadRequests}
        />
      )}
      {paymentItem && (
        <LabPaymentModal
          item={paymentItem}
          onClose={() => setPaymentItem(null)}
          onSaved={reloadRequests}
        />
      )}
    </div>
  );
}
