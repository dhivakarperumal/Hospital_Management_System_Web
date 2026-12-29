import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowLeft,
  Banknote,
  BedDouble,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CreditCard,
  FileText,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  Stethoscope,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../PrivateRouter/AuthContext";
import api from "../../api";

const PAYMENT_METHODS = [
  ["cash", "Cash"],
  ["upi", "UPI"],
  ["card", "Card"],
  ["bank_transfer", "Bank Transfer"],
  ["insurance", "Insurance"],
];
const PAGE_SIZE = 12;

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 })
    .format(Number(value) || 0);
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function StatusBadge({ status }) {
  const styles = {
    paid: "border-emerald-200 bg-emerald-50 text-emerald-800",
    partial: "border-amber-200 bg-amber-50 text-amber-800",
    unpaid: "border-rose-200 bg-rose-50 text-rose-800",
    cancelled: "border-slate-200 bg-slate-100 text-slate-700",
    pending: "border-amber-200 bg-amber-50 text-amber-800",
    approved: "border-blue-200 bg-blue-50 text-blue-800",
    rejected: "border-rose-200 bg-rose-50 text-rose-800",
    processed: "border-emerald-200 bg-emerald-50 text-emerald-800",
  };
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${styles[status] || styles.unpaid}`}>
      {status || "unpaid"}
    </span>
  );
}

function MetricCard({ label, value, note, icon: Icon, tone }) {
  const tones = {
    teal: "superadmin-stat-card-purple superadmin-metric-forest",
    amber: "superadmin-stat-card-amber superadmin-metric-blue",
    green: "superadmin-stat-card-emerald superadmin-metric-gold",
    blue: "superadmin-stat-card-blue superadmin-metric-purple",
  };
  return (
    <article className={`rounded-2xl border p-4 sm:p-5 ${tones[tone] || tones.teal}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] opacity-75">{label}</p>
          <p className="mt-2 truncate text-2xl font-black tabular-nums">{value}</p>
          <p className="mt-1 text-[10px] font-semibold opacity-70">{note}</p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-current/10 bg-white/50">
          <Icon size={18} aria-hidden="true" />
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
          if (!Array.isArray(data?.data?.bills) || !data?.data?.pagination) throw new TypeError("Bill list response is invalid.");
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
          if (!controller.signal.aborted) setError(requestError.response?.data?.message || "Could not load billing totals.");
        }),
      api.get("/billing/reports", { params: { from, to, groupBy: reportGroup }, signal: controller.signal })
        .then(({ data }) => {
          if (!Array.isArray(data?.data?.rows)) throw new TypeError("Billing report response is invalid.");
          setReportRows(data.data.rows);
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) setError(requestError.response?.data?.message || "Could not load billing reports.");
        }),
      api.get("/billing/refunds", { params: { page: 1, pageSize: 8 }, signal: controller.signal })
        .then(({ data }) => {
          if (!Array.isArray(data?.data?.refunds)) throw new TypeError("Refund list response is invalid.");
          setRefunds(data.data.refunds);
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) setError(requestError.response?.data?.message || "Could not load refund requests.");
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
        if (!controller.signal.aborted) toast.error(requestError.response?.data?.message || "Could not load the invoice.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setBillLoading(false);
      });
    return () => controller.abort();
  }, [searchParams]);

  const visiblePages = useMemo(() => Math.max(1, Number(pagination.totalPages) || 1), [pagination.totalPages]);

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

  const closeBill = () => {
    setSelectedBill(null);
    navigate("/receptionist/billing", { replace: true });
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
      setRefundTarget(null);
      setRefundReason("");
      setRefundAmount("");
      setRefundPaymentId("");
      toast.success("Refund request submitted for approval.");
      refresh();
      await openBill(refundTarget.id);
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
        row.label,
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
    <main className="mx-auto max-w-7xl space-y-5 pb-8">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #billing-invoice-print, #billing-invoice-print * { visibility: visible !important; }
          #billing-invoice-print { position: absolute !important; inset: 0 !important; width: 100% !important; margin: 0 !important; padding: 24px !important; border: 0 !important; box-shadow: none !important; background: #fff !important; color: #111827 !important; }
        }
      `}</style>
      <header className="superadmin-dashboard-hero flex flex-wrap items-center justify-between gap-5 rounded-3xl border px-6 py-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">Hospital finance</p>
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">Billing &amp; Payments</h1>
          <p className="mt-2 text-sm text-white/75">Manage OP and IP invoices, collect payments, and track refunds.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={refresh} disabled={loading} className="superadmin-hero-secondary-button inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold disabled:opacity-60">
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} aria-hidden="true" /> Refresh
          </button>
          <button type="button" onClick={() => navigate("/receptionist/billing/new")} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-slate-900">
            <Plus size={15} aria-hidden="true" /> New bill
          </button>
        </div>
      </header>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">{error}</p>}

      {dashboard && (
        <section aria-label="Billing summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Total revenue" value={formatCurrency(dashboard.totalRevenue)} note="Active invoices" icon={Banknote} tone="teal" />
          <MetricCard label="Today's collection" value={formatCurrency(dashboard.todayCollection)} note="Net payments received today" icon={CreditCard} tone="green" />
          <MetricCard label="Pending amount" value={formatCurrency(dashboard.pendingAmount)} note="Outstanding balance" icon={ShieldAlert} tone="amber" />
          <MetricCard label="Paid bills" value={Number(dashboard.paidBills || 0).toLocaleString("en-IN")} note="Invoices fully settled" icon={CheckCircle2} tone="blue" />
          <MetricCard label="Unpaid bills" value={Number(dashboard.unpaidBills || 0).toLocaleString("en-IN")} note="Awaiting collection" icon={ShieldAlert} tone="amber" />
          <MetricCard label="OP revenue" value={formatCurrency(dashboard.opRevenue)} note="Outpatient invoices" icon={Stethoscope} tone="blue" />
          <MetricCard label="IP revenue" value={formatCurrency(dashboard.ipRevenue)} note="Inpatient invoices" icon={BedDouble} tone="teal" />
        </section>
      )}

      <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] p-5">
          <div>
            <h2 className="superadmin-heading text-sm font-black">Invoices</h2>
            <p className="superadmin-text-muted mt-1 text-xs">{pagination.total} bill{pagination.total === 1 ? "" : "s"} · Patient and invoice search</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative block w-full sm:w-64">
              <Search size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} placeholder="Invoice, patient, admission" aria-label="Search invoices" className="superadmin-profile-input w-full rounded-xl border py-2.5 pl-9 pr-3 text-xs" />
            </label>
            <select value={billingType} onChange={(event) => { setPage(1); setBillingType(event.target.value); }} aria-label="Filter billing type" className="superadmin-profile-input rounded-xl border px-3 py-2.5 text-xs">
              <option value="">All billing types</option><option value="OP">Outpatient (OP)</option><option value="IP">Inpatient (IP)</option>
            </select>
            <select value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }} aria-label="Filter invoice status" className="superadmin-profile-input rounded-xl border px-3 py-2.5 text-xs">
              <option value="">All statuses</option><option value="unpaid">Unpaid</option><option value="partial">Partially paid</option><option value="paid">Paid</option><option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
        <div className="grid gap-3 border-b border-[var(--color-border)] p-5 sm:grid-cols-2">
          <label className="superadmin-profile-label text-[10px] font-bold">From date<input type="date" value={from} onChange={(event) => { setPage(1); setFrom(event.target.value); }} className="superadmin-profile-input mt-1.5 w-full rounded-xl border px-3 py-2.5 text-xs" /></label>
          <label className="superadmin-profile-label text-[10px] font-bold">To date<input type="date" value={to} onChange={(event) => { setPage(1); setTo(event.target.value); }} className="superadmin-profile-input mt-1.5 w-full rounded-xl border px-3 py-2.5 text-xs" /></label>
        </div>
        {loading ? (
          <div role="status" aria-label="Loading bills" className="space-y-3 p-5">
            {[1, 2, 3].map((item) => <div key={item} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />)}
          </div>
        ) : bills.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-xs">
              <thead className="superadmin-text-subtle bg-[var(--color-background)] text-[10px] font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3">Invoice / Date</th><th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Type / Admission</th><th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Paid / Balance</th><th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {bills.map((bill) => (
                  <tr key={bill.id} className="superadmin-table-row">
                    <td className="px-5 py-3"><button type="button" onClick={() => void openBill(bill.id)} className="superadmin-dashboard-link font-bold">{bill.invoiceNumber}</button><p className="superadmin-text-muted mt-1 text-[10px]">{formatDate(bill.createdAt)}</p></td>
                    <td className="px-4 py-3"><p className="superadmin-heading font-bold">{bill.patientName}</p><p className="superadmin-text-muted mt-1 text-[10px]">{bill.patientCode || bill.patientId}</p></td>
                    <td className="px-4 py-3"><span className="font-bold">{bill.billingType}</span><p className="superadmin-text-muted mt-1 text-[10px]">{bill.admissionNumber || bill.department || "—"}</p></td>
                    <td className="superadmin-heading px-4 py-3 font-extrabold">{formatCurrency(bill.totalAmount)}</td>
                    <td className="px-4 py-3"><p className="superadmin-heading font-bold">{formatCurrency(bill.amountPaid)}</p><p className="superadmin-text-muted mt-1 text-[10px]">Due {formatCurrency(bill.balanceDue)}</p></td>
                    <td className="px-4 py-3"><StatusBadge status={bill.status} />{bill.billingType === "IP" && <p className="superadmin-text-muted mt-1 text-[9px]">{bill.isFinalInvoice ? "Final invoice" : "Ongoing admission"}</p>}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button type="button" onClick={() => void openBill(bill.id)} aria-label={`View invoice ${bill.invoiceNumber}`} title="View invoice" className="superadmin-action-pill rounded-lg border p-2"><FileText size={14} aria-hidden="true" /></button>
                        {Number(bill.balanceDue) > 0 && bill.status !== "cancelled" && (
                          <button type="button" onClick={() => { setActionError(""); setPaymentTarget(bill); setPaymentAmount(String(bill.balanceDue)); }} aria-label={`Collect payment for ${bill.invoiceNumber}`} title="Collect payment" className="superadmin-shop-icon-btn-emerald rounded-lg p-2"><CreditCard size={14} aria-hidden="true" /></button>
                        )}
                        {bill.billingType === "IP" && !bill.isFinalInvoice && bill.status !== "cancelled" && (
                          <button type="button" onClick={() => navigate(`/receptionist/billing/new?billId=${encodeURIComponent(bill.id)}`)} aria-label={`Add charges to ${bill.invoiceNumber}`} title="Add inpatient charges" className="superadmin-shop-icon-btn-blue rounded-lg p-2"><Plus size={14} aria-hidden="true" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <ClipboardList className="superadmin-icon-muted mx-auto mb-2 h-7 w-7 opacity-60" aria-hidden="true" />
            <p className="superadmin-heading text-sm font-bold">No bills found</p>
            <p className="superadmin-text-muted mt-1 text-xs">Create a bill or adjust your search filters.</p>
          </div>
        )}
        <footer className="superadmin-table-toolbar flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="superadmin-text-muted text-xs">Page {page} of {visiblePages} · {pagination.total} invoice(s)</p>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Previous invoice page" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="superadmin-action-pill rounded-lg border p-2 disabled:opacity-40"><ChevronLeft size={16} /></button>
            <button type="button" aria-label="Next invoice page" disabled={page >= visiblePages || loading} onClick={() => setPage((current) => Math.min(visiblePages, current + 1))} className="superadmin-action-pill rounded-lg border p-2 disabled:opacity-40"><ChevronRight size={16} /></button>
          </div>
        </footer>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] p-5">
            <div><h2 className="superadmin-heading text-sm font-black">Billing reports</h2><p className="superadmin-text-muted mt-1 text-xs">Filter above by date, then choose a report grouping.</p></div>
            <div className="flex gap-2">
              <select value={reportGroup} onChange={(event) => setReportGroup(event.target.value)} aria-label="Report grouping" className="superadmin-profile-input rounded-xl border px-3 py-2 text-xs">
                <option value="date">By date</option><option value="doctor">By doctor</option><option value="branch">By branch</option><option value="payment_method">By payment method</option>
              </select>
              <button type="button" onClick={downloadReport} aria-label="Download report CSV" title="Download CSV" className="superadmin-action-pill rounded-xl border p-2"><ArrowDownToLine size={15} aria-hidden="true" /></button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="superadmin-text-subtle bg-[var(--color-background)] text-[10px] font-bold uppercase tracking-wider"><tr><th className="px-5 py-3">Group</th><th className="px-4 py-3">Bills</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Collected</th><th className="px-4 py-3">Outstanding</th></tr></thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {reportRows.map((row, index) => <tr key={`${row.label}-${index}`} className="superadmin-table-row"><td className="superadmin-heading px-5 py-3 font-semibold">{formatReportLabel(row.label, reportGroup)}</td><td className="px-4 py-3">{row.bills || row.transactions || 0}</td><td className="px-4 py-3 font-bold">{formatCurrency(row.amount)}</td><td className="px-4 py-3">{formatCurrency(row.collected)}</td><td className="px-4 py-3">{formatCurrency(row.outstanding)}</td></tr>)}
                {!reportRows.length && <tr><td colSpan="5" className="superadmin-text-muted px-5 py-8 text-center">No report data for this date range.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] p-5">
            <div><h2 className="superadmin-heading text-sm font-black">Refund requests</h2><p className="superadmin-text-muted mt-1 text-xs">Refunds require review and processing.</p></div>
            <span className="superadmin-metric-forest rounded-xl p-2"><ArrowLeft size={15} className="rotate-180" aria-hidden="true" /></span>
          </div>
          <div className="divide-y divide-[var(--color-border)]">
            {refunds.map((refund) => (
              <article key={refund.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="superadmin-heading truncate text-xs font-bold">{refund.invoiceNumber} · {refund.patientName}</p><p className="superadmin-text-muted mt-1 text-[10px]">{formatCurrency(refund.amount)} · {formatDate(refund.createdAt)}</p><p className="superadmin-text-muted mt-1 line-clamp-2 text-[10px]">{refund.reason}</p></div>
                  <StatusBadge status={refund.status} />
                </div>
                {refund.status === "pending" && ["admin", "superadmin"].includes(normalizedRole) && (
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => void reviewRefund(refund.id, "approved")} className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-800">Approve</button>
                    <button type="button" onClick={() => void reviewRefund(refund.id, "rejected")} className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[10px] font-bold text-rose-800">Reject</button>
                  </div>
                )}
                {refund.status === "approved" && ["admin", "cashier", "superadmin"].includes(normalizedRole) && (
                  <button type="button" onClick={() => void processRefund(refund.id)} className="mt-3 rounded-lg border px-3 py-1.5 text-[10px] font-bold">Mark refund processed</button>
                )}
              </article>
            ))}
            {!refunds.length && <p className="superadmin-text-muted px-5 py-8 text-center text-xs">No refund requests.</p>}
          </div>
        </section>
      </div>

      {selectedBill && (
        <div className="superadmin-modal-backdrop fixed inset-0 z-[115] flex items-center justify-center overflow-y-auto p-3 backdrop-blur-sm sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeBill(); }}>
          <section role="dialog" aria-modal="true" aria-label={`Invoice ${selectedBill.invoiceNumber}`} className="superadmin-modal-shell max-h-[95vh] w-full max-w-4xl overflow-y-auto rounded-3xl border">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] p-4 sm:px-6">
              <div><p className="superadmin-text-muted text-[10px] font-bold uppercase tracking-wider">Invoice</p><h2 className="superadmin-heading mt-1 text-lg font-black">{selectedBill.invoiceNumber}</h2></div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="superadmin-action-pill inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold"><Printer size={14} aria-hidden="true" /> Print / PDF</button>
                <button type="button" onClick={closeBill} aria-label="Close invoice" className="superadmin-action-pill rounded-xl border p-2"><X size={16} aria-hidden="true" /></button>
              </div>
            </div>
            {billLoading && <p role="status" className="superadmin-text-muted p-5 text-xs">Loading invoice…</p>}
            <div id="billing-invoice-print" className="space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
                <div><p className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--color-primary-dark)]">Hospital Billing</p><h3 className="superadmin-heading mt-1 text-xl font-black">{selectedBill.branchName || "Hospital"}</h3><p className="superadmin-text-muted mt-1 text-xs">Tax invoice · {selectedBill.billingType === "IP" ? "Inpatient" : "Outpatient"}</p></div>
                <div className="text-right"><p className="superadmin-text-muted text-xs">Invoice number</p><p className="superadmin-heading mt-1 font-extrabold">{selectedBill.invoiceNumber}</p><p className="superadmin-text-muted mt-1 text-xs">{formatDate(selectedBill.createdAt)}</p><StatusBadge status={selectedBill.status} /></div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border p-4"><p className="superadmin-text-subtle text-[10px] font-bold uppercase">Patient</p><p className="superadmin-heading mt-1 text-sm font-bold">{selectedBill.patientName}</p><p className="superadmin-text-muted mt-1 text-xs">{selectedBill.patientCode || selectedBill.patientId}</p></div>
                <div className="rounded-xl border p-4"><p className="superadmin-text-subtle text-[10px] font-bold uppercase">Visit details</p><p className="superadmin-heading mt-1 text-xs font-bold">{selectedBill.doctorName || "Doctor not specified"} · {selectedBill.department || "Department not specified"}</p><p className="superadmin-text-muted mt-1 text-xs">{selectedBill.billingType === "IP" ? `Admission ${selectedBill.admissionNumber || "—"}` : "Outpatient visit"}</p></div>
              </div>
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="superadmin-text-subtle bg-[var(--color-background)] text-[10px] font-bold uppercase"><tr><th className="px-4 py-3">Service</th><th className="px-3 py-3">Qty</th><th className="px-3 py-3">Rate</th><th className="px-3 py-3">Discount</th><th className="px-3 py-3">Tax</th><th className="px-4 py-3 text-right">Total</th></tr></thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {selectedBill.items.map((item) => <tr key={item.id}><td className="px-4 py-3"><p className="superadmin-heading font-bold">{item.serviceName}</p><p className="superadmin-text-muted mt-1 text-[9px] uppercase">{item.category}</p></td><td className="px-3 py-3">{item.quantity}</td><td className="px-3 py-3">{formatCurrency(item.unitPrice)}</td><td className="px-3 py-3">{formatCurrency(item.discountAmount)}</td><td className="px-3 py-3">{formatCurrency(item.taxAmount)}</td><td className="superadmin-heading px-4 py-3 text-right font-bold">{formatCurrency(item.total)}</td></tr>)}
                  </tbody>
                </table>
              </div>
              <div className="grid gap-4 sm:grid-cols-[1fr_280px]">
                <div><h4 className="superadmin-heading text-xs font-black">Payment history</h4><div className="mt-2 space-y-2">                {selectedBill.payments.map((payment) => <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"><span className="superadmin-heading font-bold">{formatCurrency(payment.amount)} · {payment.method}</span><span className="superadmin-text-muted">{formatDate(payment.createdAt)} · {payment.status}</span>{payment.status !== "voided" && <button type="button" onClick={() => { setActionError(""); setRefundTarget(selectedBill); setRefundPaymentId(payment.id); setRefundAmount(String(payment.amount)); }} className="text-[10px] font-bold text-[var(--color-primary-dark)]">Request refund</button>}</div>)}{!selectedBill.payments.length && <p className="superadmin-text-muted rounded-xl border p-3 text-xs">No payments recorded.</p>}</div></div>
                <div className="space-y-2 rounded-xl border bg-[var(--color-background)] p-4 text-xs">
                  <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(selectedBill.subtotal)}</span></div>
                  <div className="flex justify-between"><span>Discount</span><span>- {formatCurrency(selectedBill.discountTotal)}</span></div>
                  <div className="flex justify-between"><span>Tax</span><span>{formatCurrency(selectedBill.taxTotal)}</span></div>
                  <div className="flex justify-between border-t pt-2 font-black"><span>Net total</span><span>{formatCurrency(selectedBill.totalAmount)}</span></div>
                  <div className="flex justify-between"><span>Paid</span><span>{formatCurrency(selectedBill.amountPaid)}</span></div>
                  <div className="flex justify-between font-extrabold text-rose-700"><span>Balance</span><span>{formatCurrency(selectedBill.balanceDue)}</span></div>
                </div>
              </div>
              {selectedBill.refunds.length > 0 && <div><h4 className="superadmin-heading text-xs font-black">Refund history</h4><div className="mt-2 space-y-2">{selectedBill.refunds.map((refund) => <div key={refund.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs"><span>{formatCurrency(refund.amount)} · {refund.reason}</span><StatusBadge status={refund.status} /></div>)}</div></div>}
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--color-border)] p-4 sm:px-6">
              {selectedBill.billingType === "IP" && !selectedBill.isFinalInvoice && selectedBill.status !== "cancelled" && <button type="button" onClick={() => navigate(`/receptionist/billing/new?billId=${encodeURIComponent(selectedBill.id)}`)} className="superadmin-action-pill rounded-xl border px-4 py-2.5 text-xs font-bold">Add charges</button>}
              {selectedBill.billingType === "IP" && !selectedBill.isFinalInvoice && selectedBill.status !== "cancelled" && <button type="button" onClick={() => void finalizeAdmission(selectedBill)} className="superadmin-shop-icon-btn-blue inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold">Finalize discharge</button>}
              {selectedBill.status !== "cancelled" && Number(selectedBill.amountPaid) === 0 && <button type="button" onClick={() => { setActionError(""); setCancelTarget(selectedBill); setCancelReason(""); }} className="rounded-xl border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-700">Cancel bill</button>}
            </div>
          </section>
        </div>
      )}

      {paymentTarget && (
        <ActionModal title={`Collect payment · ${paymentTarget.invoiceNumber}`} onClose={() => setPaymentTarget(null)} onSubmit={collectPayment} saving={saving} error={actionError} submitLabel="Save payment">
          <label className="superadmin-profile-label block text-xs font-bold">Amount (₹)<input required type="number" min="0.01" max={paymentTarget.balanceDue} step="0.01" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} className="superadmin-profile-input mt-1.5 w-full rounded-xl border px-3 py-2.5 text-xs" /></label>
          <label className="superadmin-profile-label mt-3 block text-xs font-bold">Payment method<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className="superadmin-profile-input mt-1.5 w-full rounded-xl border px-3 py-2.5 text-xs">{PAYMENT_METHODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          {paymentMethod !== "cash" && <label className="superadmin-profile-label mt-3 block text-xs font-bold">Transaction reference<input value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} maxLength={191} className="superadmin-profile-input mt-1.5 w-full rounded-xl border px-3 py-2.5 text-xs" /></label>}
          <p className="superadmin-text-muted mt-3 text-xs">Outstanding balance: {formatCurrency(paymentTarget.balanceDue)}</p>
        </ActionModal>
      )}

      {refundTarget && (
        <ActionModal title={`Refund request · ${refundTarget.invoiceNumber}`} onClose={() => setRefundTarget(null)} onSubmit={requestRefund} saving={saving} error={actionError} submitLabel="Submit for approval">
          <label className="superadmin-profile-label block text-xs font-bold">Payment transaction<select required value={refundPaymentId} onChange={(event) => setRefundPaymentId(event.target.value)} className="superadmin-profile-input mt-1.5 w-full rounded-xl border px-3 py-2.5 text-xs">{refundTarget.payments.filter((payment) => payment.status !== "voided" && payment.status !== "refunded").map((payment) => <option key={payment.id} value={payment.id}>{formatCurrency(payment.amount)} · {payment.method} · {formatDate(payment.createdAt)}</option>)}</select></label>
          <label className="superadmin-profile-label mt-3 block text-xs font-bold">Refund amount (₹)<input required type="number" min="0.01" max={refundTarget.totalAmount} step="0.01" value={refundAmount} onChange={(event) => setRefundAmount(event.target.value)} className="superadmin-profile-input mt-1.5 w-full rounded-xl border px-3 py-2.5 text-xs" /></label>
          <label className="superadmin-profile-label mt-3 block text-xs font-bold">Reason<textarea required minLength={3} maxLength={500} rows={3} value={refundReason} onChange={(event) => setRefundReason(event.target.value)} className="superadmin-profile-input mt-1.5 w-full rounded-xl border px-3 py-2.5 text-xs" /></label>
          <p className="superadmin-text-muted mt-3 text-xs">An authorized admin must approve this refund before it can be processed.</p>
        </ActionModal>
      )}

      {cancelTarget && (
        <ActionModal title={`Cancel bill · ${cancelTarget.invoiceNumber}`} onClose={() => setCancelTarget(null)} onSubmit={cancelBill} saving={saving} error={actionError} submitLabel="Cancel bill">
          <label className="superadmin-profile-label block text-xs font-bold">Cancellation reason<textarea required minLength={3} maxLength={500} rows={3} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} className="superadmin-profile-input mt-1.5 w-full rounded-xl border px-3 py-2.5 text-xs" /></label>
          <p className="superadmin-text-muted mt-3 text-xs">Bills with collected payments cannot be cancelled. No bill data will be deleted.</p>
        </ActionModal>
      )}
    </main>
  );
}

function formatReportLabel(value, reportGroup) {
  if (reportGroup === "date" && value) return formatDate(value);
  return String(value || "—");
}

function ActionModal({ title, onClose, onSubmit, saving, error, submitLabel, children }) {
  return (
    <div className="superadmin-modal-backdrop fixed inset-0 z-[125] flex items-center justify-center overflow-y-auto p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={title} className="superadmin-modal-shell w-full max-w-lg rounded-3xl border p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3"><h2 className="superadmin-heading text-base font-black">{title}</h2><button type="button" onClick={onClose} aria-label="Close dialog" className="superadmin-action-pill rounded-lg border p-2"><X size={15} /></button></div>
        {error && <p role="alert" className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}
        <form onSubmit={onSubmit}>
          {children}
          <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onClose} disabled={saving} className="superadmin-action-pill rounded-xl border px-4 py-2.5 text-xs font-bold">Back</button><button type="submit" disabled={saving} className="superadmin-profile-primary-btn rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-60">{saving ? "Saving…" : submitLabel}</button></div>
        </form>
      </section>
    </div>
  );
}