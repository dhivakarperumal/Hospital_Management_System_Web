import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../PrivateRouter/AuthContext";
import CustomSelect from "../CustomSelect.jsx";
import api from "../../api";
import { toast } from "react-hot-toast";
import {
  AlertTriangle,
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  FileText,
  LoaderCircle,
  Plus,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  X,
  XCircle,
} from "lucide-react";

const formatDate = (value) => (
  value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"
);

const STAT_THEMES = {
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

const STATUS_BADGE_MAP = {
  approved: "superadmin-badge-success",
  rejected: "superadmin-badge-danger",
  pending: "superadmin-badge-warning",
};

const LABEL_CLASS = "superadmin-profile-label block text-[10.5px] font-extrabold uppercase tracking-[0.09em]";
const INPUT_CLASS =
  "superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-[var(--color-text-secondary)]/70 disabled:cursor-not-allowed disabled:bg-[var(--color-background)] disabled:opacity-70";

function StatusBadge({ status }) {
  const key = String(status || "pending").toLowerCase();
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        STATUS_BADGE_MAP[key] || STATUS_BADGE_MAP.pending
      }`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {status || "Pending"}
    </span>
  );
}

function StatCard({ label, value, note, icon: Icon, theme }) {
  const colors = STAT_THEMES[theme] || STAT_THEMES.teal;
  return (
    <article
      className={`group relative isolate flex min-h-32 flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl ${colors.card}`}
    >
      <span
        aria-hidden="true"
        className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`}
      />
      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="superadmin-text-subtle truncate text-[11px] font-extrabold uppercase tracking-[0.12em]">
            {label}
          </p>
          <p className="superadmin-heading mt-2 text-3xl font-black leading-none tracking-tight tabular-nums">
            {Number(value || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
          <Icon size={21} strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
      <div className="relative mt-4 flex items-center justify-between gap-2">
        <p className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[11px] font-bold ${colors.note}`}>
          <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${colors.dot}`} />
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

function SelectField({ value, onChange, children, className = "", ...props }) {
  return (
    <span className="relative block">
      <CustomSelect
        value={value}
        onChange={onChange}
        className={`superadmin-profile-input cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
        {...props}
      >
        {children}
      </CustomSelect>
      <ChevronDown
        size={14}
        aria-hidden="true"
        className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
      />
    </span>
  );
}

function PageSizePicker({ value, onChange }) {
  const presets = [10, 20, 30];
  const [isOpen, setIsOpen] = useState(false);
  const [customValue, setCustomValue] = useState("");
  const [customError, setCustomError] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const close = (event) => {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [isOpen]);

  const applyCustom = (event) => {
    event.preventDefault();
    const parsed = Number(customValue.trim());
    if (!Number.isInteger(parsed) || parsed < 1) {
      setCustomError("Enter a whole number ≥ 1");
      return;
    }
    onChange(parsed);
    setCustomValue("");
    setCustomError("");
    setIsOpen(false);
  };

  return (
    <div className="relative flex items-center gap-2 text-xs font-medium text-[var(--color-text-secondary)]" ref={containerRef}>
      <span className="hidden sm:inline">Per page</span>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label="Items per page"
        className={`inline-flex h-9 min-w-[64px] cursor-pointer items-center justify-between gap-2 rounded-lg border bg-[var(--color-surface)] px-2.5 text-xs font-bold text-[var(--color-secondary)] transition ${
          isOpen ? "border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/15" : "border-[var(--color-border)]"
        }`}
      >
        <span className="tabular-nums">{value}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-[var(--color-primary-dark)] transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {isOpen && (
        <div className="absolute bottom-full right-0 z-40 mb-2 w-44 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-xl">
          {presets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                onChange(preset);
                setIsOpen(false);
              }}
              className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                value === preset
                  ? "bg-[var(--color-light-teal)] font-bold text-[var(--color-primary-dark)]"
                  : "font-medium text-[var(--color-text)] hover:bg-[var(--color-light-blue)]"
              }`}
            >
              <span className="tabular-nums">{preset}</span>
              {value === preset && <Check className="h-3.5 w-3.5 text-[var(--color-primary-dark)]" aria-hidden="true" />}
            </button>
          ))}
          <form className="mt-1 border-t border-[var(--color-border)] px-1.5 pb-1 pt-2" onSubmit={applyCustom}>
            <p className="superadmin-text-subtle mb-1.5 text-[10px] font-bold uppercase tracking-wider">Custom</p>
            <div className="flex items-center gap-1.5">
              <input
                value={customValue}
                onChange={(event) => setCustomValue(event.target.value)}
                type="number"
                min="1"
                step="1"
                placeholder="e.g. 15"
                className="superadmin-profile-input h-8 w-full rounded-lg border px-2.5 text-xs font-semibold outline-none"
              />
              <button
                type="submit"
                aria-label="Apply custom page size"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[var(--color-secondary)] text-white transition hover:bg-[var(--color-primary-dark)]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            {customError && <p className="mt-1 text-[10px] font-semibold text-rose-600">{customError}</p>}
          </form>
        </div>
      )}
    </div>
  );
}

export default function EmployeeLeaveApply({ basePath, variant = "default", roleLabel = "Pharmacist" }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [settings, setSettings] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [availableOpen, setAvailableOpen] = useState(false);
  const [requestSearch, setRequestSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [leaveTypeFilter, setLeaveTypeFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [form, setForm] = useState({
    leave_type: "",
    from_date: "",
    to_date: "",
    day_type: "Full Day",
    half_day_type: "Morning",
    reason: "",
  });

  useEffect(() => {
    Promise.all([api.get("/leave-management/my-settings"), api.get("/leave-management/my-leaves")])
      .then(([settingsResult, leavesResult]) => {
        setSettings(settingsResult.data.settings || []);
        setEmployee(settingsResult.data.employee || null);
        setLeaves(leavesResult.data.leaves || []);
        setForm((current) => ({ ...current, leave_type: settingsResult.data.settings?.[0]?.leave_type || "" }));
      })
      .catch((error) => toast.error(error.response?.data?.message || "Failed to load leave data."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!formOpen && !availableOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (formOpen && !submitting) setFormOpen(false);
      else if (availableOpen) setAvailableOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [availableOpen, formOpen, submitting]);

  const takenByType = useMemo(() => {
    const result = {};
    leaves
      .filter((leave) => ["Pending", "Approved"].includes(leave.status))
      .forEach((leave) => {
        result[leave.leave_type] = (result[leave.leave_type] || 0) + Number(leave.no_of_days || 0);
      });
    return result;
  }, [leaves]);

  const selectedSetting = settings.find((item) => item.leave_type === form.leave_type);
  const remaining = selectedSetting
    ? Math.max(Number(selectedSetting.max_days || 0) - (takenByType[selectedSetting.leave_type] || 0), 0)
    : 0;
  const pending = leaves.some((leave) => leave.status === "Pending");

  const filteredPharmacistLeaves = useMemo(() => {
    const query = requestSearch.trim().toLowerCase();
    return leaves.filter((leave) => {
      const matchesSearch = !query || [
        leave.leave_type,
        leave.reason,
        leave.admin_reason,
        leave.status,
      ].some((value) => String(value || "").toLowerCase().includes(query));
      const matchesStatus = statusFilter === "All" || leave.status === statusFilter;
      const matchesType = leaveTypeFilter === "All" || leave.leave_type === leaveTypeFilter;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [leaves, requestSearch, statusFilter, leaveTypeFilter]);

  const pharmacistPageCount = Math.max(1, Math.ceil(filteredPharmacistLeaves.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, pharmacistPageCount);
  const pharmacistPageLeaves = filteredPharmacistLeaves.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize,
  );
  const pharmacistLeaveTypes = [
    "All",
    ...new Set(leaves.map((leave) => leave.leave_type).filter(Boolean)),
  ];
  const hasFilters = Boolean(requestSearch.trim() || statusFilter !== "All" || leaveTypeFilter !== "All");

  const clearFilters = () => {
    setRequestSearch("");
    setStatusFilter("All");
    setLeaveTypeFilter("All");
    setCurrentPage(1);
  };

  const change = (event) => {
    const { name, value } = event.target;
    setForm((current) => {
      const next = { ...current, [name]: value };
      if (name === "day_type" && value === "Half Day") next.to_date = current.from_date;
      if (name === "from_date" && current.day_type === "Half Day") next.to_date = value;
      return next;
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    if (pending) return toast.error("You already have a pending leave request.");
    const effectiveToDate = form.day_type === "Half Day" ? form.from_date : form.to_date;
    if (!form.leave_type || !form.from_date || !effectiveToDate || !form.reason.trim()) {
      return toast.error("Complete all required fields.");
    }
    setSubmitting(true);
    try {
      await api.post("/leave-management/apply", { ...form, to_date: effectiveToDate });
      toast.success("Leave request submitted.");
      setForm({
        leave_type: settings[0]?.leave_type || "",
        from_date: "",
        to_date: "",
        day_type: "Full Day",
        half_day_type: "Morning",
        reason: "",
      });
      setFormOpen(false);
      const { data } = await api.get("/leave-management/my-leaves");
      setLeaves(data.leaves || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to apply leave.");
    } finally {
      setSubmitting(false);
    }
  };

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDate = tomorrow.toISOString().slice(0, 10);

  if (variant === "pharmacist") {
    const approvedCount = leaves.filter((leave) => leave.status === "Approved").length;
    const rejectedCount = leaves.filter((leave) => leave.status === "Rejected").length;
    const pendingCount = leaves.filter((leave) => leave.status === "Pending").length;
    const firstRecord = filteredPharmacistLeaves.length ? (safeCurrentPage - 1) * pageSize + 1 : 0;
    const lastRecord = Math.min(safeCurrentPage * pageSize, filteredPharmacistLeaves.length);

    return (
      <div className="space-y-5 pb-10">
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
                <CalendarDays size={22} aria-hidden="true" />
              </span>
              <div>
                <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                  {roleLabel} Portal · Leave Management
                </p>
                <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                  Apply &amp; Track Leave
                </h2>
                <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                  View your assigned leave balances, submit new leave requests, and monitor review status in one place.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
              <button
                type="button"
                onClick={() => setAvailableOpen(true)}
                disabled={!settings.length}
                className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Eye size={16} aria-hidden="true" />
                Leave Balance
              </button>
              <button
                type="button"
                onClick={() => {
                  if (pending) {
                    toast.error("You cannot apply for leave while another leave request is pending.");
                    return;
                  }
                  setFormOpen(true);
                }}
                disabled={!settings.length}
                className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
              >
                <Plus size={17} aria-hidden="true" />
                Apply Leave
              </button>
            </div>
          </div>
        </section>

        {/* Summary KPI Cards */}
        <section aria-label="Leave request summary">
          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" role="status" aria-label="Loading leave summary">
              {[1, 2, 3, 4].map((item) => (
                <div key={item} className="superadmin-skeleton h-32 animate-pulse rounded-2xl" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Total Requests" value={leaves.length} note="All submitted" icon={Briefcase} theme="teal" />
              <StatCard label="Pending" value={pendingCount} note="Awaiting review" icon={Clock3} theme="amber" />
              <StatCard label="Approved" value={approvedCount} note="Approved leave" icon={CheckCircle2} theme="emerald" />
              <StatCard label="Rejected" value={rejectedCount} note="Declined requests" icon={XCircle} theme="rose" />
            </div>
          )}
        </section>

        {!loading && !settings.length && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-xs font-semibold text-amber-800 sm:text-sm">
            <AlertTriangle size={18} className="shrink-0" aria-hidden="true" />
            <span>No leave settings are assigned to your account yet. Contact your hospital administrator before applying for leave.</span>
          </div>
        )}

        {!loading && pending && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-[color-mix(in_srgb,var(--color-accent)_28%,transparent)] bg-[var(--color-light-blue)]/80 px-5 py-3.5 text-xs font-semibold text-[var(--color-accent-dark)] sm:text-sm">
            <Clock3 size={17} className="shrink-0" aria-hidden="true" />
            <span>You currently have a pending leave request awaiting review. Wait for a decision before submitting another request.</span>
          </div>
        )}

        {/* Leave Requests Table Card */}
        <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
          <header className="superadmin-divider space-y-3.5 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 p-4 sm:px-6 sm:py-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 items-center gap-3">
                <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                  <CalendarDays size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                    My Leave Requests
                  </h2>
                  <p className="superadmin-text-muted truncate text-xs font-medium">
                    Search and filter your leave history, dates, and administrator decisions.
                  </p>
                </div>
              </div>
              <span className="superadmin-dashboard-badge-accent self-start rounded-full border px-3 py-1 text-[11px] font-black tabular-nums sm:self-center">
                {filteredPharmacistLeaves.length} record{filteredPharmacistLeaves.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <label className="relative w-full min-w-0 lg:max-w-sm">
                <span className="sr-only">Search leave requests</span>
                <Search
                  size={16}
                  aria-hidden="true"
                  className="superadmin-icon-muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
                />
                <input
                  value={requestSearch}
                  onChange={(event) => {
                    setRequestSearch(event.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search leave type, reason, or status..."
                  className="superadmin-profile-input min-h-10 w-full rounded-xl border pl-10 pr-9 text-sm outline-none transition"
                />
                {requestSearch && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setRequestSearch("");
                      setCurrentPage(1);
                    }}
                    className="superadmin-icon-muted absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 transition hover:text-[var(--color-primary-dark)]"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </label>

              <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                <span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-0.5 text-[11px] font-bold uppercase tracking-wide">
                  <SlidersHorizontal size={14} aria-hidden="true" /> Filters
                </span>

                <SelectField
                  value={statusFilter}
                  aria-label="Filter by status"
                  onChange={(event) => {
                    setStatusFilter(event.target.value);
                    setCurrentPage(1);
                  }}
                  className="min-h-10 min-w-[140px]"
                >
                  <option value="All">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </SelectField>

                <SelectField
                  value={leaveTypeFilter}
                  aria-label="Filter by leave type"
                  onChange={(event) => {
                    setLeaveTypeFilter(event.target.value);
                    setCurrentPage(1);
                  }}
                  className="min-h-10 min-w-[165px]"
                >
                  {pharmacistLeaveTypes.map((type) => (
                    <option key={type} value={type}>{type === "All" ? "All Leave Types" : type}</option>
                  ))}
                </SelectField>

                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition"
                  >
                    <RotateCcw size={13} aria-hidden="true" /> Reset
                  </button>
                )}
              </div>
            </div>
          </header>

          {loading ? (
            <div className="space-y-3 p-5" role="status" aria-label="Loading leave requests">
              {[1, 2, 3].map((item) => (
                <div key={item} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />
              ))}
            </div>
          ) : pharmacistPageLeaves.length > 0 ? (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[820px] table-auto border-separate border-spacing-0 text-left text-sm">
                <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                  <tr>
                    <th className="whitespace-nowrap border-b border-white/10 px-5 py-4">Leave Type</th>
                    <th className="whitespace-nowrap border-b border-white/10 px-4 py-4">Dates</th>
                    <th className="whitespace-nowrap border-b border-white/10 px-4 py-4 text-right">Days</th>
                    <th className="border-b border-white/10 px-4 py-4">Reason</th>
                    <th className="whitespace-nowrap border-b border-white/10 px-4 py-4">Status</th>
                    <th className="border-b border-white/10 px-5 py-4">Admin Note</th>
                  </tr>
                </thead>
                <tbody>
                  {pharmacistPageLeaves.map((leave) => (
                    <tr key={leave.id} className="superadmin-table-row group/row transition-colors">
                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-5 py-3.5 group-last/row:border-b-0">
                        <span className="superadmin-heading font-extrabold">{leave.leave_type}</span>
                        {leave.day_type === "Half Day" && (
                          <p className="superadmin-text-muted mt-0.5 text-[11px] font-medium">
                            Half Day{leave.half_day_type ? ` · ${leave.half_day_type}` : ""}
                          </p>
                        )}
                      </td>
                      <td className="superadmin-text-body whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 text-xs font-semibold tabular-nums group-last/row:border-b-0">
                        {formatDate(leave.from_date)}
                        {leave.from_date !== leave.to_date ? ` – ${formatDate(leave.to_date)}` : ""}
                      </td>
                      <td className="superadmin-heading whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 text-right text-xs font-black tabular-nums group-last/row:border-b-0">
                        {leave.no_of_days}
                      </td>
                      <td className="superadmin-text-body max-w-[260px] border-b border-[var(--color-border)] px-4 py-3.5 text-xs group-last/row:border-b-0">
                        <p className="line-clamp-2">{leave.reason || "—"}</p>
                      </td>
                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                        <StatusBadge status={leave.status} />
                      </td>
                      <td className="superadmin-text-muted max-w-[220px] border-b border-[var(--color-border)] px-5 py-3.5 text-xs group-last/row:border-b-0">
                        <p className="line-clamp-2">{leave.admin_reason || "—"}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex min-h-60 flex-col items-center justify-center px-5 py-12 text-center">
              <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
                <CalendarDays size={24} aria-hidden="true" />
              </span>
              <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
                {hasFilters ? "No leave requests match these filters" : "No leave requests yet"}
              </h3>
              <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
                {hasFilters
                  ? "Try clearing your search or choosing a different status or leave type."
                  : "Submit your first leave request to track its approval status here."}
              </p>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="superadmin-action-pill mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition"
                >
                  <RotateCcw size={14} aria-hidden="true" /> Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!settings.length || pending}
                  onClick={() => setFormOpen(true)}
                  className="superadmin-dashboard-accent-button mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus size={15} aria-hidden="true" /> Apply Leave
                </button>
              )}
            </div>
          )}

          <footer className="superadmin-table-toolbar flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="superadmin-text-muted text-xs">
              Showing <span className="superadmin-heading font-bold tabular-nums">{firstRecord}–{lastRecord}</span> of{" "}
              <span className="superadmin-heading font-bold tabular-nums">{filteredPharmacistLeaves.length}</span> record{filteredPharmacistLeaves.length === 1 ? "" : "s"}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <PageSizePicker
                value={pageSize}
                onChange={(nextSize) => {
                  setPageSize(nextSize);
                  setCurrentPage(1);
                }}
              />
              <span className="superadmin-text-muted mx-1 text-xs font-semibold tabular-nums">
                Page {safeCurrentPage} of {pharmacistPageCount}
              </span>
              <button
                type="button"
                aria-label="Previous page"
                disabled={safeCurrentPage <= 1}
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={17} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next page"
                disabled={safeCurrentPage >= pharmacistPageCount}
                onClick={() => setCurrentPage((page) => Math.min(pharmacistPageCount, page + 1))}
                className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            </div>
          </footer>
        </section>

        {/* Apply for Leave Modal */}
        {formOpen && createPortal(
          <div
            className="superadmin-modal-backdrop fixed inset-0 z-[1000] flex items-center justify-center p-3 backdrop-blur-md sm:p-5"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !submitting) setFormOpen(false);
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="leave-apply-modal-title"
              className="superadmin-modal-shell flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
            >
              <header className="superadmin-profile-hero relative isolate shrink-0 overflow-hidden px-5 py-4 sm:px-6 sm:py-5">
                <div aria-hidden="true" className="superadmin-profile-hero-ring absolute -right-10 -top-20 -z-10 h-44 w-44 rounded-full border-[22px]" />
                <div aria-hidden="true" className="superadmin-profile-hero-glow-gold absolute -right-2 -top-12 -z-10 h-32 w-32 rounded-full blur-2xl" />
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setFormOpen(false)}
                  aria-label="Close apply leave dialog"
                  className="superadmin-modal-close absolute right-4 top-4 cursor-pointer rounded-full p-2 transition disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <X size={18} aria-hidden="true" />
                </button>
                <div className="flex items-center gap-3.5 pr-10">
                  <span className="superadmin-profile-code-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-inner">
                    <FileText size={20} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                      {roleLabel} Leave
                    </p>
                    <h2 id="leave-apply-modal-title" className="superadmin-profile-hero-name mt-0.5 text-lg font-black sm:text-xl">
                      Apply for Leave
                    </h2>
                    <p className="superadmin-profile-hero-email text-xs">
                      Submit a request using your assigned hospital leave balance.
                    </p>
                  </div>
                </div>
              </header>

              <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
                  {!settings.length && (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                      <AlertTriangle size={15} className="shrink-0" aria-hidden="true" />
                      <span>No leave settings are assigned to you. Contact your hospital admin.</span>
                    </div>
                  )}
                  {pending && (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                      <Clock3 size={15} className="shrink-0" aria-hidden="true" />
                      <span>A pending request already exists. Wait for review before applying again.</span>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={LABEL_CLASS}>
                      Employee
                      <input disabled value={employee?.name || user?.username || ""} className={INPUT_CLASS} />
                    </label>
                    <label className={LABEL_CLASS}>
                      Employee Code
                      <input disabled value={employee?.employeeCode || "—"} className={`${INPUT_CLASS} font-mono`} />
                    </label>
                    <label className={LABEL_CLASS}>
                      Leave Type<span className="ml-1 text-rose-600">*</span>
                      <span className="mt-1.5 block">
                        <SelectField
                          name="leave_type"
                          value={form.leave_type}
                          onChange={change}
                          className="min-h-11 w-full text-sm"
                        >
                          {settings.map((item) => (
                            <option key={item.leave_type} value={item.leave_type}>{item.leave_type}</option>
                          ))}
                        </SelectField>
                      </span>
                    </label>
                    <label className={LABEL_CLASS}>
                      Day Type
                      <span className="mt-1.5 block">
                        <SelectField
                          name="day_type"
                          value={form.day_type}
                          onChange={change}
                          className="min-h-11 w-full text-sm"
                        >
                          <option value="Full Day">Full Day</option>
                          <option value="Half Day">Half Day</option>
                        </SelectField>
                      </span>
                    </label>
                    {form.day_type === "Half Day" && (
                      <label className={`${LABEL_CLASS} sm:col-span-2`}>
                        Session
                        <span className="mt-1.5 block">
                          <SelectField
                            name="half_day_type"
                            value={form.half_day_type}
                            onChange={change}
                            className="min-h-11 w-full text-sm"
                          >
                            <option value="Morning">Morning</option>
                            <option value="Afternoon">Afternoon</option>
                          </SelectField>
                        </span>
                      </label>
                    )}
                    <label className={LABEL_CLASS}>
                      From Date<span className="ml-1 text-rose-600">*</span>
                      <input
                        required
                        type="date"
                        name="from_date"
                        min={minDate}
                        value={form.from_date}
                        onChange={change}
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className={LABEL_CLASS}>
                      To Date<span className="ml-1 text-rose-600">*</span>
                      <input
                        required={form.day_type !== "Half Day"}
                        type="date"
                        name="to_date"
                        min={form.from_date || minDate}
                        value={form.day_type === "Half Day" ? form.from_date : form.to_date}
                        disabled={form.day_type === "Half Day"}
                        onChange={change}
                        className={INPUT_CLASS}
                      />
                    </label>
                  </div>

                  {selectedSetting && (
                    <div className="rounded-2xl border border-[var(--color-border)] bg-gradient-to-r from-[var(--color-light-teal)]/55 to-[var(--color-light-blue)]/45 p-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--color-primary-dark)]">
                            Selected Leave Balance
                          </p>
                          <h3 className="superadmin-heading mt-0.5 text-sm font-black">
                            {selectedSetting.leave_type}
                          </h3>
                        </div>
                        <span className="superadmin-table-pill rounded-full border bg-white px-3 py-1 text-[10px] font-bold">
                          Pending + Approved count as taken
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5 text-center sm:gap-3">
                        <div className="rounded-xl border border-[var(--color-border)] bg-white p-3">
                          <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Total Given</p>
                          <p className="superadmin-heading mt-1 text-lg font-black tabular-nums sm:text-xl">
                            {Number(selectedSetting.max_days || 0)}
                          </p>
                          <p className="superadmin-text-muted text-[10px]">days</p>
                        </div>
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-amber-700">Taken</p>
                          <p className="mt-1 text-lg font-black text-amber-800 tabular-nums sm:text-xl">
                            {takenByType[selectedSetting.leave_type] || 0}
                          </p>
                          <p className="text-[10px] text-amber-700/80">days</p>
                        </div>
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">Available</p>
                          <p className="mt-1 text-lg font-black text-emerald-800 tabular-nums sm:text-xl">
                            {remaining}
                          </p>
                          <p className="text-[10px] text-emerald-700/80">days</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <label className={LABEL_CLASS}>
                    Reason<span className="ml-1 text-rose-600">*</span>
                    <textarea
                      required
                      name="reason"
                      rows={3}
                      value={form.reason}
                      onChange={change}
                      placeholder="Briefly explain the reason for your leave request..."
                      className={`${INPUT_CLASS} min-h-24 resize-y`}
                    />
                  </label>
                </div>

                <footer className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[var(--color-border)] bg-[var(--color-background)]/90 px-5 py-3.5 sm:px-6">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setFormOpen(false)}
                    className="superadmin-action-pill min-h-10 cursor-pointer rounded-xl border px-4 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || pending || !settings.length}
                    className={`superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-5 text-xs font-extrabold transition ${
                      submitting ? "disabled:cursor-wait" : "disabled:cursor-not-allowed"
                    }`}
                  >
                    {submitting ? (
                      <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Send size={15} aria-hidden="true" />
                    )}
                    {submitting ? "Submitting..." : "Submit Request"}
                  </button>
                </footer>
              </form>
            </section>
          </div>,
          document.body,
        )}

        {/* Available Leave Details Modal */}
        {availableOpen && createPortal(
          <div
            className="superadmin-modal-backdrop fixed inset-0 z-[1000] flex items-center justify-center p-3 backdrop-blur-md sm:p-5"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setAvailableOpen(false);
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="leave-balance-modal-title"
              className="superadmin-modal-shell flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
            >
              <header className="superadmin-profile-hero relative isolate shrink-0 overflow-hidden px-5 py-4 sm:px-6 sm:py-5">
                <div aria-hidden="true" className="superadmin-profile-hero-ring absolute -right-10 -top-20 -z-10 h-44 w-44 rounded-full border-[22px]" />
                <div aria-hidden="true" className="superadmin-profile-hero-glow-gold absolute -right-2 -top-12 -z-10 h-32 w-32 rounded-full blur-2xl" />
                <button
                  type="button"
                  onClick={() => setAvailableOpen(false)}
                  aria-label="Close leave balance dialog"
                  className="superadmin-modal-close absolute right-4 top-4 cursor-pointer rounded-full p-2 transition"
                >
                  <X size={18} aria-hidden="true" />
                </button>
                <div className="flex items-center gap-3.5 pr-10">
                  <span className="superadmin-profile-code-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-inner">
                    <Eye size={20} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                      {roleLabel} Leave
                    </p>
                    <h2 id="leave-balance-modal-title" className="superadmin-profile-hero-name mt-0.5 text-lg font-black sm:text-xl">
                      Available Leave Details
                    </h2>
                    <p className="superadmin-profile-hero-email text-xs">
                      Admin-assigned quotas and current remaining days.
                    </p>
                  </div>
                </div>
              </header>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5 sm:p-6">
                <p className="superadmin-text-muted text-xs font-medium">
                  Both pending and approved requests count toward days taken.
                </p>
                {!settings.length && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                    No leave settings are assigned to you.
                  </div>
                )}
                {settings.map((setting) => {
                  const total = Number(setting.max_days || 0);
                  const taken = takenByType[setting.leave_type] || 0;
                  const available = Math.max(total - taken, 0);
                  const usedPct = total > 0 ? Math.min(100, Math.round((taken / total) * 100)) : 0;
                  return (
                    <div key={setting.leave_type} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="superadmin-heading text-sm font-black">{setting.leave_type}</h3>
                        <span className="superadmin-badge-success rounded-full border px-2.5 py-0.5 text-[10px] font-bold">
                          Admin Assigned
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5 text-center sm:gap-3">
                        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3">
                          <p className="superadmin-text-subtle text-[10px] font-bold uppercase">Total Given</p>
                          <p className="superadmin-heading mt-1 text-xl font-black tabular-nums">{total}</p>
                          <p className="superadmin-text-muted text-[10px]">days</p>
                        </div>
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                          <p className="text-[10px] font-bold uppercase text-amber-700">Taken</p>
                          <p className="mt-1 text-xl font-black text-amber-800 tabular-nums">{taken}</p>
                          <p className="text-[10px] text-amber-700/80">days</p>
                        </div>
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                          <p className="text-[10px] font-bold uppercase text-emerald-700">Available</p>
                          <p className="mt-1 text-xl font-black text-emerald-800 tabular-nums">{available}</p>
                          <p className="text-[10px] text-emerald-700/80">days</p>
                        </div>
                      </div>
                      <div className="mt-3">
                        <div className="mb-1 flex justify-between text-[10px] font-semibold text-[var(--color-text-secondary)] tabular-nums">
                          <span>Used quota</span>
                          <span>{usedPct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-border)]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-accent)] transition-all"
                            style={{ width: `${usedPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <footer className="flex shrink-0 justify-end border-t border-[var(--color-border)] bg-[var(--color-background)]/90 px-5 py-3.5 sm:px-6">
                <button
                  type="button"
                  onClick={() => setAvailableOpen(false)}
                  className="superadmin-action-pill min-h-10 cursor-pointer rounded-xl border px-5 text-xs font-bold transition"
                >
                  Close
                </button>
              </footer>
            </section>
          </div>,
          document.body,
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-[#082B59]">Apply Leave</h1>
        <p className="mt-1 text-sm text-slate-500">Submit a leave request using your assigned leave settings.</p>
      </div>

      {loading ? <p className="text-sm text-slate-500">Loading leave settings...</p> : (
        <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
          <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-5">
            {!settings.length && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">No leave settings are assigned to you. Contact your hospital admin.</div>}
            {pending && <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">A pending request already exists. Wait for review before applying again.</div>}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><label className="text-xs font-bold uppercase text-slate-500">Employee</label><input disabled value={employee?.name || user?.username || ""} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" /></div>
              <div><label className="text-xs font-bold uppercase text-slate-500">Employee Code</label><input disabled value={employee?.employeeCode || ""} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" /></div>
              <div><label className="text-xs font-bold uppercase text-slate-500">Leave Type</label><select name="leave_type" value={form.leave_type} onChange={change} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">{settings.map((item) => <option key={item.leave_type} value={item.leave_type}>{item.leave_type}</option>)}</select></div>
              <div><label className="text-xs font-bold uppercase text-slate-500">Day Type</label><select name="day_type" value={form.day_type} onChange={change} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"><option>Full Day</option><option>Half Day</option></select></div>
              {form.day_type === "Half Day" && <div><label className="text-xs font-bold uppercase text-slate-500">Session</label><select name="half_day_type" value={form.half_day_type} onChange={change} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"><option>Morning</option><option>Afternoon</option></select></div>}
              <div><label className="text-xs font-bold uppercase text-slate-500">From Date</label><input type="date" name="from_date" min={minDate} value={form.from_date} onChange={change} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
              <div><label className="text-xs font-bold uppercase text-slate-500">To Date</label><input type="date" name="to_date" min={form.from_date || minDate} value={form.day_type === "Half Day" ? form.from_date : form.to_date} disabled={form.day_type === "Half Day"} onChange={change} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50" /></div>
            </div>
            <div className="mt-4"><label className="text-xs font-bold uppercase text-slate-500">Reason</label><textarea name="reason" rows="4" value={form.reason} onChange={change} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
            <div className="mt-5 flex justify-end"><button disabled={submitting || pending || !settings.length} className="inline-flex items-center gap-2 rounded-xl bg-[#00877F] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Send size={16} /> {submitting ? "Submitting..." : "Submit Request"}</button></div>
          </form>

          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-bold text-[#082B59]">My Leave Balance</h2>
              {selectedSetting ? <div className="mt-4 grid grid-cols-3 gap-3 text-center"><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Allowed</p><p className="text-xl font-bold">{selectedSetting.max_days}</p></div><div className="rounded-xl bg-amber-50 p-3"><p className="text-xs text-slate-500">Taken</p><p className="text-xl font-bold text-amber-700">{takenByType[selectedSetting.leave_type] || 0}</p></div><div className="rounded-xl bg-teal-50 p-3"><p className="text-xs text-slate-500">Remaining</p><p className="text-xl font-bold text-[#00877F]">{remaining}</p></div></div> : <p className="mt-3 text-sm text-slate-400">Select an assigned leave type.</p>}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-[#082B59]"><CalendarDays size={18} /><h2 className="font-bold">My Leave History</h2></div>
              <div className="mt-3 max-h-[390px] space-y-2 overflow-y-auto">
                {leaves.map((leave) => <div key={leave.id} className="rounded-xl border border-slate-100 p-3"><div className="flex justify-between gap-3"><p className="font-semibold text-[#082B59]">{leave.leave_type}</p><span className={`text-xs font-bold ${leave.status === "Approved" ? "text-emerald-600" : leave.status === "Rejected" ? "text-rose-600" : "text-amber-600"}`}>{leave.status}</span></div><p className="mt-1 text-xs text-slate-500">{formatDate(leave.from_date)}{leave.from_date !== leave.to_date ? ` – ${formatDate(leave.to_date)}` : ""} · {leave.no_of_days} days</p>{leave.admin_reason && <p className="mt-1 text-xs text-slate-400">Reason: {leave.admin_reason}</p>}</div>)}
                {!leaves.length && <p className="py-5 text-center text-sm text-slate-400">No leave requests.</p>}
              </div>
            </div>
          </div>
        </div>
      )}
      <button onClick={() => navigate(basePath)} className="text-sm font-semibold text-[#00877F]">Back to workspace</button>
    </div>
  );
}
