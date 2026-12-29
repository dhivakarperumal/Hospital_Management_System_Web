import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  CreditCard,
  FileText,
  IndianRupee,
  Printer,
  QrCode,
  ReceiptText,
  Search,
  Settings,
  WalletCards,
  X,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { printPharmacyReceipt } from "../Utils/printPharmacyReceipt";
import FormModal from "../FormModal";
import {
  CustomFilterSelect,
  GlassMetric,
  PageSizePicker,
} from "../Medicine/CatalogueUI";

const PAYMENT_METHODS = [
  ["cash", "Cash"],
  ["upi", "UPI"],
  ["card", "Card"],
  ["other", "Other"],
];

function money(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(value) || 0);
}

function TextField({ label, value, onChange, placeholder, type = "text", required = false }) {
  return (
    <label className="block text-xs font-semibold text-[#082B59]">
      {label}
      {required && <span className="ml-1 text-[#00877F]">*</span>}
      <input
        className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-[#00877F]/50 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        type={type}
        value={value}
      />
    </label>
  );
}

function PaymentMethodField({ value, onChange, required }) {
  return (
    <label className="block text-xs font-semibold text-[#082B59]">
      Payment method
      {required && <span className="ml-1 text-[#00877F]">*</span>}
      <span className="relative mt-1.5 block">
        <select
          className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200/90 bg-white/95 pl-3.5 pr-9 text-sm font-normal text-slate-800 outline-none transition hover:border-[#00877F]/50 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
          onChange={onChange}
          required={required}
          value={value}
        >
          <option value="">Select payment method</option>
          {PAYMENT_METHODS.map(([method, label]) => (
            <option key={method} value={method}>
              {label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#082B59]/70"
          strokeWidth={2}
        />
      </span>
    </label>
  );
}

function StatusPill({ value, variant = "order" }) {
  const normalized = String(value || "").toLowerCase();
  const className =
    normalized === "confirmed" || normalized === "paid"
      ? "bg-[#e0f7ee] text-[#0f7a4f]"
      : normalized === "partial" || normalized === "draft"
        ? "bg-[#e3f5fc] text-[#087EBD]"
        : variant === "payment"
          ? "bg-[#eaf1fa] text-[#082B59]"
          : "bg-slate-100 text-slate-600";
  const dotClass =
    normalized === "confirmed" || normalized === "paid"
      ? "bg-[#00A99D]"
      : normalized === "partial" || normalized === "draft"
        ? "bg-[#087EBD]"
        : "bg-[#082B59]";

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
      {normalized || "—"}
    </span>
  );
}

function MedicineItems({ items }) {
  if (!items?.length) {
    return (
      <p className="rounded-2xl border border-dashed border-[#082B59]/20 bg-[#f2f6fb]/60 px-4 py-8 text-center text-sm text-slate-500">
        No medicine items are available.
      </p>
    );
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] border-separate border-spacing-0 text-left">
          <thead className="bg-[#082B59]">
            <tr>
              {["Medicine", "Dosage / Frequency", "Quantity (units)", "Price / Unit", "Line Total"].map((heading) => (
                <th
                  className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.07em] text-white first:rounded-tl-2xl last:rounded-tr-2xl sm:px-5"
                  key={heading}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr className="group transition hover:bg-[#f2f6fb]" key={item.id || `${item.medicineId}-${index}`}>
                <td className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-[#082B59] group-last:border-b-0 sm:px-5">
                  {item.medicineName || item.name}
                  <span className="mt-0.5 block text-[11px] font-normal text-slate-500">{item.genericName || "—"}</span>
                </td>
                <td className="border-b border-slate-100 px-4 py-3 text-xs text-slate-700 group-last:border-b-0 sm:px-5">
                  {item.dosage}
                  <span className="mt-0.5 block text-[11px] capitalize text-[#00877F]">
                    {(item.frequency || []).join(", ") || "—"}
                  </span>
                </td>
                <td className="border-b border-slate-100 px-4 py-3 text-xs font-medium text-slate-700 group-last:border-b-0 sm:px-5">
                  {Number(item.quantity || 0).toLocaleString()}
                </td>
                <td className="border-b border-slate-100 px-4 py-3 text-xs text-slate-700 group-last:border-b-0 sm:px-5">
                  {money(item.unitPrice ?? item.pricePerTablet)}
                </td>
                <td className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-[#082B59] group-last:border-b-0 sm:px-5">
                  {money(item.lineTotal ?? Number(item.quantity || 0) * Number(item.pricePerTablet || 0))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function PharmacistBilling() {
  const location = useLocation();
  const navigate = useNavigate();
  const incomingPrescription = location.state?.prescription || null;
  const [prescription, setPrescription] = useState(incomingPrescription);
  const [orders, setOrders] = useState([]);
  const [receiptSettings, setReceiptSettings] = useState(null);
  const [currentOrder, setCurrentOrder] = useState(null);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [initialPayment, setInitialPayment] = useState("0");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [transactionReference, setTransactionReference] = useState("");
  const [query, setQuery] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadBilling() {
      setIsLoading(true);
      setError("");
      try {
        const [ordersResult, receiptResult] = await Promise.allSettled([
          api.get("/pharmacy-orders"),
          api.get("/pharmacist/receipt-settings"),
        ]);
        if (cancelled) return;
        if (ordersResult.status === "fulfilled") {
          setOrders(ordersResult.value.data.orders || []);
        } else {
          throw ordersResult.reason;
        }
        if (receiptResult.status === "fulfilled") {
          setReceiptSettings(receiptResult.value.data || null);
        }

        const sourcePrescription = incomingPrescription;
        if (sourcePrescription?.id) {
          const response = await api.get(`/pharmacy-orders/prescription/${encodeURIComponent(sourcePrescription.id)}`);
          if (cancelled) return;
          setPrescription(sourcePrescription);
          setCurrentOrder(response.data.order);
          if (response.data.order) {
            setIsOrderModalOpen(true);
            setCustomerName(response.data.order.customerName);
            setCustomerPhone(response.data.order.customerPhone || "");
          } else {
            setIsOrderModalOpen(false);
            setCustomerName(sourcePrescription.patientName || "");
            setCustomerPhone(sourcePrescription.patientMobile || "");
          }
        }
      } catch (requestError) {
        if (!cancelled) setError(requestError.response?.data?.message || "Could not load pharmacy billing.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    loadBilling();
    return () => {
      cancelled = true;
    };
  }, [incomingPrescription]);

  const totalBilled = useMemo(
    () => orders.filter((order) => order.orderStatus !== "cancelled").reduce((sum, order) => sum + Number(order.totalAmount || 0), 0),
    [orders],
  );
  const amountCollected = useMemo(() => orders.reduce((sum, order) => sum + Number(order.amountPaid || 0), 0), [orders]);
  const outstanding = useMemo(() => orders.reduce((sum, order) => sum + Number(order.balanceDue || 0), 0), [orders]);
  const draftCount = orders.filter((order) => order.orderStatus === "draft").length;

  const filteredOrders = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesQuery = !normalizedQuery || [
        order.invoiceNumber,
        order.customerName,
        order.prescriptionId,
      ].some((value) => String(value || "").toLowerCase().includes(normalizedQuery));
      const matchesOrderStatus = orderStatusFilter === "all" || order.orderStatus === orderStatusFilter;
      const matchesPaymentStatus = paymentStatusFilter === "all" || order.paymentStatus === paymentStatusFilter;
      return matchesQuery && matchesOrderStatus && matchesPaymentStatus;
    });
  }, [orderStatusFilter, orders, paymentStatusFilter, query]);

  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageOrders = filteredOrders.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredOrders.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredOrders.length);

  const handlePrintReceipt = (order) => {
    const opened = printPharmacyReceipt(order, receiptSettings);
    if (!opened) {
      toast.error("Please allow pop-ups in your browser to print the receipt.");
    }
  };

  const setOrder = (order) => {
    setCurrentOrder(order);
    setIsOrderModalOpen(true);
    setPrescription(null);
    setInitialPayment("0");
    setPaymentAmount("");
    setPaymentMethod("");
    setTransactionReference("");
    setError("");
    setNotice("");
  };

  const closeOrderModal = () => {
    if (isSubmitting) return;
    if (prescription?.id && currentOrder?.prescriptionId === prescription.id) {
      setPrescription(null);
    }
    setIsOrderModalOpen(false);
    setCurrentOrder(null);
    setError("");
  };

  const createDraft = async (event) => {
    event.preventDefault();
    if (!prescription?.id) return;
    setIsSubmitting(true);
    setError("");
    setNotice("");
    try {
      const { data } = await api.post("/pharmacy-orders", {
        prescriptionId: prescription.id,
        customerName,
        customerPhone,
      });
      setCurrentOrder(data.order);
      setIsOrderModalOpen(true);
      setPrescription(null);
      setOrders((current) => [data.order, ...current.filter((order) => order.id !== data.order.id)]);
      setNotice(data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not create the billing draft.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmBill = async (event) => {
    event.preventDefault();
    if (!currentOrder) return;
    setIsSubmitting(true);
    setError("");
    setNotice("");
    try {
      const { data } = await api.post(`/pharmacy-orders/${encodeURIComponent(currentOrder.id)}/confirm`, {
        amount: Number(initialPayment),
        paymentMethod: paymentMethod || null,
        transactionReference,
      });
      setOrder(data.order);
      setOrders((current) => current.map((order) => (order.id === data.order.id ? data.order : order)));
      setNotice(data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not confirm this bill.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const recordPayment = async (event) => {
    event.preventDefault();
    if (!currentOrder) return;
    setIsSubmitting(true);
    setError("");
    setNotice("");
    try {
      const { data } = await api.post(`/pharmacy-orders/${encodeURIComponent(currentOrder.id)}/payments`, {
        amount: Number(paymentAmount),
        paymentMethod,
        transactionReference,
      });
      setOrder(data.order);
      setOrders((current) => current.map((order) => (order.id === data.order.id ? data.order : order)));
      setPaymentAmount("");
      setPaymentMethod("");
      setTransactionReference("");
      setNotice(data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not record payment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const sourceItems = prescription?.medicines || [];
  const isDraftModalOpen = Boolean(!isLoading && prescription && !isOrderModalOpen);
  const isAnyModalOpen = isOrderModalOpen || isDraftModalOpen;

  const closeDraftModal = () => {
    if (isSubmitting) return;
    setPrescription(null);
    setError("");
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={ReceiptText}
          label="Total Billed"
          tone="blue"
          trend="Non-cancelled bills"
          value={money(totalBilled)}
        />
        <GlassMetric
          icon={IndianRupee}
          label="Amount Collected"
          tone="teal"
          trend="+ recorded payments"
          value={money(amountCollected)}
        />
        <GlassMetric
          direction={outstanding > 0 ? "down" : "up"}
          icon={WalletCards}
          label="Outstanding Balance"
          tone="cyan"
          trend="Remaining across bills"
          value={money(outstanding)}
        />
        <GlassMetric
          direction={draftCount > 0 ? "down" : "up"}
          icon={FileText}
          label="Draft Bills"
          tone="navyTeal"
          trend="Pending confirmation"
          value={draftCount}
        />
      </section>

      {error && !isAnyModalOpen && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">
          {error}
        </p>
      )}
      {notice && !isAnyModalOpen && (
        <div
          className="flex items-center justify-between gap-3 rounded-xl border border-[#00877F]/25 bg-[#e5f6f3] px-4 py-3 text-xs font-medium text-[#006660]"
          role="status"
        >
          <span>{notice}</span>
          <button aria-label="Dismiss message" className="cursor-pointer" onClick={() => setNotice("")} type="button">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {isLoading && (
        <section
          className="rounded-[20px] border border-white/90 bg-white/95 px-5 py-14 text-center text-sm text-slate-500 ring-1 ring-[#00877F]/15 backdrop-blur-md"
          style={{
            boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12)",
          }}
        >
          Loading billing records…
        </section>
      )}

      <section
        className="relative z-20 rounded-[20px] border border-white/90 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-5"
        style={{
          background: "linear-gradient(135deg, rgba(232,241,252,0.48) 0%, rgba(255,255,255,0.97) 50%, rgba(215,245,240,0.58) 100%)",
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -10px rgba(0, 135, 127, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:flex-wrap">
            <label className="flex h-10 w-full min-w-[220px] items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/95 px-4 shadow-[0_2px_8px_-4px_rgba(8,43,89,0.09)] transition focus-within:border-[#00877F] focus-within:ring-4 focus-within:ring-[#00A99D]/15 sm:w-72">
              <Search className="h-4 w-4 shrink-0 text-[#00877F]" strokeWidth={2} />
              <input
                aria-label="Search pharmacy bills"
                className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search invoice, customer, Rx ID..."
                value={query}
              />
              {query && (
                <button
                  aria-label="Clear search"
                  className="cursor-pointer text-slate-400 hover:text-[#082B59]"
                  onClick={() => {
                    setQuery("");
                    setCurrentPage(1);
                  }}
                  type="button"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
            <CustomFilterSelect
              icon={Activity}
              label="Order Status"
              onChange={(nextValue) => {
                setOrderStatusFilter(nextValue);
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All Orders" },
                { value: "draft", label: "Draft" },
                { value: "confirmed", label: "Confirmed" },
                { value: "cancelled", label: "Cancelled" },
              ]}
              value={orderStatusFilter}
            />
            <CustomFilterSelect
              icon={CreditCard}
              label="Payment"
              onChange={(nextValue) => {
                setPaymentStatusFilter(nextValue);
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All Payments" },
                { value: "paid", label: "Paid" },
                { value: "partial", label: "Partial" },
                { value: "unpaid", label: "Unpaid" },
                { value: "billed", label: "Transferred to hospital billing" },
              ]}
              value={paymentStatusFilter}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#00877F]/35 bg-white/95 px-4 text-xs font-semibold text-[#00877F] shadow-[0_2px_8px_-4px_rgba(0,135,127,0.18)] transition hover:border-[#00877F] hover:bg-[#e8f8f5]"
              to="/pharmacist/settings/receipts"
            >
              <Settings className="h-4 w-4" />
              Receipt Settings
            </Link>
            <Link
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#082B59]/30 bg-white/95 px-4 text-xs font-semibold text-[#082B59] shadow-[0_2px_8px_-4px_rgba(8,43,89,0.16)] transition hover:border-[#082B59]/50 hover:bg-[#eef4fb]"
              to="/pharmacist/prescriptions"
            >
              <ArrowLeft className="h-4 w-4" />
              Prescriptions
            </Link>
          </div>
        </div>
      </section>

      <section
        className="relative z-10 rounded-[20px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 backdrop-blur-md"
        style={{
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div className="flex flex-col justify-between gap-3 rounded-t-[20px] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59] shadow-[0_6px_12px_-6px_rgba(8,43,89,0.3)]">
              <ReceiptText className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Pharmacy Bills</h3>
              <span className="text-xs font-medium text-slate-500">({filteredOrders.length} records)</span>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#00877F]/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#007a73]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00A99D]" />
            Select a draft to confirm
          </span>
        </div>

        <div className="px-4 pb-4 sm:px-5">
          <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-separate border-spacing-0 text-left">
                <thead className="bg-[#082B59]">
                  <tr>
                    {[
                      { label: "Invoice", sortable: true },
                      { label: "Customer", sortable: true },
                      { label: "Prescription", sortable: false },
                      { label: "Total", sortable: true },
                      { label: "Paid", sortable: false },
                      { label: "Balance", sortable: false },
                      { label: "Status", sortable: false },
                      { label: "Action", sortable: false },
                    ].map(({ label, sortable }) => (
                      <th
                        className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.07em] text-white first:rounded-tl-2xl last:rounded-tr-2xl sm:px-5"
                        key={label}
                      >
                        <span className="inline-flex items-center gap-1">
                          {label}
                          {sortable && <ChevronsUpDown className="h-3 w-3 text-[#5FE3D4]" strokeWidth={2} />}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pageOrders.map((order) => (
                    <tr className="group transition hover:bg-[#f2f6fb]" key={order.id}>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] font-bold text-[#082B59] group-last:border-b-0 sm:px-5">
                        {order.invoiceNumber}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-3.5 text-xs font-medium text-slate-700 group-last:border-b-0 sm:px-5">
                        {order.customerName}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs text-[#00877F] group-last:border-b-0 sm:px-5">
                        {order.prescriptionId || "Counter sale"}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-bold text-[#082B59] group-last:border-b-0 sm:px-5">
                        {money(order.totalAmount)}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-[#00877F] group-last:border-b-0 sm:px-5">
                        {money(order.amountPaid)}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-[#087EBD] group-last:border-b-0 sm:px-5">
                        {money(order.balanceDue)}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                        <div className="flex items-center gap-1.5">
                          <StatusPill value={order.orderStatus} variant="order" />
                          <StatusPill value={order.paymentStatus} variant="payment" />
                        </div>
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                        <div className="flex items-center gap-2">
                          <button
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#00877F] bg-[#00877F] px-3.5 text-[11px] font-semibold text-white transition hover:bg-white hover:text-[#00877F]"
                            onClick={() => setOrder(order)}
                            type="button"
                          >
                            Open
                          </button>
                          <button
                            aria-label={`Print receipt for ${order.invoiceNumber}`}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#082B59] bg-white text-[#082B59] transition hover:bg-[#082B59] hover:text-white"
                            onClick={() => handlePrintReceipt(order)}
                            title={`Print receipt (${receiptSettings?.paperSize === "THERMAL_80" ? "80mm" : "A4"})`}
                            type="button"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!pageOrders.length && (
                    <tr>
                      <td className="px-5 py-14 text-center text-sm text-slate-500" colSpan={8}>
                        {orders.length ? "No bills match your search or filter." : "No bills have been created yet."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="font-medium">
            Showing {firstRecord}–{lastRecord} of {filteredOrders.length} records
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label="Previous page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              type="button"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#00877F] to-[#00A99D] px-2.5 text-xs font-bold text-white shadow-sm">
              {safePage}
            </span>
            <span className="px-0.5 text-xs font-medium text-slate-500">of {pageCount}</span>
            <button
              aria-label="Next page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage >= pageCount}
              onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
              type="button"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <PageSizePicker
              onChange={(nextSize) => {
                setPageSize(nextSize);
                setCurrentPage(1);
              }}
              value={pageSize}
            />
          </div>
        </div>
      </section>

      {isOrderModalOpen && currentOrder && (
        <FormModal
          className="max-w-5xl"
          footer={(
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill value={currentOrder.orderStatus} variant="order" />
                <StatusPill value={currentOrder.paymentStatus} variant="payment" />
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#082B59] to-[#00877F] px-4 text-xs font-bold text-white shadow-[0_8px_18px_-10px_rgba(8,43,89,0.5)] transition hover:opacity-95"
                  onClick={() => handlePrintReceipt(currentOrder)}
                  type="button"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Receipt ({receiptSettings?.paperSize === "THERMAL_80" ? "80mm" : "A4"})
                </button>
                <button
                  className="h-9 cursor-pointer rounded-full border border-[#082B59]/25 bg-white px-5 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb] disabled:opacity-50"
                  disabled={isSubmitting}
                  onClick={closeOrderModal}
                  type="button"
                >
                  Close
                </button>
              </div>
            </div>
          )}
          icon={ReceiptText}
          kicker="Active Invoice"
          onClose={closeOrderModal}
          subtitle={`${
            currentOrder.prescriptionId
              ? `Linked prescription · ${currentOrder.prescriptionId}`
              : "Pharmacy bill"
          } · ${currentOrder.customerName}`}
          title={currentOrder.invoiceNumber}
        >
          <div className="space-y-5 p-5 sm:p-6">
            {error && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <div
                className="flex items-center justify-between gap-3 rounded-xl border border-[#00877F]/25 bg-[#e5f6f3] px-4 py-3 text-xs font-medium text-[#006660]"
                role="status"
              >
                <span>{notice}</span>
                <button aria-label="Dismiss message" className="cursor-pointer" onClick={() => setNotice("")} type="button">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {receiptSettings && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#082B59]/12 bg-gradient-to-r from-[#f4f8fc] via-white to-[#eefaf7] p-4 shadow-[0_6px_16px_-14px_rgba(8,43,89,0.22)]">
                <div className="flex min-w-0 items-center gap-3">
                  {receiptSettings.showLogo && receiptSettings.logoUrl && (
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1">
                      <img alt="Pharmacy logo" className="h-full w-full object-contain" src={resolveMediaUrl(receiptSettings.logoUrl)} />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-[#082B59]">{receiptSettings.pharmacyName}</p>
                    {receiptSettings.tagline && (
                      <p className="truncate text-[11px] font-medium text-[#00877F]">{receiptSettings.tagline}</p>
                    )}
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {[receiptSettings.address, receiptSettings.phone].filter(Boolean).join(" · ") || "Configure details in Receipt Settings"}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-start gap-1 text-[10.5px] sm:items-end">
                  {receiptSettings.showGstNumber && receiptSettings.gstin && (
                    <span className="rounded-md border border-[#082B59]/15 bg-white px-2 py-0.5 font-mono font-bold text-[#082B59]">
                      GSTIN: {receiptSettings.gstin}
                    </span>
                  )}
                  {receiptSettings.showDlNumber && receiptSettings.dlNumber && (
                    <span className="rounded-md border border-[#00877F]/20 bg-white px-2 py-0.5 font-mono font-bold text-[#00877F]">
                      DL No: {receiptSettings.dlNumber}
                    </span>
                  )}
                  {receiptSettings.showPharmacistName && (currentOrder.pharmacistName || receiptSettings.pharmacistName) && (
                    <span className="text-[11px] text-slate-500">
                      Pharmacist: <strong className="text-[#082B59]">{currentOrder.pharmacistName || receiptSettings.pharmacistName}</strong>
                    </span>
                  )}
                </div>
              </div>
            )}

            <MedicineItems items={currentOrder.items} />

            <div className="ml-auto max-w-sm space-y-2 rounded-2xl border border-[#00877F]/15 bg-white/95 p-4 text-xs shadow-[0_8px_20px_-14px_rgba(8,43,89,0.2)]">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-semibold text-[#082B59]">{money(currentOrder.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Discount</span>
                <span className="font-semibold text-[#082B59]">{money(currentOrder.discountTotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Tax</span>
                <span className="font-semibold text-[#082B59]">{money(currentOrder.taxTotal)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200/80 pt-2 text-sm font-extrabold text-[#082B59]">
                <span>Total</span>
                <span>{money(currentOrder.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Paid</span>
                <span className="font-semibold text-[#00877F]">{money(currentOrder.amountPaid)}</span>
              </div>
              <div className="flex justify-between font-bold text-[#087EBD]">
                <span>Balance due</span>
                <span>{money(currentOrder.balanceDue)}</span>
              </div>
            </div>

            {currentOrder.orderStatus === "draft" && (
              <form className="grid gap-4 rounded-2xl border border-white/90 bg-white/90 p-4 shadow-[0_8px_20px_-14px_rgba(8,43,89,0.16)] sm:grid-cols-2 lg:grid-cols-4" onSubmit={confirmBill}>
                <TextField label="Initial payment" onChange={(event) => setInitialPayment(event.target.value)} placeholder="Enter amount received (0 if unpaid)" required type="number" value={initialPayment} />
                <PaymentMethodField onChange={(event) => setPaymentMethod(event.target.value)} required={Number(initialPayment) > 0} value={paymentMethod} />
                <TextField label="Transaction reference" onChange={(event) => setTransactionReference(event.target.value)} placeholder="Optional transaction reference" value={transactionReference} />
                <button
                  className="h-10 cursor-pointer self-end rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={isSubmitting}
                  type="submit"
                >
                  {isSubmitting ? "Confirming…" : "Confirm bill & deduct stock"}
                </button>
              </form>
            )}

            {currentOrder.orderStatus === "confirmed" && Number(currentOrder.balanceDue) > 0 && (
              <form className="grid gap-4 rounded-2xl border border-white/90 bg-white/90 p-4 shadow-[0_8px_20px_-14px_rgba(8,43,89,0.16)] sm:grid-cols-2 lg:grid-cols-4" onSubmit={recordPayment}>
                <TextField label="Payment amount" onChange={(event) => setPaymentAmount(event.target.value)} placeholder={`Up to ${money(currentOrder.balanceDue)}`} required type="number" value={paymentAmount} />
                <PaymentMethodField onChange={(event) => setPaymentMethod(event.target.value)} required value={paymentMethod} />
                <TextField label="Transaction reference" onChange={(event) => setTransactionReference(event.target.value)} placeholder="Optional transaction reference" value={transactionReference} />
                <button
                  className="h-10 cursor-pointer self-end rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={isSubmitting}
                  type="submit"
                >
                  {isSubmitting ? "Recording…" : "Record payment"}
                </button>
              </form>
            )}

            {currentOrder.orderStatus === "draft" && (
              <p className="rounded-xl border border-[#087EBD]/20 bg-[#e9f5fc] px-3.5 py-2.5 text-xs font-medium text-[#082B59]">
                This is a draft. Stock will only be deducted when you confirm the bill.
              </p>
            )}
            {currentOrder.orderStatus === "confirmed" && currentOrder.billingBillId && (
              <p className="rounded-xl border border-[#087EBD]/25 bg-[#e9f5fc] px-3.5 py-2.5 text-xs font-semibold text-[#082B59]">
                The outstanding amount has been transferred to the hospital billing invoice. Collect payment there.
              </p>
            )}
            {currentOrder.orderStatus === "confirmed" && !currentOrder.billingBillId && Number(currentOrder.balanceDue) === 0 && (
              <p className="rounded-xl border border-[#00877F]/25 bg-[#e5f6f3] px-3.5 py-2.5 text-xs font-semibold text-[#006660]">
                Bill is fully paid and stock has been deducted.
              </p>
            )}

            {receiptSettings && ((receiptSettings.showUpiQr && receiptSettings.upiId) || receiptSettings.terms || receiptSettings.footerNote) && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-[#00877F]/35 bg-[#f7fbfb] px-4 py-3 text-xs">
                <div className="min-w-0 flex-1 space-y-1 text-slate-600">
                  {receiptSettings.terms && (
                    <p className="text-[11px]"><strong className="text-[#082B59]">Terms:</strong> {receiptSettings.terms}</p>
                  )}
                  {receiptSettings.footerNote && (
                    <p className="text-[11px] italic text-slate-500">{receiptSettings.footerNote}</p>
                  )}
                </div>
                {receiptSettings.showUpiQr && receiptSettings.upiId && (
                  <div className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#00877F]/30 bg-white px-3 py-2">
                    <QrCode className="h-5 w-5 text-[#00877F]" />
                    <span className="font-mono text-[11px] font-bold text-[#082B59]">{receiptSettings.upiId}</span>
                  </div>
                )}
              </div>
            )}

            {currentOrder.payments?.length > 0 && (receiptSettings?.showPaymentHistory !== false) && (
              <div className="border-t border-slate-200/70 pt-4">
                <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-[#082B59]">Payment History</h4>
                <div className="space-y-2">
                  {currentOrder.payments.map((payment) => (
                    <div
                      className="flex flex-wrap justify-between gap-2 rounded-xl border border-[#082B59]/10 bg-white/90 px-3.5 py-2.5 text-xs"
                      key={payment.id}
                    >
                      <span className="font-bold text-[#082B59]">
                        {money(payment.amount)} · <span className="text-[#00877F]">{payment.method?.toUpperCase()}</span>
                      </span>
                      <span className="text-slate-500">
                        {payment.paidAt ? new Date(payment.paidAt).toLocaleString() : ""}
                        {payment.transactionReference ? ` · ${payment.transactionReference}` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </FormModal>
      )}

      {isDraftModalOpen && (
        <FormModal
          className="max-w-5xl"
          footer={(
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <button
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#082B59]/25 bg-white px-4 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb] disabled:opacity-50"
                disabled={isSubmitting}
                onClick={() => navigate("/pharmacist/prescriptions")}
                type="button"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Prescriptions
              </button>
              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center">
                <button
                  className="h-10 cursor-pointer rounded-full border border-slate-200/90 bg-white px-5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                  disabled={isSubmitting}
                  onClick={closeDraftModal}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="h-10 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={isSubmitting}
                  form="billing-draft-form"
                  type="submit"
                >
                  {isSubmitting ? "Creating draft…" : "Create Billing Draft"}
                </button>
              </div>
            </div>
          )}
          icon={ReceiptText}
          kicker="Draft Setup"
          onClose={closeDraftModal}
          subtitle={`${prescription.prescriptionId} · ${String(prescription.date).slice(0, 10)} · Prescribed by ${prescription.pharmacistName}`}
          title="Create Bill from Prescription"
        >
          <div className="space-y-5 p-5 sm:p-6">
            {error && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">
                {error}
              </p>
            )}

            <MedicineItems items={sourceItems} />

            <div className="flex justify-end">
              <span className="rounded-full bg-[#e5f6f3] px-4 py-1.5 text-sm font-extrabold text-[#007a73]">
                Prescription total: {money(prescription.totalAmount)}
              </span>
            </div>

            <form
              className="grid gap-4 rounded-2xl border border-white/90 bg-white/90 p-4 shadow-[0_8px_20px_-14px_rgba(8,43,89,0.16)] sm:grid-cols-2"
              id="billing-draft-form"
              onSubmit={createDraft}
            >
              <TextField
                label="Customer / patient name"
                onChange={(event) => setCustomerName(event.target.value)}
                placeholder="Enter customer or patient name"
                required
                value={customerName}
              />
              <TextField
                label="Phone number"
                onChange={(event) => setCustomerPhone(event.target.value)}
                placeholder="Enter phone number (optional)"
                value={customerPhone}
              />
              <p className="text-[11px] font-medium text-slate-500 sm:col-span-2">
                Creating this draft does not change stock or collect payment. You can review it before confirming.
              </p>
            </form>
          </div>
        </FormModal>
      )}
    </div>
  );
}
