import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiArrowLeft,
  FiCheckCircle,
  FiFileText,
  FiPercent,
  FiSave,
} from "react-icons/fi";
import { LoaderCircle } from "lucide-react";
import api from "../../api";

const GST_SLABS = [
  { rate: 0, label: "0% Exempt", note: "Core healthcare & exempt services" },
  { rate: 5, label: "5% Essential", note: "Essential medicines & supplies" },
  { rate: 12, label: "12% Medical Goods", note: "Selected diagnostic & pharmacy items" },
  { rate: 18, label: "18% Standard GST", note: "Cosmetic, room & service slabs" },
  { rate: 28, label: "28% Special Slab", note: "Special taxable categories" },
];

const inputClass =
  "superadmin-profile-input mt-2 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition";
const labelClass =
  "superadmin-profile-label block text-[10px] font-extrabold uppercase tracking-[0.12em]";

const GstSettings = () => {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api
      .get("/gst-settings", { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setForm(data);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load GST settings:", error);
        toast.error(error.response?.data?.message || "Could not load GST settings.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const preview = useMemo(() => {
    const sampleBase = 1000;
    if (!form) {
      return { base: sampleBase, gst: 0, cgst: 0, sgst: 0, total: sampleBase, rate: 0 };
    }
    const rate = form.gstEnabled ? Math.max(0, Number(form.gstPercentage || 0)) : 0;
    const gst =
      rate > 0
        ? form.taxMode === "Inclusive"
          ? Math.round(sampleBase - sampleBase / (1 + rate / 100))
          : Math.round((sampleBase * rate) / 100)
        : 0;
    const cgst = form.splitCgstSgst ? Math.round(gst / 2) : 0;
    const sgst = form.splitCgstSgst ? gst - cgst : 0;
    const total = form.taxMode === "Inclusive" ? sampleBase : sampleBase + gst;
    return { base: sampleBase, gst, cgst, sgst, total, rate };
  }, [form]);

  const handleSave = async (event) => {
    event.preventDefault();
    if (!form || saving) return;

    setSaving(true);
    try {
      const { data } = await api.put("/gst-settings", form);
      setForm(data);
      toast.success("GST & tax settings saved.");
    } catch (error) {
      console.error("Failed to save GST settings:", error);
      toast.error(error.response?.data?.message || "Could not save GST settings.");
    } finally {
      setSaving(false);
    }
  };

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
                Taxation &amp; Compliance
              </span>
            </div>

            <h1 className="superadmin-profile-hero-name text-2xl font-black tracking-tight sm:text-4xl">
              GST &amp; <span className="superadmin-dashboard-accent">Tax Settings</span>
            </h1>
            <p className="superadmin-profile-hero-email text-xs leading-relaxed sm:text-sm">
              Configure GST slabs, inclusive or exclusive pricing mode, CGST/SGST splits, GSTIN, and HSN/SAC code for hospital billing.
            </p>
          </div>

          {form && (
            <div className="superadmin-settings-hero-pill flex min-w-[180px] items-center gap-3.5 rounded-2xl border px-4 py-3.5 backdrop-blur-md">
              <span className="superadmin-profile-code-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <FiPercent size={20} />
              </span>
              <div>
                <p className="superadmin-profile-hero-name text-lg font-black leading-none tabular-nums">
                  {form.gstEnabled ? `${preview.rate}%` : "OFF"}
                </p>
                <p className="superadmin-profile-hero-meta mt-1 text-[10px] font-bold uppercase tracking-[0.14em]">
                  {form.gstEnabled ? form.taxMode : "Tax Disabled"}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {loading || !form ? (
        <div role="status" className="superadmin-dashboard-panel space-y-5 rounded-3xl border p-6">
          <div className="superadmin-skeleton h-20 animate-pulse rounded-2xl" />
          <div className="superadmin-skeleton h-48 animate-pulse rounded-2xl" />
          <p className="superadmin-text-muted flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest">
            <LoaderCircle size={15} className="animate-spin" />
            Loading GST configuration...
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSave}
            className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6 lg:col-span-8"
          >
            <div className="superadmin-divider mb-5 flex items-center gap-3 border-b pb-4">
              <span className="superadmin-metric-gold flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <FiFileText size={19} />
              </span>
              <div>
                <h2 className="superadmin-heading text-base font-extrabold tracking-tight">
                  Tax Configuration
                </h2>
                <p className="superadmin-text-muted mt-0.5 text-xs">
                  Applied automatically across billing invoices and pharmacy receipts.
                </p>
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
                <div>
                  <h3 className="superadmin-heading text-sm font-extrabold">
                    Enable GST on Bills
                  </h3>
                  <p className="superadmin-text-muted mt-0.5 text-xs">
                    Apply Goods &amp; Services Tax automatically during billing and checkout.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(form.gstEnabled)}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      gstEnabled: !prev.gstEnabled,
                      gstPercentage:
                        !prev.gstEnabled && Number(prev.gstPercentage) === 0
                          ? 18
                          : prev.gstPercentage,
                    }))
                  }
                  className="inline-flex cursor-pointer items-center gap-2.5"
                >
                  <span
                    className={`relative h-6 w-11 rounded-full transition-colors ${
                      form.gstEnabled ? "bg-[var(--color-primary)]" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all ${
                        form.gstEnabled ? "left-6" : "left-1"
                      }`}
                    />
                  </span>
                  <span className="superadmin-heading text-xs font-extrabold uppercase">
                    {form.gstEnabled ? "Enabled" : "Disabled"}
                  </span>
                </button>
              </div>

              <div className={form.gstEnabled ? "" : "pointer-events-none opacity-45"}>
                <p className={`${labelClass} mb-3`}>Select GST Rate Slab</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {GST_SLABS.map((slab) => {
                    const selected = Number(form.gstPercentage) === slab.rate;
                    return (
                      <button
                        type="button"
                        key={slab.rate}
                        onClick={() => setForm((prev) => ({ ...prev, gstPercentage: slab.rate }))}
                        className={`flex cursor-pointer flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                          selected
                            ? "border-[var(--color-primary)] bg-[var(--color-primary)]/5 ring-2 ring-[var(--color-primary)]/15"
                            : "border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]/40"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="superadmin-heading text-sm font-black">
                            {slab.label}
                          </span>
                          {selected && (
                            <FiCheckCircle className="superadmin-header-accent-text" />
                          )}
                        </div>
                        <span className="superadmin-text-muted mt-1 text-[11px]">
                          {slab.note}
                        </span>
                      </button>
                    );
                  })}

                  <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5">
                    <label className="superadmin-profile-label block text-[10px] font-extrabold uppercase tracking-wider">
                      Custom Rate (%)
                    </label>
                    <div className="mt-1.5 flex items-center gap-2">
                      <FiPercent className="superadmin-header-accent-text shrink-0" />
                      <input
                        type="number"
                        min="0"
                        max="50"
                        step="0.5"
                        value={form.gstPercentage}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, gstPercentage: event.target.value }))
                        }
                        className="superadmin-profile-input w-full rounded-xl border px-2.5 py-1.5 text-sm font-bold outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className={form.gstEnabled ? "" : "pointer-events-none opacity-45"}>
                <p className={`${labelClass} mb-3`}>Tax Calculation Mode</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    {
                      value: "Exclusive",
                      title: "Exclusive (Add GST on top)",
                      desc: "GST is calculated on the invoice subtotal and added to total payable.",
                    },
                    {
                      value: "Inclusive",
                      title: "Inclusive (Included in price)",
                      desc: "GST is extracted from the listed price without increasing the total.",
                    },
                  ].map((mode) => {
                    const selected = form.taxMode === mode.value;
                    return (
                      <button
                        type="button"
                        key={mode.value}
                        onClick={() => setForm((prev) => ({ ...prev, taxMode: mode.value }))}
                        className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                          selected
                            ? "border-[var(--color-primary)] bg-[var(--color-primary)]/5 ring-2 ring-[var(--color-primary)]/15"
                            : "border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]/40"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="superadmin-heading text-sm font-extrabold">
                            {mode.title}
                          </span>
                          {selected && (
                            <FiCheckCircle className="superadmin-header-accent-text" />
                          )}
                        </div>
                        <p className="superadmin-text-muted mt-1 text-xs">{mode.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={labelClass}>Hospital GSTIN (Optional)</span>
                  <input
                    type="text"
                    value={form.gstin || ""}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        gstin: event.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="e.g. 33AAACD1234E1Z5"
                    className={`${inputClass} font-mono uppercase`}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>HSN / SAC Code</span>
                  <input
                    type="text"
                    value={form.sacCode || ""}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, sacCode: event.target.value }))
                    }
                    placeholder="e.g. 9993"
                    className={`${inputClass} font-mono`}
                  />
                </label>
              </div>

              <div className="superadmin-heading flex flex-wrap gap-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs font-bold">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(form.splitCgstSgst)}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, splitCgstSgst: event.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--color-primary)]"
                  />
                  Split into CGST + SGST (50/50)
                </label>

                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(form.applyOnDriver)}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, applyOnDriver: event.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--color-primary)]"
                  />
                  Apply GST on Delivery / Pickup Charges
                </label>

                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(form.applyOnAccessories)}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, applyOnAccessories: event.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--color-primary)]"
                  />
                  Apply GST on Additional Consumables
                </label>
              </div>

              <div className="superadmin-divider flex flex-wrap items-center justify-end gap-3 border-t pt-5">
                <Link
                  to="/admin/settings"
                  className="superadmin-action-pill inline-flex items-center justify-center rounded-xl border px-4 py-2.5 text-xs font-bold transition"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={saving}
                  className="superadmin-profile-primary-btn inline-flex cursor-pointer items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:opacity-60"
                >
                  {saving ? <LoaderCircle size={14} className="animate-spin" /> : <FiSave size={14} />}
                  {saving ? "Saving..." : "Save GST Options"}
                </button>
              </div>
            </div>
          </form>

          <aside className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6 lg:col-span-4 lg:sticky lg:top-24 lg:self-start">
            <div className="superadmin-divider mb-4 flex items-center justify-between border-b pb-3.5">
              <div>
                <h2 className="superadmin-heading text-xs font-extrabold uppercase tracking-wider">
                  Sample Bill Preview
                </h2>
                <p className="superadmin-text-muted mt-0.5 text-[11px]">
                  Calculated on ₹1,000 invoice subtotal
                </p>
              </div>
              <span className="superadmin-metric-slate flex h-9 w-9 items-center justify-center rounded-xl">
                <FiFileText size={16} />
              </span>
            </div>

            <div className="superadmin-heading space-y-3 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs">
              <div className="flex justify-between">
                <span className="superadmin-text-muted">Sample Subtotal</span>
                <span className="font-bold tabular-nums">
                  ₹{preview.base.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="superadmin-text-muted">Tax Mode</span>
                <span className="font-bold">
                  {form.gstEnabled ? form.taxMode : "Disabled"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="superadmin-text-muted">
                  GST ({preview.rate}%{form.taxMode === "Inclusive" && form.gstEnabled ? " incl." : ""})
                </span>
                <span className="font-bold tabular-nums">
                  ₹{preview.gst.toLocaleString("en-IN")}
                </span>
              </div>
              {form.splitCgstSgst && form.gstEnabled && preview.rate > 0 && (
                <>
                  <div className="superadmin-text-subtle flex justify-between pl-3 text-[11px]">
                    <span>CGST ({preview.rate / 2}%)</span>
                    <span className="tabular-nums">₹{preview.cgst.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="superadmin-text-subtle flex justify-between pl-3 text-[11px]">
                    <span>SGST ({preview.rate / 2}%)</span>
                    <span className="tabular-nums">₹{preview.sgst.toLocaleString("en-IN")}</span>
                  </div>
                </>
              )}
              <div className="superadmin-divider flex justify-between border-t pt-3 text-sm font-black">
                <span>Patient Total</span>
                <span className="superadmin-header-accent-text tabular-nums">
                  ₹{preview.total.toLocaleString("en-IN")}
                </span>
              </div>
              {form.sacCode && (
                <p className="superadmin-table-cell-accent inline-block rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-bold">
                  HSN/SAC: {form.sacCode}
                </p>
              )}
            </div>
          </aside>
        </div>
      )}
    </main>
  );
};

export default GstSettings;
