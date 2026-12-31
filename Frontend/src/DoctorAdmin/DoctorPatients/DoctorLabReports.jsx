import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronDown, Download, ExternalLink, Eye, FileText, FlaskConical, LayoutGrid, List, RefreshCw, Search, SlidersHorizontal, UserRound, X } from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../../api";

const PAGE_SIZE = 25;
const FETCH_PAGE_SIZE = 100;
const STATUS_OPTIONS = [
  ["", "All lab tests"],
  ["pending", "Pending tests"],
  ["Completed", "Completed"],
  ["Report Uploaded", "Uploaded reports"],
  ["Reviewed by Doctor", "Reviewed"],
  ["Cancelled", "Cancelled"],
  ["Rejected", "Rejected"],
];
const STATUS_CLASSES = {
  Assigned: "border-slate-200 bg-slate-50 text-slate-700",
  Accepted: "border-sky-200 bg-sky-50 text-sky-800",
  "Sample Collected": "border-cyan-200 bg-cyan-50 text-cyan-800",
  Processing: "border-amber-200 bg-amber-50 text-amber-800",
  Completed: "border-indigo-200 bg-indigo-50 text-indigo-800",
  "Report Uploaded": "border-violet-200 bg-violet-50 text-violet-800",
  "Reviewed by Doctor": "border-emerald-200 bg-emerald-50 text-emerald-800",
  Cancelled: "border-rose-200 bg-rose-50 text-rose-800",
  Rejected: "border-red-200 bg-red-50 text-red-800",
};
const PRIORITY_CLASSES = {
  Normal: "bg-slate-100 text-slate-700",
  Urgent: "bg-amber-100 text-amber-800",
  Emergency: "bg-rose-100 text-rose-800",
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function StatusBadge({ status }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold ${STATUS_CLASSES[status] || STATUS_CLASSES.Assigned}`}>
      {status || "Assigned"}
    </span>
  );
}

function SummaryCard({ label, value, note, icon: Icon, theme }) {
  const themes = {
    teal: ["superadmin-stat-card-purple", "superadmin-metric-forest", "superadmin-stat-note-purple", "superadmin-metric-dot-forest", "superadmin-metric-glow-forest", "superadmin-stat-bar-purple"],
    amber: ["superadmin-stat-card-amber", "superadmin-metric-blue", "superadmin-stat-note-amber", "superadmin-metric-dot-blue", "superadmin-metric-glow-blue", "superadmin-stat-bar-amber"],
    emerald: ["superadmin-stat-card-emerald", "superadmin-metric-gold", "superadmin-stat-note-emerald", "superadmin-metric-dot-gold", "superadmin-metric-glow-gold", "superadmin-stat-bar-emerald"],
    rose: ["superadmin-stat-card-rose", "superadmin-metric-rust", "superadmin-stat-note-rose", "superadmin-metric-dot-rust", "superadmin-metric-glow-rust", "superadmin-stat-bar-rose"],
  };
  const [card, icon, noteClass, dot, glow, bar] = themes[theme];
  return (
    <article className={`${card} relative overflow-hidden rounded-2xl border p-4 shadow-[0_14px_34px_-25px_rgba(8,43,89,0.35)]`}>
      <span aria-hidden="true" className={`${glow} absolute -right-8 -top-8 h-24 w-24 rounded-full blur-xl`} />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="superadmin-text-subtle text-[10px] font-black uppercase tracking-[0.12em]">{label}</p>
          <p className="superadmin-heading mt-2 text-2xl font-black tabular-nums">{value}</p>
          <p className={`${noteClass} mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold`}>
            <span className={`${dot} h-1.5 w-1.5 rounded-full`} />{note}
          </p>
        </div>
        <span className={`${icon} flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl`}><Icon size={20} /></span>
      </div>
      <div className={`${bar} mt-4 h-1 w-full rounded-full`} />
    </article>
  );
}

function AssignmentActions({ item, onView, onReview, onDownload }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button type="button" disabled={!item.reportId} onClick={() => onView(item)} aria-label={`View PDF for ${item.testName}`} className="superadmin-table-action inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-bold disabled:cursor-not-allowed disabled:opacity-40">
        <ExternalLink size={12} aria-hidden="true" /> View PDF
      </button>
      <button type="button" disabled={!item.reportId} onClick={() => onReview(item)} aria-label={`Review ${item.testName}`} className="superadmin-table-action inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-bold disabled:cursor-not-allowed disabled:opacity-40">
        <Eye size={12} aria-hidden="true" /> Review
      </button>
      <button type="button" disabled={!item.reportId} onClick={() => onDownload(item)} aria-label={`Download ${item.testName}`} className="superadmin-table-action inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-bold disabled:cursor-not-allowed disabled:opacity-40">
        <Download size={12} aria-hidden="true" /> Download
      </button>
    </div>
  );
}

function AssignmentCard({ patient, onView, onReview, onDownload }) {
  const { first, entries } = patient;
  const testCount = entries.reduce((total, entry) => total + entry.items.length, 0);
  const patientName = [first.patientFirstName, first.patientLastName].filter(Boolean).join(" ") || "Unnamed Patient";
  return (
    <article className="superadmin-shop-grid-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black">{first.patientId || "—"}</span>
            <h3 className="superadmin-heading mt-1 truncate font-bold uppercase">{patientName}</h3>
            <p className="superadmin-text-muted truncate text-xs">{first.doctorName || "Assigned doctor"}</p>
          </div>
          <span className="superadmin-badge-warning inline-flex shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold">{testCount} test{testCount === 1 ? "" : "s"}</span>
        </div>
        <div className="superadmin-divider mt-4 space-y-3 border-t pt-3">
          {entries.map((entry) => {
            const actionItem = entry.groupedBlood ? { ...entry.first, testName: `${entry.items.length} blood tests`, itemIds: entry.itemIds } : entry.first;
            return (
              <div key={entry.id} className="superadmin-shop-info-card rounded-xl border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${PRIORITY_CLASSES[entry.first.priority] || PRIORITY_CLASSES.Normal}`}>{entry.first.priority || "Normal"}</span>
                    <StatusBadge status={entry.first.status} />
                  </div>
                  <span className="superadmin-text-muted text-[10px]">Due {formatDate(entry.first.dueDate)}</span>
                </div>
                <div className="mt-3 space-y-2">
                  {entry.items.map((item) => (
                    <div key={item.id}>
                      <p className="superadmin-heading text-sm font-semibold">{item.testName}</p>
                      <p className="superadmin-text-muted mt-1 text-[10px]">{item.department} · {item.sampleType}</p>
                      {item.containerId && <p className="superadmin-text-muted mt-1 font-mono text-[10px] font-bold">{item.containerId}{item.sampleVolumeMl ? ` · ${item.sampleVolumeMl} mL` : ""}</p>}
                      {Boolean(item.isCriticalValue) && <span className="mt-1 inline-flex rounded-full bg-rose-100 px-2 py-0.5 text-[9.5px] font-extrabold text-rose-700">⚠ CRITICAL VALUE</span>}
                    </div>
                  })}
                </div>
                <div className="mt-3">
                  <AssignmentActions item={actionItem} onView={onView} onReview={onReview} onDownload={onDownload} />
                </div>
              </div>
            );
          ))}
        </div>
      </div>
    </article>
  );
}

export default function DoctorLabReports() {
  const [searchParams] = useSearchParams();
  const patientId = searchParams.get("patientId") || "";
  const [assignments, setAssignments] = useState([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");
  const [reviewing, setReviewing] = useState(null);
  const [report, setReport] = useState(null);
  const [doctorComments, setDoctorComments] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [viewMode, setViewMode] = useState("table");

  const groupedAssignments = useMemo(() => {
    const groups = new Map();
    assignments.forEach((item) => {
      const patientKey = String(item.patientUuid || item.patientId || item.id).trim().toLowerCase();
      if (!groups.has(patientKey)) groups.set(patientKey, []);
      groups.get(patientKey).push(item);
    });
    return Array.from(groups, ([id, items]) => {
      const testGroups = new Map();
      items.forEach((item) => {
        const sampleType = String(item.sampleType || "").toLowerCase();
        const groupKey = sampleType.includes("blood")
          ? `blood:${JSON.stringify([
            item.status || "Assigned",
            String(item.dueDate || "").slice(0, 10),
            item.reportGroupKey || (item.reportId ? `report:${item.reportId}` : "no-report"),
            item.doctorName || "",
            item.priority || "Normal",
            String(item.assignedAt || "").slice(0, 10),
            item.doctorReviewStatus || "Pending",
            String(item.collectedAt || "").slice(0, 10),
            String(item.resultDate || "").slice(0, 10),
          ])}`
          : `item:${item.id}`;
        if (!testGroups.has(groupKey)) testGroups.set(groupKey, []);
        testGroups.get(groupKey).push(item);
      });
      const entries = Array.from(testGroups, ([groupId, groupedItems]) => ({
        id: groupId,
        items: groupedItems,
        itemIds: groupedItems.map((item) => item.id),
        first: groupedItems[0],
        groupedBlood: groupedItems.length > 1 && String(groupedItems[0].sampleType || "").toLowerCase().includes("blood"),
      }));
      return { id, first: items[0], entries };
    });
  }, [assignments]);

  useEffect(() => {
    const controller = new AbortController();
    const loadAssignments = async () => {
      try {
        const params = { page: 1, pageSize: FETCH_PAGE_SIZE };
        if (query.trim()) params.q = query.trim();
        if (status) params.status = status;
        if (patientId) params.patientId = patientId;
        const { data } = await api.get("/lab-tests/doctor/assigned", { params, signal: controller.signal });
        if (!Array.isArray(data?.assignments) || !data?.pagination) {
          throw new TypeError("Doctor lab assignment response is invalid.");
        }
        const totalPages = Number(data.pagination.totalPages || 1);
        if (!Number.isSafeInteger(totalPages) || totalPages < 1) {
          throw new TypeError("Doctor lab assignment pagination is invalid.");
        }
        const responses = await Promise.all(Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) =>
          api.get("/lab-tests/doctor/assigned", {
            params: { ...params, page: index + 2 },
            signal: controller.signal,
          }),
        ));
        if (responses.some(({ data: pageData }) => !Array.isArray(pageData?.assignments) || !pageData?.pagination)) {
          throw new TypeError("Doctor lab assignment response is invalid.");
        }
        setAssignments([...data.assignments, ...responses.flatMap(({ data: pageData }) => pageData.assignments)]);
        setError("");
      } catch (requestError) {
        if (controller.signal.aborted) return;
        console.error("Could not load doctor lab assignments:", requestError);
        setError(requestError.response?.data?.message || "Could not load assigned lab tests.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    loadAssignments();
    return () => controller.abort();
  }, [patientId, query, refreshKey, status]);

  const refresh = () => {
    setLoading(true);
    setRefreshKey((current) => current + 1);
  };

  const hasFilters = Boolean(query || status);
  const availableReports = assignments.filter((item) => item.reportId).length;
  const pendingReviews = assignments.filter((item) => item.reportId && item.doctorReviewStatus !== "Reviewed").length;
  const priorityAssignments = assignments.filter((item) => item.priority === "Urgent" || item.priority === "Emergency").length;
  const totalPages = Math.max(1, Math.ceil(groupedAssignments.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visibleAssignments = groupedAssignments.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const openReport = async (item) => {
    setReviewing(item);
    setReport(null);
    setDoctorComments(item.doctorComments || "");
    setReviewError("");
    setReviewLoading(true);
    try {
      const { data } = await api.get(`/lab-tests/${item.id}/report`);
      if (!data?.report) throw new TypeError("Lab report response is invalid.");
      setReport(data.report);
      setDoctorComments(data.report.doctorComments || "");
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not load the lab report.";
      setReviewError(message);
      toast.error(message);
    } finally {
      setReviewLoading(false);
    }
  };

  const downloadReport = async (item) => {
    try {
      const { data } = await api.get(`/lab-tests/${item.id}/report`, { params: { download: 1 }, responseType: "blob" });
      const url = window.URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${item.patientId || "patient"}-${item.testName.replace(/[^a-z0-9]+/gi, "-")}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Could not download the lab report.");
    }
  };

  const viewReportPdf = async (item) => {
    const reportWindow = window.open("", "_blank");
    if (!reportWindow) {
      toast.error("Allow pop-ups to view the lab report.");
      return;
    }

    reportWindow.document.title = "Loading lab report";
    reportWindow.document.body.textContent = "Loading lab report…";
    try {
      const { data } = await api.get(`/lab-tests/${item.id}/report`, { params: { view: 1 }, responseType: "blob" });
      const url = window.URL.createObjectURL(data);
      reportWindow.location.href = url;
      const cleanup = window.setInterval(() => {
        if (reportWindow.closed) {
          window.URL.revokeObjectURL(url);
          window.clearInterval(cleanup);
        }
      }, 2000);
    } catch (requestError) {
      reportWindow.close();
      toast.error(requestError.response?.data?.message || "Could not open the lab report.");
    }
  };

  const markReviewed = async (event) => {
    event.preventDefault();
    if (!reviewing) return;
    setSavingReview(true);
    setReviewError("");
    const itemIds = reviewing.itemIds?.length ? reviewing.itemIds : [reviewing.id];
    let reviewedCount = 0;
    try {
      for (const itemId of itemIds) {
        await api.put(`/lab-tests/${itemId}/review`, { doctorComments });
        reviewedCount += 1;
      }
      toast.success(itemIds.length > 1 ? "Grouped lab reports reviewed." : "Lab report reviewed.");
      setReviewing(null);
      refresh();
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not review the lab report.";
      if (reviewedCount > 0) refresh();
      setReviewError(message);
      toast.error(reviewedCount > 0
        ? `Reviewed ${reviewedCount} of ${itemIds.length} reports. ${message}`
        : message);
    } finally {
      setSavingReview(false);
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-3xl border p-5 sm:p-6">
        <div aria-hidden="true" className="superadmin-profile-hero-ring absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[28px]" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-gold absolute -right-2 -top-14 -z-10 h-44 w-44 rounded-full blur-2xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="superadmin-profile-code-icon mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner"><FlaskConical size={23} /></span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">Doctor · Hospital laboratory</p>
              <h1 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">Lab Reports</h1>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">Review and download laboratory reports for your assigned patients.</p>
            </div>
          </div>
          <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur">
            <span className="superadmin-dashboard-accent-bg h-2 w-2 animate-pulse rounded-full" />{patientId ? "Patient laboratory history" : "Assigned laboratory tests"}
          </span>
        </div>
      </section>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <section aria-label="Lab summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Matching Tests" value={assignments.length} note="For current filters" icon={FlaskConical} theme="teal" />
        <SummaryCard label="Reports Available" value={availableReports} note="On this page" icon={FileText} theme="amber" />
        <SummaryCard label="Pending Reviews" value={pendingReviews} note="On this page" icon={Eye} theme="emerald" />
        <SummaryCard label="Urgent Tests" value={priorityAssignments} note="On this page" icon={UserRound} theme="rose" />
      </section>

      <section aria-label="Lab assignment search and filters" className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative w-full min-w-0 lg:max-w-sm">
            <Search size={14} aria-hidden="true" className="superadmin-icon-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setLoading(true);
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search patient, test, or department..."
              aria-label="Search lab assignments"
              className="superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2 lg:ml-auto lg:justify-end">
            <span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-1 text-[11px] font-bold uppercase"><SlidersHorizontal size={14} /> Filters</span>
            <div className="relative">
            <label className="sr-only" htmlFor="doctor-lab-status-filter">Filter lab test status</label>
            <select
              id="doctor-lab-status-filter"
              value={status}
              onChange={(event) => {
                setLoading(true);
                setStatus(event.target.value);
                setPage(1);
              }}
              className="superadmin-profile-input min-h-10 min-w-[165px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none"
            >
              {STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <ChevronDown size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
            {hasFilters && <button type="button" onClick={() => { setQuery(""); setStatus(""); setPage(1); }} className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold"><RefreshCw size={14} /> Reset</button>}
            <button type="button" onClick={refresh} disabled={loading} aria-label="Refresh lab assignments" className="superadmin-table-action inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border disabled:opacity-60"><RefreshCw size={15} className={loading ? "animate-spin" : ""} /></button>
            <div className="superadmin-shop-view-shell ml-auto inline-flex rounded-xl border p-1 lg:ml-0">
              <button type="button" title="Table view" aria-label="Table view" onClick={() => setViewMode("table")} className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg ${viewMode === "table" ? "superadmin-shop-view-active" : "superadmin-text-subtle"}`}><List size={16} /></button>
              <button type="button" title="Grid view" aria-label="Grid view" onClick={() => setViewMode("grid")} className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg ${viewMode === "grid" ? "superadmin-shop-view-active" : "superadmin-text-subtle"}`}><LayoutGrid size={16} /></button>
            </div>
          </div>
        </div>
      </section>

      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        {loading ? (
          <div role="status" aria-label="Loading lab tests" className="space-y-3 p-5">
            {[1, 2, 3, 4].map((row) => <div key={row} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />)}
          </div>
        ) : visibleAssignments.length ? (
          viewMode === "grid" ? (
            <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {visibleAssignments.map((patient) => <AssignmentCard key={patient.id} patient={patient} onView={(item) => void viewReportPdf(item)} onReview={(item) => void openReport(item)} onDownload={(item) => void downloadReport(item)} />)}
            </div>
          ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[1260px] table-auto border-separate border-spacing-0 text-left text-sm">
              <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th scope="col" className="px-5 py-4">Patient</th>
                  <th scope="col" className="px-4 py-4">Test / department</th>
                  <th scope="col" className="px-4 py-4">Priority</th>
                  <th scope="col" className="px-4 py-4">Assigned / due</th>
                  <th scope="col" className="px-4 py-4">Status</th>
                  <th scope="col" className="px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleAssignments.map(({ id, first, entries }) => {
                  return (
                    <tr key={id} className="superadmin-table-row group/row transition-colors">
                      <td className="border-b border-[var(--color-border)] px-5 py-4 group-last/row:border-b-0">
                        <p className="superadmin-heading font-extrabold">{[first.patientFirstName, first.patientLastName].filter(Boolean).join(" ") || "Unnamed Patient"}</p>
                        <p className="superadmin-text-muted mt-1 text-[10px]">{first.patientId || "—"} · {first.doctorName || "Assigned doctor"}</p>
                      </td>
                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="space-y-3">
                          {entries.map((entry) => (
                            <div key={entry.id}>
                              {entry.items.map((item) => (
                                <div key={item.id} className="mb-2 last:mb-0">
                                  <p className="superadmin-heading font-semibold">{item.testName}</p>
                                  <p className="superadmin-text-muted mt-1 text-[10px]">{item.department} · {item.sampleType}</p>
                                  {item.containerId && <p className="superadmin-text-muted mt-1 font-mono text-[10px] font-bold">{item.containerId}{item.sampleVolumeMl ? ` · ${item.sampleVolumeMl} mL` : ""}</p>}
                                  {Boolean(item.isCriticalValue) && <span className="mt-1 inline-flex rounded-full bg-rose-100 px-2 py-0.5 text-[9.5px] font-extrabold text-rose-700">⚠ CRITICAL VALUE</span>}
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="space-y-3">
                          {entries.map((entry) => <div key={entry.id}><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${PRIORITY_CLASSES[entry.first.priority] || PRIORITY_CLASSES.Normal}`}>{entry.first.priority || "Normal"}</span></div>)}
                        </div>
                      </td>
                      <td className="superadmin-text-muted border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="space-y-3">
                          {entries.map((entry) => (
                            <div key={entry.id}>
                              <p>Assigned {formatDate(entry.first.assignedAt)}</p>
                              {entry.first.collectedAt && <p className="mt-1 text-teal-700 font-semibold">Collected {formatDate(entry.first.collectedAt)}</p>}
                              {entry.first.resultDate && <p className="mt-1 text-sky-700 font-semibold">Result {formatDate(entry.first.resultDate)}</p>}
                              <p className="mt-1">Due {formatDate(entry.first.dueDate)}</p>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="space-y-3">
                          {entries.map((entry) => <div key={entry.id}><StatusBadge status={entry.first.status} /><p className="superadmin-text-muted mt-1 text-[10px]">{entry.first.doctorReviewStatus || "Pending review"}</p></div>)}
                        </div>
                      </td>
                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="space-y-3">
                          {entries.map((entry) => {
                            const actionItem = entry.groupedBlood ? { ...entry.first, testName: `${entry.items.length} blood tests`, itemIds: entry.itemIds } : entry.first;
                            return <AssignmentActions key={entry.id} item={actionItem} onView={(item) => void viewReportPdf(item)} onReview={(item) => void openReport(item)} onDownload={(item) => void downloadReport(item)} />;
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )
        ) : (
          <p className="superadmin-text-muted px-5 py-10 text-center text-sm">No lab assignments match these filters.</p>
        )}
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[var(--color-border)] px-5 py-3">
            <button type="button" disabled={currentPage <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="superadmin-table-action cursor-pointer rounded-lg border px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
            <span className="superadmin-text-muted text-xs">Page {currentPage} of {totalPages}</span>
            <button type="button" disabled={currentPage >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} className="superadmin-table-action cursor-pointer rounded-lg border px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50">Next</button>
          </div>
        )}
      </section>

      {reviewing && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[#031326]/70 p-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="lab-report-review-title" className="superadmin-dashboard-panel my-auto w-full max-w-xl rounded-3xl border p-5 shadow-2xl sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="superadmin-metric-forest flex h-10 w-10 items-center justify-center rounded-xl"><FileText size={17} /></span>
                <div>
                  <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Uploaded lab result</p>
                  <h2 id="lab-report-review-title" className="superadmin-heading mt-1 text-lg font-black">{reviewing.testName}</h2>
                </div>
              </div>
              <button type="button" onClick={() => setReviewing(null)} aria-label="Close report" className="superadmin-action-pill rounded-lg border p-2"><X size={15} /></button>
            </div>
            {reviewError && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{reviewError}</p>}
            {reviewLoading ? (
              <div role="status" aria-label="Loading report" className="space-y-3"><div className="superadmin-skeleton h-16 animate-pulse rounded-xl" /><div className="superadmin-skeleton h-20 animate-pulse rounded-xl" /></div>
            ) : report ? (
              <form onSubmit={markReviewed} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3">
                    <p className="superadmin-text-subtle text-[9px] font-bold uppercase tracking-wider">Patient</p>
                    <p className="superadmin-heading mt-1 text-xs font-semibold">{report.patientName} · {report.patientId}</p>
                  </div>
                  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3">
                    <p className="superadmin-text-subtle text-[9px] font-bold uppercase tracking-wider">Review status</p>
                    <p className="superadmin-heading mt-1 text-xs font-semibold">{report.doctorReviewStatus}</p>
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--color-border)] p-3">
                  <p className="superadmin-text-subtle text-[9px] font-bold uppercase tracking-wider">Result summary</p>
                  <p className="superadmin-heading mt-2 whitespace-pre-wrap text-sm">{report.resultSummary || "No summary provided."}</p>
                </div>
                <label className="block">
                  <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Doctor comments</span>
                  <textarea rows={4} maxLength={5000} value={doctorComments} onChange={(event) => setDoctorComments(event.target.value)} className="superadmin-profile-input w-full resize-y rounded-xl border px-3 py-2.5 text-sm" placeholder="Add your review notes" />
                </label>
                <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                  <button type="button" onClick={() => void viewReportPdf(reviewing)} className="superadmin-action-pill inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold"><ExternalLink size={14} /> View PDF</button>
                  <button type="button" onClick={() => void downloadReport(reviewing)} className="superadmin-action-pill inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold"><Download size={14} /> Download report</button>
                  <button type="submit" disabled={savingReview || report.doctorReviewStatus === "Reviewed"} className="superadmin-profile-primary-btn rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-50">
                    {savingReview ? "Saving review..." : report.doctorReviewStatus === "Reviewed" ? "Already reviewed" : reviewing.itemIds?.length > 1 ? "Mark all as reviewed" : "Mark as reviewed"}
                  </button>
                </div>
              </form>
            ) : (
              <p className="superadmin-text-muted py-6 text-center text-sm">Report details are unavailable.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
