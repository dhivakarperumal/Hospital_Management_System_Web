import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiArrowLeft,
  FiImage,
  FiPrinter,
  FiSave,
  FiTrash2,
  FiUpload,
} from "react-icons/fi";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { QRCodeSVG } from "qrcode.react";

const inputClass =
  "mt-1.5 w-full rounded-xl border border-[#3B075B]/15 bg-[#FCF9FF] px-3.5 py-2.5 text-sm font-medium text-[#26033D] outline-none transition placeholder:text-[#9684A3] hover:border-[#3B075B]/30 focus:border-[#D4A017] focus:bg-white focus:ring-4 focus:ring-[#D4A017]/15";
const readOnlyInputClass =
  "mt-1.5 w-full cursor-not-allowed rounded-xl border border-[#3B075B]/10 bg-[#3B075B]/[0.04] px-3.5 py-2.5 text-sm font-semibold text-[#6B5B78] outline-none";
const labelClass =
  "block text-[11px] font-bold uppercase tracking-[0.14em] text-[#563B65]";

const ReceiptSettings = () => {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get("/receipt-settings"),
      api.get("/users/me"),
    ])
      .then(async ([receiptResponse, meResponse]) => {
        if (!active) return;
        const data = receiptResponse.data;
        let branch = null;
        const branchId = meResponse.data?.branch_id;
        if (branchId) {
          try {
            const branchResponse = await api.get(`/branches/${branchId}`);
            branch = branchResponse.data;
          } catch (error) {
            console.error("Failed to load shop branch:", error);
          }
        }
        if (!branch) {
          try {
            const branchesResponse = await api.get("/branches");
            const payload = branchesResponse.data;
            const list = Array.isArray(payload)
              ? payload
              : (Array.isArray(payload?.shops) ? payload.shops : (payload?.branches || []));
            branch = list.find((item) => item.status === "active" || item.status === "Active") || list[0] || null;
          } catch (error) {
            console.error("Failed to load branch list:", error);
          }
        }
        if (!active) return;
        setForm({
          ...data,
          businessName:
            branch?.shopName ||
            branch?.shop_name ||
            meResponse.data?.shop_name ||
            data.businessName ||
            "",
          phone: branch?.mobile || meResponse.data?.phone || data.phone || "",
          email: branch?.email || meResponse.data?.email || data.email || "",
          gstin: branch?.gst_number || branch?.gstin || data.gstin || "",
          address: branch?.address || data.address || "",
        });
      })
      .catch((error) => {
        console.error("Failed to load receipt settings:", error);
        toast.error(
          error.response?.data?.message || "Could not load receipt settings."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Logo image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    const payload = new FormData();
    payload.append("image", file);
    setUploadingLogo(true);
    try {
      const { data } = await api.post("/uploads/image", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setForm((prev) => ({ ...prev, logoUrl: data.url }));
      toast.success("Logo uploaded.");
    } catch (error) {
      console.error("Failed to upload receipt logo:", error);
      toast.error(error.response?.data?.message || "Could not upload logo.");
    } finally {
      setUploadingLogo(false);
      event.target.value = "";
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!form || saving) return;

    setSaving(true);
    try {
      const { data } = await api.put("/receipt-settings", form);
      setForm(data);
      toast.success("Receipt settings saved.");
    } catch (error) {
      console.error("Failed to save receipt settings:", error);
      toast.error(
        error.response?.data?.message || "Could not save receipt settings."
      );
    } finally {
      setSaving(false);
    }
  };

  const sampleSubtotal = 650;
  const sampleGst = form?.showGstBreakdown ? Math.round(sampleSubtotal * 0.18) : 0;
  const sampleDeposit = form?.showDepositLine ? 100 : 0;
  const sampleTotal = sampleSubtotal + sampleGst + sampleDeposit;
  const upiEnabled = Boolean(form?.paymentMethods?.upiPayments);
  const upiId = String(form?.paymentMethods?.upiId || "").trim();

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
              Billing &amp; Invoices
            </span>
          </div>
          <h1 className="mt-2.5 text-2xl font-black tracking-tight sm:text-3xl">
            Receipt <span className="admin-dash-gold-text">Settings</span>
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-[#F8E7C2]/80 sm:text-sm">
            Configure your shop logo, contact details, GSTIN, address, and
            footer note printed on customer order receipts.
          </p>
        </div>
      </header>

      {loading || !form ? (
        <div className="admin-dash-panel flex flex-col items-center justify-center gap-4 rounded-2xl border py-28">
          <div className="h-11 w-11 animate-spin rounded-full border-4 border-[#3B075B]/15 border-t-[#D4A017]" />
          <p className="text-xs font-bold uppercase tracking-widest text-[#7A6889]">
            Loading Receipt Settings...
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* ========== FORM ========== */}
          <form
            onSubmit={handleSave}
            className="admin-dash-panel overflow-hidden rounded-2xl border lg:col-span-7"
          >
            <div className="admin-dash-panel-head flex items-center gap-3 border-b px-5 py-4 sm:px-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-sky-500 text-white shadow-sm">
                <FiPrinter size={18} />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-[#26033D]">
                  Invoice Branding &amp; Details
                </h2>
                <p className="mt-0.5 text-xs text-[#6B5B78]">
                  Changes reflect immediately in the live bill preview.
                </p>
              </div>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              <div>
                <p className={`${labelClass} mb-2`}>Receipt Logo</p>
                <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#3B075B]/12 bg-[#FAF7FC] p-3.5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#3B075B]/15 bg-white">
                    {form.logoUrl ? (
                      <img
                        src={resolveMediaUrl(form.logoUrl)}
                        alt="Receipt logo"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <FiImage className="text-xl text-[#9684A3]" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#26033D] to-[#50066F] px-3.5 py-2 text-xs font-bold text-[#FFD76A] shadow-sm transition hover:brightness-110">
                      <FiUpload size={14} />
                      {uploadingLogo ? "Uploading..." : "Upload Logo"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </label>
                    {form.logoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, logoUrl: "" }))
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50"
                      >
                        <FiTrash2 size={14} /> Remove
                      </button>
                    )}
                    <span className="text-[11px] font-medium text-[#7A6889]">
                      PNG, JPG or WEBP · max 5 MB
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={labelClass}>Business / Shop Name</span>
                  <input
                    type="text"
                    required
                    readOnly
                    value={form.businessName}
                    title="Taken automatically from the logged-in account"
                    className={readOnlyInputClass}
                  />
                  <p className="mt-1 text-[11px] text-[#7A6889]">
                    Synced from your logged-in shop account.
                  </p>
                </label>

                <label className="block">
                  <span className={labelClass}>Tagline</span>
                  <input
                    type="text"
                    value={form.tagline}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, tagline: event.target.value }))
                    }
                    placeholder="100% Fresh · Taste of Italy"
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>Contact Phone</span>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        phone: event.target.value,
                      }))
                    }
                    placeholder="Enter shop contact number"
                    className={inputClass}
                  />
                  <p className="mt-1 text-[11px] text-[#7A6889]">
                    Synced from your shop branch. You can update it for this receipt.
                  </p>
                </label>

                <label className="block">
                  <span className={labelClass}>Contact Email</span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, email: event.target.value }))
                    }
                    placeholder="orders@micmonaco.in"
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>Website</span>
                  <input
                    type="text"
                    value={form.website}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, website: event.target.value }))
                    }
                    placeholder="www.micmonaco.in"
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>GSTIN / Tax ID</span>
                  <input
                    type="text"
                    value={form.gstin}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        gstin: event.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="Optional e.g. 33AAACD1234E1Z5"
                    className={`${inputClass} font-mono uppercase`}
                  />
                </label>
              </div>

              <label className="block">
                <span className={labelClass}>Registered Address</span>
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, address: event.target.value }))
                  }
                  placeholder="Enter your shop address printed on receipts"
                  className={`${inputClass} resize-y`}
                />
              </label>

              <label className="block">
                <span className={labelClass}>Receipt Footer Message</span>
                <textarea
                  rows={2}
                  value={form.footerNote}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      footerNote: event.target.value,
                    }))
                  }
                  placeholder="Thank you for choosing MIC Monaco Ice Cream!"
                  className={`${inputClass} resize-y`}
                />
              </label>

              <div className="grid gap-3 rounded-2xl border border-[#3B075B]/10 bg-[#FAF7FC] p-4 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-[#26033D]">
                  <input
                    type="checkbox"
                    checked={Boolean(form.showGstBreakdown)}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        showGstBreakdown: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#50066F]"
                  />
                  Show GST (18%) Breakdown
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-[#26033D]">
                  <input
                    type="checkbox"
                    checked={Boolean(form.showDepositLine)}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        showDepositLine: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#50066F]"
                  />
                  Show Container Deposit Line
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
                  {saving ? "Saving..." : "Save Receipt Settings"}
                </button>
              </div>
            </div>
          </form>

          {/* ========== LIVE RECEIPT PREVIEW ========== */}
          <aside className="admin-dash-panel overflow-hidden rounded-2xl border lg:col-span-5 lg:sticky lg:top-24 lg:self-start">
            <div className="admin-dash-panel-head flex items-center justify-between border-b px-5 py-4">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#26033D]">
                  Live Bill Preview
                </h2>
                <p className="mt-0.5 text-[11px] text-[#6B5B78]">
                  Approximate printed receipt layout
                </p>
              </div>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3B075B]/[0.07] text-[#3B075B]">
                <FiPrinter size={15} />
              </span>
            </div>

            <div className="p-5">
              <div className="rounded-2xl border border-dashed border-[#3B075B]/25 bg-[#FAF7FC] p-5 text-xs text-[#3B075B]">
                <div className="border-b border-[#3B075B]/12 pb-4 text-center">
                  {form.logoUrl && (
                    <img
                      src={resolveMediaUrl(form.logoUrl)}
                      alt="Preview logo"
                      className="mx-auto mb-2.5 h-12 object-contain"
                    />
                  )}
                  <h3 className="text-base font-black text-[#26033D]">
                    {form.businessName || "MIC Monaco Ice Cream Shop"}
                  </h3>
                  {form.tagline && (
                    <p className="mt-0.5 text-[11px] font-medium text-[#6B5B78]">
                      {form.tagline}
                    </p>
                  )}
                  {form.address && (
                    <p className="mt-1 text-[11px] text-[#6B5B78]">
                      {form.address}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-[#6B5B78]">
                    {[form.phone, form.email].filter(Boolean).join(" · ")}
                  </p>
                  {form.gstin && (
                    <p className="mt-1.5 inline-block rounded-md bg-[#3B075B]/[0.06] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#3B075B]">
                      GSTIN: {form.gstin}
                    </p>
                  )}
                </div>

                <div className="space-y-2 border-b border-[#3B075B]/12 py-3.5">
                  <div className="flex justify-between">
                    <span className="font-medium">
                      Order #MM-00042 (2 Gelato Tubs)
                    </span>
                    <span className="font-bold text-[#26033D] tabular-nums">
                      ₹{sampleSubtotal.toLocaleString("en-IN")}
                    </span>
                  </div>
                  {form.showGstBreakdown && (
                    <div className="flex justify-between text-[#6B5B78]">
                      <span>GST (18%)</span>
                      <span className="tabular-nums">
                        ₹{sampleGst.toLocaleString("en-IN")}
                      </span>
                    </div>
                  )}
                  {form.showDepositLine && (
                    <div className="flex justify-between text-[#6B5B78]">
                      <span>Cooler Container Deposit</span>
                      <span className="tabular-nums">
                        ₹{sampleDeposit.toLocaleString("en-IN")}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex justify-between py-3.5 text-sm font-black text-[#26033D]">
                  <span>Total Payable</span>
                  <span className="tabular-nums">
                    ₹{sampleTotal.toLocaleString("en-IN")}
                  </span>
                </div>

                {upiEnabled && upiId && (
                  <div className="border-t border-[#3B075B]/12 py-4 text-center">
                    <QRCodeSVG
                      value={`upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(form.businessName || "MIC Monaco Ice Cream Shop")}&am=${sampleTotal}`}
                      size={88}
                      level="M"
                      className="mx-auto rounded-lg bg-white p-1"
                    />
                    <p className="mt-2 text-[10.5px] font-bold text-[#50066F]">UPI: {upiId}</p>
                  </div>
                )}

                <div className="border-t border-[#3B075B]/12 pt-3 text-center text-[11px] italic text-[#6B5B78]">
                  {form.footerNote || "Thank you for choosing MIC Monaco!"}
                  {form.website && (
                    <p className="mt-1 not-italic font-bold text-[#50066F]">
                      {form.website}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

export default ReceiptSettings;
