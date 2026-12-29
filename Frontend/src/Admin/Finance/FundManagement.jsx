import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Landmark,
  LayoutGrid,
  List,
  LoaderCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import CustomSelect from "../../Components/CustomSelect.jsx";
import api from "../../api.js";
import { formatPaymentMethod, money, todayInputDate } from "./FinanceUI";

const FUND_CATEGORIES = ["Capital", "Grant", "Donation", "Deposit", "Reserve", "Reimbursement", "Other"];
const PAYMENT_METHODS = [
  ["bank_transfer", "Bank Transfer"],
  ["cash", "Cash"],
  ["upi", "UPI"],
  ["card", "Card"],
  ["cheque", "Cheque"],
  ["other", "Other"],
];
const PAGE_SIZE_OPTIONS = [10, 20, 50];

function createEmptyForm() {
  return {
    title: "",
    category: "Capital",
    entryType: "credit",
    amount: "",
    paymentMethod: "bank_transfer",
    transactionReference: "",
    entryDate: todayInputDate(),
    description: "",
  };
}

function formatDisplayDate(value) {
  if (!value) return "—";
  const raw = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T00:00:00`
    : value;
  const date = new Date(raw);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatRecordDate(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

function EntryBadge({ type }) {
  const isCredit = type === "credit";
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        isCredit ? "superadmin-badge-success" : "superadmin-badge-danger"
      }`}
    >
      {isCredit ? (
        <ArrowDownLeft size={12} strokeWidth={2.5} aria-hidden="true" />
      ) : (
        <ArrowUpRight size={12} strokeWidth={2.5} aria-hidden="true" />
      )}
      {isCredit ? "Credit" : "Debit"}
    </span>
  );
}

function StatusBadge({ status }) {
  const normalized = String(status || "").toLowerCase();
  const styleClass =
    normalized === "active"
      ? "superadmin-badge-success"
      : normalized === "pending"
        ? "superadmin-badge-warning"
        : "superadmin-badge-muted";
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold capitalize ${styleClass}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {normalized || "—"}
    </span>
  );
}

function DetailCard({ label, value, mono = false, full = false }) {
  return (
    <div className={`superadmin-shop-info-card rounded-xl border p-3.5 ${full ? "sm:col-span-2" : ""}`}>
      <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">{label}</p>
      <div className={`superadmin-heading mt-1 break-words text-xs font-bold ${mono ? "font-mono text-[11px]" : ""}`}>
        {value || "—"}
      </div>
    </div>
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
      className={`group relative isolate flex min-h-36 flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl ${colors.card}`}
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
          <p className="superadmin-heading mt-2 text-2xl font-black leading-none tracking-tight tabular-nums sm:text-[26px]">
            {value}
          </p>
        </div>
        <span className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
          <Icon size={22} strokeWidth={2} aria-hidden="true" />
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

function Modal({
  title,
  subtitle,
  kicker,
  icon: Icon,
  onClose,
  children,
  footer,
  className = "max-w-xl",
  disabled = false,
}) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !disabled) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [disabled, onClose]);

  return createPortal(
    <div
      className="superadmin-modal-backdrop fixed inset-0 z-[115] flex h-screen items-center justify-center overflow-hidden p-0 backdrop-blur-sm sm:p-4 [height:100dvh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !disabled) onClose();
      }}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`superadmin-modal-shell flex max-h-screen min-h-0 w-full ${className} flex-col overflow-hidden rounded-none sm:max-h-[90vh] sm:rounded-3xl`}
      >
        <header className="superadmin-modal-header flex shrink-0 items-center justify-between gap-4 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3.5">
            {Icon && (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/12 text-[#8FF3E7]">
                <Icon size={20} strokeWidth={2} aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              {kicker && (
                <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.18em]">
                  {kicker}
                </p>
              )}
              <h2 className="truncate text-lg font-extrabold text-white">{title}</h2>
              {subtitle && (
                <p className="truncate text-xs text-white/75">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={disabled}
            aria-label="Close dialog"
            className="superadmin-modal-close shrink-0 cursor-pointer rounded-full p-2 transition disabled:opacity-50"
          >
            <X size={19} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {children}
        </div>
        {footer && (
          <footer className="superadmin-modal-footer flex shrink-0 justify-end gap-2 px-4 py-4 sm:px-6">
            {footer}
          </footer>
        )}
      </section>
    </div>,
    document.body,
  );
}

function CancelFundModal({ label, isSubmitting, error, onClose, onConfirm }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !isSubmitting) onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isSubmitting, onClose]);

  return createPortal(
    <div
      className="superadmin-modal-backdrop fixed inset-0 z-[120] flex h-screen w-screen items-center justify-center p-4 backdrop-blur-sm [height:100dvh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
      role="presentation"
    >
      <section
        aria-labelledby="cancel-fund-title"
        aria-modal="true"
        className="superadmin-modal-shell w-full max-w-sm rounded-3xl border border-[var(--color-border)] p-6 text-center"
        role="dialog"
      >
        <div className="superadmin-profile-error-icon mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl">
          <Ban size={22} aria-hidden="true" />
        </div>
        <h2 className="superadmin-heading text-lg font-extrabold" id="cancel-fund-title">
          Cancel Fund Entry
        </h2>
        <p className="superadmin-text-muted mt-2 text-xs leading-5 sm:text-sm">
          Are you sure you want to cancel <span className="superadmin-heading font-bold">{label}</span>? The record will remain in the audit log as cancelled.
        </p>
        {error && (
          <p className="superadmin-badge-danger mt-3 rounded-xl border px-3 py-2 text-xs font-semibold" role="alert">
            {error}
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="flex-1 cursor-pointer rounded-xl border border-[var(--color-border)] bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Keep Active
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--color-danger)] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
          >
            {isSubmitting && <LoaderCircle size={14} className="animate-spin" />}
            {isSubmitting ? "Cancelling…" : "Confirm Cancel"}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

export default function FundManagement() {
  const [funds, setFunds] = useState([]);
  const [hospitalInfo, setHospitalInfo] = useState({ id: null, name: "" });
  const [totals, setTotals] = useState({ credit: 0, debit: 0, balance: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [entryTypeFilter, setEntryTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingFund, setEditingFund] = useState(null);
  const [form, setForm] = useState(createEmptyForm);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const [viewingFund, setViewingFund] = useState(null);
  const [cancellingFund, setCancellingFund] = useState(null);
  const [cancelError, setCancelError] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);

  const loadFunds = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const { data } = await api.get("/admin/finance/funds");
      setFunds(data.funds || []);
      setHospitalInfo({ id: data.hospitalId, name: data.hospitalName || "" });
      setTotals(data.totals || { credit: 0, debit: 0, balance: 0 });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load hospital funds.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFunds();
  }, [loadFunds]);

  const filteredFunds = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return funds.filter((fund) => {
      const matchesSearch = !normalized || [
        fund.fundCode,
        fund.title,
        fund.category,
        fund.hospitalName,
        fund.transactionReference,
      ].some((value) => String(value || "").toLowerCase().includes(normalized));
      const matchesType = entryTypeFilter === "all" || fund.entryType === entryTypeFilter;
      const matchesCategory = categoryFilter === "all" || fund.category === categoryFilter;
      const matchesStatus = statusFilter === "all" || fund.status === statusFilter;
      return matchesSearch && matchesType && matchesCategory && matchesStatus;
    });
  }, [categoryFilter, entryTypeFilter, funds, query, statusFilter]);

  const thisMonthCount = useMemo(() => {
    const prefix = todayInputDate().slice(0, 7);
    return funds.filter((fund) => fund.status === "active" && String(fund.entryDate || "").startsWith(prefix)).length;
  }, [funds]);

  const hasFilters = Boolean(query.trim()) || entryTypeFilter !== "all" || categoryFilter !== "all" || statusFilter !== "all";
  const clearFilters = () => {
    setQuery("");
    setEntryTypeFilter("all");
    setCategoryFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  const pageCount = Math.max(1, Math.ceil(filteredFunds.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageFunds = filteredFunds.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredFunds.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredFunds.length);

  const openAddModal = () => {
    setEditingFund(null);
    setForm(createEmptyForm());
    setFormError("");
    setIsFormOpen(true);
  };

  const openEditModal = (fund) => {
    setEditingFund(fund);
    setForm({
      title: fund.title || "",
      category: fund.category || "Capital",
      entryType: fund.entryType || "credit",
      amount: String(fund.amount ?? ""),
      paymentMethod: fund.paymentMethod || "bank_transfer",
      transactionReference: fund.transactionReference || "",
      entryDate: fund.entryDate || todayInputDate(),
      description: fund.description || "",
    });
    setFormError("");
    setIsFormOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    setFormError("");
    try {
      const payload = {
        ...form,
        amount: Number(form.amount),
      };
      const { data } = editingFund
        ? await api.put(`/admin/finance/funds/${encodeURIComponent(editingFund.id)}`, payload)
        : await api.post("/admin/finance/funds", payload);
      setIsFormOpen(false);
      toast.success(data.message || (editingFund ? "Fund entry updated." : "Fund entry added."));
      await loadFunds();
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not save fund entry.";
      setFormError(message);
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancellingFund) return;
    setIsCancelling(true);
    setCancelError("");
    try {
      const { data } = await api.patch(`/admin/finance/funds/${encodeURIComponent(cancellingFund.id)}/cancel`);
      setCancellingFund(null);
      toast.success(data.message || "Fund entry cancelled.");
      await loadFunds();
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not cancel fund entry.";
      setCancelError(message);
      toast.error(message);
    } finally {
      setIsCancelling(false);
    }
  };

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
              <Landmark size={23} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Admin · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                Fund Management
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                Manage hospital capital, grants, deposits, withdrawals, and auto-synced ledger entries from one place.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur">
              <span aria-hidden="true" className="superadmin-dashboard-accent-bg h-2 w-2 animate-pulse rounded-full" />
              {hospitalInfo.name ? `${hospitalInfo.name} (#${hospitalInfo.id})` : "Fund operations"}
            </span>
            <button
              type="button"
              onClick={openAddModal}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
            >
              <Plus size={17} aria-hidden="true" /> Add Fund
            </button>
          </div>
        </div>
      </section>

      {/* Summary Stat Cards */}
      <section aria-label="Fund summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Funds Added"
          value={money(totals.credit)}
          note="Credit entries"
          icon={ArrowDownLeft}
          theme="teal"
        />
        <StatCard
          label="Entries This Month"
          value={Number(thisMonthCount || 0).toLocaleString("en-IN")}
          note={hospitalInfo.name || "Active hospital"}
          icon={Landmark}
          theme="amber"
        />
        <StatCard
          label="Fund Balance"
          value={money(totals.balance)}
          note="Credit − Debit"
          icon={Wallet}
          theme="emerald"
        />
        <StatCard
          label="Total Withdrawals"
          value={money(totals.debit)}
          note="Debit adjustments"
          icon={ArrowUpRight}
          theme="rose"
        />
      </section>

      {/* Search & Filters Bar */}
      <section aria-label="Fund search and filters" className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search funds</span>
            <Search className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setCurrentPage(1);
              }}
              className={`superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 text-sm outline-none transition ${query ? "pr-9" : "pr-3.5"}`}
              placeholder="Search by fund code, title, hospital, or reference..."
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  setCurrentPage(1);
                }}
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

            <div className="relative">
              <CustomSelect
                value={entryTypeFilter}
                onChange={(event) => {
                  setEntryTypeFilter(event.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by entry type"
                className="superadmin-profile-input min-h-10 min-w-[135px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
              >
                <option value="all">All types</option>
                <option value="credit">Credit (Added)</option>
                <option value="debit">Debit (Withdrawal)</option>
              </CustomSelect>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
              />
            </div>

            <div className="relative">
              <CustomSelect
                value={categoryFilter}
                onChange={(event) => {
                  setCategoryFilter(event.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by category"
                className="superadmin-profile-input min-h-10 min-w-[145px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
              >
                <option value="all">All categories</option>
                {FUND_CATEGORIES.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </CustomSelect>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
              />
            </div>

            <div className="relative">
              <CustomSelect
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by status"
                className="superadmin-profile-input min-h-10 min-w-[130px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="cancelled">Cancelled</option>
              </CustomSelect>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
              />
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
      </section>

      {/* Fund Ledger Table / Grid */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        {isLoading ? (
          <div className="space-y-3 p-5" aria-label="Loading fund records" role="status">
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
              onClick={loadFunds}
              className="superadmin-profile-primary-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition"
            >
              Try again
            </button>
          </div>
        ) : !filteredFunds.length ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
              <Landmark size={25} aria-hidden="true" />
            </span>
            <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
              {hasFilters ? "No fund records match these filters" : "No funds added yet"}
            </h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
              {hasFilters
                ? "Try changing your search term, entry type, category, or status filter."
                : "Click Add Fund to record the first hospital fund entry."}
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
                onClick={openAddModal}
                className="superadmin-dashboard-accent-button mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <Plus size={15} aria-hidden="true" /> Add Fund
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {pageFunds.map((fund) => {
              const isCredit = fund.entryType === "credit";
              return (
                <article
                  key={fund.id}
                  className="superadmin-shop-grid-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="superadmin-metric-forest flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                          {isCredit ? <ArrowDownLeft size={19} /> : <ArrowUpRight size={19} />}
                        </span>
                        <div className="min-w-0">
                          <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black tracking-wide">
                            {fund.fundCode}
                          </span>
                          <h3 className="superadmin-heading mt-1 truncate font-bold">{fund.title}</h3>
                          <p className="superadmin-text-muted truncate text-xs">{fund.category}</p>
                        </div>
                      </div>
                      <StatusBadge status={fund.status} />
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Amount</dt>
                        <dd className={`mt-1 font-black tabular-nums ${isCredit ? "text-[#0F7A4F]" : "text-[#BE123C]"}`}>
                          {isCredit ? "+" : "−"} {money(fund.amount)}
                        </dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Type</dt>
                        <dd className="mt-1">
                          <EntryBadge type={fund.entryType} />
                        </dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Payment</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{formatPaymentMethod(fund.paymentMethod)}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Date</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{formatDisplayDate(fund.entryDate)}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="superadmin-divider mt-4 flex items-center justify-between gap-2 border-t pt-3">
                    <span className="superadmin-text-muted truncate text-[11px] font-semibold">
                      {fund.hospitalName || "Hospital"} {fund.hospitalId ? `(#${fund.hospitalId})` : ""}
                    </span>
                    <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                      <button
                        type="button"
                        onClick={() => setViewingFund(fund)}
                        title="View details"
                        aria-label={`View ${fund.fundCode}`}
                        className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
                      >
                        <Eye size={15} />
                      </button>
                      {fund.status === "active" && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(fund)}
                            title="Edit fund entry"
                            aria-label={`Edit ${fund.fundCode}`}
                            className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-2 transition"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCancellingFund(fund);
                              setCancelError("");
                            }}
                            title="Cancel entry"
                            aria-label={`Cancel ${fund.fundCode}`}
                            className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-2 transition"
                          >
                            <Ban size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[980px] table-auto border-separate border-spacing-0 text-left text-sm">
              <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th className="whitespace-nowrap px-4 py-4">Fund Code</th>
                  <th className="px-4 py-4">Title / Category</th>
                  <th className="whitespace-nowrap px-4 py-4">Hospital</th>
                  <th className="whitespace-nowrap px-4 py-4">Type</th>
                  <th className="whitespace-nowrap px-4 py-4">Amount</th>
                  <th className="whitespace-nowrap px-4 py-4">Payment</th>
                  <th className="whitespace-nowrap px-4 py-4">Date</th>
                  <th className="whitespace-nowrap px-4 py-4">Status</th>
                  <th className="whitespace-nowrap px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageFunds.map((fund) => {
                  const isCredit = fund.entryType === "credit";
                  return (
                    <tr key={fund.id} className="superadmin-table-row group/row transition-colors">
                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-1 font-mono text-[11px] font-black">
                          {fund.fundCode}
                        </span>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                            <Landmark size={17} aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="superadmin-heading truncate font-extrabold tracking-tight">{fund.title}</p>
                            <p className="superadmin-text-muted mt-0.5 truncate text-xs">{fund.category}</p>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <p className="superadmin-heading text-xs font-bold">{fund.hospitalName || "—"}</p>
                        <p className="superadmin-text-muted mt-0.5 font-mono text-[10px]">ID: {fund.hospitalId}</p>
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <EntryBadge type={fund.entryType} />
                      </td>

                      <td
                        className={`whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 text-xs font-black tabular-nums group-last/row:border-b-0 ${
                          isCredit ? "text-[#0F7A4F]" : "text-[#BE123C]"
                        }`}
                      >
                        {isCredit ? "+" : "−"} {money(fund.amount)}
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <span className="superadmin-table-pill inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold">
                          {formatPaymentMethod(fund.paymentMethod)}
                        </span>
                      </td>

                      <td className="superadmin-text-body whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 text-xs font-semibold tabular-nums group-last/row:border-b-0">
                        {formatDisplayDate(fund.entryDate)}
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <StatusBadge status={fund.status} />
                      </td>

                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                          <button
                            type="button"
                            title="View details"
                            aria-label={`View ${fund.fundCode}`}
                            onClick={() => setViewingFund(fund)}
                            className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
                          >
                            <Eye size={16} />
                          </button>
                          {fund.status === "active" && (
                            <>
                              <button
                                type="button"
                                title="Edit fund entry"
                                aria-label={`Edit ${fund.fundCode}`}
                                onClick={() => openEditModal(fund)}
                                className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-2 transition"
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                type="button"
                                title="Cancel entry"
                                aria-label={`Cancel ${fund.fundCode}`}
                                onClick={() => {
                                  setCancellingFund(fund);
                                  setCancelError("");
                                }}
                                className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-2 transition"
                              >
                                <Ban size={16} />
                              </button>
                            </>
                          )}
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
            Showing <span className="superadmin-heading font-bold">{firstRecord}–{lastRecord}</span> of{" "}
            <span className="superadmin-heading font-bold">{filteredFunds.length.toLocaleString("en-IN")}</span>{" "}
            {filteredFunds.length === 1 ? "record" : "records"}
            {hasFilters && funds.length !== filteredFunds.length && (
              <span> (filtered from {funds.length.toLocaleString("en-IN")})</span>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative mr-1">
              <CustomSelect
                aria-label="Rows per page"
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setCurrentPage(1);
                }}
                className="superadmin-profile-input h-9 cursor-pointer appearance-none rounded-lg border pl-2.5 pr-7 text-xs font-semibold outline-none transition"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>{size} / page</option>
                ))}
              </CustomSelect>
              <ChevronDown
                size={13}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
              />
            </div>
            <span className="superadmin-text-muted mr-1 text-xs font-semibold">
              Page {safePage} of {pageCount}
            </span>
            <button
              type="button"
              aria-label="Previous page"
              disabled={safePage <= 1 || isLoading}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={safePage >= pageCount || isLoading}
              onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
      </section>

      {/* Add / Edit Fund Modal */}
      {isFormOpen && (
        <Modal
          className="max-w-xl"
          disabled={isSaving}
          icon={Landmark}
          kicker="Fund Management"
          title={editingFund ? `Edit ${editingFund.fundCode}` : "Add Hospital Fund"}
          subtitle={hospitalInfo.name ? `${hospitalInfo.name} · Auto-syncs to Expenses Ledger` : "Auto-syncs to Expenses Ledger"}
          onClose={() => {
            if (!isSaving) setIsFormOpen(false);
          }}
          footer={(
            <>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsFormOpen(false)}
                className="cursor-pointer rounded-xl border border-[var(--color-border)] bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="fund-entry-form"
                disabled={isSaving}
                className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold transition disabled:cursor-wait disabled:opacity-60"
              >
                {isSaving && <LoaderCircle size={15} className="animate-spin" />}
                {isSaving ? "Saving…" : editingFund ? "Update Fund" : "Save Fund"}
              </button>
            </>
          )}
        >
          <form className="space-y-4" id="fund-entry-form" onSubmit={handleSubmit}>
            {formError && (
              <p className="superadmin-badge-danger rounded-xl border px-3.5 py-2.5 text-xs font-semibold" role="alert">
                {formError}
              </p>
            )}

            <label className="superadmin-profile-label block text-xs font-bold">
              Title<span className="ml-1 text-[var(--color-primary-dark)]">*</span>
              <input
                className="superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 text-sm font-medium outline-none transition"
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                placeholder="e.g. Initial Working Capital"
                required
                value={form.title}
              />
            </label>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <label className="superadmin-profile-label block text-xs font-bold">
                Entry Type<span className="ml-1 text-[var(--color-primary-dark)]">*</span>
                <span className="relative mt-1.5 block">
                  <CustomSelect
                    className="superadmin-profile-input min-h-11 w-full cursor-pointer appearance-none rounded-xl border pl-3.5 pr-9 text-sm font-medium outline-none transition"
                    onChange={(event) => setForm((current) => ({ ...current, entryType: event.target.value }))}
                    value={form.entryType}
                  >
                    <option value="credit">Credit (Add Fund)</option>
                    <option value="debit">Debit (Withdrawal)</option>
                  </CustomSelect>
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                  />
                </span>
              </label>

              <label className="superadmin-profile-label block text-xs font-bold">
                Category<span className="ml-1 text-[var(--color-primary-dark)]">*</span>
                <span className="relative mt-1.5 block">
                  <CustomSelect
                    className="superadmin-profile-input min-h-11 w-full cursor-pointer appearance-none rounded-xl border pl-3.5 pr-9 text-sm font-medium outline-none transition"
                    onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                    value={form.category}
                  >
                    {FUND_CATEGORIES.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </CustomSelect>
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                  />
                </span>
              </label>

              <label className="superadmin-profile-label block text-xs font-bold">
                Amount (₹)<span className="ml-1 text-[var(--color-primary-dark)]">*</span>
                <input
                  className="superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 text-sm font-medium outline-none transition"
                  min="0.01"
                  onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
                  placeholder="Enter amount"
                  required
                  step="0.01"
                  type="number"
                  value={form.amount}
                />
              </label>

              <label className="superadmin-profile-label block text-xs font-bold">
                Date<span className="ml-1 text-[var(--color-primary-dark)]">*</span>
                <input
                  className="superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 text-sm font-medium outline-none transition"
                  onChange={(event) => setForm((current) => ({ ...current, entryDate: event.target.value }))}
                  required
                  type="date"
                  value={form.entryDate}
                />
              </label>

              <label className="superadmin-profile-label block text-xs font-bold">
                Payment Method
                <span className="relative mt-1.5 block">
                  <CustomSelect
                    className="superadmin-profile-input min-h-11 w-full cursor-pointer appearance-none rounded-xl border pl-3.5 pr-9 text-sm font-medium outline-none transition"
                    onChange={(event) => setForm((current) => ({ ...current, paymentMethod: event.target.value }))}
                    value={form.paymentMethod}
                  >
                    {PAYMENT_METHODS.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </CustomSelect>
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                  />
                </span>
              </label>

              <label className="superadmin-profile-label block text-xs font-bold">
                Reference No.
                <input
                  className="superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 text-sm font-medium outline-none transition"
                  onChange={(event) => setForm((current) => ({ ...current, transactionReference: event.target.value }))}
                  placeholder="UTR / Cheque / Receipt No."
                  value={form.transactionReference}
                />
              </label>
            </div>

            <label className="superadmin-profile-label block text-xs font-bold">
              Description / Notes
              <textarea
                className="superadmin-profile-input mt-1.5 min-h-20 w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition"
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                placeholder="Optional remarks about this fund entry"
                value={form.description}
              />
            </label>
          </form>
        </Modal>
      )}

      {/* View Fund Details Modal */}
      {viewingFund && (
        <Modal
          className="max-w-xl"
          icon={Landmark}
          kicker="Fund Details & Audit"
          title={viewingFund.fundCode}
          subtitle={viewingFund.title}
          onClose={() => setViewingFund(null)}
          footer={(
            <button
              type="button"
              onClick={() => setViewingFund(null)}
              className="superadmin-action-pill cursor-pointer rounded-xl border px-5 py-2.5 text-xs font-bold transition"
            >
              Close
            </button>
          )}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <DetailCard label="Hospital Name" value={viewingFund.hospitalName} />
            <DetailCard label="Hospital ID" mono value={String(viewingFund.hospitalId)} />
            <DetailCard label="Entry Type" value={<EntryBadge type={viewingFund.entryType} />} />
            <DetailCard label="Status" value={<StatusBadge status={viewingFund.status} />} />
            <DetailCard label="Category" value={viewingFund.category} />
            <DetailCard label="Amount" value={money(viewingFund.amount)} />
            <DetailCard label="Payment Method" value={formatPaymentMethod(viewingFund.paymentMethod)} />
            <DetailCard label="Reference No." mono value={viewingFund.transactionReference} />
            <DetailCard label="Entry Date" value={formatDisplayDate(viewingFund.entryDate)} />
            <DetailCard label="Created By" mono value={viewingFund.createdBy} />
            <DetailCard label="Updated By" mono value={viewingFund.updatedBy} />
            <DetailCard label="Created At" value={formatRecordDate(viewingFund.createdAt)} />
            <DetailCard full label="Updated At" value={formatRecordDate(viewingFund.updatedAt)} />
            <DetailCard full label="Description" value={viewingFund.description} />
          </div>
        </Modal>
      )}

      {/* Cancel Fund Confirmation Modal */}
      {cancellingFund && (
        <CancelFundModal
          error={cancelError}
          isSubmitting={isCancelling}
          label={`${cancellingFund.fundCode} (${money(cancellingFund.amount)})`}
          onClose={() => setCancellingFund(null)}
          onConfirm={handleConfirmCancel}
        />
      )}
    </main>
  );
}
