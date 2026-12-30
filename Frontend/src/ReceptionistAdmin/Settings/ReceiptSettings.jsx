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
import { LoaderCircle, QrCode } from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

const inputClass =
  "superadmin-profile-input mt-2 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition";
const readOnlyInputClass =
  "superadmin-profile-input-readonly mt-2 w-full cursor-not-allowed rounded-xl border px-3.5 py-2.5 text-sm font-semibold outline-none";
const labelClass =
  "superadmin-profile-label block text-[10px] font-extrabold uppercase tracking-[0.12em]";

const ReceiptSettings = () => {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      api.get("/receipt-settings", { signal: controller.signal }),
      api.get("/admin/dashboard", { signal: controller.signal }).catch((err) => {
        if (controller.signal.aborted) throw err;
        return null;
      }),
    ])
      .then(([receiptResponse, dashboardResponse]) => {
        if (controller.signal.aborted) return;
        const data = receiptResponse.data || {};
        const branch = dashboardResponse?.data?.data?.branch || null;
        setForm({
          ...data,
          businessName: data.businessName || branch?.name || "Q Techx Hospital",
          phone: data.phone || branch?.mobile || "",
          email: data.email || branch?.email || "",
          gstin: data.gstin || branch?.gstNumber || "",
          address: data.address || branch?.address || "",
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load receipt settings:", error);
        toast.error(error.response?.data?.message || "Could not load receipt settings.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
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
      toast.success("Receipt logo uploaded.");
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
      toast.error(error.response?.data?.message || "Could not save receipt settings.");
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
    <main className="mx-auto w-full max-w-[1400px] space-y-6 pb-10">
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-[28px] border p-6 sm:p-8">
        <div aria-hidden="true" className="superadmin-profile-hero-ring absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full border-[34px]" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-gold absolute -bottom-28 right-1/3 -z-10 h-56 w-56 rounded-full blur-3xl" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-primary absolute -left-20 -top-24 -z-10 h-64 w-64 rounded-full blur-3xl" />

        <div className="relative max-w-2xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin/settings"
              className="superadmin-hero-secondary-button inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition"
            >
              <FiArrowLeft size={12} />
              Back to Settings
            </Link>
            <span className="superadmin-profile-role-badge rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em]">
              Billing &amp; Invoices
            </span>
          </div>

          <h1 className="superadmin-profile-hero-name text-2xl font-black tracking-tight sm:text-4xl">
            Receipt <span className="superadmin-dashboard-accent">Settings</span>
          </h1>
          <p className="superadmin-profile-hero-email text-xs leading-relaxed sm:text-sm">
            Configure your hospital logo, contact details, GSTIN, address, UPI QR preview, and footer note printed on patient invoices.
          </p>
        </div>
      </section>

      {loading || !form ? (
        <div role="status" className="superadmin-dashboard-panel space-y-5 rounded-3xl border p-6">
          <div className="superadmin-skeleton h-20 animate-pulse rounded-2xl" />
          <div className="superadmin-skeleton h-64 animate-pulse rounded-2xl" />
          <p className="superadmin-text-muted flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest">
            <LoaderCircle size={15} className="animate-spin" />
            Loading receipt settings...
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSave}
            className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6 lg:col-span-7"
          >
            <div className="superadmin-divider mb-5 flex items-center gap-3 border-b pb-4">
              <span className="superadmin-metric-slate flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <FiPrinter size={19} />
              </span>
              <div>
                <h2 className="superadmin-heading text-base font-extrabold tracking-tight">
                  Invoice Branding &amp; Details
                </h2>
                <p className="superadmin-text-muted mt-0.5 text-xs">
                  Changes reflect immediately in the live bill preview.
                </p>
              </div>
            </div>

            <div className="space-y-5">
              <div>
                <p className={`${labelClass} mb-2`}>Receipt Logo</p>
                <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                    {form.logoUrl ? (
                      <img
                        src={resolveMediaUrl(form.logoUrl)}
                        alt="Receipt logo"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <FiImage className="superadmin-icon-muted text-xl" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="superadmin-profile-primary-btn inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition hover:brightness-105">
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
                        onClick={() => setForm((prev) => ({ ...prev, logoUrl: "" }))}
                        className="superadmin-badge-danger inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition hover:opacity-85"
                      >
                        <FiTrash2 size={14} /> Remove
                      </button>
                    )}
                    <span className="superadmin-text-subtle text-[11px] font-medium">
                      PNG, JPG or WEBP · max 5 MB
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={labelClass}>Hospital / Branch Name</span>
                  <input
                    type="text"
                    required
                    readOnly
                    value={form.businessName}
                    title="Taken automatically from the logged-in branch"
                    className={readOnlyInputClass}
                  />
                  <p className="superadmin-text-subtle mt-1 text-[11px]">
                    Synced from your logged-in hospital branch.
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
                    placeholder="Compassionate Care · Trusted Excellence"
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>Contact Phone</span>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, phone: event.target.value }))
                    }
                    placeholder="Enter hospital contact number"
                    className={inputClass}
                  />
                  <p className="superadmin-text-subtle mt-1 text-[11px]">
                    Synced from your branch. You can override it for receipts.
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
                    placeholder="billing@qtechxhospital.in"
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
                    placeholder="www.qtechxhospital.in"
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
                  placeholder="Enter hospital address printed on invoices"
                  className={`${inputClass} resize-y`}
                />
              </label>

              <label className="block">
                <span className={labelClass}>Receipt Footer Message</span>
                <textarea
                  rows={2}
                  value={form.footerNote}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, footerNote: event.target.value }))
                  }
                  placeholder="Thank you for choosing Q Techx Hospital. Wishing you good health!"
                  className={`${inputClass} resize-y`}
                />
              </label>

              <div className="superadmin-heading grid gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 sm:grid-cols-2 text-xs font-bold">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(form.showGstBreakdown)}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, showGstBreakdown: event.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--color-primary)]"
                  />
                  Show GST (18%) Breakdown
                </label>
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(form.showDepositLine)}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, showDepositLine: event.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--color-primary)]"
                  />
                  Show Advance / Deposit Line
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
                  {saving ? "Saving..." : "Save Receipt Settings"}
                </button>
              </div>
            </div>
          </form>

          <aside className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6 lg:col-span-5 lg:sticky lg:top-24 lg:self-start">
            <div className="superadmin-divider mb-4 flex items-center justify-between border-b pb-3.5">
              <div>
                <h2 className="superadmin-heading text-xs font-extrabold uppercase tracking-wider">
                  Live Bill Preview
                </h2>
                <p className="superadmin-text-muted mt-0.5 text-[11px]">
                  Approximate printed receipt layout
                </p>
              </div>
              <span className="superadmin-metric-forest flex h-9 w-9 items-center justify-center rounded-xl">
                <FiPrinter size={16} />
              </span>
            </div>

            <div className="superadmin-heading rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)] p-5 text-xs">
              <div className="superadmin-divider border-b pb-4 text-center">
                {form.logoUrl && (
                  <img
                    src={resolveMediaUrl(form.logoUrl)}
                    alt="Preview logo"
                    className="mx-auto mb-2.5 h-12 object-contain"
                  />
                )}
                <h3 className="superadmin-heading text-base font-black">
                  {form.businessName || "Q Techx Hospital"}
                </h3>
                {form.tagline && (
                  <p className="superadmin-text-muted mt-0.5 text-[11px] font-medium">
                    {form.tagline}
                  </p>
                )}
                {form.address && (
                  <p className="superadmin-text-muted mt-1 text-[11px]">{form.address}</p>
                )}
                <p className="superadmin-text-muted mt-1 text-[11px]">
                  {[form.phone, form.email].filter(Boolean).join(" · ")}
                </p>
                {form.gstin && (
                  <p className="superadmin-table-cell-accent mt-1.5 inline-block rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-bold">
                    GSTIN: {form.gstin}
                  </p>
                )}
              </div>

              <div className="superadmin-divider space-y-2 border-b py-3.5">
                <div className="flex justify-between">
                  <span className="font-medium">Invoice #QT-00042 (OPD Consultation)</span>
                  <span className="font-bold tabular-nums">
                    ₹{sampleSubtotal.toLocaleString("en-IN")}
                  </span>
                </div>
                {form.showGstBreakdown && (
                  <div className="superadmin-text-muted flex justify-between">
                    <span>GST (18%)</span>
                    <span className="tabular-nums">₹{sampleGst.toLocaleString("en-IN")}</span>
                  </div>
                )}
                {form.showDepositLine && (
                  <div className="superadmin-text-muted flex justify-between">
                    <span>Registration / Deposit</span>
                    <span className="tabular-nums">₹{sampleDeposit.toLocaleString("en-IN")}</span>
                  </div>
                )}
              </div>

              <div className="flex justify-between py-3.5 text-sm font-black">
                <span>Total Payable</span>
                <span className="superadmin-header-accent-text tabular-nums">
                  ₹{sampleTotal.toLocaleString("en-IN")}
                </span>
              </div>

              {upiEnabled && upiId && (
                <div className="superadmin-divider border-t py-4 text-center">
                  <div className="mx-auto inline-flex h-[88px] w-[88px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm">
                    <QrCode className="superadmin-heading h-14 w-14" strokeWidth={1.5} />
                  </div>
                  <p className="superadmin-header-accent-text mt-2 font-mono text-[10.5px] font-bold">
                    UPI: {upiId}
                  </p>
                  <p className="superadmin-text-subtle mt-0.5 text-[10px]">
                    Scan QR on printed receipt
                  </p>
                </div>
              )}

              <div className="superadmin-divider superadmin-text-muted border-t pt-3 text-center text-[11px] italic">
                {form.footerNote || "Thank you for choosing Q Techx Hospital!"}
                {form.website && (
                  <p className="superadmin-header-accent-text mt-1 font-bold not-italic">
                    {form.website}
                  </p>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
};

export default ReceiptSettings;
