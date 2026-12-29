import { useEffect } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  FlaskConical,
  Landmark,
  Pill,
  Receipt,
  Stethoscope,
  Wallet,
} from "lucide-react";

export const glassCardStyle = {
  boxShadow:
    "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
};

export const filterCardStyle = {
  background:
    "linear-gradient(135deg, rgba(232,241,252,0.48) 0%, rgba(255,255,255,0.97) 50%, rgba(215,245,240,0.58) 100%)",
  boxShadow:
    "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -10px rgba(0, 135, 127, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
};

export function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export function todayInputDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function formatPaymentMethod(method) {
  if (!method) return "—";
  return String(method)
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function EntryTypeBadge({ type }) {
  const isCredit = type === "credit";
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold ${
        isCredit ? "bg-[#e0f7ee] text-[#0f7a4f]" : "bg-[#eaf1fa] text-[#082B59]"
      }`}
    >
      {isCredit ? (
        <ArrowDownLeft className="h-3.5 w-3.5 text-[#00A99D]" strokeWidth={2.4} />
      ) : (
        <ArrowUpRight className="h-3.5 w-3.5 text-[#087EBD]" strokeWidth={2.4} />
      )}
      {isCredit ? "Credit" : "Debit"}
    </span>
  );
}

const SOURCE_META = {
  fund: { label: "Fund", icon: Landmark, className: "bg-[#e0f7ee] text-[#0f7a4f]" },
  doctor: { label: "Doctor", icon: Stethoscope, className: "bg-[#e3f5fc] text-[#087EBD]" },
  pharmacist: { label: "Pharmacy", icon: Pill, className: "bg-[#dcf6f2] text-[#007a73]" },
  lab_technician: { label: "Lab Tech", icon: FlaskConical, className: "bg-[#e6f0ff] text-[#082B59]" },
  salary: { label: "Salary", icon: Wallet, className: "bg-[#e0f2fe] text-[#0369a1]" },
  manual: { label: "Expense", icon: Receipt, className: "bg-[#eaf1fa] text-[#082B59]" },
};

export function SourceBadge({ source, category }) {
  const key = source === "manual" && String(category || "").toLowerCase() === "salary" ? "salary" : source;
  const meta = SOURCE_META[key] || SOURCE_META.manual;
  const Icon = meta.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold ${meta.className}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
      {meta.label}
    </span>
  );
}

export function StatusPill({ status }) {
  const normalized = String(status || "").toLowerCase();
  const className =
    normalized === "active" || normalized === "paid"
      ? "bg-[#e0f7ee] text-[#0f7a4f]"
      : normalized === "pending" || normalized === "partial"
        ? "bg-[#e3f5fc] text-[#087EBD]"
        : "bg-slate-100 text-slate-600";
  const dotClass =
    normalized === "active" || normalized === "paid"
      ? "bg-[#00A99D]"
      : normalized === "pending" || normalized === "partial"
        ? "bg-[#087EBD]"
        : "bg-slate-400";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
      {normalized || "—"}
    </span>
  );
}

export function DetailItem({ label, value, mono = false, full = false }) {
  return (
    <div className={`rounded-xl border border-[#082B59]/10 bg-white/90 p-3.5 ${full ? "sm:col-span-2" : ""}`}>
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-1 break-words text-xs font-semibold text-[#082B59] ${mono ? "font-mono text-[11px]" : ""}`}>
        {value || "—"}
      </p>
    </div>
  );
}

export function CancelConfirmModal({ title, label, isSubmitting, error, onClose, onConfirm }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !isSubmitting) onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isSubmitting, onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[1100] flex h-screen w-screen items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
      role="presentation"
    >
      <section
        aria-labelledby="finance-cancel-title"
        aria-modal="true"
        className="w-full max-w-sm rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-2xl"
        role="dialog"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eaf1fa] text-[#082B59]">
          <Ban className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-[#082B59]" id="finance-cancel-title">
          {title}
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Are you sure you want to cancel <span className="font-semibold text-[#082B59]">{label}</span>? The record will remain in the audit log as cancelled.
        </p>
        {error && (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">
            {error}
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            className="flex-1 cursor-pointer rounded-full border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            disabled={isSubmitting}
            onClick={onClose}
            type="button"
          >
            Keep Active
          </button>
          <button
            className="flex-1 cursor-pointer rounded-full bg-[#082B59] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#051F42] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting}
            onClick={onConfirm}
            type="button"
          >
            {isSubmitting ? "Cancelling…" : "Confirm Cancel"}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
