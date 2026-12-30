import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDownToLine,
  Banknote,
  BarChart3,
  BedDouble,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock3,
  CreditCard,
  FileText,
  LoaderCircle,
  Plus,
  Printer,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Stethoscope,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import CustomSelect from "../../Components/CustomSelect.jsx";
import { useAuth } from "../../PrivateRouter/AuthContext";
import api from "../../api";

const PAYMENT_METHODS = [
  ["cash", "Cash"],
  ["upi", "UPI"],
  ["card", "Card"],
  ["bank_transfer", "Bank Transfer"],
  ["insurance", "Insurance"],
];

const PAYMENT_METHOD_LABELS = Object.fromEntries(PAYMENT_METHODS);

const STATUS_BADGE_MAP = {
  paid: "superadmin-badge-success",
  partial: "superadmin-badge-warning",
  unpaid: "superadmin-badge-danger",
  cancelled: "superadmin-badge-muted",
  pending: "superadmin-badge-warning",
  approved: "superadmin-dashboard-badge-accent",
  rejected: "superadmin-badge-danger",
  processed: "superadmin-badge-success",
};

const PAGE_SIZE = 12;

const STAT_THEMES = {
  teal: {
    card: "superadmin-stat-card-purple",
    icon: "superadmin-metric-forest",
    note: "superadmin-stat-note-purple",
    dot: "superadmin-metric-dot-forest",
    glow: "superadmin-metric-glow-forest",
    bar: "superadmin-stat-bar-purple",
  },
  emerald: {
    card: "superadmin-stat-card-emerald",
    icon: "superadmin-metric-gold",
    note: "superadmin-stat-note-emerald",
    dot: "superadmin-metric-dot-gold",
    glow: "superadmin-metric-glow-gold",
    bar: "superadmin-stat-bar-emerald",
  },
  amber: {
    card: "superadmin-stat-card-amber",
    icon: "superadmin-metric-blue",
    note: "superadmin-stat-note-amber",
    dot: "superadmin-metric-dot-blue",
    glow: "superadmin-metric-glow-blue",
    bar: "superadmin-stat-bar-amber",
  },
  rose: {
    card: "superadmin-stat-card-rose",
    icon: "superadmin-metric-rust",
    note: "superadmin-stat-note-rose",
    dot: "superadmin-metric-dot-rust",
    glow: "superadmin-metric-glow-rust",
    bar: "superadmin-stat-bar-rose",
  },
  blue: {
    card: "border-[color-mix(in_srgb,var(--color-metric-blue)_26%,transparent)] bg-gradient-to-br from-[var(--color-surface)] to-[var(--color-light-blue)]",
    icon: "superadmin-metric-slate",
    note: "border-[color-mix(in_srgb,var(--color-metric-blue)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-metric-blue)_10%,transparent)] text-[var(--color-accent-dark)]",
    dot: "superadmin-metric-dot-slate",
    glow: "superadmin-metric-glow-slate",
    bar: "bg-[var(--color-metric-blue)]",
  },
  indigo: {
    card: "border-[color-mix(in_srgb,var(--color-metric-indigo)_24%,transparent)] bg-gradient-to-br from-[var(--color-surface)] to-[color-mix(in_srgb,var(--color-metric-indigo)_9%,#FFFFFF)]",
    icon: "superadmin-metric-indigo",
    note: "border-[color-mix(in_srgb,var(--color-metric-indigo)_28%,transparent)] bg-[color-mix(in_srgb,var(--color-metric-indigo)_10%,transparent)] text-[#3730A3]",
    dot: "superadmin-metric-dot-indigo",
    glow: "superadmin-metric-glow-indigo",
    bar: "bg-[var(--color-metric-indigo)]",
  },
  orange: {
    card: "border-[color-mix(in_srgb,var(--color-metric-orange)_26%,transparent)] bg-gradient-to-br from-[var(--color-surface)] to-[color-mix(in_srgb,var(--color-metric-orange)_9%,#FFFFFF)]",
    icon: "superadmin-metric-teal",
    note: "border-[color-mix(in_srgb,var(--color-metric-orange)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-metric-orange)_10%,transparent)] text-[#C2410C]",
    dot: "superadmin-metric-dot-teal",
    glow: "superadmin-metric-glow-teal",
    bar: "bg-[var(--color-metric-orange)]",
  },
  violet: {
    card: "border-[color-mix(in_srgb,var(--color-metric-violet)_24%,transparent)] bg-gradient-to-br from-[var(--color-surface)] to-[color-mix(in_srgb,var(--color-metric-violet)_9%,#FFFFFF)]",
    icon: "superadmin-metric-burgundy",
    note: "border-[color-mix(in_srgb,var(--color-metric-violet)_28%,transparent)] bg-[color-mix(in_srgb,var(--color-metric-violet)_10%,transparent)] text-[#6D28D9]",
    dot: "superadmin-metric-dot-burgundy",
    glow: "superadmin-metric-glow-burgundy",
    bar: "bg-[var(--color-metric-violet)]",
  },
};

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function formatStatCurrency(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: Number.isInteger(num) ? 0 : 2,
  }).format(num);
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatMethod(method) {
  const key = String(method || "").toLowerCase();
  return PAYMENT_METHOD_LABELS[key] || String(method || "—").replace(/_/g, " ");
}

function formatReportLabel(value, reportGroup) {
  if (reportGroup === "date" && value) return formatDate(value);
  if (reportGroup === "payment_method" && value) return formatMethod(value);
  return String(value || "—");
}

function StatusBadge({ status }) {
  const key = String(status || "unpaid").toLowerCase();
  const label = key.charAt(0).toUpperCase() + key.slice(1);
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        STATUS_BADGE_MAP[key] || STATUS_BADGE_MAP.unpaid
      }`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {label}
    </span>
  );
}

function StatCard({ label, value, title, note, icon: Icon, theme }) {
  const colors = STAT_THEMES[theme] || STAT_THEMES.teal;
  return (
    <article
      className={`group relative isolate flex min-h-32 flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl 2xl:p-5 ${colors.card}`}
    >
      <span
        aria-hidden="true"
        className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`}
      />
      <div className="relative flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="superadmin-text-subtle truncate text-[10.5px] font-extrabold uppercase tracking-[0.11em]">
            {label}
          </p>
          <p
            title={String(title ?? value)}
            className="superadmin-heading mt-2 truncate text-xl font-black leading-tight tracking-tight tabular-nums 2xl:text-[26px]"
          >
            {value}
          </p>
        </div>
        <span className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl 2xl:h-11 2xl:w-11 2xl:rounded-2xl ${colors.icon}`}>
          <Icon size={19} strokeWidth={2} aria-hidden="true" />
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

export default function AllBlling() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { role } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [bills, setBills] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 });
  const [refunds, setRefunds] = useState([]);
  const [reportRows, setReportRows] = useState([]);
  const [reportGroup, setReportGroup] = useState("date");
  const [search, setSearch] = useState("");
  const [billingType, setBillingType] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedBill, setSelectedBill] = useState(null);
  const [billLoading, setBillLoading] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentReference, setPaymentReference] = useState("");
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundPaymentId, setRefundPaymentId] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  const normalizedRole = String(role || "").toLowerCase();

  const refresh = useCallback(() => setRefreshKey((current) => current + 1), []);
  const hasFilters = Boolean(search.trim() || billingType || status || from || to);

  const clearFilters = () => {
    setSearch("");
    setBillingType("");
    setStatus("");
    setFrom("");
    setTo("");
    setPage(1);
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const params = { page, pageSize: PAGE_SIZE };
    if (search.trim()) params.search = search.trim();
    if (billingType) params.billingType = billingType;
    if (status) params.status = status;
    if (from) params.from = from;
    if (to) params.to = to;

    const tasks = [
      api.get("/billing", { params, signal: controller.signal })
        .then(({ data }) => {
          if (!Array.isArray(data?.data?.bills) || !data?.data?.pagination) {
            throw new TypeError("Bill list response is invalid.");
          }
          setBills(data.data.bills);
          setPagination(data.data.pagination);
        })
        .catch((requestError) => {
          if (controller.signal.aborted) return;
          setBills([]);
          setError(requestError.response?.data?.message || "Could not load bills.");
        }),
      api.get("/billing/dashboard", { params: { from, to }, signal: controller.signal })
        .then(({ data }) => {
          if (!data?.data) throw new TypeError("Billing dashboard response is invalid.");
          setDashboard(data.data);
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) {
            setError(requestError.response?.data?.message || "Could not load billing totals.");
          }
        }),
      api.get("/billing/reports", { params: { from, to, groupBy: reportGroup }, signal: controller.signal })
        .then(({ data }) => {
          if (!Array.isArray(data?.data?.rows)) throw new TypeError("Billing report response is invalid.");
          setReportRows(data.data.rows);
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) {
            setError(requestError.response?.data?.message || "Could not load billing reports.");
          }
        }),
      api.get("/billing/refunds", { params: { page: 1, pageSize: 8 }, signal: controller.signal })
        .then(({ data }) => {
          if (!Array.isArray(data?.data?.refunds)) throw new TypeError("Refund list response is invalid.");
          setRefunds(data.data.refunds);
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) {
            setError(requestError.response?.data?.message || "Could not load refund requests.");
          }
        }),
    ];

    Promise.all(tasks).finally(() => {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    });
    return () => controller.abort();
  }, [billingType, from, page, refreshKey, reportGroup, search, status, to]);

  useEffect(() => {
    const billId = searchParams.get("bill");
    if (!billId) return undefined;
    const controller = new AbortController();
    setBillLoading(true);
    api.get(`/billing/${encodeURIComponent(billId)}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!data?.data?.id) throw new TypeError("Invoice response is invalid.");
        setSelectedBill(data.data);
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          toast.error(requestError.response?.data?.message || "Could not load the invoice.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setBillLoading(false);
      });
    return () => controller.abort();
  }, [searchParams]);

  const closeBill = useCallback(() => {
    setSelectedBill(null);
    navigate("/receptionist/billing", { replace: true });
  }, [navigate]);

  useEffect(() => {
    if (!selectedBill && !paymentTarget && !refundTarget && !cancelTarget) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== "Escape" || saving) return;
      if (cancelTarget) setCancelTarget(null);
      else if (refundTarget) setRefundTarget(null);
      else if (paymentTarget) setPaymentTarget(null);
      else if (selectedBill) closeBill();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [cancelTarget, closeBill, paymentTarget, refundTarget, saving, selectedBill]);

  const visiblePages = useMemo(() => Math.max(1, Number(pagination.totalPages) || 1), [pagination.totalPages]);
  const totalBillsCount = Number(pagination.total || 0);
  const firstVisibleBill = bills.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastVisibleBill = bills.length ? firstVisibleBill + bills.length - 1 : 0;
  const activeBillsCount = dashboard
    ? Number(dashboard.paidBills || 0) + Number(dashboard.unpaidBills || 0)
    : 0;
  const eligibleRefundPayments = useMemo(
    () => (refundTarget?.payments || []).filter((payment) => payment.status !== "voided" && payment.status !== "refunded"),
    [refundTarget],
  );
  const selectedRefundPayment = eligibleRefundPayments.find((payment) => payment.id === refundPaymentId);

  const openPaymentModal = (bill) => {
    setActionError("");
    setPaymentTarget(bill);
    setPaymentAmount(String(bill.balanceDue));
    setPaymentMethod("cash");
    setPaymentReference("");
  };

  const openRefundModal = (bill, payment) => {
    setActionError("");
    setRefundTarget(bill);
    setRefundPaymentId(payment.id);
    setRefundAmount(String(payment.amount));
    setRefundReason("");
  };

  const openBill = async (billId) => {
    setBillLoading(true);
    setActionError("");
    setSelectedBill(null);
    try {
      const { data } = await api.get(`/billing/${encodeURIComponent(billId)}`);
      if (!data?.data?.id) throw new TypeError("Invoice response is invalid.");
      setSelectedBill(data.data);
      navigate("/receptionist/billing", { replace: true });
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not load the invoice.";
      setActionError(message);
      toast.error(message);
    } finally {
      setBillLoading(false);
    }
  };

  const collectPayment = async (event) => {
    event.preventDefault();
    if (!paymentTarget) return;
    setSaving(true);
    setActionError("");
    try {
      const { data } = await api.post(`/billing/${encodeURIComponent(paymentTarget.id)}/payments`, {
        amount: Number(paymentAmount),
        method: paymentMethod,
        reference: paymentReference,
      });
      setSelectedBill(data.data);
      setPaymentTarget(null);
      setPaymentMethod("cash");
      setPaymentReference("");
      toast.success("Payment collected and recorded.");
      refresh();
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not collect payment.";
      setActionError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const requestRefund = async (event) => {
    event.preventDefault();
    if (!refundTarget) return;
    setSaving(true);
    setActionError("");
    try {
      await api.post(`/billing/${encodeURIComponent(refundTarget.id)}/refunds`, {
        paymentId: refundPaymentId,
        amount: Number(refundAmount),
        reason: refundReason,
      });
      const billId = refundTarget.id;
      setRefundTarget(null);
      setRefundReason("");
      setRefundAmount("");
      setRefundPaymentId("");
      toast.success("Refund request submitted for approval.");
      refresh();
      await openBill(billId);
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not submit the refund request.";
      setActionError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const cancelBill = async (event) => {
    event.preventDefault();
    if (!cancelTarget) return;
    setSaving(true);
    setActionError("");
    try {
      const { data } = await api.post(`/billing/${encodeURIComponent(cancelTarget.id)}/cancel`, { reason: cancelReason });
      setSelectedBill(data.data);
      setCancelTarget(null);
      setCancelReason("");
      toast.success("Bill cancelled. It remains in the audit history.");
      refresh();
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not cancel this bill.";
      setActionError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const reviewRefund = async (refundId, decision) => {
    try {
      await api.post(`/billing/refunds/${encodeURIComponent(refundId)}/review`, { decision });
      toast.success(`Refund ${decision}.`);
      refresh();
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Could not review this refund.");
    }
  };

  const processRefund = async (refundId) => {
    try {
      await api.post(`/billing/refunds/${encodeURIComponent(refundId)}/process`);
      toast.success("Refund processed.");
      refresh();
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Could not process this refund.");
    }
  };

  const finalizeAdmission = async (bill) => {
    if (!window.confirm(`Finalize the inpatient invoice ${bill.invoiceNumber} for discharge?`)) return;
    try {
      const { data } = await api.post("/billing/admissions/finalize", {
        patientId: bill.patientId,
        admissionNumber: bill.admissionNumber,
      });
      setSelectedBill(data.data);
      toast.success("Final inpatient invoice generated.");
      refresh();
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Could not finalize the inpatient invoice.");
    }
  };

  const downloadReport = () => {
    const rows = [
      ["Group", "Bills / Transactions", "Amount", "Collected", "Outstanding"],
      ...reportRows.map((row) => [
        formatReportLabel(row.label, reportGroup),
        row.bills || row.transactions || 0,
        row.amount || 0,
        row.collected || 0,
        row.outstanding || 0,
      ]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `hospital-billing-${reportGroup}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-8">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #billing-invoice-print, #billing-invoice-print * { visibility: visible !important; }
          #billing-invoice-print { position: absolute !important; inset: 0 !important; width: 100% !important; margin: 0 !important; padding: 24px !important; border: 0 !important; box-shadow: none !important; background: #fff !important; color: #111827 !important; }
        }
      `}</style>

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
              <CreditCard size={22} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Reception · Hospital Finance
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                Billing &amp; Payments
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                Manage outpatient and inpatient invoices, collect payments, review revenue reports, and track refunds.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => navigate("/receptionist/billing/new")}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
            >
              <Plus size={17} aria-hidden="true" /> New Bill
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-semibold text-rose-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-center gap-2.5">
            <AlertTriangle size={18} className="shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={refresh}
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-xl border border-rose-300 bg-white px-3.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 sm:self-center"
          >
            <RefreshCw size={13} aria-hidden="true" /> Retry
          </button>
        </div>
      )}

      {/* KPI Summary Cards — 2 balanced rows of 4 */}
      <section aria-label="Billing summary" className="space-y-4">
        {loading && !dashboard ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" role="status" aria-label="Loading billing summary">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
              <div key={item} className="superadmin-skeleton h-32 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Total Revenue"
                value={dashboard ? formatStatCurrency(dashboard.totalRevenue) : "—"}
                title={dashboard ? formatCurrency(dashboard.totalRevenue) : undefined}
                note="Active invoices"
                icon={Banknote}
                theme="teal"
              />
              <StatCard
                label="Today's Collection"
                value={dashboard ? formatStatCurrency(dashboard.todayCollection) : "—"}
                title={dashboard ? formatCurrency(dashboard.todayCollection) : undefined}
                note="Net received today"
                icon={CreditCard}
                theme="emerald"
              />
              <StatCard
                label="Pending Amount"
                value={dashboard ? formatStatCurrency(dashboard.pendingAmount) : "—"}
                title={dashboard ? formatCurrency(dashboard.pendingAmount) : undefined}
                note="Outstanding balance"
                icon={Clock3}
                theme="amber"
              />
              <StatCard
                label="Active Bills"
                value={dashboard ? activeBillsCount.toLocaleString("en-IN") : "—"}
                note="OP & IP invoices"
                icon={ReceiptText}
                theme="indigo"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Paid Bills"
                value={dashboard ? Number(dashboard.paidBills || 0).toLocaleString("en-IN") : "—"}
                note="Fully settled"
                icon={CheckCircle2}
                theme="blue"
              />
              <StatCard
                label="Unpaid / Partial"
                value={dashboard ? Number(dashboard.unpaidBills || 0).toLocaleString("en-IN") : "—"}
                note="Awaiting collection"
                icon={ShieldAlert}
                theme="rose"
              />
              <StatCard
                label="OP Revenue"
                value={dashboard ? formatStatCurrency(dashboard.opRevenue) : "—"}
                title={dashboard ? formatCurrency(dashboard.opRevenue) : undefined}
                note="Outpatient invoices"
                icon={Stethoscope}
                theme="violet"
              />
              <StatCard
                label="IP Revenue"
                value={dashboard ? formatStatCurrency(dashboard.ipRevenue) : "—"}
                title={dashboard ? formatCurrency(dashboard.ipRevenue) : undefined}
                note="Inpatient invoices"
                icon={BedDouble}
                theme="orange"
              />
            </div>
          </>
        )}
      </section>

      {/* Invoices Table Section */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
        <header className="superadmin-divider space-y-3.5 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 p-4 sm:px-6 sm:py-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <FileText size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                  Invoices
                </h2>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  Search by invoice number, patient, or admission, and filter by type, status, or date.
                </p>
              </div>
            </div>
            <span className="superadmin-dashboard-badge-accent self-start rounded-full border px-3 py-1 text-[11px] font-black tabular-nums sm:self-center">
              {totalBillsCount} bill{totalBillsCount === 1 ? "" : "s"}
            </span>
          </div>

          <div className="flex flex-col gap-2.5 2xl:flex-row 2xl:items-center 2xl:justify-between">
            <label className="relative w-full min-w-0 2xl:max-w-xs">
              <span className="sr-only">Search invoices</span>
              <Search
                size={16}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
              />
              <input
                value={search}
                onChange={(event) => {
                  setPage(1);
                  setSearch(event.target.value);
                }}
                placeholder="Search invoice, patient, or admission..."
                className="superadmin-profile-input min-h-10 w-full rounded-xl border pl-10 pr-9 text-sm outline-none transition"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className="superadmin-icon-muted absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 transition hover:text-[var(--color-primary-dark)]"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </label>

            <div className="flex flex-wrap items-center gap-2 2xl:justify-end">
              <span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-0.5 text-[11px] font-bold uppercase tracking-wide">
                <SlidersHorizontal size={14} aria-hidden="true" /> Filters
              </span>

              <div className="relative">
                <CustomSelect
                  value={billingType}
                  onChange={(event) => {
                    setPage(1);
                    setBillingType(event.target.value);
                  }}
                  aria-label="Filter billing type"
                  className="superadmin-profile-input min-h-10 min-w-[148px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                >
                  <option value="">All billing types</option>
                  <option value="OP">Outpatient (OP)</option>
                  <option value="IP">Inpatient (IP)</option>
                </CustomSelect>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                />
              </div>

              <div className="relative">
                <CustomSelect
                  value={status}
                  onChange={(event) => {
                    setPage(1);
                    setStatus(event.target.value);
                  }}
                  aria-label="Filter invoice status"
                  className="superadmin-profile-input min-h-10 min-w-[138px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                >
                  <option value="">All statuses</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="partial">Partially paid</option>
                  <option value="paid">Paid</option>
                  <option value="cancelled">Cancelled</option>
                </CustomSelect>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                />
              </div>

              <label className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-[11px] font-bold text-[var(--color-text-secondary)]">
                <span className="uppercase tracking-wide">From</span>
                <input
                  type="date"
                  value={from}
                  max={to || undefined}
                  aria-label="From date"
                  onChange={(event) => {
                    setPage(1);
                    setFrom(event.target.value);
                  }}
                  className="cursor-pointer bg-transparent text-xs font-semibold text-[var(--color-text)] outline-none"
                />
              </label>

              <label className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-[11px] font-bold text-[var(--color-text-secondary)]">
                <span className="uppercase tracking-wide">To</span>
                <input
                  type="date"
                  value={to}
                  min={from || undefined}
                  aria-label="To date"
                  onChange={(event) => {
                    setPage(1);
                    setTo(event.target.value);
                  }}
                  className="cursor-pointer bg-transparent text-xs font-semibold text-[var(--color-text)] outline-none"
                />
              </label>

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
          <div role="status" aria-label="Loading bills" className="space-y-3 p-5">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />
            ))}
          </div>
        ) : bills.length ? (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[960px] table-auto border-separate border-spacing-0 text-left text-sm">
              <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th className="whitespace-nowrap px-5 py-4">Invoice / Date</th>
                  <th className="px-4 py-4">Patient</th>
                  <th className="px-4 py-4">Type / Visit</th>
                  <th className="whitespace-nowrap px-4 py-4 text-right">Total</th>
                  <th className="whitespace-nowrap px-4 py-4 text-right">Paid / Balance</th>
                  <th className="whitespace-nowrap px-4 py-4">Status</th>
                  <th className="whitespace-nowrap px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bills.map((bill) => (
                  <tr key={bill.id} className="superadmin-table-row group/row transition-colors">
                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-5 py-3.5 group-last/row:border-b-0">
                      <button
                        type="button"
                        onClick={() => void openBill(bill.id)}
                        className="superadmin-table-cell-accent inline-flex cursor-pointer rounded-md border px-2 py-1 font-mono text-[11px] font-black transition hover:opacity-85"
                      >
                        {bill.invoiceNumber}
                      </button>
                      <p className="superadmin-text-muted mt-1 text-[11px] font-medium">
                        {formatDate(bill.createdAt)}
                      </p>
                    </td>
                    <td className="border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                      <p className="superadmin-heading font-extrabold">{bill.patientName}</p>
                      <p className="superadmin-text-muted mt-0.5 font-mono text-[11px]">
                        {bill.patientCode || bill.patientId}
                      </p>
                    </td>
                    <td className="border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-black uppercase ${
                          bill.billingType === "IP" ? "superadmin-dashboard-badge-accent" : "superadmin-table-pill"
                        }`}
                      >
                        {bill.billingType}
                      </span>
                      <p className="superadmin-text-muted mt-1 text-xs font-medium">
                        {bill.admissionNumber || bill.department || "—"}
                      </p>
                    </td>
                    <td className="superadmin-heading whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 text-right font-extrabold tabular-nums group-last/row:border-b-0">
                      {formatCurrency(bill.totalAmount)}
                    </td>
                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 text-right tabular-nums group-last/row:border-b-0">
                      <p className="superadmin-heading font-bold">{formatCurrency(bill.amountPaid)}</p>
                      <p
                        className={`mt-0.5 text-[11px] font-semibold ${
                          Number(bill.balanceDue) > 0 && bill.status !== "cancelled"
                            ? "text-rose-700"
                            : "superadmin-text-muted"
                        }`}
                      >
                        Due {formatCurrency(bill.balanceDue)}
                      </p>
                    </td>
                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                      <StatusBadge status={bill.status} />
                      {bill.billingType === "IP" && (
                        <p className="superadmin-text-muted mt-1 text-[10px] font-semibold">
                          {bill.isFinalInvoice ? "Final invoice" : "Ongoing admission"}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-5 py-3.5 text-right group-last/row:border-b-0">
                      <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-0.5">
                        <button
                          type="button"
                          onClick={() => void openBill(bill.id)}
                          aria-label={`View invoice ${bill.invoiceNumber}`}
                          title="View invoice"
                          className="superadmin-action-pill cursor-pointer rounded-lg border border-transparent p-2 transition"
                        >
                          <FileText size={14} aria-hidden="true" />
                        </button>
                        {Number(bill.balanceDue) > 0 && bill.status !== "cancelled" && (
                          <button
                            type="button"
                            onClick={() => openPaymentModal(bill)}
                            aria-label={`Collect payment for ${bill.invoiceNumber}`}
                            title="Collect payment"
                            className="superadmin-shop-icon-btn-emerald cursor-pointer rounded-lg p-2 transition"
                          >
                            <CreditCard size={14} aria-hidden="true" />
                          </button>
                        )}
                        {bill.billingType === "IP" && !bill.isFinalInvoice && bill.status !== "cancelled" && (
                          <button
                            type="button"
                            onClick={() => navigate(`/receptionist/billing/new?billId=${encodeURIComponent(bill.id)}`)}
                            aria-label={`Add charges to ${bill.invoiceNumber}`}
                            title="Add inpatient charges"
                            className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-2 transition"
                          >
                            <Plus size={14} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex min-h-60 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
              <ClipboardList size={24} aria-hidden="true" />
            </span>
            <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
              {hasFilters ? "No bills match these filters" : "No bills found yet"}
            </h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
              {hasFilters
                ? "Try clearing your search or widening the date range to see more invoices."
                : "Create a new OP or IP invoice to start collecting payments."}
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
                onClick={() => navigate("/receptionist/billing/new")}
                className="superadmin-dashboard-accent-button mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition"
              >
                <Plus size={15} aria-hidden="true" /> New Bill
              </button>
            )}
          </div>
        )}

        <footer className="superadmin-table-toolbar flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="superadmin-text-muted text-xs">
            Showing <span className="superadmin-heading font-bold tabular-nums">{firstVisibleBill}–{lastVisibleBill}</span> of{" "}
            <span className="superadmin-heading font-bold tabular-nums">{totalBillsCount}</span> invoice{totalBillsCount === 1 ? "" : "s"}
          </p>
          <div className="flex items-center gap-2">
            <span className="superadmin-text-muted mr-1 text-xs font-semibold tabular-nums">
              Page {page} of {visiblePages}
            </span>
            <button
              type="button"
              aria-label="Previous invoice page"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next invoice page"
              disabled={page >= visiblePages || loading}
              onClick={() => setPage((current) => Math.min(visiblePages, current + 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
        </footer>
      </section>

      {/* Reports & Refund Requests */}
      <div className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
          <header className="superadmin-divider flex flex-col justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <BarChart3 size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight">
                  Billing Reports
                </h2>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  Uses the date range above; switch grouping or export CSV.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <CustomSelect
                  value={reportGroup}
                  onChange={(event) => setReportGroup(event.target.value)}
                  aria-label="Report grouping"
                  className="superadmin-profile-input min-h-10 min-w-[162px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                >
                  <option value="date">By date</option>
                  <option value="doctor">By doctor</option>
                  <option value="branch">By branch</option>
                  <option value="payment_method">By payment method</option>
                </CustomSelect>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                />
              </div>
              <button
                type="button"
                onClick={downloadReport}
                disabled={!reportRows.length}
                aria-label="Download report CSV"
                title="Download CSV"
                className="superadmin-action-pill inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ArrowDownToLine size={15} aria-hidden="true" /> CSV
              </button>
            </div>
          </header>

          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[540px] table-auto border-separate border-spacing-0 text-left text-xs">
              <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th className="px-5 py-3.5">Group</th>
                  <th className="whitespace-nowrap px-4 py-3.5 text-right">Bills</th>
                  <th className="whitespace-nowrap px-4 py-3.5 text-right">Amount</th>
                  <th className="whitespace-nowrap px-4 py-3.5 text-right">Collected</th>
                  <th className="whitespace-nowrap px-5 py-3.5 text-right">Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {reportRows.map((row, index) => (
                  <tr key={`${row.label}-${index}`} className="superadmin-table-row group/row transition-colors">
                    <td className="superadmin-heading border-b border-[var(--color-border)] px-5 py-3 font-bold group-last/row:border-b-0">
                      {formatReportLabel(row.label, reportGroup)}
                    </td>
                    <td className="border-b border-[var(--color-border)] px-4 py-3 text-right font-semibold tabular-nums group-last/row:border-b-0">
                      {Number(row.bills || row.transactions || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="superadmin-heading whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3 text-right font-extrabold tabular-nums group-last/row:border-b-0">
                      {formatCurrency(row.amount)}
                    </td>
                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3 text-right font-semibold text-emerald-700 tabular-nums group-last/row:border-b-0">
                      {formatCurrency(row.collected)}
                    </td>
                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-5 py-3 text-right font-semibold text-rose-700 tabular-nums group-last/row:border-b-0">
                      {formatCurrency(row.outstanding)}
                    </td>
                  </tr>
                ))}
                {!reportRows.length && (
                  <tr>
                    <td colSpan="5" className="px-5 py-12 text-center">
                      <span className="superadmin-empty-icon mx-auto flex h-11 w-11 items-center justify-center rounded-2xl">
                        <BarChart3 size={20} aria-hidden="true" />
                      </span>
                      <p className="superadmin-heading mt-3 text-sm font-extrabold">No report data</p>
                      <p className="superadmin-text-muted mt-1 text-xs">
                        No billing activity found for this date range and grouping.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
          <header className="superadmin-divider flex items-center justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <RotateCcw size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight">
                  Refund Requests
                </h2>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  Requires review and processing.
                </p>
              </div>
            </div>
            <span className="superadmin-dashboard-badge-accent shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-black tabular-nums">
              {refunds.length}
            </span>
          </header>

          <div className="divide-y divide-[var(--color-border)]">
            {refunds.map((refund) => (
              <article key={refund.id} className="p-4 transition-colors hover:bg-[var(--color-background)]/60">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="superadmin-heading truncate text-xs font-extrabold">
                      {refund.invoiceNumber} · {refund.patientName}
                    </p>
                    <p className="superadmin-text-body mt-1 text-xs font-bold tabular-nums">
                      {formatCurrency(refund.amount)}
                      <span className="superadmin-text-muted font-medium"> · {formatDate(refund.createdAt)}</span>
                    </p>
                    <p className="superadmin-text-muted mt-1 line-clamp-2 text-xs">
                      {refund.reason}
                    </p>
                  </div>
                  <StatusBadge status={refund.status} />
                </div>
                {refund.status === "pending" && ["admin", "superadmin"].includes(normalizedRole) && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void reviewRefund(refund.id, "approved")}
                      className="cursor-pointer rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-600 hover:text-white"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void reviewRefund(refund.id, "rejected")}
                      className="superadmin-shop-btn-reject cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition"
                    >
                      Reject
                    </button>
                  </div>
                )}
                {refund.status === "approved" && ["admin", "cashier", "superadmin"].includes(normalizedRole) && (
                  <button
                    type="button"
                    onClick={() => void processRefund(refund.id)}
                    className="superadmin-dashboard-accent-button mt-3 cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold transition"
                  >
                    Mark refund processed
                  </button>
                )}
              </article>
            ))}
            {!refunds.length && (
              <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
                <span className="superadmin-empty-icon flex h-11 w-11 items-center justify-center rounded-2xl">
                  <RotateCcw size={20} aria-hidden="true" />
                </span>
                <p className="superadmin-heading mt-3 text-sm font-extrabold">No refund requests</p>
                <p className="superadmin-text-muted mt-1 text-xs">
                  Submitted refund requests will appear here for review.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Invoice Details Modal */}
      {selectedBill && (
        <div
          className="superadmin-modal-backdrop fixed inset-0 z-[115] flex items-center justify-center overflow-y-auto p-3 backdrop-blur-md sm:p-6"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeBill();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Invoice ${selectedBill.invoiceNumber}`}
            className="superadmin-modal-shell max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-3xl"
          >
            <div className="superadmin-profile-hero relative isolate overflow-hidden px-5 py-5 sm:px-6">
              <div
                aria-hidden="true"
                className="superadmin-profile-hero-ring absolute -right-10 -top-20 -z-10 h-44 w-44 rounded-full border-[22px]"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="superadmin-profile-code-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                    <FileText size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                      Tax Invoice
                    </p>
                    <h2 className="superadmin-profile-hero-name text-lg font-black">
                      {selectedBill.invoiceNumber}
                    </h2>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="superadmin-hero-secondary-button inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition"
                  >
                    <Printer size={14} aria-hidden="true" /> Print / PDF
                  </button>
                  <button
                    type="button"
                    onClick={closeBill}
                    aria-label="Close invoice"
                    className="superadmin-modal-close cursor-pointer rounded-full p-2 transition"
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {billLoading && (
              <p role="status" className="superadmin-text-muted px-6 pt-4 text-xs font-medium">
                Loading invoice…
              </p>
            )}

            <div id="billing-invoice-print" className="space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-border)] pb-5">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--color-primary-dark)]">
                    Hospital Billing
                  </p>
                  <h3 className="superadmin-heading mt-1 text-xl font-black">
                    {selectedBill.branchName || "Q Techx Hospital"}
                  </h3>
                  <p className="superadmin-text-muted mt-1 text-xs">
                    Tax invoice · {selectedBill.billingType === "IP" ? "Inpatient" : "Outpatient"}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="superadmin-text-muted text-xs">Invoice number</p>
                  <p className="superadmin-heading mt-0.5 font-mono text-sm font-black">
                    {selectedBill.invoiceNumber}
                  </p>
                  <p className="superadmin-text-muted mb-2 mt-0.5 text-xs">
                    {formatDate(selectedBill.createdAt)}
                  </p>
                  <StatusBadge status={selectedBill.status} />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
                  <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Patient</p>
                  <p className="superadmin-heading mt-1 text-sm font-extrabold">{selectedBill.patientName}</p>
                  <p className="superadmin-text-muted mt-0.5 font-mono text-xs">
                    {selectedBill.patientCode || selectedBill.patientId}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
                  <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Visit Details</p>
                  <p className="superadmin-heading mt-1 text-sm font-bold">
                    {selectedBill.doctorName || "Doctor not specified"} · {selectedBill.department || "Department not specified"}
                  </p>
                  <p className="superadmin-text-muted mt-0.5 text-xs">
                    {selectedBill.billingType === "IP"
                      ? `Admission ${selectedBill.admissionNumber || "—"}`
                      : "Outpatient visit"}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)]">
                <table className="w-full min-w-[600px] table-auto border-separate border-spacing-0 text-left text-xs">
                  <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                    <tr>
                      <th className="px-4 py-3">Service</th>
                      <th className="px-3 py-3 text-right">Qty</th>
                      <th className="px-3 py-3 text-right">Rate</th>
                      <th className="px-3 py-3 text-right">Discount</th>
                      <th className="px-3 py-3 text-right">Tax</th>
                      <th className="px-4 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedBill.items.map((item) => (
                      <tr key={item.id} className="superadmin-table-row group/row">
                        <td className="border-b border-[var(--color-border)] px-4 py-3 group-last/row:border-b-0">
                          <p className="superadmin-heading font-bold">{item.serviceName}</p>
                          <p className="superadmin-text-muted mt-0.5 text-[10px] font-semibold uppercase">
                            {item.category}
                          </p>
                        </td>
                        <td className="border-b border-[var(--color-border)] px-3 py-3 text-right tabular-nums group-last/row:border-b-0">
                          {item.quantity}
                        </td>
                        <td className="whitespace-nowrap border-b border-[var(--color-border)] px-3 py-3 text-right tabular-nums group-last/row:border-b-0">
                          {formatCurrency(item.unitPrice)}
                        </td>
                        <td className="whitespace-nowrap border-b border-[var(--color-border)] px-3 py-3 text-right tabular-nums group-last/row:border-b-0">
                          {formatCurrency(item.discountAmount)}
                        </td>
                        <td className="whitespace-nowrap border-b border-[var(--color-border)] px-3 py-3 text-right tabular-nums group-last/row:border-b-0">
                          {formatCurrency(item.taxAmount)}
                        </td>
                        <td className="superadmin-heading whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3 text-right font-extrabold tabular-nums group-last/row:border-b-0">
                          {formatCurrency(item.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-4 md:grid-cols-[1fr_290px]">
                <div>
                  <h4 className="superadmin-heading text-xs font-extrabold uppercase tracking-wider">
                    Payment History
                  </h4>
                  <div className="mt-2.5 space-y-2">
                    {selectedBill.payments.map((payment) => (
                      <div
                        key={payment.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <span className="superadmin-heading font-extrabold tabular-nums">
                            {formatCurrency(payment.amount)}
                          </span>
                          <span className="superadmin-text-muted ml-2 font-semibold">
                            {formatMethod(payment.method)}
                          </span>
                          <p className="superadmin-text-muted mt-0.5 text-[11px]">
                            {formatDate(payment.createdAt)} · {payment.status}
                          </p>
                        </div>
                        {payment.status !== "voided" && payment.status !== "refunded" && (
                          <button
                            type="button"
                            onClick={() => openRefundModal(selectedBill, payment)}
                            className="cursor-pointer rounded-lg border border-[var(--color-primary)]/25 bg-[var(--color-light-teal)] px-2.5 py-1 text-[11px] font-bold text-[var(--color-primary-dark)] transition hover:opacity-85"
                          >
                            Request refund
                          </button>
                        )}
                      </div>
                    ))}
                    {!selectedBill.payments.length && (
                      <p className="superadmin-text-muted rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-xs">
                        No payments recorded yet.
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs">
                  <div className="flex justify-between gap-3">
                    <span className="superadmin-text-muted">Subtotal</span>
                    <span className="superadmin-heading font-semibold tabular-nums">{formatCurrency(selectedBill.subtotal)}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="superadmin-text-muted">Discount</span>
                    <span className="superadmin-heading font-semibold tabular-nums">- {formatCurrency(selectedBill.discountTotal)}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="superadmin-text-muted">Tax</span>
                    <span className="superadmin-heading font-semibold tabular-nums">{formatCurrency(selectedBill.taxTotal)}</span>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-[var(--color-border)] pt-2.5 text-sm font-black">
                    <span className="superadmin-heading">Net Total</span>
                    <span className="superadmin-heading tabular-nums">{formatCurrency(selectedBill.totalAmount)}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="superadmin-text-muted">Paid</span>
                    <span className="font-bold text-emerald-700 tabular-nums">{formatCurrency(selectedBill.amountPaid)}</span>
                  </div>
                  <div className="flex justify-between gap-3 font-extrabold text-rose-700">
                    <span>Balance Due</span>
                    <span className="tabular-nums">{formatCurrency(selectedBill.balanceDue)}</span>
                  </div>
                </div>
              </div>

              {selectedBill.refunds.length > 0 && (
                <div>
                  <h4 className="superadmin-heading text-xs font-extrabold uppercase tracking-wider">
                    Refund History
                  </h4>
                  <div className="mt-2.5 space-y-2">
                    {selectedBill.refunds.map((refund) => (
                      <div
                        key={refund.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs"
                      >
                        <span>
                          <strong className="tabular-nums">{formatCurrency(refund.amount)}</strong>
                          <span className="superadmin-text-muted"> · {refund.reason}</span>
                        </span>
                        <StatusBadge status={refund.status} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--color-border)] bg-[var(--color-background)]/60 p-4 sm:px-6">
              {Number(selectedBill.balanceDue) > 0 && selectedBill.status !== "cancelled" && (
                <button
                  type="button"
                  onClick={() => openPaymentModal(selectedBill)}
                  className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition"
                >
                  <CreditCard size={14} aria-hidden="true" /> Collect Payment
                </button>
              )}
              {selectedBill.billingType === "IP" && !selectedBill.isFinalInvoice && selectedBill.status !== "cancelled" && (
                <button
                  type="button"
                  onClick={() => navigate(`/receptionist/billing/new?billId=${encodeURIComponent(selectedBill.id)}`)}
                  className="superadmin-action-pill inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-4 text-xs font-bold transition"
                >
                  <Plus size={14} aria-hidden="true" /> Add Charges
                </button>
              )}
              {selectedBill.billingType === "IP" && !selectedBill.isFinalInvoice && selectedBill.status !== "cancelled" && (
                <button
                  type="button"
                  onClick={() => void finalizeAdmission(selectedBill)}
                  className="superadmin-shop-icon-btn-blue inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl px-4 text-xs font-bold transition"
                >
                  Finalize Discharge
                </button>
              )}
              {selectedBill.status !== "cancelled" && Number(selectedBill.amountPaid) === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActionError("");
                    setCancelTarget(selectedBill);
                    setCancelReason("");
                  }}
                  className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center rounded-xl border px-4 text-xs font-bold transition"
                >
                  Cancel Bill
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {paymentTarget && (
        <ActionModal
          title={`Collect Payment · ${paymentTarget.invoiceNumber}`}
          subtitle="Record a full or partial payment against this invoice."
          icon={CreditCard}
          onClose={() => setPaymentTarget(null)}
          onSubmit={collectPayment}
          saving={saving}
          error={actionError}
          submitLabel="Save Payment"
        >
          <label className="superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider">
            Amount (₹)
            <input
              required
              type="number"
              min="0.01"
              max={paymentTarget.balanceDue}
              step="0.01"
              value={paymentAmount}
              onChange={(event) => setPaymentAmount(event.target.value)}
              className="superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition"
            />
          </label>
          <label className="superadmin-profile-label mt-4 block text-[11px] font-bold uppercase tracking-wider">
            Payment Method
            <span className="relative mt-1.5 block">
              <CustomSelect
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
                className="superadmin-profile-input min-h-11 w-full cursor-pointer appearance-none rounded-xl border pl-3.5 pr-9 text-sm font-medium outline-none transition"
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
          {paymentMethod !== "cash" && (
            <label className="superadmin-profile-label mt-4 block text-[11px] font-bold uppercase tracking-wider">
              Transaction Reference
              <input
                value={paymentReference}
                onChange={(event) => setPaymentReference(event.target.value)}
                maxLength={191}
                placeholder="UPI ref, card auth code, or bank ID"
                className="superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition"
              />
            </label>
          )}
          <p className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 py-2.5 text-xs font-semibold text-[var(--color-text-secondary)]">
            Outstanding balance: <span className="superadmin-heading font-extrabold tabular-nums">{formatCurrency(paymentTarget.balanceDue)}</span>
          </p>
        </ActionModal>
      )}

      {refundTarget && (
        <ActionModal
          title={`Refund Request · ${refundTarget.invoiceNumber}`}
          subtitle="Submit a refund for administrator approval."
          icon={RotateCcw}
          onClose={() => setRefundTarget(null)}
          onSubmit={requestRefund}
          saving={saving}
          error={actionError}
          submitLabel="Submit for Approval"
        >
          <label className="superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider">
            Payment Transaction
            <span className="relative mt-1.5 block">
              <CustomSelect
                required
                value={refundPaymentId}
                onChange={(event) => {
                  const nextId = event.target.value;
                  setRefundPaymentId(nextId);
                  const nextPayment = eligibleRefundPayments.find((item) => item.id === nextId);
                  if (nextPayment) setRefundAmount(String(nextPayment.amount));
                }}
                className="superadmin-profile-input min-h-11 w-full cursor-pointer appearance-none rounded-xl border pl-3.5 pr-9 text-sm font-medium outline-none transition"
              >
                {eligibleRefundPayments.map((payment) => (
                  <option key={payment.id} value={payment.id}>
                    {formatCurrency(payment.amount)} · {formatMethod(payment.method)} · {formatDate(payment.createdAt)}
                  </option>
                ))}
              </CustomSelect>
              <ChevronDown
                size={15}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
              />
            </span>
          </label>
          <label className="superadmin-profile-label mt-4 block text-[11px] font-bold uppercase tracking-wider">
            Refund Amount (₹)
            <input
              required
              type="number"
              min="0.01"
              max={selectedRefundPayment?.amount || refundTarget.totalAmount}
              step="0.01"
              value={refundAmount}
              onChange={(event) => setRefundAmount(event.target.value)}
              className="superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition"
            />
          </label>
          <label className="superadmin-profile-label mt-4 block text-[11px] font-bold uppercase tracking-wider">
            Reason
            <textarea
              required
              minLength={3}
              maxLength={500}
              rows={3}
              value={refundReason}
              onChange={(event) => setRefundReason(event.target.value)}
              placeholder="Explain why this refund is being requested..."
              className="superadmin-profile-input mt-1.5 min-h-24 w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition"
            />
          </label>
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
            An authorized admin must approve this refund before it can be processed.
          </p>
        </ActionModal>
      )}

      {cancelTarget && (
        <ActionModal
          title={`Cancel Bill · ${cancelTarget.invoiceNumber}`}
          subtitle="Provide a reason for the audit log before cancelling."
          icon={ShieldAlert}
          onClose={() => setCancelTarget(null)}
          onSubmit={cancelBill}
          saving={saving}
          error={actionError}
          submitLabel="Cancel Bill"
          danger
        >
          <label className="superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider">
            Cancellation Reason
            <textarea
              required
              minLength={3}
              maxLength={500}
              rows={3}
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder="Enter reason for cancelling this invoice..."
              className="superadmin-profile-input mt-1.5 min-h-24 w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition"
            />
          </label>
          <p className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-text-secondary)]">
            Bills with collected payments cannot be cancelled. No bill data will be deleted.
          </p>
        </ActionModal>
      )}
    </div>
  );
}

function ActionModal({
  title,
  subtitle,
  icon: Icon,
  onClose,
  onSubmit,
  saving,
  error,
  submitLabel,
  danger = false,
  children,
}) {
  return (
    <div
      className="superadmin-modal-backdrop fixed inset-0 z-[125] flex items-center justify-center overflow-y-auto p-4 backdrop-blur-md"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="superadmin-modal-shell max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl"
      >
        <div className="superadmin-profile-hero relative isolate overflow-hidden px-6 py-5">
          <div
            aria-hidden="true"
            className="superadmin-profile-hero-ring absolute -right-10 -top-20 -z-10 h-44 w-44 rounded-full border-[22px]"
          />
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close dialog"
            className="superadmin-modal-close absolute right-4 top-4 cursor-pointer rounded-full p-2 transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X size={18} aria-hidden="true" />
          </button>
          <div className="flex items-center gap-3 pr-9">
            {Icon && (
              <span className="superadmin-profile-code-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                <Icon size={20} aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Hospital Billing
              </p>
              <h2 className="superadmin-profile-hero-name truncate text-base font-black sm:text-lg">
                {title}
              </h2>
              {subtitle && (
                <p className="superadmin-profile-hero-email text-xs">{subtitle}</p>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={onSubmit} className="p-5 sm:p-6">
          {error && (
            <p
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
            >
              {error}
            </p>
          )}
          {children}
          <div className="mt-5 flex items-center justify-end gap-2 border-t border-[var(--color-border)]/70 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="superadmin-action-pill min-h-10 cursor-pointer rounded-xl border px-4 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                danger
                  ? "bg-rose-600 text-white hover:bg-rose-700"
                  : "superadmin-dashboard-accent-button"
              }`}
            >
              {saving && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}
              {saving ? "Saving…" : submitLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
