import { useEffect, useMemo, useState } from "react";
import { Activity, CheckCircle2, ClipboardList, Clock3, Eye, FileUp, FlaskConical, LayoutGrid, List, RefreshCw, Search, X } from "lucide-react";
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
import { CollectSampleModal, HandoverReportModal, LabPaymentModal } from "./LabWorkflowModals";
import { CustomFilterSelect, GlassMetric, PageSizePicker } from "../Pharmacist/Medicine/CatalogueUI";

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
  const [pageSize, setPageSize] = useState(25);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [collectingSample, setCollectingSample] = useState(null);
  const [handover, setHandover] = useState(null);
  const [payment, setPayment] = useState(null);
  const [uploading, setUploading] = useState(null);
  const [reportFile, setReportFile] = useState(null);
  const [resultSummary, setResultSummary] = useState("");
  const [resultDate, setResultDate] = useState("");
  const [diagnosticDetails, setDiagnosticDetails] = useState(createDiagnosticDetails(null));
  const [diagnosticPayment, setDiagnosticPayment] = useState(createDiagnosticPaymentDetails(null));
  const [savingReport, setSavingReport] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [viewMode, setViewMode] = useState("table");

  const groupedAssignments = useMemo(() => {
    const groups = new Map();
    assignments.forEach((item) => {
      const patientKey = String(item.patientUuid || item.patientId || "").trim().toLowerCase();
      const groupKey = patientKey ? `patient:${patientKey}` : `item:${item.id}`;
      if (!groups.has(groupKey)) groups.set(groupKey, []);
      groups.get(groupKey).push(item);
    });
    return Array.from(groups, ([id, items]) => ({ id, items }));
  }, [assignments]);

  useEffect(() => {
    const controller = new AbortController();
    const params = { page, pageSize };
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
  }, [page, pageSize, query, refreshKey, sampleType, status]);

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
      setViewing((current) => current ? {
        ...current,
        items: current.items.map((currentItem) =>
          itemIds.includes(currentItem.id)
            ? { ...currentItem, status: nextStatus }
            : currentItem,
        ),
      } : current);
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
    if (item.paymentStatus && item.paymentStatus !== "Paid") {
      setPayment({ item, pendingAction: "upload" });
      return;
    }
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

  const openPayment = (item, pendingAction = null) => {
    setPayment({ item, pendingAction });
  };

  const paymentSaved = (sampleRecord) => {
    if (!payment) return;
    const updatedItem = {
      ...payment.item,
      ...sampleRecord,
      id: payment.item.id,
      paymentStatus: sampleRecord?.paymentStatus || payment.item.paymentStatus,
    };
    setViewing((current) => current ? {
      ...current,
      items: current.items.map((item) =>
        item.id === updatedItem.id
          ? { ...item, paymentStatus: updatedItem.paymentStatus, reportAmount: updatedItem.reportAmount, amountPaid: updatedItem.amountPaid }
          : item,
      ),
    } : current);
    setPayment(null);
    refresh();
    if (updatedItem.paymentStatus !== "Paid") return;
    if (payment.pendingAction === "upload") openUpload(updatedItem);
    if (payment.pendingAction === "handover") setHandover(updatedItem);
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
      setViewing((current) => current ? {
        ...current,
        items: current.items.map((item) =>
          item.id === uploading.id ? { ...item, status: "Report Uploaded" } : item,
        ),
      } : current);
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
          <CheckCircle2 size={12} aria-hidden="true" /> {item.itemIds?.length > 1 ? "Collect Sample for All" : "Collect Sample"}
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
      const handoverAction = () => {
        if (item.paymentStatus && item.paymentStatus !== "Paid") {
          openPayment(item, "handover");
          return;
        }
        setHandover(item);
      };
      return (
        <button
          type="button"
          onClick={handoverAction}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-700 px-2.5 py-2 text-[10px] font-bold text-white hover:bg-teal-800"
        >
          <CheckCircle2 size={12} /> Hand Over Report
        </button>
      );
    }
    return <span className="superadmin-text-muted text-[10px]">No action required</span>;
  };

  const pendingCount = assignments.filter((item) => item.status === "Assigned").length;
  const inProgressCount = assignments.filter((item) =>
    ["Accepted", "Sample Collected", "Processing"].includes(item.status),
  ).length;
  const completedCount = assignments.filter((item) =>
    ["Completed", "Report Uploaded", "Reviewed by Doctor", "Handed Over"].includes(item.status),
  ).length;

  return (
    <div className="space-y-5 pb-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#08243e] via-[#0b4961] to-[#00877f] px-6 py-7 text-white shadow-xl shadow-teal-950/10">
        <div className="absolute -right-12 -top-16 h-44 w-44 rounded-full border border-white/10 bg-white/5" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/70">Lab technician workspace</p>
            <h1 className="mt-2 text-2xl font-black sm:text-3xl">Assigned Test</h1>
            <p className="mt-2 max-w-2xl text-sm text-white/75">Manage assigned samples, processing, and secure report uploads.</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold">
            <FlaskConical className="h-4 w-4" /> Laboratory
          </span>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric icon={ClipboardList} label="Total Assigned" tone="teal" trend={`${pagination.total} assignments`} value={pagination.total} />
        <GlassMetric icon={Clock3} label="Pending" tone="blue" trend="Awaiting acceptance" value={pendingCount} />
        <GlassMetric icon={Activity} label="In Progress" tone="cyan" trend="Accepted / processing" value={inProgressCount} />
        <GlassMetric icon={CheckCircle2} label="Completed" tone="navyTeal" trend="Reports ready" value={completedCount} />
      </section>

      {error && <p role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">{error}</p>}

      <section
        className="relative z-20 rounded-[20px] border border-white/90 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-5"
        style={{
          background: "linear-gradient(135deg, rgba(232,241,252,0.48) 0%, rgba(255,255,255,0.97) 50%, rgba(215,245,240,0.58) 100%)",
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -10px rgba(0, 135, 127, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <label className="relative block">
            <Search size={14} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#00877F]" />
            <input type="search" value={query} onChange={(event) => { setLoading(true); setQuery(event.target.value); setPage(1); }} placeholder="Search ID, patient, doctor, test..." aria-label="Search assigned tests" className="h-10 w-full min-w-[220px] rounded-full border border-slate-200/80 bg-white/95 py-2.5 pl-10 pr-4 text-xs font-medium text-slate-700 outline-none shadow-[0_2px_8px_-4px_rgba(8,43,89,0.09)] transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15 sm:w-72" />
          </label>
          <CustomFilterSelect
            icon={Activity}
            label="Status"
            onChange={(nextValue) => {
              setLoading(true);
              setStatus(nextValue);
              setPage(1);
            }}
            options={STATUS_OPTIONS.map(([value, label]) => ({ value, label }))}
            value={status}
          />
          <CustomFilterSelect
            icon={FlaskConical}
            label="Category"
            onChange={(nextValue) => {
              setLoading(true);
              setSampleType(nextValue);
              setPage(1);
            }}
            options={SAMPLE_TYPE_TABS.map(([value, label]) => ({ value, label }))}
            value={sampleType}
          />
        </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={refresh} disabled={loading} className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#082B59]/25 bg-white px-4 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb] disabled:opacity-50">
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
            </button>
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <button
                type="button"
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold ${viewMode === "table" ? "bg-[#00877F] text-white shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                <List size={14} /> Table
              </button>
              <button
                type="button"
                aria-label="Card view"
                aria-pressed={viewMode === "card"}
                onClick={() => setViewMode("card")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold ${viewMode === "card" ? "bg-[#00877F] text-white shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                <LayoutGrid size={14} /> Cards
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 rounded-t-[20px] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73] shadow-[0_6px_12px_-6px_rgba(0,135,127,0.35)]">
              <FlaskConical className="h-5 w-5" strokeWidth={2} />
            </span>
            <div>
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Assigned Test Records</h3>
                <span className="text-xs font-medium text-slate-500">({pagination.total} assignments)</span>
              </div>
              <p className="text-[11px] text-slate-500">Manage assigned samples, processing, and secure report uploads.</p>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#087EBD]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#082B59]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#087EBD]" />
            Laboratory
          </span>
        </div>
        {loading ? (
          <div role="status" aria-label="Loading assigned tests" className="space-y-3 p-5">
            <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
            <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : assignments.length && viewMode === "table" ? (
          <div className="p-4 sm:p-5">
            <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
              <div className="overflow-x-auto">
            <table className="w-full min-w-[1320px] border-separate border-spacing-0 text-left text-xs">
              <thead className="bg-[#082B59] text-[10px] font-bold uppercase tracking-[0.07em] text-white">
                <tr>
                  <th scope="col" className="border-b-[3px] border-[#00A99D] px-5 py-3.5">Patient</th>
                  <th scope="col" className="border-b-[3px] border-[#00A99D] px-4 py-3.5">Test / department</th>
                  <th scope="col" className="border-b-[3px] border-[#00A99D] px-4 py-3.5">Assigned doctor</th>
                  <th scope="col" className="border-b-[3px] border-[#00A99D] px-4 py-3.5">Priority</th>
                  <th scope="col" className="border-b-[3px] border-[#00A99D] px-4 py-3.5">Assigned / due</th>
                  <th scope="col" className="border-b-[3px] border-[#00A99D] px-4 py-3.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {groupedAssignments.map(({ id, items }) => {
                  const first = items[0];
                  return (
                  <tr key={id} className="group transition hover:bg-[#f2f6fb]">
                    <td className="px-5 py-3">
                      <p className="font-bold text-slate-900">{[first.patientFirstName, first.patientLastName].filter(Boolean).join(" ")}</p>
                      <p className="mt-1 text-[10px] text-slate-400">{first.patientId || "—"}</p>
                      <p className="mt-1 text-[10px] font-semibold text-teal-700">{items.length} assigned test{items.length === 1 ? "" : "s"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{items.length === 1 ? first.testName : `${items.length} tests assigned`}</p>
                      <p className="mt-1 text-[10px] text-slate-500">
                        {[...new Set(items.map((item) => item.sampleType).filter(Boolean))].join(" · ") || "Lab test"}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{first.doctorName}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${PRIORITY_CLASSES[first.priority] || PRIORITY_CLASSES.Normal}`}>{first.priority}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      <p className="inline-flex items-center gap-1"><Clock3 size={11} /> {formatDate(first.assignedAt)}</p>
                      <p className="mt-1">Due {formatDate(first.dueDate)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setViewing({ first, items })}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-2 text-[10px] font-bold text-teal-800 hover:bg-teal-100"
                        >
                          <Eye size={12} /> View all
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
              </div>
            </div>
          </div>
        ) : assignments.length && viewMode === "card" ? (
          <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3">
            {groupedAssignments.map(({ id, items }) => {
              const first = items[0];
              return (
                <article key={id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-black text-slate-900">{[first.patientFirstName, first.patientLastName].filter(Boolean).join(" ")}</p>
                      <p className="mt-1 text-[10px] text-slate-400">{first.patientId || "—"}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs font-semibold text-[#00877F]">{items.length} assigned test{items.length === 1 ? "" : "s"}</p>
                  <p className="mt-1 text-[11px] text-slate-500">{[...new Set(items.map((item) => item.sampleType).filter(Boolean))].join(" · ") || "Lab test"}</p>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-[10px] text-slate-500">Due {formatDate(first.dueDate)}</span>
                    <button type="button" onClick={() => setViewing({ first, items })} className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-[10px] font-bold text-teal-800">
                      <Eye size={12} /> View all
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <FlaskConical className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-slate-700">No assigned lab tests</p>
            <p className="mt-1 text-xs text-slate-500">New assignments from your hospital will appear here.</p>
          </div>
        )}
        {!loading && (
          <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <span className="text-xs font-medium text-slate-500">
              Showing {pagination.total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, pagination.total)} of {pagination.total}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage((current) => Math.max(1, current - 1)); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold disabled:opacity-50">Previous</button>
              {Array.from({ length: pagination.totalPages }, (_, index) => index + 1)
                .filter((number) => number === 1 || number === pagination.totalPages || Math.abs(number - page) <= 1)
                .map((number, index, numbers) => (
                  <span key={number} className="contents">
                    {index > 0 && number - numbers[index - 1] > 1 && <span className="px-1 text-xs text-slate-400">…</span>}
                    <button type="button" onClick={() => { setLoading(true); setPage(number); }} className={`h-8 min-w-8 rounded-lg px-2 text-xs font-bold ${number === page ? "bg-[#00877F] text-white" : "border border-slate-200 text-slate-600"}`}>{number}</button>
                  </span>
                ))}
              <button type="button" disabled={page >= pagination.totalPages} onClick={() => { setLoading(true); setPage((current) => Math.min(pagination.totalPages, current + 1)); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold disabled:opacity-50">Next</button>
              <PageSizePicker
                onChange={(nextSize) => {
                  setLoading(true);
                  setPageSize(nextSize);
                  setPage(1);
                }}
                value={pageSize}
              />
            </div>
          </div>
        )}
      </section>

      {rejecting && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="reject-lab-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">Reject assignment</p>
                <h2 id="reject-lab-title" className="mt-1 text-lg font-black text-slate-900">{rejecting.testName}</h2>
              </div>
              <button type="button" onClick={() => setRejecting(null)} aria-label="Close reject dialog" className="rounded-lg border border-slate-200 p-2 text-slate-500"><X size={15} /></button>
            </div>
            <p className="mb-3 text-xs text-slate-500">
              {[rejecting.patientFirstName, rejecting.patientLastName].filter(Boolean).join(" ")} · {rejecting.itemIds?.length > 1 ? `${rejecting.itemIds.length} grouped tests` : "Lab test"}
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
      {viewing && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="assigned-test-details-title" className="my-auto w-full max-w-6xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-[#08243e] to-[#00877f] p-5 text-white">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/70">Patient test details</p>
                <h2 id="assigned-test-details-title" className="mt-1 text-lg font-black">
                  {[viewing.first.patientFirstName, viewing.first.patientLastName].filter(Boolean).join(" ") || "Patient"}
                </h2>
                <p className="mt-1 text-xs text-white/75">{viewing.first.patientId || "—"} · {viewing.items.length} test{viewing.items.length === 1 ? "" : "s"}</p>
              </div>
              <button type="button" onClick={() => setViewing(null)} aria-label="Close test details" className="rounded-lg border border-white/25 bg-white/10 p-2 text-white"><X size={15} /></button>
            </div>
            <div className="max-h-[70vh] overflow-auto p-5">
              <table className="w-full min-w-[1180px] text-left text-xs">
                <thead className="bg-[#082B59] text-[9px] font-bold uppercase tracking-wider text-white">
                  <tr>
                    <th className="border-b-[3px] border-[#00A99D] px-3 py-3">Test / department</th>
                    <th className="border-b-[3px] border-[#00A99D] px-3 py-3">Assigned doctor</th>
                    <th className="border-b-[3px] border-[#00A99D] px-3 py-3">Priority</th>
                    <th className="border-b-[3px] border-[#00A99D] px-3 py-3">Due date</th>
                    <th className="border-b-[3px] border-[#00A99D] px-3 py-3">Assigned date</th>
                    <th className="border-b-[3px] border-[#00A99D] px-3 py-3">Status</th>
                    <th className="border-b-[3px] border-[#00A99D] px-3 py-3">Instructions / notes</th>
                    <th className="border-b-[3px] border-[#00A99D] px-3 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewing.items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-3 py-3">
                        <p className="font-black text-slate-900">{item.testName}</p>
                        <p className="mt-1 text-[10px] text-slate-500">{item.department || "Laboratory"} · {item.sampleType || "Test"}</p>
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-700">{item.doctorName || "—"}</td>
                      <td className="px-3 py-3 font-semibold text-slate-700">{item.priority || "Normal"}</td>
                      <td className="px-3 py-3 font-semibold text-slate-700">{formatDate(item.dueDate)}</td>
                      <td className="px-3 py-3 font-semibold text-slate-700">{formatDate(item.assignedAt)}</td>
                      <td className="px-3 py-3"><StatusBadge status={item.status} /></td>
                      <td className="max-w-[260px] whitespace-pre-wrap px-3 py-3 font-semibold text-slate-700">{item.additionalNotes || item.instructions || "—"}</td>
                      <td className="px-3 py-3">
                        {renderAction(item)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end border-t border-slate-200 p-4">
              <button type="button" onClick={() => setViewing(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700">Close</button>
            </div>
          </section>
        </div>
      )}
      {collectingSample && (
        <CollectSampleModal
          item={collectingSample}
          onClose={() => setCollectingSample(null)}
          onSaved={(sampleRecord) => {
            setViewing((current) => current ? {
              ...current,
              items: current.items.map((item) =>
                item.id === collectingSample.id ? { ...item, status: "Sample Collected" } : item,
              ),
            } : current);
            refresh();
            if (sampleRecord?.paymentStatus && sampleRecord.paymentStatus !== "Paid") {
              openPayment({
                ...collectingSample,
                ...sampleRecord,
                id: collectingSample.id,
              });
            }
          }}
        />
      )}
      {handover && (
        <HandoverReportModal
          item={handover}
          onClose={() => setHandover(null)}
          onSaved={() => {
            setViewing((current) => current ? {
              ...current,
              items: current.items.map((item) =>
                item.id === handover.id ? { ...item, status: "Handed Over" } : item,
              ),
            } : current);
            setHandover(null);
            refresh();
          }}
        />
      )}
      {payment && (
        <LabPaymentModal
          item={payment.item}
          onClose={() => setPayment(null)}
          onSaved={paymentSaved}
        />
      )}
    </div>
  );
}
