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
import api from "../../api";

const GST_SLABS = [
  { rate: 0, label: "0% Exempt", note: "Tax-exempt / zero-rated items" },
  { rate: 5, label: "5% Packaged / Food", note: "Standard food & scoop slab" },
  { rate: 12, label: "12% Retail Dairy", note: "Packaged dairy & frozen packs" },
  { rate: 18, label: "18% Standard GST", note: "Default desserts & catering slab" },
  { rate: 28, label: "28% Luxury / Special", note: "Premium & specialty slab" },
];

const inputClass =
  "mt-1.5 w-full rounded-xl border border-[#3B075B]/15 bg-[#FCF9FF] px-3.5 py-2.5 text-sm font-medium text-[#26033D] outline-none transition placeholder:text-[#9684A3] hover:border-[#3B075B]/30 focus:border-[#D4A017] focus:bg-white focus:ring-4 focus:ring-[#D4A017]/15";
const labelClass =
  "block text-[11px] font-bold uppercase tracking-[0.14em] text-[#563B65]";

const GstSettings = () => {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get("/gst-settings")
      .then(({ data }) => {
        if (active) setForm(data);
      })
      .catch((error) => {
        console.error("Failed to load GST settings:", error);
        toast.error(
          error.response?.data?.message || "Could not load GST settings."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const preview = useMemo(() => {
    const sampleBase = 1000;
    if (!form) {
      return {
        base: sampleBase,
        gst: 0,
        cgst: 0,
        sgst: 0,
        total: sampleBase,
        rate: 0,
      };
    }
    const rate = form.gstEnabled
      ? Math.max(0, Number(form.gstPercentage || 0))
      : 0;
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
      toast.error(
        error.response?.data?.message || "Could not save GST settings."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* ========== HERO HEADER ========== */}
      <header className="admin-dash-inventory-card relative isolate overflow-hidden rounded-3xl border px-6 py-6 text-white sm:px-8 sm:py-7">
        <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-[#FFD76A]/18 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-14 left-1/4 h-36 w-36 rounded-full bg-[#6A1686]/45 blur-3xl" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-28 h-72 w-72 rounded-full border border-[#FFD76A]/12"
        />

        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin/settings"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F8E7C2]/25 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F8E7C2] backdrop-blur-md transition hover:border-[#FFD76A]/55 hover:bg-white/18 hover:text-[#FFD76A]"
            >
              <FiArrowLeft size={12} /> Back to Settings
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD76A]/35 bg-[#D4A017]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFD76A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FFD76A]" />
              Taxation &amp; Compliance
            </span>
          </div>
          <h1 className="mt-2.5 text-2xl font-black tracking-tight sm:text-3xl">
            GST &amp; <span className="admin-dash-gold-text">Tax Settings</span>
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-[#F8E7C2]/80 sm:text-sm">
            Configure GST slabs, inclusive or exclusive pricing mode,
            CGST/SGST splits, GSTIN, and SAC code for your shop orders.
          </p>
        </div>
      </header>

      {loading || !form ? (
        <div className="admin-dash-panel flex flex-col items-center justify-center gap-4 rounded-2xl border py-28">
          <div className="h-11 w-11 animate-spin rounded-full border-4 border-[#3B075B]/15 border-t-[#D4A017]" />
          <p className="text-xs font-bold uppercase tracking-widest text-[#7A6889]">
            Loading GST Configuration...
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSave}
            className="admin-dash-panel overflow-hidden rounded-2xl border lg:col-span-8"
          >
            <div className="admin-dash-panel-head flex items-center gap-3 border-b px-5 py-4 sm:px-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-500 text-white shadow-sm">
                <FiFileText size={18} />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-[#26033D]">
                  Tax Configuration
                </h2>
                <p className="mt-0.5 text-xs text-[#6B5B78]">
                  Applied automatically across checkout and order receipts.
                </p>
              </div>
            </div>

            <div className="space-y-6 p-5 sm:p-6">
              {/* Enable GST Switch */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#3B075B]/12 bg-[#FAF7FC] p-4">
                <div>
                  <h3 className="text-sm font-extrabold text-[#26033D]">
                    Enable GST on Orders
                  </h3>
                  <p className="mt-0.5 text-xs text-[#6B5B78]">
                    Apply Goods &amp; Services Tax automatically during billing
                    and checkout.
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
                      form.gstEnabled
                        ? "bg-gradient-to-r from-[#3B075B] to-[#6A1686]"
                        : "bg-[#3B075B]/18"
                    }`}
                  >
                    <span
                      className={`absolute top-1 h-4 w-4 rounded-full shadow transition-all ${
                        form.gstEnabled
                          ? "left-6 bg-[#FFD76A]"
                          : "left-1 bg-white"
                      }`}
                    />
                  </span>
                  <span className="text-xs font-extrabold uppercase text-[#3B075B]">
                    {form.gstEnabled ? "Enabled" : "Disabled"}
                  </span>
                </button>
              </div>

              {/* GST Slab Option Cards */}
              <div
                className={
                  form.gstEnabled ? "" : "pointer-events-none opacity-45"
                }
              >
                <p className={`${labelClass} mb-3`}>Select GST Rate Slab</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {GST_SLABS.map((slab) => {
                    const selected = Number(form.gstPercentage) === slab.rate;
                    return (
                      <button
                        type="button"
                        key={slab.rate}
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            gstPercentage: slab.rate,
                          }))
                        }
                        className={`flex cursor-pointer flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                          selected
                            ? "border-[#D4A017] bg-gradient-to-br from-[#3B075B]/[0.06] to-[#FFD76A]/18 ring-2 ring-[#D4A017]/25"
                            : "border-[#3B075B]/12 bg-white hover:border-[#3B075B]/30"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="text-sm font-black text-[#26033D]">
                            {slab.label}
                          </span>
                          {selected && (
                            <FiCheckCircle className="text-[#A66B00]" />
                          )}
                        </div>
                        <span className="mt-1 text-[11px] text-[#6B5B78]">
                          {slab.note}
                        </span>
                      </button>
                    );
                  })}

                  <div className="rounded-2xl border border-[#3B075B]/12 bg-[#FAF7FC] p-3.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#563B65]">
                      Custom Rate (%)
                    </label>
                    <div className="mt-1.5 flex items-center gap-2">
                      <FiPercent className="shrink-0 text-[#50066F]" />
                      <input
                        type="number"
                        min="0"
                        max="50"
                        step="0.5"
                        value={form.gstPercentage}
                        onChange={(event) =>
                          setForm((prev) => ({
                            ...prev,
                            gstPercentage: event.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#3B075B]/15 bg-white px-2.5 py-1.5 text-sm font-bold text-[#26033D] outline-none focus:border-[#D4A017]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Tax Mode Option Cards */}
              <div
                className={
                  form.gstEnabled ? "" : "pointer-events-none opacity-45"
                }
              >
                <p className={`${labelClass} mb-3`}>Tax Calculation Mode</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    {
                      value: "Exclusive",
                      title: "Exclusive (Add GST on top)",
                      desc: "GST is calculated on the order subtotal and added to total payable.",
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
                        onClick={() =>
                          setForm((prev) => ({ ...prev, taxMode: mode.value }))
                        }
                        className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                          selected
                            ? "border-[#D4A017] bg-gradient-to-br from-[#3B075B]/[0.06] to-[#FFD76A]/18 ring-2 ring-[#D4A017]/25"
                            : "border-[#3B075B]/12 bg-white hover:border-[#3B075B]/30"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-extrabold text-[#26033D]">
                            {mode.title}
                          </span>
                          {selected && (
                            <FiCheckCircle className="text-[#A66B00]" />
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[#6B5B78]">
                          {mode.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* GSTIN & SAC */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={labelClass}>Company GSTIN (Optional)</span>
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
                      setForm((prev) => ({
                        ...prev,
                        sacCode: event.target.value,
                      }))
                    }
                    placeholder="e.g. 2105"
                    className={`${inputClass} font-mono`}
                  />
                </label>
              </div>

              {/* Split & Charge Checkboxes */}
              <div className="flex flex-wrap gap-5 rounded-2xl border border-[#3B075B]/10 bg-[#FAF7FC] p-4 text-xs font-bold text-[#26033D]">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(form.splitCgstSgst)}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        splitCgstSgst: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#50066F]"
                  />
                  Split into CGST + SGST (50/50)
                </label>

                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(form.applyOnDriver)}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        applyOnDriver: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#50066F]"
                  />
                  Apply GST on Delivery Charges
                </label>

                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(form.applyOnAccessories)}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        applyOnAccessories: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#50066F]"
                  />
                  Apply GST on Toppings &amp; Add-ons
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#3B075B]/[0.08] pt-4">
                <Link
                  to="/admin/settings"
                  className="inline-flex items-center justify-center rounded-xl border border-[#3B075B]/20 px-4 py-2.5 text-xs font-bold text-[#563B65] transition hover:bg-[#FAF7FC]"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={saving}
                  className="admin-dash-cta-gold inline-flex cursor-pointer items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:opacity-60"
                >
                  <FiSave size={14} />
                  {saving ? "Saving..." : "Save GST Options"}
                </button>
              </div>
            </div>
          </form>

          {/* ========== LIVE GST PREVIEW ========== */}
          <aside className="admin-dash-panel overflow-hidden rounded-2xl border lg:col-span-4 lg:sticky lg:top-24 lg:self-start">
            <div className="admin-dash-panel-head flex items-center justify-between border-b px-5 py-4">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#26033D]">
                  Sample Order Preview
                </h2>
                <p className="mt-0.5 text-[11px] text-[#6B5B78]">
                  Calculated on ₹1,000 order subtotal
                </p>
              </div>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3B075B]/[0.07] text-[#3B075B]">
                <FiFileText size={15} />
              </span>
            </div>

            <div className="p-5">
              <div className="space-y-3 rounded-2xl border border-dashed border-[#3B075B]/25 bg-[#FAF7FC] p-4 text-xs text-[#3B075B]">
                <div className="flex justify-between">
                  <span>Sample Order Subtotal</span>
                  <span className="font-bold text-[#26033D] tabular-nums">
                    ₹{preview.base.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex justify-between text-[#6B5B78]">
                  <span>Tax Mode</span>
                  <span className="font-bold text-[#3B075B]">
                    {form.gstEnabled ? form.taxMode : "Disabled"}
                  </span>
                </div>
                <div className="flex justify-between text-[#563B65]">
                  <span>
                    GST ({preview.rate}%
                    {form.taxMode === "Inclusive" && form.gstEnabled
                      ? " incl."
                      : ""}
                    )
                  </span>
                  <span className="font-bold tabular-nums">
                    ₹{preview.gst.toLocaleString("en-IN")}
                  </span>
                </div>
                {form.splitCgstSgst && form.gstEnabled && preview.rate > 0 && (
                  <>
                    <div className="flex justify-between pl-3 text-[11px] text-[#7A6889]">
                      <span>CGST ({preview.rate / 2}%)</span>
                      <span className="tabular-nums">
                        ₹{preview.cgst.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="flex justify-between pl-3 text-[11px] text-[#7A6889]">
                      <span>SGST ({preview.rate / 2}%)</span>
                      <span className="tabular-nums">
                        ₹{preview.sgst.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex justify-between border-t border-[#3B075B]/15 pt-3 text-sm font-black text-[#26033D]">
                  <span>Customer Total</span>
                  <span className="tabular-nums">
                    ₹{preview.total.toLocaleString("en-IN")}
                  </span>
                </div>
                {form.sacCode && (
                  <p className="inline-block rounded-md bg-[#3B075B]/[0.06] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#50066F]">
                    HSN/SAC: {form.sacCode}
                  </p>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

export default GstSettings;
