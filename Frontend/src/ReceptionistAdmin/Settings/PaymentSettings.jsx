import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiArrowLeft,
  FiCheckCircle,
  FiCreditCard,
  FiSave,
  FiShield,
} from "react-icons/fi";
import {
  Banknote,
  ChevronDown,
  CreditCard,
  Globe,
  LoaderCircle,
  Smartphone,
} from "lucide-react";
import api from "../../api";

const EMPTY_PAYMENTS = {
  cashPayments: true,
  upiPayments: true,
  cardPayments: true,
  onlinePayments: true,
  upiId: "",
  paymentTerms: "Payment due at billing counter",
};

const PAYMENT_METHODS = [
  {
    name: "cashPayments",
    label: "Cash Payments",
    description: "Accept cash at hospital billing counter or home delivery.",
    icon: Banknote,
    tone: "superadmin-metric-gold",
  },
  {
    name: "upiPayments",
    label: "UPI Payments",
    description: "Allow Google Pay, PhonePe, Paytm, and QR code scans.",
    icon: Smartphone,
    tone: "superadmin-metric-forest",
  },
  {
    name: "cardPayments",
    label: "Card Payments",
    description: "Accept debit and credit cards at reception or pharmacy.",
    icon: CreditCard,
    tone: "superadmin-metric-slate",
  },
  {
    name: "onlinePayments",
    label: "Online Gateways",
    description: "Enable supported net banking and online payment portals.",
    icon: Globe,
    tone: "superadmin-metric-blue",
  },
];

const inputClass =
  "superadmin-profile-input mt-2 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition disabled:cursor-not-allowed disabled:opacity-60";
const labelClass =
  "superadmin-profile-label block text-[10px] font-extrabold uppercase tracking-[0.12em]";

export default function PaymentSettings() {
  const [form, setForm] = useState(EMPTY_PAYMENTS);
  const [receiptSettings, setReceiptSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api
      .get("/receipt-settings", { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setReceiptSettings(data);
        setForm({
          ...EMPTY_PAYMENTS,
          ...(data.paymentMethods || {}),
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        toast.error(error.response?.data?.message || "Could not load payment settings.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const updateField = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const { data } = await api.put("/receipt-settings", {
        ...receiptSettings,
        paymentMethods: form,
      });
      setReceiptSettings(data);
      setForm({ ...EMPTY_PAYMENTS, ...(data.paymentMethods || {}) });
      toast.success("Payment methods saved.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save payment methods.");
    } finally {
      setSaving(false);
    }
  };

  const enabledMethods = PAYMENT_METHODS.filter((method) => Boolean(form[method.name]));

  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-6 pb-10">
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-[28px] border p-6 sm:p-8">
        <div aria-hidden="true" className="superadmin-profile-hero-ring absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full border-[34px]" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-gold absolute -bottom-28 right-1/3 -z-10 h-56 w-56 rounded-full blur-3xl" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-primary absolute -left-20 -top-24 -z-10 h-64 w-64 rounded-full blur-3xl" />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/admin/settings"
                className="superadmin-hero-secondary-button inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition"
              >
                <FiArrowLeft size={12} />
                Back to Settings
              </Link>
              <span className="superadmin-profile-role-badge rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em]">
                Checkout &amp; Billing
              </span>
            </div>

            <h1 className="superadmin-profile-hero-name text-2xl font-black tracking-tight sm:text-4xl">
              Payment <span className="superadmin-dashboard-accent">Methods</span>
            </h1>
            <p className="superadmin-profile-hero-email text-xs leading-relaxed sm:text-sm">
              Choose which payment options patients can use, configure your UPI ID, and set default billing payment terms.
            </p>
          </div>

          <div className="superadmin-settings-hero-pill flex min-w-[180px] items-center gap-3.5 rounded-2xl border px-4 py-3.5 backdrop-blur-md">
            <span className="superadmin-profile-code-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
              <FiCreditCard size={20} />
            </span>
            <div>
              <p className="superadmin-profile-hero-name text-lg font-black leading-none tabular-nums">
                {enabledMethods.length} / {PAYMENT_METHODS.length}
              </p>
              <p className="superadmin-profile-hero-meta mt-1 text-[10px] font-bold uppercase tracking-[0.14em]">
                Active Methods
              </p>
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <div role="status" className="superadmin-dashboard-panel space-y-5 rounded-3xl border p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="superadmin-skeleton h-24 animate-pulse rounded-2xl" />
            ))}
          </div>
          <p className="superadmin-text-muted flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest">
            <LoaderCircle size={15} className="animate-spin" />
            Loading payment settings...
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]"
        >
          <div className="min-w-0 space-y-5">
            <section className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6">
              <div className="superadmin-divider mb-5 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <div className="flex items-center gap-3">
                  <span className="superadmin-metric-forest flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                    <FiCreditCard size={19} />
                  </span>
                  <div>
                    <h2 className="superadmin-heading text-base font-extrabold tracking-tight">
                      Accepted Payment Options
                    </h2>
                    <p className="superadmin-text-muted mt-0.5 text-xs">
                      Toggle which options appear to patients during billing and checkout.
                    </p>
                  </div>
                </div>
                <span className="superadmin-dashboard-badge-accent rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider">
                  {enabledMethods.length} Enabled
                </span>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                {PAYMENT_METHODS.map((method) => {
                  const Icon = method.icon;
                  const enabled = Boolean(form[method.name]);
                  return (
                    <button
                      key={method.name}
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => updateField(method.name, !enabled)}
                      className={`group flex cursor-pointer items-center justify-between gap-3.5 rounded-2xl border p-4 text-left transition-all duration-200 ${
                        enabled
                          ? "border-[var(--color-primary)] bg-[var(--color-primary)]/5 shadow-sm ring-2 ring-[var(--color-primary)]/10"
                          : "border-[var(--color-border)] bg-[var(--color-background)] hover:border-[var(--color-primary)]/40"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${
                            enabled ? method.tone : "bg-slate-200 text-slate-500"
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="superadmin-heading truncate text-sm font-extrabold">
                            {method.label}
                          </p>
                          <p className="superadmin-text-muted mt-0.5 text-[11px] leading-4">
                            {method.description}
                          </p>
                        </div>
                      </div>

                      <span
                        aria-hidden="true"
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                          enabled ? "bg-[var(--color-primary)]" : "bg-slate-300"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            enabled ? "translate-x-6" : "translate-x-1"
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6">
              <div className="superadmin-divider mb-5 flex items-center gap-3 border-b pb-4">
                <span className="superadmin-metric-indigo flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                  <FiShield size={19} />
                </span>
                <div>
                  <h2 className="superadmin-heading text-base font-extrabold tracking-tight">
                    UPI &amp; Payment Terms
                  </h2>
                  <p className="superadmin-text-muted mt-0.5 text-xs">
                    Specify your receiving UPI handle and invoice settlement rule.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={labelClass}>UPI ID</span>
                  <input
                    value={form.upiId}
                    disabled={!form.upiPayments}
                    onChange={(event) => updateField("upiId", event.target.value)}
                    placeholder="qtechxhospital@upi"
                    className={`${inputClass} font-mono`}
                  />
                  <p className="superadmin-text-subtle mt-1.5 text-[11px]">
                    {form.upiPayments
                      ? "Shown on invoices for direct UPI & QR transfers."
                      : "Enable UPI Payments above to edit your UPI ID."}
                  </p>
                </label>

                <label className="block">
                  <span className={labelClass}>Payment Terms</span>
                  <div className="relative">
                    <select
                      value={form.paymentTerms}
                      onChange={(event) => updateField("paymentTerms", event.target.value)}
                      className={`${inputClass} cursor-pointer appearance-none pr-10`}
                    >
                      <option>Payment due at billing counter</option>
                      <option>Pay before consultation</option>
                      <option>Payment due on delivery</option>
                      <option>Pay before dispatch</option>
                      <option>Full payment required</option>
                    </select>
                    <ChevronDown className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 mt-1 h-4 w-4 -translate-y-1/2" />
                  </div>
                  <p className="superadmin-text-subtle mt-1.5 text-[11px]">
                    Displayed on billing summaries and patient receipts.
                  </p>
                </label>
              </div>
            </section>

            <div className="superadmin-dashboard-panel flex flex-col justify-between gap-3 rounded-3xl border p-4 sm:flex-row sm:items-center sm:px-6">
              <Link
                to="/admin/settings"
                className="superadmin-action-pill inline-flex items-center justify-center rounded-xl border px-4 py-2.5 text-xs font-bold transition"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="superadmin-profile-primary-btn inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60"
              >
                {saving ? <LoaderCircle size={14} className="animate-spin" /> : <FiSave size={15} />}
                {saving ? "Saving..." : "Save Payment Methods"}
              </button>
            </div>
          </div>

          <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
            <div className="superadmin-profile-hero relative overflow-hidden rounded-3xl border p-6">
              <div aria-hidden="true" className="superadmin-profile-hero-glow-gold pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-2xl" />
              <div className="relative">
                <span className="superadmin-profile-role-badge inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em]">
                  <FiCreditCard size={11} /> Billing Summary
                </span>
                <p className="superadmin-profile-hero-name mt-3 text-2xl font-black tracking-tight tabular-nums">
                  {enabledMethods.length}{" "}
                  <span className="superadmin-profile-hero-email text-sm font-semibold">
                    {enabledMethods.length === 1 ? "method" : "methods"} enabled
                  </span>
                </p>
                <p className="superadmin-profile-hero-email mt-1.5 text-xs">
                  Terms: <strong className="superadmin-profile-hero-name">{form.paymentTerms}</strong>
                </p>

                {form.upiPayments && form.upiId.trim() && (
                  <div className="mt-4 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5">
                    <p className="superadmin-dashboard-accent text-[10px] font-bold uppercase tracking-wider">
                      Active UPI ID
                    </p>
                    <p className="superadmin-profile-hero-name mt-0.5 truncate font-mono text-xs font-bold">
                      {form.upiId}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="superadmin-dashboard-panel rounded-3xl border p-5">
              <h3 className="superadmin-heading text-xs font-extrabold uppercase tracking-wider">
                Visible at Billing
              </h3>
              {enabledMethods.length > 0 ? (
                <ul className="mt-3.5 space-y-2">
                  {enabledMethods.map((method) => (
                    <li
                      key={method.name}
                      className="superadmin-heading flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-xs font-bold"
                    >
                      <FiCheckCircle className="shrink-0 text-[var(--color-success)]" />
                      <span className="truncate">{method.label}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="superadmin-badge-warning mt-3 rounded-xl border px-3 py-2.5 text-xs font-semibold">
                  No payment methods are enabled. Turn on at least one option above.
                </p>
              )}
            </div>
          </aside>
        </form>
      )}
    </main>
  );
}
