import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  LoaderCircle,
  X,
} from "lucide-react";
import api from "../api";

const BILLING_LABELS = {
  monthly: "Monthly",
  quarterly: "Quarterly",
  half_yearly: "Half-yearly",
  yearly: "Yearly",
  lifetime: "Lifetime",
};

function formatDisplayDate(value) {
  if (!value) return "No expiry date";
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime())
    ? "No expiry date"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatPrice(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Price unavailable";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function getBillingOptions(plan) {
  if (!plan || plan.plan_type === "trial") return [];
  const durations = plan.plan_type === "lifetime"
    ? ["lifetime"]
    : ["monthly", "quarterly", "half_yearly", "yearly", "lifetime"];
  return durations
    .map((duration) => ({ duration, amount: Number(plan[`${duration}_price`]) }))
    .filter((option) => Number.isFinite(option.amount) && option.amount > 0);
}

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existingScript = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(Boolean(window.Razorpay)), { once: true });
      existingScript.addEventListener("error", () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function SubscriptionRenewalModal({ isOpen, subscriptionInfo, onClose }) {
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [selectedDuration, setSelectedDuration] = useState("");
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [paymentSubmitted, setPaymentSubmitted] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState("");
  const [paymentComplete, setPaymentComplete] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    const controller = new AbortController();
    api.get("/public/subscription-plans", {
      params: { status: "active", page: 1, pageSize: 100 },
      signal: controller.signal,
    })
      .then(({ data }) => {
        const activePlans = Array.isArray(data?.plans) ? data.plans : [];
        setPlans(activePlans);
        const firstPurchasable = activePlans.find((plan) => getBillingOptions(plan).length > 0);
        setSelectedPlanId(firstPurchasable ? String(firstPurchasable.id) : "");
        setSelectedDuration(firstPurchasable ? getBillingOptions(firstPurchasable)[0].duration : "");
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setCheckoutMessage(error.response?.data?.message || "Subscription plans could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingPlans(false);
      });

    return () => controller.abort();
  }, [isOpen]);

  const selectedPlan = useMemo(
    () => plans.find((plan) => String(plan.id) === selectedPlanId) || null,
    [plans, selectedPlanId],
  );
  const billingOptions = useMemo(() => getBillingOptions(selectedPlan), [selectedPlan]);
  const selectedBilling = billingOptions.find((option) => option.duration === selectedDuration) || billingOptions[0];

  if (!isOpen) return null;

  const currentPlan = subscriptionInfo?.subscription;
  const expired = subscriptionInfo?.reason === "expired";
  const trial = Boolean(subscriptionInfo?.isTrialPlan);
  const daysRemaining = currentPlan?.days_remaining;
  const planName = currentPlan?.plan_name || "Current plan";
  const title = expired
    ? "Your subscription has expired"
    : trial
      ? "Your trial plan is active"
      : "Your plan is expiring soon";
  const message = expired
    ? `The ${planName} plan expired on ${formatDisplayDate(currentPlan?.end_date)}.`
    : trial
      ? `${planName} is a trial plan${daysRemaining != null ? ` with ${daysRemaining} day${daysRemaining === 1 ? "" : "s"} remaining` : ""}.`
      : daysRemaining === 0
        ? `${planName} expires today.`
        : `${planName} expires in ${daysRemaining} day${daysRemaining === 1 ? "" : "s"}.`;

  async function beginCheckout() {
    if (!selectedPlan || !selectedBilling || checkingOut) return;
    setCheckingOut(true);
    setCheckoutMessage("");
    try {
      const checkoutLoaded = await loadRazorpayCheckout();
      if (!checkoutLoaded) throw new Error("Razorpay Checkout could not be loaded. Check your connection and try again.");

      const { data: orderResponse } = await api.post("/admin/subscription/checkout-order", {
        planId: selectedPlan.id,
        duration: selectedBilling.duration,
      });
      const order = orderResponse?.data;
      if (!order?.orderId || !order?.keyId) {
        throw new Error("The payment order could not be prepared. Please try again.");
      }

      const checkout = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: subscriptionInfo?.agency?.shop_name || "Hospital Management System",
        description: `${order.planName} subscription - ${BILLING_LABELS[order.duration] || order.duration}`,
        theme: { color: "#087F8C" },
        handler: async (paymentResponse) => {
          setPaymentSubmitted(true);
          try {
            await api.post("/admin/subscription/verify-payment", paymentResponse);
            setPaymentComplete(true);
            setCheckoutMessage("Payment verified. Your hospital subscription is active.");
          } catch (error) {
            setCheckoutMessage(error.response?.data?.message || "Payment was received but could not be verified. Please contact support with your Razorpay payment ID.");
          } finally {
            setCheckingOut(false);
          }
        },
        modal: {
          ondismiss: () => setCheckingOut(false),
        },
      });
      checkout.on("payment.failed", (event) => {
        setCheckoutMessage(event.error?.description || "Payment was not completed. You can try again.");
        setCheckingOut(false);
      });
      checkout.open();
    } catch (error) {
      setCheckoutMessage(error.response?.data?.message || error.message || "Checkout could not be started.");
      setCheckingOut(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="subscription-reminder-title"
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/10 bg-white shadow-2xl"
      >
        <div className="bg-gradient-to-r from-[#082B59] to-[#009F96] p-6 text-white sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
                {paymentComplete
                  ? <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  : <AlertTriangle className="h-5 w-5" aria-hidden="true" />}
              </span>
              <div>
                <h2 id="subscription-reminder-title" className="text-lg font-extrabold">
                  {paymentComplete ? "Subscription renewed" : title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-white/85">
                  {paymentComplete ? "Your verified payment has been applied to this hospital." : message}
                </p>
                <p className="mt-1 text-xs font-semibold text-white/75">
                  {subscriptionInfo?.agency?.shop_name || "Hospital account"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close subscription reminder"
              className="rounded-lg p-1.5 text-white/75 transition hover:bg-white/15 hover:text-white"
            >
              <X size={19} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <CalendarClock className="h-5 w-5 shrink-0 text-[#009F96]" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Current plan expiry</p>
              <p className="mt-0.5 text-sm font-extrabold text-[#082B59]">
                {formatDisplayDate(currentPlan?.end_date)}
              </p>
            </div>
          </div>

          {!paymentComplete && (
            <section aria-label="Choose a subscription plan" className="space-y-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Choose a plan to renew</h3>
                <p className="mt-1 text-xs text-slate-500">Select an active plan and billing period. Payments are securely processed by Razorpay.</p>
              </div>
              {loadingPlans ? (
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 p-4 text-sm text-slate-500">
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading plans...
                </div>
              ) : plans.length === 0 ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                  No active subscription plans are available right now.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {plans.map((plan) => {
                    const options = getBillingOptions(plan);
                    const unavailable = options.length === 0;
                    const selected = String(plan.id) === selectedPlanId;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        disabled={unavailable || checkingOut || paymentSubmitted}
                        onClick={() => {
                          setSelectedPlanId(String(plan.id));
                          setSelectedDuration(options[0]?.duration || "");
                          setCheckoutMessage("");
                        }}
                        className={`rounded-2xl border p-4 text-left transition ${
                          selected
                            ? "border-[#009F96] bg-teal-50 ring-2 ring-[#009F96]/20"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        } ${unavailable ? "cursor-not-allowed opacity-60" : ""}`}
                      >
                        <span className="flex items-start justify-between gap-2">
                          <span className="text-sm font-extrabold text-[#082B59]">{plan.plan_name}</span>
                          {plan.is_featured && (
                            <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                              Popular
                            </span>
                          )}
                        </span>
                        <span className="mt-1 block text-xs capitalize text-slate-500">
                          {unavailable ? "Not available for online purchase" : `${options.length} billing option${options.length === 1 ? "" : "s"}`}
                        </span>
                        {options.length > 0 && (
                          <span className="mt-3 block text-base font-extrabold text-slate-900">
                            From {formatPrice(Math.min(...options.map((option) => option.amount)))}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedPlan && billingOptions.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                  <label className="block text-xs font-bold text-slate-600">
                    Billing period
                    <select
                      value={selectedBilling?.duration || ""}
                      onChange={(event) => setSelectedDuration(event.target.value)}
                      disabled={checkingOut}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-teal-600"
                    >
                      {billingOptions.map((option) => (
                        <option key={option.duration} value={option.duration}>
                          {BILLING_LABELS[option.duration]} — {formatPrice(option.amount)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-end">
                    {paymentSubmitted ? (
                      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
                        Payment submitted. Do not retry; contact support if verification is delayed.
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={beginCheckout}
                        disabled={checkingOut || loadingPlans || !selectedBilling}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#082B59] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b3a73] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                      >
                        {checkingOut
                          ? <><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> Processing...</>
                          : <><CreditCard className="h-4 w-4" aria-hidden="true" /> Pay {formatPrice(selectedBilling?.amount)}</>}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {checkoutMessage && (
            <p
              role={paymentComplete ? "status" : "alert"}
              className={`rounded-xl p-3 text-sm ${
                paymentComplete
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {checkoutMessage}
            </p>
          )}

          {!paymentComplete && (
            <p className="text-xs leading-5 text-slate-500">
              This reminder appears each time you open the admin portal while your plan is in trial,
              expired, or within 3 days of expiry.
            </p>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              {paymentComplete ? "Continue to dashboard" : "Close"}
            </button>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
}
