import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileText,
  Link2,
  LoaderCircle,
  MessageSquareText,
  Package,
  PackageCheck,
  Pencil,
  RotateCcw,
  ShieldAlert,
  UserRound,
  X,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api.js";
import { useAuth } from "../../PrivateRouter/AuthContext.jsx";
import { resolveMediaUrl } from "../../utils/media.js";

const STATUS_LABELS = {
  pending: "Pending review",
  info_requested: "Information requested",
  approved: "Approved",
  partially_approved: "Partially approved",
  ready_to_issue: "Ready to issue",
  partially_issued: "Partially issued",
  issued: "Issued",
  confirmed: "Receipt confirmed",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

const STATUS_STYLES = {
  pending: "superadmin-badge-warning",
  info_requested: "border-violet-200 bg-violet-50 text-violet-700",
  approved: "border-sky-200 bg-sky-50 text-sky-700",
  partially_approved: "border-sky-200 bg-sky-50 text-sky-700",
  ready_to_issue: "border-indigo-200 bg-indigo-50 text-indigo-700",
  partially_issued: "border-indigo-200 bg-indigo-50 text-indigo-700",
  issued: "superadmin-badge-success",
  confirmed: "superadmin-table-cell-accent",
  rejected: "superadmin-badge-danger",
  cancelled: "superadmin-badge-muted",
};

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value).slice(0, 10)
    : date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function formatDateOnly(value) {
  if (!value) return "—";
  const raw = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T00:00:00`
    : value;
  const date = new Date(raw);
  return Number.isNaN(date.getTime())
    ? String(value).slice(0, 10)
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function StatusBadge({ status }) {
  const key = String(status || "").toLowerCase();
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        STATUS_STYLES[key] || "superadmin-badge-muted"
      }`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {STATUS_LABELS[key] || status || "—"}
    </span>
  );
}

function InfoStatCard({ label, value, note, icon: Icon, theme }) {
  const themes = {
    teal: {
      card: "superadmin-stat-card-purple",
      icon: "superadmin-metric-forest",
      note: "superadmin-stat-note-purple",
      dot: "superadmin-metric-dot-forest",
      glow: "superadmin-metric-glow-forest",
      bar: "superadmin-stat-bar-purple",
    },
    amber: {
      card: "superadmin-stat-card-amber",
      icon: "superadmin-metric-blue",
      note: "superadmin-stat-note-amber",
      dot: "superadmin-metric-dot-blue",
      glow: "superadmin-metric-glow-blue",
      bar: "superadmin-stat-bar-amber",
    },
    emerald: {
      card: "superadmin-stat-card-emerald",
      icon: "superadmin-metric-gold",
      note: "superadmin-stat-note-emerald",
      dot: "superadmin-metric-dot-gold",
      glow: "superadmin-metric-glow-gold",
      bar: "superadmin-stat-bar-emerald",
    },
    rose: {
      card: "superadmin-stat-card-rose",
      icon: "superadmin-metric-rust",
      note: "superadmin-stat-note-rose",
      dot: "superadmin-metric-dot-rust",
      glow: "superadmin-metric-glow-rust",
      bar: "superadmin-stat-bar-rose",
    },
  };
  const colors = themes[theme];

  return (
    <article
      className={`group relative isolate flex min-h-32 flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-5 ${colors.card}`}
    >
      <span
        aria-hidden="true"
        className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="superadmin-text-subtle truncate text-[10px] font-extrabold uppercase tracking-[0.12em]">
            {label}
          </p>
          <p className="superadmin-heading mt-2 break-words text-base font-black leading-snug tracking-tight capitalize sm:text-lg">
            {value || "—"}
          </p>
        </div>
        <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
          <Icon size={20} strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
      <div className="relative mt-3 flex items-center justify-between gap-2">
        <p className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${colors.note}`}>
          <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
          <span className="truncate">{note}</span>
        </p>
        <span className="flex shrink-0 items-end gap-0.5 opacity-65" aria-hidden="true">
          <span className={`h-2 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-3 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-2.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-3.5 w-1 rounded-full ${colors.bar}`} />
        </span>
      </div>
    </article>
  );
}

function SectionHeading({ icon: Icon, title, subtitle, action, tone = "teal" }) {
  const iconTone = tone === "indigo"
    ? "superadmin-metric-slate"
    : tone === "emerald"
      ? "superadmin-metric-gold"
      : tone === "amber"
        ? "superadmin-metric-blue"
        : "superadmin-metric-forest";
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-3.5">
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconTone}`}>
          <Icon size={18} strokeWidth={2} aria-hidden="true" />
        </span>
        <div>
          <h2 className="superadmin-heading text-base font-black tracking-tight">{title}</h2>
          {subtitle && <p className="superadmin-text-muted mt-0.5 text-xs">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

function ConfirmModal({ title, message, confirmLabel, tone = "teal", busy, onCancel, onConfirm }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [busy, onCancel]);

  const btnClass = tone === "danger"
    ? "bg-[var(--color-danger)] text-white hover:bg-red-700"
    : tone === "success"
      ? "bg-[var(--color-success)] text-white hover:bg-emerald-700"
      : tone === "violet"
        ? "bg-violet-600 text-white hover:bg-violet-700"
        : "superadmin-dashboard-accent-button";

  return createPortal(
    <div
      className="superadmin-modal-backdrop fixed inset-0 z-[120] flex h-screen w-screen items-center justify-center p-4 backdrop-blur-sm [height:100dvh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="superadmin-modal-shell flex w-full max-w-md flex-col overflow-hidden rounded-3xl"
      >
        <header className="superadmin-modal-header flex items-center justify-between gap-3 px-5 py-4">
          <h2 className="text-base font-extrabold text-white">{title}</h2>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Close confirmation"
            className="superadmin-modal-close cursor-pointer rounded-full p-2 transition disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </header>
        <div className="p-5">
          <p className="superadmin-text-body text-sm leading-6">{message}</p>
        </div>
        <footer className="superadmin-modal-footer flex justify-end gap-2 px-5 py-4">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="cursor-pointer rounded-xl border border-[var(--color-border)] bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-extrabold transition disabled:cursor-wait disabled:opacity-60 ${btnClass}`}
          >
            {busy && <LoaderCircle size={14} className="animate-spin" />}
            {busy ? "Processing…" : confirmLabel}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

export default function EquipmentRequestDetails() {
  const { id } = useParams();
  const { role } = useAuth();
  const navigate = useNavigate();
  const basePath = role === "doctor"
    ? "/doctor/equipment-requests"
    : role === "superadmin"
      ? "/superadmin/equipment-requests"
      : "/admin/equipment-requests";
  const isAdmin = role === "admin" || role === "superadmin";
  const roleLabel = role === "superadmin" ? "Super Admin" : role === "doctor" ? "Doctor" : "Admin";

  const [request, setRequest] = useState(null);
  const [approvalQuantities, setApprovalQuantities] = useState({});
  const [linkNames, setLinkNames] = useState({});
  const [issueQuantities, setIssueQuantities] = useState({});
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [loadError, setLoadError] = useState({ id: "", message: "" });

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/equipment-requests/${id}`, { signal: controller.signal })
      .then(({ data }) => {
        const nextRequest = data.data;
        if (!nextRequest) throw new Error("Equipment request was not returned.");
        setRequest(nextRequest);
        setRemarks(nextRequest.adminRemarks || "");
        setApprovalQuantities(Object.fromEntries(nextRequest.items.map((item) => [
          item.id,
          item.requestedQuantity,
        ])));
        setLinkNames(Object.fromEntries(nextRequest.items.map((item) => [item.id, item.equipmentName])));
        setIssueQuantities(Object.fromEntries(nextRequest.items.map((item) => [
          item.id,
          Math.max(0, item.approvedQuantity - item.issuedQuantity),
        ])));
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load equipment request details:", requestError);
        setLoadError({
          id,
          message: requestError.response?.data?.message || requestError.message || "Could not load request details.",
        });
      });
    return () => controller.abort();
  }, [id]);

  const askConfirm = (config) => setConfirmState(config);

  const runConfirmedAction = async () => {
    if (!confirmState?.onConfirm) return;
    const actionFn = confirmState.onConfirm;
    setConfirmState(null);
    await actionFn();
  };

  const executeReview = async (action) => {
    setBusy(true);
    try {
      const { data } = await api.post(`/equipment-requests/${id}/review`, {
        action,
        remarks,
        items: request.items.map((item) => ({
          itemId: item.id,
          approvedQuantity: Number(approvalQuantities[item.id] ?? item.requestedQuantity),
        })),
      });
      setRequest(data.data);
      setRemarks(data.data.adminRemarks || "");
      toast.success(data.message || "Review saved.");
    } catch (requestError) {
      console.error("Could not review equipment request:", requestError);
      toast.error(requestError.response?.data?.message || "Could not save this decision.");
    } finally {
      setBusy(false);
    }
  };

  const saveReview = (action) => {
    if (action !== "approve" && !remarks.trim()) {
      toast.error("Add an admin remark for this decision.");
      return;
    }
    const config = {
      approve: {
        title: "Approve Quantities",
        message: "Approve these quantities? Linked stock will be reserved; unlinked items must be matched before issue.",
        confirmLabel: "Approve Quantities",
        tone: "success",
      },
      reject: {
        title: "Reject Request",
        message: "Reject this equipment request? This decision will be recorded in the audit history.",
        confirmLabel: "Reject Request",
        tone: "danger",
      },
      request_info: {
        title: "Request Information",
        message: "Request additional information from the employee?",
        confirmLabel: "Send Request",
        tone: "violet",
      },
    };
    askConfirm({
      ...config[action],
      onConfirm: () => executeReview(action),
    });
  };

  const executeLinkEquipment = async (item, equipmentName) => {
    setBusy(true);
    try {
      const { data } = await api.post(`/equipment-requests/${id}/items/${item.id}/link`, { equipmentName });
      setRequest(data.data);
      setLinkNames(Object.fromEntries(data.data.items.map((requestItem) => [
        requestItem.id,
        requestItem.equipmentName,
      ])));
      toast.success(data.message || "Equipment item matched.");
    } catch (requestError) {
      console.error("Could not match request item to Equipment Master:", requestError);
      toast.error(requestError.response?.data?.message || "Could not match this item.");
    } finally {
      setBusy(false);
    }
  };

  const linkEquipment = (item) => {
    const equipmentName = String(linkNames[item.id] || "").trim();
    if (!equipmentName) {
      toast.error("Enter the exact name of an active Equipment Master item.");
      return;
    }
    askConfirm({
      title: "Match Equipment Master",
      message: `Match "${item.equipmentName}" to "${equipmentName}" in Equipment Master?`,
      confirmLabel: "Match Item",
      tone: "teal",
      onConfirm: () => executeLinkEquipment(item, equipmentName),
    });
  };

  const executeMarkReady = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/equipment-requests/${id}/ready`);
      setRequest(data.data);
      toast.success(data.message || "Request is ready to issue.");
    } catch (requestError) {
      console.error("Could not mark request ready:", requestError);
      toast.error(requestError.response?.data?.message || "Could not prepare this request for issuance.");
    } finally {
      setBusy(false);
    }
  };

  const markReady = () => {
    askConfirm({
      title: "Mark Ready to Issue",
      message: "Mark this approved request ready for equipment issuance?",
      confirmLabel: "Mark Ready",
      tone: "teal",
      onConfirm: executeMarkReady,
    });
  };

  const executeIssueEquipment = async (items) => {
    setBusy(true);
    try {
      const { data } = await api.post(`/equipment-requests/${id}/issues`, { items, remarks });
      setRequest(data.data);
      setIssueQuantities(Object.fromEntries(data.data.items.map((item) => [
        item.id,
        Math.max(0, item.approvedQuantity - item.issuedQuantity),
      ])));
      toast.success(data.message || "Equipment issuance recorded.");
    } catch (requestError) {
      console.error("Could not record equipment issuance:", requestError);
      toast.error(requestError.response?.data?.message || "Could not issue equipment.");
    } finally {
      setBusy(false);
    }
  };

  const issueEquipment = () => {
    const items = request.items
      .map((item) => ({ itemId: item.id, quantity: Number(issueQuantities[item.id] || 0) }))
      .filter((item) => item.quantity > 0);
    if (!items.length) {
      toast.error("Enter at least one quantity to issue.");
      return;
    }
    askConfirm({
      title: "Record Equipment Issuance",
      message: "Record the selected quantities as issued and deduct them from stock?",
      confirmLabel: "Record Issuance",
      tone: "teal",
      onConfirm: () => executeIssueEquipment(items),
    });
  };

  const executeCancelRequest = async () => {
    setBusy(true);
    try {
      const { data } = await api.patch(`/equipment-requests/${id}/cancel`);
      setRequest(data.data);
      toast.success(data.message || "Request cancelled.");
    } catch (requestError) {
      console.error("Could not cancel equipment request:", requestError);
      toast.error(requestError.response?.data?.message || "Could not cancel this request.");
    } finally {
      setBusy(false);
    }
  };

  const cancelRequest = () => {
    askConfirm({
      title: "Cancel Request",
      message: "Cancel this equipment request? This cannot be undone.",
      confirmLabel: "Cancel Request",
      tone: "danger",
      onConfirm: executeCancelRequest,
    });
  };

  const executeConfirmReceipt = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/equipment-requests/${id}/confirm`);
      setRequest(data.data);
      toast.success(data.message || "Receipt confirmed.");
    } catch (requestError) {
      console.error("Could not confirm equipment receipt:", requestError);
      toast.error(requestError.response?.data?.message || "Could not confirm receipt.");
    } finally {
      setBusy(false);
    }
  };

  const confirmReceipt = () => {
    askConfirm({
      title: "Confirm Receipt",
      message: "Confirm that all issued equipment has been received?",
      confirmLabel: "Confirm Received",
      tone: "success",
      onConfirm: executeConfirmReceipt,
    });
  };

  if (request?.id !== id && loadError.id !== id) {
    return (
      <main className="space-y-5 pb-6" role="status" aria-label="Loading request details">
        <div className="superadmin-skeleton h-36 animate-pulse rounded-3xl" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="superadmin-skeleton h-32 animate-pulse rounded-2xl" />
          ))}
        </div>
        <div className="superadmin-skeleton h-64 animate-pulse rounded-2xl" />
      </main>
    );
  }

  if (loadError.id === id || !request) {
    return (
      <main className="space-y-4 pb-6">
        <Link
          to={basePath}
          className="superadmin-action-pill inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition"
        >
          <ArrowLeft size={14} /> Back to requests
        </Link>
        <section role="alert" className="superadmin-dashboard-section flex flex-col items-center gap-3 rounded-2xl border p-10 text-center">
          <span className="superadmin-profile-error-icon flex h-12 w-12 items-center justify-center rounded-2xl">
            <ShieldAlert size={22} aria-hidden="true" />
          </span>
          <p className="superadmin-profile-error-text max-w-md text-sm font-semibold">
            {loadError.message || "Equipment request was not found."}
          </p>
        </section>
      </main>
    );
  }

  const shortId = String(request.id || "").slice(0, 8).toUpperCase();
  const canEdit = !isAdmin && ["pending", "info_requested"].includes(request.status);
  const canReview = isAdmin && request.status === "pending";
  const canPrepare = isAdmin && ["approved", "partially_approved"].includes(request.status);
  const canIssue = isAdmin && ["ready_to_issue", "partially_issued"].includes(request.status);
  const canConfirm = !isAdmin && request.status === "issued";
  const canLinkItems = isAdmin && ["pending", "info_requested", "approved", "partially_approved"].includes(request.status);
  const hasUnlinkedApprovedItems = request.items.some(
    (item) => !item.isMasterItem && item.approvedQuantity > item.issuedQuantity,
  );

  const totalRequested = request.items.reduce((sum, item) => sum + Number(item.requestedQuantity || 0), 0);
  const totalApproved = request.items.reduce((sum, item) => sum + Number(item.approvedQuantity || 0), 0);
  const totalIssued = request.items.reduce((sum, item) => sum + Number(item.issuedQuantity || 0), 0);

  return (
    <main className="space-y-5 pb-8">
      {/* Hero Banner */}
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-3xl border p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="superadmin-profile-hero-ring absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[28px]"
        />
        <div
          aria-hidden="true"
          className="superadmin-profile-hero-glow-gold absolute -right-2 -top-14 -z-10 h-44 w-44 rounded-full blur-2xl"
        />
        <div className="relative space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              to={basePath}
              className="superadmin-hero-chip inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold backdrop-blur transition hover:bg-white/20"
            >
              <ArrowLeft size={13} aria-hidden="true" /> All equipment requests
            </Link>
            <StatusBadge status={request.status} />
          </div>

          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="superadmin-profile-code-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner">
                <ClipboardList size={23} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                  {roleLabel} · Equipment Request
                </p>
                <h1 className="superadmin-profile-hero-name mt-1 font-mono text-xl font-black tracking-tight sm:text-2xl">
                  Request {shortId}
                </h1>
                <p className="superadmin-profile-hero-email mt-1 text-xs leading-5 sm:text-sm">
                  {request.hospitalName} · Submitted {formatDateTime(request.createdAt)}
                </p>
              </div>
            </div>

            {canEdit && (
              <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={cancelRequest}
                  className="superadmin-shop-btn-reject inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition disabled:opacity-50"
                >
                  <X size={15} /> Cancel Request
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`${basePath}/${id}/edit`)}
                  className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
                >
                  <Pencil size={15} /> Edit Request
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Summary Stat Cards */}
      <section aria-label="Request summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <InfoStatCard
          label="Requested By"
          value={request.employeeName}
          note={`${request.employeeCode || "Staff"} · ${request.department || "—"}`}
          icon={UserRound}
          theme="teal"
        />
        <InfoStatCard
          label="Priority & Reason"
          value={`${request.priority || "Normal"} priority`}
          note={request.reason || "Equipment request"}
          icon={Clock3}
          theme="amber"
        />
        <InfoStatCard
          label="Required Date"
          value={formatDateOnly(request.requiredDate)}
          note={`${totalRequested} unit${totalRequested === 1 ? "" : "s"} requested`}
          icon={CalendarDays}
          theme="emerald"
        />
        <InfoStatCard
          label="Fulfillment"
          value={STATUS_LABELS[request.status] || request.status}
          note={`${totalIssued} / ${totalApproved || totalRequested} issued`}
          icon={PackageCheck}
          theme="rose"
        />
      </section>

      {/* Description & Admin Remarks */}
      <section className="grid gap-4 lg:grid-cols-2">
        <article className="superadmin-dashboard-section rounded-2xl border p-5 sm:p-6">
          <SectionHeading
            icon={FileText}
            title="Request Description"
            subtitle="Details and supporting documents provided by the requester."
            tone="teal"
          />
          <p className="superadmin-text-body whitespace-pre-wrap text-sm leading-6">
            {request.description || "No description provided."}
          </p>
          {request.supportingDocuments?.length > 0 && (
            <div className="superadmin-divider mt-4 flex flex-wrap gap-2 border-t pt-4">
              {request.supportingDocuments.map((document) => (
                <a
                  key={document}
                  href={resolveMediaUrl(document)}
                  target="_blank"
                  rel="noreferrer"
                  className="superadmin-action-pill inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition"
                >
                  <FileText size={14} aria-hidden="true" />
                  <span className="max-w-[240px] truncate">{document.split("/").pop()}</span>
                </a>
              ))}
            </div>
          )}
        </article>

        <article className="superadmin-dashboard-section rounded-2xl border p-5 sm:p-6">
          <SectionHeading
            icon={MessageSquareText}
            title="Admin Remarks"
            subtitle="Latest review decision notes and comments."
            tone="amber"
          />
          <div className="superadmin-shop-info-card rounded-xl border p-4">
            <p className={`whitespace-pre-wrap text-sm leading-6 ${request.adminRemarks ? "superadmin-text-body font-medium" : "superadmin-text-muted italic"}`}>
              {request.adminRemarks || "No review remarks yet."}
            </p>
          </div>
        </article>
      </section>

      {/* Requested Equipment Table */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
              <Package size={18} aria-hidden="true" />
            </span>
            <div>
              <h2 className="superadmin-heading text-base font-black tracking-tight">Requested Equipment</h2>
              <p className="superadmin-text-muted text-xs">
                {request.items.length} line {request.items.length === 1 ? "item" : "items"} · {totalRequested} total unit{totalRequested === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          <span className="superadmin-dashboard-badge-primary rounded-full border px-3 py-1 text-[11px] font-bold">
            {totalApproved} approved · {totalIssued} issued
          </span>
        </div>

        <div className="overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[820px] table-auto border-separate border-spacing-0 text-left text-sm">
            <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
              <tr>
                <th className="px-4 py-4">Equipment</th>
                <th className="whitespace-nowrap px-4 py-4">Category</th>
                <th className="whitespace-nowrap px-4 py-4">Available Stock</th>
                <th className="whitespace-nowrap px-4 py-4 text-center">Requested</th>
                <th className="whitespace-nowrap px-4 py-4 text-center">Approved</th>
                <th className="whitespace-nowrap px-4 py-4 text-center">Issued</th>
              </tr>
            </thead>
            <tbody>
              {request.items.map((item) => (
                <tr key={item.id} className="superadmin-table-row transition-colors">
                  <td className="border-b border-[var(--color-border)] px-4 py-4 last:border-b-0">
                    <p className="superadmin-heading text-sm font-extrabold">{item.equipmentName}</p>
                    <p className="superadmin-text-muted mt-0.5 text-xs">
                      {item.equipmentCode ? (
                        <span className="superadmin-table-cell-accent inline-flex rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-black">
                          {item.equipmentCode}
                        </span>
                      ) : item.isMasterItem ? (
                        "Equipment Master item"
                      ) : (
                        <span className="superadmin-badge-warning inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold">
                          Unlinked item
                        </span>
                      )}
                    </p>
                    {canLinkItems && !item.isMasterItem && (
                      <div className="mt-2.5 flex max-w-sm items-center gap-2">
                        <input
                          value={linkNames[item.id] ?? item.equipmentName}
                          onChange={(event) => setLinkNames((current) => ({ ...current, [item.id]: event.target.value }))}
                          placeholder="Exact Equipment Master name"
                          aria-label={`Match ${item.equipmentName} to master equipment`}
                          className="superadmin-profile-input min-h-9 min-w-0 flex-1 rounded-xl border px-3 text-xs font-medium outline-none transition"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => linkEquipment(item)}
                          className="superadmin-dashboard-accent-button inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 text-xs font-extrabold transition disabled:opacity-50"
                        >
                          <Link2 size={13} aria-hidden="true" /> Match
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4">
                    <span className="superadmin-table-pill inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold">
                      {item.categoryName || "—"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4">
                    {item.isMasterItem ? (
                      <span className="superadmin-table-cell-accent inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold tabular-nums">
                        {item.availableStock} / {item.stockQuantity}
                      </span>
                    ) : (
                      <span className="superadmin-badge-warning inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold">
                        Not linked
                      </span>
                    )}
                  </td>
                  <td className="superadmin-heading whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 text-center text-sm font-black tabular-nums">
                    {item.requestedQuantity}
                  </td>
                  <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 text-center text-sm font-bold text-[#0F7A4F] tabular-nums">
                    {item.approvedQuantity}
                  </td>
                  <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 text-center text-sm font-bold text-[var(--color-accent-dark)] tabular-nums">
                    {item.issuedQuantity}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Workflow Actions */}
      {(canReview || canPrepare || canIssue || canConfirm) && (
        <section className="superadmin-dashboard-section rounded-2xl border border-[color-mix(in_srgb,var(--color-primary)_35%,transparent)] p-5 sm:p-6">
          <SectionHeading
            icon={PackageCheck}
            title={isAdmin ? "Workflow Actions" : "Employee Confirmation"}
            subtitle="All decisions and quantities are recorded in the request audit history."
            tone="emerald"
          />

          <div className="space-y-4">
            {canReview && (
              <>
                <div className="superadmin-table-wrapper overflow-hidden rounded-2xl border">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] table-auto border-separate border-spacing-0 text-left text-sm">
                      <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                        <tr>
                          <th className="px-4 py-3.5">Equipment</th>
                          <th className="px-4 py-3.5 text-center">Requested</th>
                          <th className="px-4 py-3.5">Available</th>
                          <th className="px-4 py-3.5">Approve Qty</th>
                        </tr>
                      </thead>
                      <tbody>
                        {request.items.map((item) => (
                          <tr key={item.id} className="superadmin-table-row">
                            <td className="superadmin-heading border-b border-[var(--color-border)] px-4 py-3.5 text-sm font-bold">
                              {item.equipmentName}
                            </td>
                            <td className="superadmin-heading border-b border-[var(--color-border)] px-4 py-3.5 text-center font-bold tabular-nums">
                              {item.requestedQuantity}
                            </td>
                            <td className="border-b border-[var(--color-border)] px-4 py-3.5 text-xs">
                              {item.isMasterItem ? (
                                <span className="superadmin-table-cell-accent rounded-full border px-2.5 py-0.5 font-bold tabular-nums">
                                  {item.availableStock}
                                </span>
                              ) : (
                                <span className="superadmin-text-muted italic">No stock reserved until matched</span>
                              )}
                            </td>
                            <td className="border-b border-[var(--color-border)] px-4 py-3.5">
                              <input
                                type="number"
                                min="0"
                                max={item.requestedQuantity}
                                value={approvalQuantities[item.id] ?? item.requestedQuantity}
                                onChange={(event) => setApprovalQuantities((current) => ({ ...current, [item.id]: event.target.value }))}
                                className="superadmin-profile-input min-h-10 w-28 rounded-xl border px-3 text-sm font-bold tabular-nums outline-none transition"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <label className="superadmin-profile-label block text-xs font-bold">
                  Admin Remarks
                  <textarea
                    rows={3}
                    value={remarks}
                    onChange={(event) => setRemarks(event.target.value)}
                    placeholder="Add a review note or explain any partial approval."
                    className="superadmin-profile-input mt-1.5 w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition"
                  />
                </label>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={busy || request.items.every((item) => !item.isMasterItem)}
                    onClick={() => saveReview("approve")}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-[var(--color-success)] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busy ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}
                    Approve Quantities
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => saveReview("request_info")}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RotateCcw size={15} /> Request Information
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => saveReview("reject")}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-[var(--color-danger)] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <X size={15} /> Reject
                  </button>
                </div>
              </>
            )}

            {canPrepare && (
              <div className="space-y-3">
                {hasUnlinkedApprovedItems && (
                  <p className="superadmin-badge-warning flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold sm:text-sm">
                    <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />
                    Match every approved item to an active Equipment Master item before issuing.
                  </p>
                )}
                <button
                  type="button"
                  disabled={busy || hasUnlinkedApprovedItems}
                  onClick={markReady}
                  className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? <LoaderCircle size={15} className="animate-spin" /> : <PackageCheck size={16} />}
                  Mark Ready to Issue
                </button>
              </div>
            )}

            {canIssue && (
              <>
                <div className="space-y-2.5">
                  {request.items.filter((item) => item.approvedQuantity > item.issuedQuantity).map((item) => (
                    <label
                      key={item.id}
                      className="superadmin-shop-info-card grid items-center gap-3 rounded-xl border p-3.5 text-sm sm:grid-cols-[1fr_auto_auto]"
                    >
                      <div>
                        <p className="superadmin-heading font-bold">{item.equipmentName}</p>
                        <p className="superadmin-text-muted text-xs">
                          {item.approvedQuantity - item.issuedQuantity} remaining to issue
                        </p>
                      </div>
                      <span className="superadmin-table-cell-accent inline-flex w-fit rounded-full border px-2.5 py-1 text-[11px] font-bold tabular-nums">
                        Available: {item.availableStock}
                      </span>
                      <input
                        type="number"
                        min="0"
                        max={Math.min(item.approvedQuantity - item.issuedQuantity, item.availableStock)}
                        value={issueQuantities[item.id] ?? 0}
                        onChange={(event) => setIssueQuantities((current) => ({ ...current, [item.id]: event.target.value }))}
                        className="superadmin-profile-input min-h-10 w-28 rounded-xl border px-3 text-sm font-bold tabular-nums outline-none transition"
                      />
                    </label>
                  ))}
                </div>
                <label className="superadmin-profile-label block text-xs font-bold">
                  Issuance Remarks
                  <textarea
                    rows={2}
                    value={remarks}
                    onChange={(event) => setRemarks(event.target.value)}
                    placeholder="Optional issue notes."
                    className="superadmin-profile-input mt-1.5 w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={issueEquipment}
                  className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? <LoaderCircle size={15} className="animate-spin" /> : <PackageCheck size={16} />}
                  Record Issuance
                </button>
              </>
            )}

            {canConfirm && (
              <button
                type="button"
                disabled={busy}
                onClick={confirmReceipt}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-[var(--color-success)] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? <LoaderCircle size={15} className="animate-spin" /> : <CheckCircle2 size={16} />}
                Confirm Equipment Received
              </button>
            )}
          </div>
        </section>
      )}

      {/* Issuance Records */}
      {request.issues.length > 0 && (
        <section className="superadmin-dashboard-section rounded-2xl border p-5 sm:p-6">
          <SectionHeading
            icon={PackageCheck}
            title="Issuance Records"
            subtitle="Equipment units released against this request."
            tone="indigo"
            action={(
              <span className="superadmin-dashboard-badge-primary rounded-full border px-2.5 py-0.5 text-[10px] font-bold">
                {request.issues.length}
              </span>
            )}
          />
          <div className="space-y-2.5">
            {request.issues.map((issue) => (
              <div key={issue.id} className="superadmin-shop-info-card flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5">
                <div>
                  <p className="superadmin-heading text-sm font-bold">
                    {issue.equipmentName} · <span className="text-[var(--color-primary-dark)]">{issue.quantity} unit{issue.quantity === 1 ? "" : "s"}</span>
                  </p>
                  <p className="superadmin-text-muted mt-0.5 text-xs">
                    Issued by {issue.issuedByName} · {formatDateTime(issue.issuedAt)}
                  </p>
                </div>
                {issue.confirmedAt ? (
                  <span className="superadmin-badge-success inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold">
                    <CheckCircle2 size={12} aria-hidden="true" />
                    Confirmed by {issue.confirmedByName} · {formatDateTime(issue.confirmedAt)}
                  </span>
                ) : (
                  <span className="superadmin-badge-warning inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold">
                    <Clock3 size={12} aria-hidden="true" />
                    Awaiting employee confirmation
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Audit History */}
      <section className="superadmin-dashboard-section rounded-2xl border p-5 sm:p-6">
        <SectionHeading
          icon={Clock3}
          title="Audit History"
          subtitle="Complete chronological trail of status updates and actions."
          tone="teal"
          action={(
            <span className="superadmin-dashboard-badge-soft rounded-full border px-2.5 py-0.5 text-[10px] font-bold">
              {request.history.length} {request.history.length === 1 ? "event" : "events"}
            </span>
          )}
        />
        <ol className="space-y-4">
          {request.history.map((entry) => (
            <li key={entry.id} className="relative border-l-2 border-[color-mix(in_srgb,var(--color-primary)_35%,transparent)] pl-5">
              <span
                aria-hidden="true"
                className="absolute -left-[7px] top-1.5 h-3 w-3 rounded-full bg-[var(--color-primary)] ring-4 ring-white"
              />
              <div className="superadmin-shop-info-card rounded-xl border p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="superadmin-heading text-sm font-extrabold capitalize">
                    {entry.action.replaceAll("_", " ")} · <span className="superadmin-text-muted font-semibold normal-case">{entry.actorName}</span>
                  </p>
                  <span className="superadmin-text-muted text-[11px] font-semibold">
                    {formatDateTime(entry.createdAt)}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {entry.oldStatus && <StatusBadge status={entry.oldStatus} />}
                  {entry.oldStatus && <span className="superadmin-text-muted text-xs">→</span>}
                  <StatusBadge status={entry.newStatus} />
                </div>
                {entry.remarks && (
                  <p className="superadmin-text-body mt-2.5 whitespace-pre-wrap text-xs leading-5">
                    {entry.remarks}
                  </p>
                )}
              </div>
            </li>
          ))}
          {request.history.length === 0 && (
            <li className="superadmin-shop-info-card rounded-xl border p-8 text-center">
              <p className="superadmin-text-muted text-xs font-medium">No audit entries available.</p>
            </li>
          )}
        </ol>
      </section>

      {confirmState && (
        <ConfirmModal
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          tone={confirmState.tone}
          busy={busy}
          onCancel={() => setConfirmState(null)}
          onConfirm={() => void runConfirmedAction()}
        />
      )}
    </main>
  );
}
