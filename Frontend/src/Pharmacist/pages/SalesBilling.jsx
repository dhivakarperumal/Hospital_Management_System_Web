import { useEffect, useMemo, useState } from "react";
import { IndianRupee, ReceiptText, WalletCards } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../../api";
import { MetricCard, PageHeading } from "../components/SectionPage";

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
    <label className="block text-xs font-semibold text-slate-700">
      {label}{required && <span className="ml-1 text-rose-500">*</span>}
      <input
        className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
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
    <label className="block text-xs font-semibold text-slate-700">
      Payment method{required && <span className="ml-1 text-rose-500">*</span>}
      <select
        className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
        onChange={onChange}
        required={required}
        value={value}
      >
        <option value="">Select payment method</option>
        {PAYMENT_METHODS.map(([method, label]) => <option key={method} value={method}>{label}</option>)}
      </select>
    </label>
  );
}

function MedicineItems({ items }) {
  if (!items?.length) {
    return <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">No medicine items are available.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[700px] text-left">
        <thead className="bg-slate-50">
          <tr>{["Medicine", "Dosage / frequency", "Quantity (units)", "Price / unit", "Line total"].map((heading) => <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500" key={heading}>{heading}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((item, index) => (
            <tr key={item.id || `${item.medicineId}-${index}`}>
              <td className="px-4 py-3 text-xs font-semibold text-slate-800">{item.medicineName || item.name}<span className="mt-1 block text-[10px] font-normal text-slate-500">{item.genericName || "—"}</span></td>
              <td className="px-4 py-3 text-xs text-slate-600">{item.dosage}<span className="mt-1 block capitalize text-[10px] text-slate-500">{(item.frequency || []).join(", ") || "—"}</span></td>
              <td className="px-4 py-3 text-xs text-slate-600">{Number(item.quantity || 0).toLocaleString()}</td>
              <td className="px-4 py-3 text-xs text-slate-600">{money(item.unitPrice ?? item.pricePerTablet)}</td>
              <td className="px-4 py-3 text-xs font-semibold text-slate-800">{money(item.lineTotal ?? (Number(item.quantity || 0) * Number(item.pricePerTablet || 0)))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function SalesBilling() {
  const location = useLocation();
  const navigate = useNavigate();
  const incomingPrescription = location.state?.prescription || null;
  const [prescription, setPrescription] = useState(incomingPrescription);
  const [orders, setOrders] = useState([]);
  const [currentOrder, setCurrentOrder] = useState(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [initialPayment, setInitialPayment] = useState("0");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [transactionReference, setTransactionReference] = useState("");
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
        const { data } = await api.get("/pharmacy-orders");
        if (cancelled) return;
        setOrders(data.orders || []);

        const sourcePrescription = incomingPrescription;
        if (sourcePrescription?.id) {
          const response = await api.get(`/pharmacy-orders/prescription/${encodeURIComponent(sourcePrescription.id)}`);
          if (cancelled) return;
          setPrescription(sourcePrescription);
          setCurrentOrder(response.data.order);
          if (response.data.order) {
            setCustomerName(response.data.order.customerName);
            setCustomerPhone(response.data.order.customerPhone || "");
          } else {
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

  const totalBilled = useMemo(() => orders
    .filter((order) => order.orderStatus !== "cancelled")
    .reduce((sum, order) => sum + Number(order.totalAmount || 0), 0), [orders]);
  const amountCollected = useMemo(() => orders
    .reduce((sum, order) => sum + Number(order.amountPaid || 0), 0), [orders]);
  const outstanding = useMemo(() => orders
    .reduce((sum, order) => sum + Number(order.balanceDue || 0), 0), [orders]);
  const draftCount = orders.filter((order) => order.orderStatus === "draft").length;

  const setOrder = (order) => {
    setCurrentOrder(order);
    setPrescription(null);
    setInitialPayment("0");
    setPaymentAmount("");
    setPaymentMethod("");
    setTransactionReference("");
    setError("");
    setNotice("");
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
      setOrders((current) => current.map((order) => order.id === data.order.id ? data.order : order));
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
      setOrders((current) => current.map((order) => order.id === data.order.id ? data.order : order));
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

  return (
    <div className="animate-in fade-in space-y-5">
      <PageHeading
        title="Sales & Billing"
        description="Create a bill from a saved prescription, confirm it to deduct stock, and record full or partial payments."
        action={{ label: "Back to prescriptions", onClick: () => navigate("/pharmacist/prescriptions") }}
      />

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total billed" value={money(totalBilled)} change="Non-cancelled pharmacy bills" icon={ReceiptText} tone="blue" />
        <MetricCard label="Amount collected" value={money(amountCollected)} change="Recorded payments" icon={IndianRupee} tone="teal" />
        <MetricCard label="Outstanding balance" value={money(outstanding)} change="Remaining across bills" icon={WalletCards} tone="amber" />
        <MetricCard label="Draft bills" value={draftCount} change="Not yet confirmed; stock unchanged" icon={ReceiptText} tone="rose" />
      </section>

      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">{error}</p>}
      {notice && <p className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs text-teal-800" role="status">{notice}</p>}

      {isLoading ? (
        <p className="rounded-2xl border border-slate-200 bg-white px-5 py-14 text-center text-sm text-slate-500">Loading billing records…</p>
      ) : currentOrder ? (
        <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">{currentOrder.invoiceNumber}</h3>
              <p className="mt-1 text-xs text-slate-500">
                {currentOrder.prescriptionId ? `Linked prescription · ${prescription?.prescriptionId || currentOrder.prescriptionId}` : "Pharmacy bill"}
                {" · "}{currentOrder.customerName}
              </p>
            </div>
            <div className="flex gap-2">
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-semibold capitalize text-slate-700">{currentOrder.orderStatus}</span>
              <span className="rounded-full bg-teal-50 px-3 py-1.5 text-[10px] font-semibold capitalize text-teal-700">{currentOrder.paymentStatus}</span>
            </div>
          </div>

          <MedicineItems items={currentOrder.items} />

          <div className="ml-auto max-w-sm space-y-2 rounded-xl bg-slate-50 p-4 text-xs">
            <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{money(currentOrder.subtotal)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Discount</span><span>{money(currentOrder.discountTotal)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Tax</span><span>{money(currentOrder.taxTotal)}</span></div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900"><span>Total</span><span>{money(currentOrder.totalAmount)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Paid</span><span>{money(currentOrder.amountPaid)}</span></div>
            <div className="flex justify-between font-semibold text-amber-700"><span>Balance due</span><span>{money(currentOrder.balanceDue)}</span></div>
          </div>

          {currentOrder.orderStatus === "draft" && (
            <form className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4" onSubmit={confirmBill}>
              <TextField label="Initial payment" type="number" value={initialPayment} onChange={(event) => setInitialPayment(event.target.value)} placeholder="Enter amount received (0 if unpaid)" required />
              <PaymentMethodField value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} required={Number(initialPayment) > 0} />
              <TextField label="Transaction reference" value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} placeholder="Optional transaction reference" />
              <button className="self-end rounded-xl bg-teal-600 px-4 py-3 text-xs font-bold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60" disabled={isSubmitting} type="submit">{isSubmitting ? "Confirming…" : "Confirm bill & deduct stock"}</button>
            </form>
          )}

          {currentOrder.orderStatus === "confirmed" && Number(currentOrder.balanceDue) > 0 && (
            <form className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4" onSubmit={recordPayment}>
              <TextField label="Payment amount" type="number" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} placeholder={`Up to ${money(currentOrder.balanceDue)}`} required />
              <PaymentMethodField value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} required />
              <TextField label="Transaction reference" value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} placeholder="Optional transaction reference" />
              <button className="self-end rounded-xl bg-teal-600 px-4 py-3 text-xs font-bold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60" disabled={isSubmitting} type="submit">{isSubmitting ? "Recording…" : "Record payment"}</button>
            </form>
          )}

          {currentOrder.orderStatus === "draft" && <p className="text-xs text-amber-700">This is a draft. Stock will only be deducted when you confirm the bill.</p>}
          {currentOrder.orderStatus === "confirmed" && Number(currentOrder.balanceDue) === 0 && <p className="text-xs font-semibold text-teal-700">Bill is fully paid and stock has been deducted.</p>}
          {currentOrder.payments?.length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <h4 className="mb-2 text-xs font-bold text-slate-700">Payment history</h4>
              <div className="space-y-2">
                {currentOrder.payments.map((payment) => (
                  <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs" key={payment.id}>
                    <span className="font-semibold text-slate-700">{money(payment.amount)} · {payment.method?.toUpperCase()}</span>
                    <span className="text-slate-500">{payment.paidAt ? new Date(payment.paidAt).toLocaleString() : ""}{payment.transactionReference ? ` · ${payment.transactionReference}` : ""}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : prescription ? (
        <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <div>
            <h3 className="text-base font-bold text-slate-900">Create bill from prescription</h3>
            <p className="mt-1 text-xs text-slate-500">{prescription.prescriptionId} · {String(prescription.date).slice(0, 10)} · Prescribed by {prescription.pharmacistName}</p>
          </div>
          <MedicineItems items={sourceItems} />
          <div className="flex justify-end text-sm font-bold text-slate-900">Prescription total: {money(prescription.totalAmount)}</div>
          <form className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2" onSubmit={createDraft}>
            <TextField label="Customer / patient name" value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Enter customer or patient name" required />
            <TextField label="Phone number" value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} placeholder="Enter phone number (optional)" />
            <p className="text-[11px] text-slate-500 sm:col-span-2">Creating this draft does not change stock or collect payment. You can review it before confirming.</p>
            <button className="rounded-xl bg-teal-600 px-4 py-3 text-xs font-bold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2" disabled={isSubmitting} type="submit">{isSubmitting ? "Creating draft…" : "Create billing draft"}</button>
          </form>
        </section>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
          <h3 className="text-sm font-bold text-slate-800">Select a prescription to bill</h3>
          <p className="mt-1 text-xs text-slate-500">Open Prescriptions and select Create bill to load its medicines here.</p>
          <Link className="mt-4 inline-flex rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700" to="/pharmacist/prescriptions">Go to prescriptions</Link>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="border-b border-slate-100 p-4 sm:px-5">
          <h3 className="text-sm font-bold text-slate-800">Pharmacy bills</h3>
          <p className="mt-1 text-xs text-slate-500">{orders.length} billing records · Selecting a draft lets you continue confirmation.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-slate-50/80">
              <tr>{["Invoice", "Customer", "Prescription", "Total", "Paid", "Balance", "Status", "Action"].map((heading) => <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500" key={heading}>{heading}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((order) => (
                <tr className="hover:bg-slate-50/70" key={order.id}>
                  <td className="px-4 py-3 text-xs font-semibold text-slate-800">{order.invoiceNumber}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{order.customerName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{order.prescriptionId || "Counter sale"}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">{money(order.totalAmount)}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">{money(order.amountPaid)}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">{money(order.balanceDue)}</td>
                  <td className="px-4 py-3 text-xs capitalize text-slate-600">{order.orderStatus} · {order.paymentStatus}</td>
                  <td className="px-4 py-3"><button className="rounded-lg border border-teal-200 px-3 py-1.5 text-[10px] font-semibold text-teal-700 hover:bg-teal-50" onClick={() => setOrder(order)} type="button">Open</button></td>
                </tr>
              ))}
              {!orders.length && <tr><td className="px-4 py-10 text-center text-sm text-slate-500" colSpan={8}>No bills have been created yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
