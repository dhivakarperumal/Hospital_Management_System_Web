import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Download, ExternalLink, Eye, FileText, RefreshCw, Search, X } from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../../api";

const PAGE_SIZE = 25;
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

export default function DoctorLabReports() {
  const [searchParams] = useSearchParams();
  const patientId = searchParams.get("patientId") || "";
  const [assignments, setAssignments] = useState([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");
  const [reviewing, setReviewing] = useState(null);
  const [report, setReport] = useState(null);
  const [doctorComments, setDoctorComments] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const groupedAssignments = useMemo(() => {
    const groups = new Map();
    assignments.forEach((item) => {
      const sampleType = String(item.sampleType || "").toLowerCase();
      const patientKey = String(item.patientUuid || item.patientId || "").trim().toLowerCase();
      const groupKey = sampleType.includes("blood") && patientKey
        ? `blood:${JSON.stringify([
          patientKey,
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
      if (!groups.has(groupKey)) groups.set(groupKey, []);
      groups.get(groupKey).push(item);
    });
    return Array.from(groups, ([id, items]) => ({
      id,
      items,
      itemIds: items.map((item) => item.id),
      first: items[0],
      groupedBlood: items.length > 1 && String(items[0].sampleType || "").toLowerCase().includes("blood"),
    }));
  }, [assignments]);

  useEffect(() => {
    const controller = new AbortController();
    const params = { page, pageSize: PAGE_SIZE };
    if (query.trim()) params.q = query.trim();
    if (status) params.status = status;
    if (patientId) params.patientId = patientId;
    api.get("/lab-tests/doctor/assigned", { params, signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.assignments) || !data?.pagination) {
          throw new TypeError("Doctor lab assignment response is invalid.");
        }
        setAssignments(data.assignments);
        setPagination(data.pagination);
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load doctor lab assignments:", requestError);
        setError(requestError.response?.data?.message || "Could not load assigned lab tests.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, patientId, query, refreshKey, status]);

  const refresh = () => {
    setLoading(true);
    setRefreshKey((current) => current + 1);
  };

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
      <section className="superadmin-dashboard-hero flex flex-wrap items-center justify-between gap-5 rounded-3xl border px-6 py-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">Doctor portal</p>
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">Lab Reports</h1>
          <p className="mt-2 text-sm text-white/75">View, review, and download reports for your assigned patients.</p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="superadmin-hero-secondary-button inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold disabled:opacity-60"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </section>

      {error && <p role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">{error}</p>}

      <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] p-5">
          <div>
            <h2 className="superadmin-heading text-base font-black">{patientId ? "Patient lab tests" : "Assigned lab tests"}</h2>
            <p className="superadmin-text-muted mt-1 text-xs">{pagination.total} test{pagination.total === 1 ? "" : "s"}</p>
          </div>
          <span className="superadmin-text-muted text-[11px]">Showing page {pagination.page} of {pagination.totalPages}</span>
        </div>
        <div className="grid gap-3 border-b border-[var(--color-border)] p-5 sm:grid-cols-2">
          <label className="relative block">
            <Search size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setLoading(true);
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search patient, test, or department"
              aria-label="Search lab assignments"
              className="superadmin-profile-input w-full rounded-xl border py-2.5 pl-9 pr-3 text-xs"
            />
          </label>
          <label>
            <span className="sr-only">Filter lab test status</span>
            <select
              value={status}
              onChange={(event) => {
                setLoading(true);
                setStatus(event.target.value);
                setPage(1);
              }}
              className="superadmin-profile-input w-full rounded-xl border px-3 py-2.5 text-xs"
            >
              {STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        {loading ? (
          <div role="status" aria-label="Loading lab tests" className="space-y-3 p-5">
            <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
            <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
          </div>
        ) : assignments.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1200px] text-left text-xs">
              <thead className="superadmin-text-subtle bg-[var(--color-background)] text-[10px] font-bold uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-5 py-3">Patient</th>
                  <th scope="col" className="px-4 py-3">Test / department</th>
                  <th scope="col" className="px-4 py-3">Priority</th>
                  <th scope="col" className="px-4 py-3">Assigned / due</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {groupedAssignments.map(({ id, items, itemIds, first, groupedBlood }) => {
                  const actionItem = groupedBlood
                    ? { ...first, testName: `${items.length} blood tests`, itemIds }
                    : first;
                  return (
                  <tr key={id} className="superadmin-table-row">
                    <td className="px-5 py-3">
                      <p className="superadmin-heading font-bold">{[first.patientFirstName, first.patientLastName].filter(Boolean).join(" ")}</p>
                      <p className="superadmin-text-muted mt-1 text-[10px]">{first.patientId || "—"} · {first.doctorName || "Assigned doctor"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className={groupedBlood ? "space-y-1.5" : "space-y-3"}>
                        {items.map((item) => (
                          <div key={item.id}>
                            <p className="superadmin-heading font-semibold">{item.testName}</p>
                            <p className="superadmin-text-muted mt-1 text-[10px]">{item.department} · {item.sampleType}</p>
                            {item.containerId && (
                              <p className="mt-1 font-mono text-[10px] font-bold text-teal-700">
                                {item.containerId}
                                {item.sampleVolumeMl ? ` · ${item.sampleVolumeMl} mL` : ""}
                              </p>
                            )}
                            {Boolean(item.isCriticalValue) && (
                              <span className="mt-1 inline-flex rounded-full bg-rose-100 px-2 py-0.5 text-[9.5px] font-extrabold text-rose-700">
                                ⚠ CRITICAL VALUE
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${PRIORITY_CLASSES[first.priority] || PRIORITY_CLASSES.Normal}`}>{first.priority}</span>
                    </td>
                    <td className="superadmin-text-muted px-4 py-3">
                      <p>Assigned {formatDate(first.assignedAt)}</p>
                      {first.collectedAt && <p className="mt-1 text-teal-700 font-semibold">Collected {formatDate(first.collectedAt)}</p>}
                      {first.resultDate && <p className="mt-1 text-sky-700 font-semibold">Result {formatDate(first.resultDate)}</p>}
                      <p className="mt-1">Due {formatDate(first.dueDate)}</p>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={first.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!first.reportId}
                          onClick={() => void viewReportPdf(actionItem)}
                          className="superadmin-action-pill inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-bold disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <ExternalLink size={12} aria-hidden="true" /> View PDF
                        </button>
                        <button
                          type="button"
                          disabled={!first.reportId}
                          onClick={() => void openReport(actionItem)}
                          className="superadmin-action-pill inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-bold disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Eye size={12} aria-hidden="true" /> Review
                        </button>
                        <button
                          type="button"
                          disabled={!first.reportId}
                          onClick={() => void downloadReport(actionItem)}
                          className="superadmin-action-pill inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-bold disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Download size={12} aria-hidden="true" /> Download
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="superadmin-text-muted px-5 py-10 text-center text-sm">No lab assignments match these filters.</p>
        )}
        {!loading && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[var(--color-border)] px-5 py-3">
            <button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage((current) => Math.max(1, current - 1)); }} className="superadmin-action-pill rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-50">Previous</button>
            <span className="superadmin-text-muted text-xs">Page {page} of {pagination.totalPages}</span>
            <button type="button" disabled={page >= pagination.totalPages} onClick={() => { setLoading(true); setPage((current) => Math.min(pagination.totalPages, current + 1)); }} className="superadmin-action-pill rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-50">Next</button>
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
