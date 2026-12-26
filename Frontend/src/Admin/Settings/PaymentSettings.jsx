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
  Smartphone,
} from "lucide-react";
import api from "../../api";

const EMPTY_PAYMENTS = {
  cashPayments: true,
  upiPayments: true,
  cardPayments: true,
  onlinePayments: true,
  upiId: "",
  paymentTerms: "Payment due on delivery",
};

const PAYMENT_METHODS = [
  {
    name: "cashPayments",
    label: "Cash on Delivery",
    description: "Accept cash when the ice cream order is handed over.",
    icon: Banknote,
    iconTone: "from-emerald-600 to-teal-500 text-white",
  },
  {
    name: "upiPayments",
    label: "UPI Payments",
    description: "Allow Google Pay, PhonePe, Paytm, and QR code scans.",
    icon: Smartphone,
    iconTone: "from-[#26033D] to-[#50066F] text-[#FFD76A]",
  },
  {
    name: "cardPayments",
    label: "Card Payments",
    description: "Accept debit and credit cards at counter or checkout.",
    icon: CreditCard,
    iconTone: "from-blue-700 to-sky-500 text-white",
  },
  {
    name: "onlinePayments",
    label: "Online Gateways",
    description: "Enable supported net banking and online payment options.",
    icon: Globe,
    iconTone: "from-[#A66B00] via-[#D4A017] to-[#FFD76A] text-[#26033D]",
  },
];

const inputClass =
  "w-full rounded-xl border border-[#3B075B]/15 bg-[#FCF9FF] px-3.5 py-2.5 text-sm font-medium text-[#26033D] outline-none transition placeholder:text-[#9684A3] hover:border-[#3B075B]/30 focus:border-[#D4A017] focus:bg-white focus:ring-4 focus:ring-[#D4A017]/15 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400";
const labelClass =
  "block text-[11px] font-bold uppercase tracking-[0.14em] text-[#563B65]";

export default function PaymentSettings() {
  const [form, setForm] = useState(EMPTY_PAYMENTS);
  const [receiptSettings, setReceiptSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get("/receipt-settings")
      .then(({ data }) => {
        if (!active) return;
        setReceiptSettings(data);
        setForm({
          ...EMPTY_PAYMENTS,
          ...(data.paymentMethods || {}),
        });
      })
      .catch((error) =>
        toast.error(
          error.response?.data?.message || "Could not load payment settings."
        )
      )
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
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
      toast.error(
        error.response?.data?.message || "Could not save payment methods."
      );
    } finally {
      setSaving(false);
    }
  };

  const enabledMethods = PAYMENT_METHODS.filter((m) => Boolean(form[m.name]));

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* ========== HERO HEADER ========== */}
      <header className="admin-dash-inventory-card relative isolate overflow-hidden rounded-3xl border px-6 py-6 text-white sm:px-8 sm:py-7">
        <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-[#FFD76A]/18 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-14 left-1/4 h-36 w-36 rounded-full bg-[#6A1686]/45 blur-3xl" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-28 h-72 w-72 rounded-full border border-[#FFD76A]/12"
        />

        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/admin/settings"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F8E7C2]/25 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F8E7C2] backdrop-blur-md transition hover:border-[#FFD76A]/55 hover:bg-white/18 hover:text-[#FFD76A]"
              >
                <FiArrowLeft size={12} /> Back to Settings
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD76A]/35 bg-[#D4A017]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFD76A]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FFD76A]" />
                Checkout &amp; Billing
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-black tracking-tight sm:text-3xl">
              Payment <span className="admin-dash-gold-text">Methods</span>
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-[#F8E7C2]/80 sm:text-sm">
              Choose which payment options customers can use, configure your UPI
              ID, and set default order payment terms.
            </p>
          </div>

          <div className="inline-flex items-center gap-2.5 self-start rounded-2xl border border-[#F8E7C2]/20 bg-white/10 px-4 py-2.5 backdrop-blur-md sm:self-auto">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFD76A]/20 text-[#FFD76A]">
              <FiCreditCard size={16} />
            </span>
            <div>
              <p className="text-sm font-black leading-none text-white tabular-nums">
                {enabledMethods.length} / {PAYMENT_METHODS.length}
              </p>
              <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F8E7C2]/75">
                Active
              </p>
            </div>
          </div>
        </div>
      </header>

      {loading ? (
        <div
          className="admin-dash-panel flex flex-col items-center justify-center gap-3 rounded-2xl border py-24"
          role="status"
        >
          <span className="h-10 w-10 animate-spin rounded-full border-4 border-[#3B075B]/15 border-t-[#D4A017]" />
          <p className="text-xs font-bold uppercase tracking-widest text-[#7A6889]">
            Loading payment settings...
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]"
        >
          {/* ========== LEFT: FORM PANELS ========== */}
          <div className="min-w-0 space-y-5">
            {/* Accepted Methods */}
            <section className="admin-dash-panel overflow-hidden rounded-2xl border">
              <div className="admin-dash-panel-head flex items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#26033D] to-[#50066F] text-[#FFD76A] shadow-sm">
                    <FiCreditCard size={18} />
                  </span>
                  <div>
                    <h2 className="text-base font-extrabold text-[#26033D]">
                      Accepted Payment Options
                    </h2>
                    <p className="mt-0.5 text-xs text-[#6B5B78]">
                      Toggle which options appear to customers during checkout.
                    </p>
                  </div>
                </div>
                <span className="hidden rounded-full border border-[#D4A017]/35 bg-[#FFD76A]/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#26033D] sm:inline-flex">
                  {enabledMethods.length} Enabled
                </span>
              </div>

              <div className="grid gap-3.5 p-5 sm:grid-cols-2 sm:p-6">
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
                          ? "border-[#D4A017]/55 bg-gradient-to-br from-[#3B075B]/[0.05] to-[#FFD76A]/16 shadow-xs"
                          : "border-[#3B075B]/12 bg-[#FCF9FF] hover:border-[#3B075B]/25 hover:bg-white"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br shadow-sm transition-transform duration-200 group-hover:scale-105 ${
                            enabled
                              ? method.iconTone
                              : "from-slate-200 to-slate-100 text-slate-400"
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-[#26033D]">
                            {method.label}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-4 text-[#6B5B78]">
                            {method.description}
                          </p>
                        </div>
                      </div>

                      <span
                        aria-hidden="true"
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                          enabled
                            ? "bg-gradient-to-r from-[#3B075B] to-[#6A1686]"
                            : "bg-[#3B075B]/18"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full shadow transition-transform ${
                            enabled
                              ? "translate-x-6 bg-[#FFD76A]"
                              : "translate-x-1 bg-white"
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* UPI & Terms */}
            <section className="admin-dash-panel overflow-hidden rounded-2xl border">
              <div className="admin-dash-panel-head flex items-center gap-3 border-b px-5 py-4 sm:px-6">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#A66B00] via-[#D4A017] to-[#FFD76A] text-[#26033D] shadow-sm">
                  <FiShield size={18} />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-[#26033D]">
                    UPI &amp; Payment Terms
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B5B78]">
                    Specify your receiving UPI handle and order settlement rule.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
                <label className="block">
                  <span className={labelClass}>UPI ID</span>
                  <div className="relative mt-1.5">
                    <input
                      value={form.upiId}
                      disabled={!form.upiPayments}
                      onChange={(event) =>
                        updateField("upiId", event.target.value)
                      }
                      placeholder="micmonaco@upi"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#7A6889]">
                    {form.upiPayments
                      ? "Shown to customers for direct UPI & QR transfers."
                      : "Enable UPI Payments above to edit your UPI ID."}
                  </p>
                </label>

                <label className="block">
                  <span className={labelClass}>Payment Terms</span>
                  <div className="relative mt-1.5">
                    <select
                      value={form.paymentTerms}
                      onChange={(event) =>
                        updateField("paymentTerms", event.target.value)
                      }
                      className={`${inputClass} cursor-pointer appearance-none pr-10`}
                    >
                      <option>Payment due on delivery</option>
                      <option>Pay before dispatch</option>
                      <option>Full payment required</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B5B78]" />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#7A6889]">
                    Displayed on order summaries and invoices.
                  </p>
                </label>
              </div>
            </section>

            {/* Bottom Action Bar */}
            <div className="admin-dash-panel flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center">
              <Link
                to="/admin/settings"
                className="inline-flex items-center justify-center rounded-xl border border-[#3B075B]/20 px-4 py-2.5 text-xs font-bold text-[#563B65] transition hover:bg-[#FAF7FC]"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="admin-dash-cta-gold inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60"
              >
                <FiSave size={15} />
                {saving ? "Saving..." : "Save Payment Methods"}
              </button>
            </div>
          </div>

          {/* ========== RIGHT: STICKY LIVE SUMMARY ========== */}
          <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
            <div className="admin-dash-inventory-card relative overflow-hidden rounded-2xl border p-5 text-white">
              <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#FFD76A]/18 blur-2xl" />
              <div className="relative">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD76A]/35 bg-[#D4A017]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFD76A]">
                  <FiCreditCard size={11} /> Checkout Summary
                </span>
                <p className="mt-3 text-2xl font-black tracking-tight tabular-nums">
                  {enabledMethods.length}{" "}
                  <span className="text-sm font-semibold text-[#F8E7C2]/75">
                    {enabledMethods.length === 1 ? "method" : "methods"} enabled
                  </span>
                </p>
                <p className="mt-1.5 text-xs text-[#F8E7C2]/80">
                  Terms:{" "}
                  <strong className="text-white">{form.paymentTerms}</strong>
                </p>

                {form.upiPayments && form.upiId.trim() && (
                  <div className="mt-4 rounded-xl border border-[#FFD76A]/25 bg-[#D4A017]/15 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#FFD76A]">
                      Active UPI ID
                    </p>
                    <p className="mt-0.5 truncate font-mono text-xs font-bold text-white">
                      {form.upiId}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="admin-dash-panel overflow-hidden rounded-2xl border p-5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#26033D]">
                Visible at Checkout
              </h3>
              {enabledMethods.length > 0 ? (
                <ul className="mt-3.5 space-y-2">
                  {enabledMethods.map((method) => (
                    <li
                      key={method.name}
                      className="flex items-center gap-2 rounded-xl border border-[#3B075B]/[0.08] bg-[#FAF7FC] px-3 py-2 text-xs font-bold text-[#26033D]"
                    >
                      <FiCheckCircle className="shrink-0 text-emerald-600" />
                      <span className="truncate">{method.label}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-800">
                  No payment methods are enabled. Turn on at least one option
                  above.
                </p>
              )}
            </div>
          </aside>
        </form>
      )}
    </div>
  );
}
