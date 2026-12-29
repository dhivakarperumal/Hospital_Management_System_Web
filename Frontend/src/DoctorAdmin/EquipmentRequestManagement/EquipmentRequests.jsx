import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock3,
  Eye,
  LayoutGrid,
  List,
  LoaderCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import CustomSelect from "../../Components/CustomSelect.jsx";
import api from "../../api.js";
import { useAuth } from "../../PrivateRouter/AuthContext.jsx";

const STATUSES = [
  ["pending", "Pending review"],
  ["info_requested", "Information requested"],
  ["approved", "Approved"],
  ["partially_approved", "Partially approved"],
  ["ready_to_issue", "Ready to issue"],
  ["partially_issued", "Partially issued"],
  ["issued", "Issued"],
  ["confirmed", "Confirmed"],
  ["rejected", "Rejected"],
  ["cancelled", "Cancelled"],
];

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

const PRIORITY_STYLES = {
  low: "superadmin-badge-muted",
  normal: "border-sky-200 bg-sky-50 text-sky-700",
  high: "superadmin-badge-orange",
  urgent: "superadmin-badge-danger",
};

const STATUS_LABELS = Object.fromEntries(STATUSES);
const EMPTY_FILTERS = {
  search: "",
  hospitalId: "",
  department: "",
  status: "",
  priority: "",
  dateFrom: "",
  dateTo: "",
  page: 1,
};

function formatDate(value) {
  if (!value) return "—";
  const raw = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T00:00:00`
    : value;
  const date = new Date(raw);
  return Number.isNaN(date.getTime())
    ? String(value).slice(0, 10)
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function getInitials(value) {
  return String(value || "EQ")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "EQ";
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

function PriorityBadge({ priority }) {
  const key = String(priority || "normal").toLowerCase();
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize ${
        PRIORITY_STYLES[key] || "superadmin-badge-muted"
      }`}
    >
      {key}
    </span>
  );
}

function StatCard({ label, value, note, icon: Icon, theme }) {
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
    sky: {
      card: "border-[color-mix(in_srgb,var(--color-accent)_26%,transparent)] bg-[linear-gradient(135deg,var(--color-surface)_0%,var(--color-light-blue)_100%)]",
      icon: "superadmin-metric-slate",
      note: "border-[color-mix(in_srgb,var(--color-accent)_28%,transparent)] bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)] text-[var(--color-accent-dark)]",
      dot: "superadmin-metric-dot-slate",
      glow: "superadmin-metric-glow-slate",
      bar: "bg-[var(--color-accent)]",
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
      className={`group relative isolate flex min-h-34 flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl ${colors.card}`}
    >
      <span
        aria-hidden="true"
        className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="superadmin-text-subtle truncate text-[11px] font-extrabold uppercase tracking-[0.1em]">
            {label}
          </p>
          <p className="superadmin-heading mt-2 text-3xl font-black leading-none tracking-tight tabular-nums">
            {Number(value || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
          <Icon size={20} strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
      <div className="relative mt-4 flex items-center justify-between gap-2">
        <p className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[10px] font-bold ${colors.note}`}>
          <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
          <span className="truncate">{note}</span>
        </p>
        <span className="flex shrink-0 items-end gap-0.5 opacity-65" aria-hidden="true">
          <span className={`h-2 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-3.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-2.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-4 w-1 rounded-full ${colors.bar}`} />
        </span>
      </div>
    </article>
  );
}

function ReviewModal({
  action,
  request,
  remarks,
  error,
  submitting,
  onRemarksChange,
  onClose,
  onConfirm,
}) {
  const isApprove = action === "approve";
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose, submitting]);

  const shortId = String(request?.id || "").slice(0, 8).toUpperCase();

  return createPortal(
    <div
      className="superadmin-modal-backdrop fixed inset-0 z-[120] flex h-screen w-screen items-center justify-center p-4 backdrop-blur-sm [height:100dvh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={isApprove ? "Approve equipment request" : "Reject equipment request"}
        className="superadmin-modal-shell flex w-full max-w-md flex-col overflow-hidden rounded-3xl"
      >
        <header className="superadmin-modal-header flex shrink-0 items-center justify-between gap-4 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/12 text-[#8FF3E7]">
              {isApprove ? <Check size={19} /> : <X size={19} />}
            </span>
            <div className="min-w-0">
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.18em]">
                Request {shortId}
              </p>
              <h2 className="truncate text-base font-extrabold text-white">
                {isApprove ? "Approve Request" : "Reject Request"}
              </h2>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close dialog"
            className="superadmin-modal-close cursor-pointer rounded-full p-2 transition disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </header>

        <div className="space-y-4 p-5">
          <div className="superadmin-shop-info-card rounded-xl border p-3.5 text-xs">
            <p className="superadmin-heading font-extrabold">{request.department || "Department"}</p>
            <p className="superadmin-text-muted mt-0.5">
              {request.reason || "Equipment request"} · {request.itemCount} item(s) · {request.totalQuantity} unit(s)
            </p>
          </div>

          {isApprove ? (
            <p className="superadmin-text-body text-xs leading-5 sm:text-sm">
              Approve all requested quantities? Linked stock will be reserved; unlinked items must be matched before issue.
            </p>
          ) : (
            <label className="superadmin-profile-label block text-xs font-bold">
              Rejection Reason<span className="ml-1 text-[var(--color-danger)]">*</span>
              <textarea
                rows={3}
                value={remarks}
                onChange={(event) => onRemarksChange(event.target.value)}
                placeholder="Enter a reason for rejecting this request..."
                className="superadmin-profile-input mt-1.5 w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition"
                autoFocus
              />
            </label>
          )}

          {error && (
            <p className="superadmin-badge-danger rounded-xl border px-3 py-2 text-xs font-semibold" role="alert">
              {error}
            </p>
          )}
        </div>

        <footer className="superadmin-modal-footer flex justify-end gap-2 px-5 py-4">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-[var(--color-border)] bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-extrabold text-white transition disabled:cursor-wait disabled:opacity-60 ${
              isApprove
                ? "bg-[var(--color-success)] hover:bg-emerald-700"
                : "bg-[var(--color-danger)] hover:bg-red-700"
            }`}
          >
            {submitting && <LoaderCircle size={14} className="animate-spin" />}
            {submitting ? "Saving…" : isApprove ? "Confirm Approve" : "Reject Request"}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

export default function EquipmentRequests() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const basePath = role === "doctor"
    ? "/doctor/equipment-requests"
    : role === "superadmin"
      ? "/superadmin/equipment-requests"
      : "/admin/equipment-requests";
  const isAdmin = role === "admin" || role === "superadmin";
  const roleLabel = role === "superadmin" ? "Super Admin" : role === "doctor" ? "Doctor" : "Admin";

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [requests, setRequests] = useState([]);
  const [summary, setSummary] = useState({ total: 0, pending: 0, inProgress: 0, issued: 0, rejected: 0 });
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [hospitals, setHospitals] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [viewMode, setViewMode] = useState("table");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);

  const [reviewState, setReviewState] = useState(null);
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [actingRequestId, setActingRequestId] = useState("");

  useEffect(() => {
    if (!isAdmin) return undefined;
    const controller = new AbortController();
    api.get("/equipment/hospitals", { signal: controller.signal })
      .then(({ data }) => setHospitals(data.data || []))
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          console.error("Could not load authorized hospitals:", requestError);
          setError(requestError.response?.data?.message || "Could not load authorized hospitals.");
        }
      });
    return () => controller.abort();
  }, [isAdmin]);

  const selectedHospitalId = role === "superadmin"
    ? filters.hospitalId
    : role === "admin"
      ? hospitals[0]?.id || ""
      : "";

  useEffect(() => {
    const controller = new AbortController();
    api.get("/equipment-requests/departments", {
      params: selectedHospitalId ? { hospitalId: selectedHospitalId } : {},
      signal: controller.signal,
    })
      .then(({ data }) => setDepartments(data.data || []))
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          console.error("Could not load request departments:", requestError);
          toast.error(requestError.response?.data?.message || "Could not load departments.");
        }
      });
    return () => controller.abort();
  }, [selectedHospitalId]);

  useEffect(() => {
    const controller = new AbortController();
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, value]) => value !== ""),
    );
    if (isAdmin && selectedHospitalId) params.hospitalId = selectedHospitalId;
    api.get("/equipment-requests", { params, signal: controller.signal })
      .then(({ data }) => {
        setError("");
        setRequests(data.requests || []);
        setSummary(data.summary || { total: 0, pending: 0, inProgress: 0, issued: 0, rejected: 0 });
        setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load equipment requests:", requestError);
        setError(requestError.response?.data?.message || "Could not load equipment requests.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filters, isAdmin, selectedHospitalId, refreshCount]);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/equipment-requests/notifications", { params: { limit: 6 }, signal: controller.signal })
      .then(({ data }) => setNotifications(data.data || []))
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          console.error("Could not load equipment request notifications:", requestError);
          toast.error(requestError.response?.data?.message || "Could not load request notifications.");
        }
      });
    return () => controller.abort();
  }, []);

  const departmentOptions = useMemo(() => {
    const values = [...departments];
    requests.forEach((request) => {
      if (request.department && !values.includes(request.department)) values.push(request.department);
    });
    return values;
  }, [departments, requests]);

  const unreadNotifications = useMemo(
    () => notifications.filter((item) => !item.readAt).length,
    [notifications],
  );

  const hasFilters = Boolean(
    filters.search.trim()
    || filters.hospitalId
    || filters.department
    || filters.status
    || filters.priority
    || filters.dateFrom
    || filters.dateTo,
  );

  const setFilter = (name, value) => {
    if (name === "hospitalId") setDepartments([]);
    setLoading(true);
    setFilters((current) => ({ ...current, [name]: value, page: 1 }));
  };

  const clearFilters = () => {
    setLoading(true);
    setFilters(EMPTY_FILTERS);
  };

  const retryLoad = () => {
    setLoading(true);
    setError("");
    setRefreshCount((current) => current + 1);
  };

  const changePage = (page) => {
    setLoading(true);
    setFilters((current) => ({ ...current, page }));
  };

  const openNotification = async (notification) => {
    if (!notification.readAt) {
      try {
        await api.patch(`/equipment-requests/notifications/${notification.id}/read`);
        setNotifications((current) => current.map((item) => (
          item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item
        )));
      } catch (requestError) {
        console.error("Could not mark notification as read:", requestError);
        toast.error(requestError.response?.data?.message || "Could not update notification.");
        return;
      }
    }
    navigate(`${basePath}/${notification.requestId}`);
  };

  const openReviewModal = (request, action) => {
    setReviewState({ request, action });
    setReviewRemarks("");
    setReviewError("");
  };

  const confirmReview = async () => {
    if (!reviewState) return;
    const { request, action } = reviewState;
    const trimmedRemarks = reviewRemarks.trim();
    if (action === "reject" && !trimmedRemarks) {
      setReviewError("A rejection reason is required.");
      return;
    }

    setActingRequestId(request.id);
    setReviewError("");
    try {
      const { data } = await api.post(`/equipment-requests/${request.id}/review`, {
        action,
        remarks: action === "reject" ? trimmedRemarks : "",
      });
      toast.success(data.message || `Request ${action === "approve" ? "approved" : "rejected"}.`);
      setReviewState(null);
      setLoading(true);
      setRefreshCount((current) => current + 1);
    } catch (requestError) {
      console.error(`Could not ${action} equipment request:`, requestError);
      const message = requestError.response?.data?.message || `Could not ${action} this request.`;
      setReviewError(message);
      toast.error(message);
    } finally {
      setActingRequestId("");
    }
  };

  const pageSize = Number(pagination.pageSize || pagination.limit || 20);
  const totalItems = Number(pagination.total || 0);
  const firstVisible = requests.length ? (Number(pagination.page || 1) - 1) * pageSize + 1 : 0;
  const lastVisible = requests.length ? Math.min(firstVisible + requests.length - 1, totalItems || firstVisible + requests.length - 1) : 0;

  return (
    <main className="space-y-5 pb-6">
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
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="superadmin-profile-code-icon mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner">
              <ClipboardList size={23} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                {roleLabel} · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                Equipment Requests
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                {isAdmin
                  ? "Review, approve, and fulfill equipment requests for your authorized hospitals from one place."
                  : "Submit equipment requests and track their approval and issue status from one place."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur">
              <span aria-hidden="true" className="superadmin-dashboard-accent-bg h-2 w-2 animate-pulse rounded-full" />
              {unreadNotifications > 0 ? `${unreadNotifications} unread alert${unreadNotifications === 1 ? "" : "s"}` : "Request operations"}
            </span>
            {!isAdmin && (
              <Link
                to={`${basePath}/new`}
                className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
              >
                <Plus size={17} aria-hidden="true" /> Request Equipment
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Summary Stat Cards */}
      <section aria-label="Equipment request summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Total Requests"
          value={summary.total}
          note="All equipment requests"
          icon={ClipboardList}
          theme="teal"
        />
        <StatCard
          label="Awaiting Review"
          value={summary.pending}
          note="Pending approval"
          icon={Clock3}
          theme="amber"
        />
        <StatCard
          label="In Progress"
          value={summary.inProgress}
          note="Approved or partial"
          icon={RefreshCw}
          theme="sky"
        />
        <StatCard
          label="Issued"
          value={summary.issued}
          note="Fulfilled requests"
          icon={CheckCircle2}
          theme="emerald"
        />
        <StatCard
          label="Rejected"
          value={summary.rejected}
          note="Declined requests"
          icon={ShieldAlert}
          theme="rose"
        />
      </section>

      {/* Search & Filters Bar */}
      <section aria-label="Equipment request search and filters" className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <div className="space-y-3">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search equipment requests</span>
              <Search className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" aria-hidden="true" />
              <input
                value={filters.search}
                onChange={(event) => setFilter("search", event.target.value)}
                className={`superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 text-sm outline-none transition ${filters.search ? "pr-9" : "pr-3.5"}`}
                placeholder="Search request ID, employee, department, or equipment..."
              />
              {filters.search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setFilter("search", "")}
                  className="superadmin-icon-muted hover:text-[var(--color-heading)] absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <X size={15} />
                </button>
              )}
            </label>

            <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
              <span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-1 text-[11px] font-bold uppercase tracking-wide">
                <SlidersHorizontal size={14} aria-hidden="true" /> Filters
              </span>

              {role === "superadmin" && (
                <div className="relative">
                  <CustomSelect
                    value={filters.hospitalId}
                    onChange={(event) => setFilter("hospitalId", event.target.value)}
                    aria-label="Filter by hospital"
                    className="superadmin-profile-input min-h-10 min-w-[155px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                  >
                    <option value="">All hospitals</option>
                    {hospitals.map((hospital) => (
                      <option key={hospital.id} value={hospital.id}>{hospital.name}</option>
                    ))}
                  </CustomSelect>
                  <ChevronDown size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
              )}

              <div className="relative">
                <CustomSelect
                  value={filters.department}
                  onChange={(event) => setFilter("department", event.target.value)}
                  aria-label="Filter by department"
                  className="superadmin-profile-input min-h-10 min-w-[145px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                >
                  <option value="">All departments</option>
                  {departmentOptions.map((department) => (
                    <option key={department} value={department}>{department}</option>
                  ))}
                </CustomSelect>
                <ChevronDown size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>

              <div className="relative">
                <CustomSelect
                  value={filters.status}
                  onChange={(event) => setFilter("status", event.target.value)}
                  aria-label="Filter by status"
                  className="superadmin-profile-input min-h-10 min-w-[145px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                >
                  <option value="">All statuses</option>
                  {STATUSES.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </CustomSelect>
                <ChevronDown size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>

              <div className="relative">
                <CustomSelect
                  value={filters.priority}
                  onChange={(event) => setFilter("priority", event.target.value)}
                  aria-label="Filter by priority"
                  className="superadmin-profile-input min-h-10 min-w-[130px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                >
                  <option value="">All priorities</option>
                  {["low", "normal", "high", "urgent"].map((priority) => (
                    <option key={priority} value={priority}>{priority[0].toUpperCase() + priority.slice(1)}</option>
                  ))}
                </CustomSelect>
                <ChevronDown size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition"
                >
                  <RotateCcw size={14} aria-hidden="true" /> Reset
                </button>
              )}

              <div className="superadmin-shop-view-shell ml-auto inline-flex rounded-xl border p-1">
                <button
                  type="button"
                  title="Table view"
                  aria-label="Table view"
                  aria-pressed={viewMode === "table"}
                  onClick={() => setViewMode("table")}
                  className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition ${
                    viewMode === "table"
                      ? "superadmin-shop-view-active"
                      : "superadmin-text-subtle hover:text-[var(--color-primary)]"
                  }`}
                >
                  <List size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  title="Grid view"
                  aria-label="Grid view"
                  aria-pressed={viewMode === "grid"}
                  onClick={() => setViewMode("grid")}
                  className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition ${
                    viewMode === "grid"
                      ? "superadmin-shop-view-active"
                      : "superadmin-text-subtle hover:text-[var(--color-primary)]"
                  }`}
                >
                  <LayoutGrid size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="superadmin-divider flex flex-wrap items-center justify-between gap-3 border-t pt-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="superadmin-text-subtle inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide">
                From
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(event) => setFilter("dateFrom", event.target.value)}
                  className="superadmin-profile-input h-9 rounded-xl border px-2.5 text-xs font-semibold normal-case tracking-normal outline-none transition"
                />
              </label>
              <label className="superadmin-text-subtle inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide">
                To
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(event) => setFilter("dateTo", event.target.value)}
                  className="superadmin-profile-input h-9 rounded-xl border px-2.5 text-xs font-semibold normal-case tracking-normal outline-none transition"
                />
              </label>
            </div>
            <p className="superadmin-text-muted text-xs font-semibold">
              <span className="superadmin-heading font-bold">{totalItems.toLocaleString("en-IN")}</span>{" "}
              {totalItems === 1 ? "request" : "requests"}
            </p>
          </div>
        </div>
      </section>

      {/* Request Table / Grid Container */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        {loading ? (
          <div className="space-y-3 p-5" aria-label="Loading equipment requests" role="status">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="flex flex-col items-center gap-3 p-10 text-center">
            <span className="superadmin-profile-error-icon flex h-12 w-12 items-center justify-center rounded-2xl">
              <ShieldAlert size={22} aria-hidden="true" />
            </span>
            <p className="superadmin-profile-error-text max-w-md text-sm font-semibold">{error}</p>
            <button
              type="button"
              onClick={retryLoad}
              className="superadmin-profile-primary-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition"
            >
              Try again
            </button>
          </div>
        ) : requests.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
              <ClipboardList size={25} aria-hidden="true" />
            </span>
            <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
              {hasFilters ? "No equipment requests match these filters" : "No equipment requests found"}
            </h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
              {hasFilters
                ? "Try changing the search term, department, status, priority, or date filters."
                : isAdmin
                  ? "Requests submitted by staff for your authorized hospitals will appear here."
                  : "Submit your first equipment request to begin tracking approvals."}
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="superadmin-action-pill mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Clear filters
              </button>
            ) : !isAdmin ? (
              <Link
                to={`${basePath}/new`}
                className="superadmin-dashboard-accent-button mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <Plus size={15} aria-hidden="true" /> Request Equipment
              </Link>
            ) : null}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {requests.map((request) => {
              const shortId = String(request.id || "").slice(0, 8).toUpperCase();
              const isPending = request.status === "pending";
              return (
                <article
                  key={request.id}
                  className="superadmin-shop-grid-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="superadmin-metric-forest flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-black tracking-wide">
                          {getInitials(request.department || request.hospitalName)}
                        </span>
                        <div className="min-w-0">
                          <Link
                            to={`${basePath}/${request.id}`}
                            className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black tracking-wide hover:underline"
                          >
                            {shortId}
                          </Link>
                          <h3 className="superadmin-heading mt-1 truncate font-bold">{request.department || "—"}</h3>
                          <p className="superadmin-text-muted truncate text-xs">{request.reason || "Equipment request"}</p>
                        </div>
                      </div>
                      <StatusBadge status={request.status} />
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                      {isAdmin && (
                        <div className="superadmin-shop-info-card col-span-2 rounded-xl border p-3">
                          <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Hospital · Requester</dt>
                          <dd className="superadmin-heading mt-1 truncate font-semibold">
                            {request.hospitalName || "—"}
                            {request.employeeName ? ` · ${request.employeeName}` : ""}
                          </dd>
                        </div>
                      )}
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Priority</dt>
                        <dd className="mt-1"><PriorityBadge priority={request.priority} /></dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Required</dt>
                        <dd className="superadmin-heading mt-1 font-semibold">{formatDate(request.requiredDate)}</dd>
                      </div>
                      <div className="superadmin-shop-info-card col-span-2 rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Items</dt>
                        <dd className="superadmin-heading mt-1 font-semibold">
                          {request.itemCount} item(s) · {request.totalQuantity} unit(s)
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="superadmin-divider mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <span className="superadmin-text-muted text-[11px] font-medium">
                      {formatDate(request.createdAt)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isAdmin && isPending && (
                        <>
                          <button
                            type="button"
                            disabled={Boolean(actingRequestId)}
                            onClick={() => openReviewModal(request, "approve")}
                            className="superadmin-shop-btn-approve inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Check size={13} /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(actingRequestId)}
                            onClick={() => openReviewModal(request, "reject")}
                            className="superadmin-shop-btn-reject inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <X size={13} /> Reject
                          </button>
                        </>
                      )}
                      <Link
                        to={`${basePath}/${request.id}`}
                        title="View request details"
                        aria-label={`View request ${shortId}`}
                        className="superadmin-table-action inline-flex items-center justify-center rounded-lg border p-2 transition"
                      >
                        <Eye size={15} />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[1000px] table-auto border-separate border-spacing-0 text-left text-sm">
              <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th className="whitespace-nowrap px-4 py-4">Request ID</th>
                  {isAdmin && <th className="px-4 py-4">Hospital</th>}
                  <th className="px-4 py-4">Department / Employee</th>
                  <th className="whitespace-nowrap px-4 py-4">Priority</th>
                  <th className="whitespace-nowrap px-4 py-4">Required</th>
                  <th className="whitespace-nowrap px-4 py-4">Items</th>
                  <th className="whitespace-nowrap px-4 py-4">Status</th>
                  <th className="whitespace-nowrap px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => {
                  const shortId = String(request.id || "").slice(0, 8).toUpperCase();
                  const isPending = request.status === "pending";
                  return (
                    <tr key={request.id} className="superadmin-table-row group/row transition-colors">
                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <Link
                          to={`${basePath}/${request.id}`}
                          className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-1 font-mono text-[11px] font-black hover:underline"
                        >
                          {shortId}
                        </Link>
                        <p className="superadmin-text-muted mt-1 max-w-[200px] truncate text-[11px]">
                          {request.reason || "—"}
                        </p>
                      </td>

                      {isAdmin && (
                        <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                          <p className="superadmin-heading text-xs font-bold">{request.hospitalName || "—"}</p>
                          <p className="superadmin-text-muted mt-0.5 text-[11px]">{formatDate(request.createdAt)}</p>
                        </td>
                      )}

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[10px] font-black tracking-wide">
                            {getInitials(request.department)}
                          </span>
                          <div className="min-w-0">
                            <p className="superadmin-heading truncate font-extrabold tracking-tight">{request.department || "—"}</p>
                            {isAdmin ? (
                              <p className="superadmin-text-muted mt-0.5 truncate text-xs">
                                {request.employeeName || "Staff"}{request.employeeCode ? ` · ${request.employeeCode}` : ""}
                              </p>
                            ) : (
                              <p className="superadmin-text-muted mt-0.5 truncate text-xs">{formatDate(request.createdAt)}</p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <PriorityBadge priority={request.priority} />
                      </td>

                      <td className="superadmin-text-body whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 text-xs font-semibold tabular-nums group-last/row:border-b-0">
                        {formatDate(request.requiredDate)}
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <span className="superadmin-table-pill inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold">
                          {request.itemCount} item(s) · {request.totalQuantity} unit(s)
                        </span>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <StatusBadge status={request.status} />
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="flex items-center gap-1.5">
                          {isAdmin && isPending && (
                            <>
                              <button
                                type="button"
                                disabled={Boolean(actingRequestId)}
                                onClick={() => openReviewModal(request, "approve")}
                                aria-label={`Approve request ${shortId}`}
                                className="superadmin-shop-btn-approve inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Check size={13} />
                                {actingRequestId === request.id ? "Saving…" : "Approve"}
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(actingRequestId)}
                                onClick={() => openReviewModal(request, "reject")}
                                title={`Reject request ${shortId}`}
                                aria-label={`Reject request ${shortId}`}
                                className="superadmin-shop-btn-reject inline-flex cursor-pointer items-center gap-1 rounded-lg border p-1.5 transition disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <X size={15} aria-hidden="true" />
                              </button>
                            </>
                          )}
                          <div className="superadmin-shop-view-shell inline-flex rounded-xl border p-0.5">
                            <Link
                              to={`${basePath}/${request.id}`}
                              title="View request details"
                              aria-label={`View request ${shortId}`}
                              className="superadmin-table-action rounded-lg border-0 p-2 transition"
                            >
                              <Eye size={16} />
                            </Link>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <footer className="superadmin-table-toolbar flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="superadmin-text-muted text-xs">
            Showing <span className="superadmin-heading font-bold">{firstVisible}–{lastVisible}</span> of{" "}
            <span className="superadmin-heading font-bold">{totalItems.toLocaleString("en-IN")}</span>{" "}
            {totalItems === 1 ? "request" : "requests"}
          </p>
          <div className="flex items-center gap-2">
            <span className="superadmin-text-muted mr-1 text-xs font-semibold">
              Page {pagination.page} of {Math.max(Number(pagination.totalPages || 1), 1)}
            </span>
            <button
              type="button"
              aria-label="Previous page"
              disabled={pagination.page <= 1 || loading}
              onClick={() => changePage(pagination.page - 1)}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={pagination.page >= pagination.totalPages || loading}
              onClick={() => changePage(pagination.page + 1)}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
      </section>

      {/* Recent Request Notifications */}
      {notifications.length > 0 && (
        <section aria-label="Recent request notifications" className="superadmin-dashboard-section rounded-2xl border p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="superadmin-panel-bar h-7 w-1 rounded-full" />
              <div>
                <h3 className="superadmin-heading flex items-center gap-2 text-sm font-extrabold">
                  <Bell size={15} className="text-[var(--color-accent-dark)]" aria-hidden="true" />
                  Recent Request Notifications
                </h3>
                <p className="superadmin-text-muted text-[11px]">Click an alert to open the request</p>
              </div>
            </div>
            {unreadNotifications > 0 && (
              <span className="superadmin-dashboard-badge-primary rounded-full border px-2.5 py-0.5 text-[10px] font-bold">
                {unreadNotifications} unread
              </span>
            )}
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {notifications.slice(0, 6).map((notification) => {
              const isUnread = !notification.readAt;
              return (
                <button
                  type="button"
                  key={notification.id}
                  onClick={() => openNotification(notification)}
                  className={`group flex cursor-pointer flex-col justify-between gap-2 rounded-xl border p-3.5 text-left transition hover:-translate-y-0.5 ${
                    isUnread
                      ? "superadmin-shop-accent-box shadow-sm"
                      : "superadmin-shop-info-card hover:border-[color-mix(in_srgb,var(--color-primary)_40%,transparent)]"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        isUnread ? "bg-[var(--color-primary)]" : "bg-slate-300"
                      }`}
                    />
                    <span className={`text-xs leading-5 ${isUnread ? "superadmin-heading font-bold" : "superadmin-text-body font-medium"}`}>
                      {notification.message}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pl-4.5">
                    <span className="superadmin-text-muted text-[10px] font-semibold">
                      {formatDate(notification.createdAt)}
                    </span>
                    <StatusBadge status={notification.status} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {reviewState && (
        <ReviewModal
          action={reviewState.action}
          request={reviewState.request}
          remarks={reviewRemarks}
          error={reviewError}
          submitting={Boolean(actingRequestId)}
          onRemarksChange={(value) => {
            setReviewRemarks(value);
            if (reviewError) setReviewError("");
          }}
          onClose={() => {
            if (!actingRequestId) setReviewState(null);
          }}
          onConfirm={confirmReview}
        />
      )}
    </main>
  );
}
