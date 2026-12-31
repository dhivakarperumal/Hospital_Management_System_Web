import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, FileUp, FlaskConical, RefreshCw, Search, X } from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../api";
import {
  createDiagnosticDetails,
  createDiagnosticPaymentDetails,
  formatDiagnosticDetails,
  getDiagnosticKind,
  getDiagnosticLabel,
} from "./diagnosticWorkflowUtils";
import DiagnosticAcquisitionFields from "./DiagnosticAcquisitionFields";
import DiagnosticPaymentFields from "./DiagnosticPaymentFields";
import { CollectSampleModal } from "./LabWorkflowModals";

const PAGE_SIZE = 25;
const SAMPLE_TYPE_TABS = [
  ["", "All"],
  ["Blood", "Blood"],
  ["Urine", "Urine"],
  ["Scan", "Scan"],
  ["ECG", "ECG"],
  ["X-Ray", "X-ray"],
];
const STATUS_OPTIONS = [
  ["", "All statuses"],
  ["Assigned", "Assigned"],
  ["Accepted", "Accepted"],
  ["Sample Collected", "Sample collected"],
  ["Processing", "Processing"],
  ["Completed", "Completed"],
  ["Report Uploaded", "Report uploaded"],
  ["Handed Over", "Handed over"],
  ["Rejected", "Rejected"],
  ["Cancelled", "Cancelled"],
];
const STATUS_CLASSES = {
  Assigned: "border-slate-200 bg-slate-50 text-slate-700",
  Accepted: "border-sky-200 bg-sky-50 text-sky-800",
  "Sample Collected": "border-cyan-200 bg-cyan-50 text-cyan-800",
  Processing: "border-amber-200 bg-amber-50 text-amber-800",
  Completed: "border-indigo-200 bg-indigo-50 text-indigo-800",
  "Report Uploaded": "border-violet-200 bg-violet-50 text-violet-800",
  "Reviewed by Doctor": "border-emerald-200 bg-emerald-50 text-emerald-800",
  "Handed Over": "border-teal-200 bg-teal-50 text-teal-800",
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
      {status}
    </span>
  );
}

export default function LabAssignedTests() {
  const [assignments, setAssignments] = useState([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [sampleType, setSampleType] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [collectingSample, setCollectingSample] = useState(null);
  const [uploading, setUploading] = useState(null);
  const [reportFile, setReportFile] = useState(null);
  const [resultSummary, setResultSummary] = useState("");
  const [resultDate, setResultDate] = useState("");
  const [diagnosticDetails, setDiagnosticDetails] = useState(createDiagnosticDetails(null));
  const [diagnosticPayment, setDiagnosticPayment] = useState(createDiagnosticPaymentDetails(null));
  const [savingReport, setSavingReport] = useState(false);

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
          item.reportId ? "uploaded" : "not-uploaded",
          item.doctorUserId || item.doctorName || "",
          item.priority || "Normal",
          String(item.assignedAt || "").slice(0, 10),
        ])}`
        : `item:${item.id}`;
      if (!groups.has(groupKey)) groups.set(groupKey, []);
      groups.get(groupKey).push(item);
    });
    return Array.from(groups, ([id, items]) => ({ id, items }));
  }, [assignments]);

  useEffect(() => {
    const controller = new AbortController();
    const params = { page, pageSize: PAGE_SIZE };
    if (query.trim()) params.q = query.trim();
    if (status) params.status = status;
    if (sampleType) params.sampleType = sampleType;
    api.get("/lab-tests/employee/assigned", { params, signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.assignments) || !data?.pagination) {
          throw new TypeError("Lab assignment response is invalid.");
        }
        setAssignments(data.assignments);
        setPagination(data.pagination);
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load assigned lab tests:", requestError);
        setError(requestError.response?.data?.message || "Could not load your assigned lab tests.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, query, refreshKey, sampleType, status]);

  const refresh = () => {
    setLoading(true);
    setRefreshKey((current) => current + 1);
  };

  const updateStatus = async (item, nextStatus, remarks = "") => {
    const itemIds = item.itemIds?.length ? item.itemIds : [item.id];
    let updatedCount = 0;
    setUpdatingId(item.id);
    try {
      for (const itemId of itemIds) {
        await api.put(`/lab-tests/${itemId}/status`, { status: nextStatus, remarks });
        updatedCount += 1;
      }
      toast.success(nextStatus === "Rejected"
        ? `${itemIds.length > 1 ? "Assignments" : "Assignment"} rejected.`
        : `${itemIds.length > 1 ? "Lab tests" : "Lab test"} ${nextStatus.toLowerCase()}.`);
      setRejecting(null);
      setRejectReason("");
      refresh();
    } catch (requestError) {
      if (updatedCount > 0) refresh();
      const message = requestError.response?.data?.message || "Could not update the lab test status.";
      toast.error(updatedCount > 0
        ? `Updated ${updatedCount} of ${itemIds.length} tests. ${message}`
        : message);
    } finally {
      setUpdatingId(null);
    }
  };

  const openUpload = (item) => {
    setUploading(item);
    setReportFile(null);
    setResultSummary("");
    const details = createDiagnosticDetails(item);
    const diagnosticKind = getDiagnosticKind(item.sampleType);
    setDiagnosticDetails({
      ...details,
      diagnosticTiming: diagnosticKind ? (details.diagnosticTiming || (() => {
        const now = new Date();
        const pad = (value) => String(value).padStart(2, "0");
        return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
      })()) : details.diagnosticTiming,
    });
    setDiagnosticPayment(createDiagnosticPaymentDetails(item));
    const now = new Date();
    const pad = (value) => String(value).padStart(2, "0");
    setResultDate(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`);
  };

  const uploadReport = async (event) => {
    event.preventDefault();
    if (!uploading || !reportFile) {
      toast.error("Choose a PDF report to upload.");
      return;
    }
    const formData = new FormData();
    formData.append("report", reportFile);
    const diagnosticKind = getDiagnosticKind(uploading.sampleType);
    const acquisitionSummary = formatDiagnosticDetails(diagnosticKind, diagnosticDetails);
    formData.append("resultSummary", [acquisitionSummary, resultSummary.trim()].filter(Boolean).join("\n\n"));
    formData.append("resultDate", resultDate);
    if (diagnosticKind) {
      formData.append("reportAmount", diagnosticPayment.reportAmount);
      formData.append("amountPaid", diagnosticPayment.amountPaid);
      formData.append("paymentMethod", diagnosticPayment.paymentMethod);
      formData.append("paymentReference", diagnosticPayment.paymentReference);
    }
    const itemIds = uploading.itemIds?.length ? uploading.itemIds : [uploading.id];
    if (itemIds.length > 1) formData.append("itemIds", JSON.stringify(itemIds));
    setSavingReport(true);
    try {
      await api.post(
        itemIds.length > 1 ? "/lab-tests/report-group" : `/lab-tests/${uploading.id}/report`,
        formData,
      );
      toast.success("Lab report uploaded securely.");
      setUploading(null);
      refresh();
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Could not upload the lab report.");
    } finally {
      setSavingReport(false);
    }
  };

  const actionButton = (item, label, nextStatus, className) => (
    <button
      type="button"
      disabled={updatingId === item.id}
      onClick={() => void updateStatus(item, nextStatus)}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[10px] font-bold transition disabled:cursor-wait disabled:opacity-50 ${className}`}
    >
      <CheckCircle2 size={12} aria-hidden="true" />
      {updatingId === item.id
        ? "Updating..."
        : item.itemIds?.length > 1
          ? ({
            "Accept Assignment": "Accept All",
            "Start Processing": "Start Processing All",
            "Complete Test": "Complete All",
          }[label] || label)
          : label}
    </button>
  );

  const renderAction = (item) => {
    if (item.status === "Assigned") {
      return (
        <div className="flex flex-wrap gap-2">
          {actionButton(item, "Accept Assignment", "Accepted", "bg-teal-700 text-white hover:bg-teal-800")}
          <button
            type="button"
            disabled={updatingId === item.id}
            onClick={() => {
              setRejecting(item);
              setRejectReason("");
            }}
            className="rounded-lg border border-rose-200 px-2.5 py-2 text-[10px] font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
          >
            {item.itemIds?.length > 1 ? "Reject All" : "Reject Assignment"}
          </button>
        </div>
      );
    }
    if (item.status === "Accepted") {
      const diagnosticKind = getDiagnosticKind(item.sampleType);
      if (diagnosticKind) {
        const label = getDiagnosticLabel(diagnosticKind);
        return actionButton(item, `Start ${label}`, "Processing", "bg-amber-600 text-white hover:bg-amber-700");
      }
      return (
        <button
          type="button"
          onClick={() => setCollectingSample(item)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-700 px-2.5 py-2 text-[10px] font-bold text-white transition hover:bg-cyan-800"
        >
          <CheckCircle2 size={12} aria-hidden="true" /> {item.itemIds?.length > 1 ? "Collect Sample for All" : "Sample Collected"}
        </button>
      );
    }
    if (item.status === "Sample Collected" && getDiagnosticKind(item.sampleType)) {
      const label = getDiagnosticLabel(getDiagnosticKind(item.sampleType));
      return actionButton(item, `Start ${label}`, "Processing", "bg-amber-600 text-white hover:bg-amber-700");
    }
    if (item.status === "Processing" && getDiagnosticKind(item.sampleType)) {
      const label = getDiagnosticLabel(getDiagnosticKind(item.sampleType));
      return actionButton(item, `Complete ${label}`, "Completed", "bg-indigo-700 text-white hover:bg-indigo-800");
    }
    if (item.status === "Sample Collected") return actionButton(item, "Start Processing", "Processing", "bg-amber-600 text-white hover:bg-amber-700");
    if (item.status === "Processing") return actionButton(item, "Complete Test", "Completed", "bg-indigo-700 text-white hover:bg-indigo-800");
    if (item.status === "Completed") {
      const reportLabel = getDiagnosticKind(item.sampleType) ? "Upload Diagnostic Report" : "Upload Lab Report";
      return (
        <button type="button" onClick={() => openUpload(item)} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-violet-700 px-2.5 py-2 text-[10px] font-bold text-white hover:bg-violet-800">
          <FileUp size={12} aria-hidden="true" /> {item.itemIds?.length > 1 ? "Upload Common Lab Report" : reportLabel}
        </button>
      );
    }
    if (item.status === "Report Uploaded") {
      return <span className="text-[10px] font-semibold text-teal-700">Report sent to doctor</span>;
    }
    return <span className="superadmin-text-muted text-[10px]">No action required</span>;
  };

  return (
    <div className="space-y-5 pb-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#08243e] via-[#0b4961] to-[#00877f] px-6 py-7 text-white shadow-xl shadow-teal-950/10">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/70">Lab technician workspace</p>
            <h1 className="mt-2 text-2xl font-black sm:text-3xl">Assigned Test</h1>
            <p className="mt-2 text-sm text-white/75">Manage assigned samples, processing, and secure report uploads.</p>
          </div>
          <button type="button" onClick={refresh} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold hover:bg-white/15 disabled:opacity-50">
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </section>

      {error && <p role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">{error}</p>}

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 p-5">
          <div>
            <h2 className="text-base font-black text-slate-900">Assigned work queue</h2>
            <p className="mt-1 text-xs text-slate-500">{pagination.total} assigned test{pagination.total === 1 ? "" : "s"}</p>
          </div>
          <span className="text-[11px] text-slate-500">Page {pagination.page} of {pagination.totalPages}</span>
        </div>
        <div role="group" aria-label="Filter assigned tests by category" className="flex gap-2 overflow-x-auto border-b border-slate-200 px-5 pt-4">
          {SAMPLE_TYPE_TABS.map(([value, label]) => (
            <button
              key={value || "all"}
              type="button"
              aria-pressed={sampleType === value}
              onClick={() => {
                if (sampleType === value) return;
                setLoading(true);
                setSampleType(value);
                setPage(1);
              }}
              className={`whitespace-nowrap rounded-t-xl border border-b-0 px-4 py-2.5 text-xs font-bold transition ${
                sampleType === value
                  ? "border-teal-200 bg-teal-50 text-teal-800"
                  : "border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid gap-3 border-b border-slate-200 p-5 sm:grid-cols-2">
          <label className="relative block">
            <Search size={14} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="search" value={query}             onChange={(event) => { setLoading(true); setQuery(event.target.value); setPage(1); }} placeholder="Search patient, test, or doctor" aria-label="Search assigned tests" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs outline-none focus:border-teal-500" />
          </label>
          <label>
            <span className="sr-only">Filter assignment status</span>
            <select value={status} onChange={(event) => { setLoading(true); setStatus(event.target.value); setPage(1); }} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs outline-none focus:border-teal-500">
              {STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        {loading ? (
          <div role="status" aria-label="Loading assigned tests" className="space-y-3 p-5">
            <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
            <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : assignments.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1320px] text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3">Assignment / patient</th>
                  <th scope="col" className="px-4 py-3">Test / department</th>
                  <th scope="col" className="px-4 py-3">Assigned doctor</th>
                  <th scope="col" className="px-4 py-3">Priority</th>
                  <th scope="col" className="px-4 py-3">Assigned / due</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {groupedAssignments.map(({ id, items }) => {
                  const first = items[0];
                  const groupedBlood = items.length > 1 && String(first.sampleType || "").toLowerCase().includes("blood");
                  const testFees = items.map((test) => ({
                    itemId: test.id,
                    amount: test.testFee === null || test.testFee === undefined ? null : Number(test.testFee),
                  }));
                  const hasCompleteTestFees = testFees.every((testFee) =>
                    testFee.amount !== null && Number.isFinite(testFee.amount)
                  );
                  const totalTestFee = hasCompleteTestFees
                    ? testFees.reduce((total, testFee) => total + Math.round(testFee.amount * 100), 0) / 100
                    : null;
                  const actionItem = groupedBlood
                    ? {
                      ...first,
                      testName: `${items.length} blood tests`,
                      itemIds: items.map((item) => item.id),
                      testFees,
                      testFee: totalTestFee,
                    }
                    : first;
                  return (
                  <tr key={id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-bold text-slate-900">{groupedBlood ? `${items.length} blood tests` : "Lab test"}</p>
                      <p className="mt-1 text-slate-600">{[first.patientFirstName, first.patientLastName].filter(Boolean).join(" ")}</p>
                      <p className="mt-1 text-[10px] text-slate-400">{first.patientId || "—"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className={groupedBlood ? "space-y-1.5" : "space-y-3"}>
                        {items.map((item) => (
                          <div key={item.id}>
                            <p className="font-semibold text-slate-800">{item.testName}</p>
                            <p className="mt-1 text-[10px] text-slate-500">{item.department} · {item.sampleType}</p>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{first.doctorName}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${PRIORITY_CLASSES[first.priority] || PRIORITY_CLASSES.Normal}`}>{first.priority}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      <p className="inline-flex items-center gap-1"><Clock3 size={11} /> {formatDate(first.assignedAt)}</p>
                      <p className="mt-1">Due {formatDate(first.dueDate)}</p>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={first.status} /></td>
                    <td className="px-4 py-3">
                      {renderAction(actionItem)}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <FlaskConical className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-slate-700">No assigned lab tests</p>
            <p className="mt-1 text-xs text-slate-500">New assignments from your hospital will appear here.</p>
          </div>
        )}
        {!loading && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3">
            <button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage((current) => Math.max(1, current - 1)); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold disabled:opacity-50">Previous</button>
            <span className="text-xs text-slate-500">Page {page} of {pagination.totalPages}</span>
            <button type="button" disabled={page >= pagination.totalPages} onClick={() => { setLoading(true); setPage((current) => Math.min(pagination.totalPages, current + 1)); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold disabled:opacity-50">Next</button>
          </div>
        )}
      </section>

      {rejecting && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="reject-lab-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">Reject assignment</p>
                <h2 id="reject-lab-title" className="mt-1 text-lg font-black text-slate-900">{rejecting.testName}</h2>
              </div>
              <button type="button" onClick={() => setRejecting(null)} aria-label="Close reject dialog" className="rounded-lg border border-slate-200 p-2 text-slate-500"><X size={15} /></button>
            </div>
            <p className="mb-3 text-xs text-slate-500">
              {[rejecting.patientFirstName, rejecting.patientLastName].filter(Boolean).join(" ")} · {rejecting.itemIds?.length > 1 ? `${rejecting.itemIds.length} grouped blood tests` : "Lab test"}
            </p>
            <label className="block">
              <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Reason (required)</span>
              <textarea required maxLength={3000} rows={4} value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500" placeholder="Explain why this assignment cannot be accepted" />
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setRejecting(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold">Cancel</button>
              <button type="button" disabled={!rejectReason.trim() || updatingId === rejecting.id} onClick={() => void updateStatus(rejecting, "Rejected", rejectReason.trim())} className="rounded-xl bg-rose-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">
                {updatingId === rejecting.id ? "Rejecting..." : "Confirm rejection"}
              </button>
            </div>
          </section>
        </div>
      )}

      {uploading && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="upload-lab-report-title" className="my-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">Secure report upload</p>
                <h2 id="upload-lab-report-title" className="mt-1 text-lg font-black text-slate-900">{uploading.testName}</h2>
                <p className="mt-1 text-xs text-slate-500">{[uploading.patientFirstName, uploading.patientLastName].filter(Boolean).join(" ")} · {uploading.patientId}</p>
              </div>
              <button type="button" onClick={() => setUploading(null)} aria-label="Close report upload" className="rounded-lg border border-slate-200 p-2 text-slate-500"><X size={15} /></button>
            </div>
            <form onSubmit={uploadReport} className="space-y-4 p-5">
              <label className="block">
                <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Result date &amp; time</span>
                <input
                  required
                  type="datetime-local"
                  value={resultDate}
                  onChange={(event) => setResultDate(event.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-teal-500"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {getDiagnosticKind(uploading.sampleType) ? "Diagnostic report or tracing PDF" : "Lab report PDF"}
                </span>
                <input required type="file" accept="application/pdf,.pdf" onChange={(event) => setReportFile(event.target.files?.[0] || null)} className="block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-teal-700 file:px-3 file:py-2 file:text-xs file:font-bold file:text-white" />
                <span className="mt-1 block text-[10px] text-slate-500">PDF only · maximum 10 MB</span>
              </label>
              <DiagnosticAcquisitionFields
                details={diagnosticDetails}
                onChange={setDiagnosticDetails}
                sampleType={uploading.sampleType}
              />
              {getDiagnosticKind(uploading.sampleType) && (
                <DiagnosticPaymentFields details={diagnosticPayment} onChange={setDiagnosticPayment} />
              )}
              <label className="block">
                <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {getDiagnosticKind(uploading.sampleType) ? "Additional report summary" : "Result summary"}
                </span>
                <textarea rows={4} maxLength={getDiagnosticKind(uploading.sampleType) ? 4000 : 5000} value={resultSummary} onChange={(event) => setResultSummary(event.target.value)} className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500" placeholder="Optional result summary for the doctor" />
              </label>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button type="button" disabled={savingReport} onClick={() => setUploading(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold">Cancel</button>
                <button type="submit" disabled={savingReport || !reportFile} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">
                  <FileUp size={14} /> {savingReport ? "Uploading..." : "Upload report"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {collectingSample && (
        <CollectSampleModal
          item={collectingSample}
          onClose={() => setCollectingSample(null)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}
