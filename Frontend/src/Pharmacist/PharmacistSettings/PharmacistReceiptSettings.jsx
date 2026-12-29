import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  FileText,
  Image as ImageIcon,
  LoaderCircle,
  Printer,
  QrCode,
  ReceiptText,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

const inputClass =
  "mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-[#082B59] shadow-[0_2px_6px_-4px_rgba(8,43,89,0.08)] outline-none transition placeholder:text-slate-400 hover:border-[#00877F]/45 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15";
const textAreaClass =
  "mt-1.5 w-full resize-y rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-2.5 text-sm font-normal text-[#082B59] shadow-[0_2px_6px_-4px_rgba(8,43,89,0.08)] outline-none transition placeholder:text-slate-400 hover:border-[#00877F]/45 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15";
const labelClass = "block text-xs font-bold text-[#082B59]";

function IdentityPill({ icon: Icon, label, name, uuid, tone = "blue" }) {
  const toneClasses = tone === "teal"
    ? "border-[#00A99D]/25 bg-gradient-to-br from-[#f2fbf9] to-[#e1f6f2]/80 text-[#00877F]"
    : tone === "cyan"
      ? "border-[#087EBD]/25 bg-gradient-to-br from-[#f1f9fd] to-[#e0f1fa]/80 text-[#087EBD]"
      : "border-[#082B59]/15 bg-gradient-to-br from-[#f4f7fc] to-[#e5eefb]/80 text-[#082B59]";

  return (
    <div className={`rounded-2xl border p-3.5 ${toneClasses}`}>
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/90 shadow-xs">
          <Icon className="h-4 w-4" strokeWidth={2.1} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-75">{label}</p>
          <p className="truncate text-sm font-bold text-[#082B59]">{name || "Not linked"}</p>
        </div>
      </div>
      <p className="mt-2 truncate rounded-lg bg-white/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-600" title={uuid || "—"}>
        UUID: {uuid || "—"}
      </p>
    </div>
  );
}

const TOGGLE_FIELDS = [
  ["showLogo", "Show Logo"],
  ["showGstNumber", "Show GSTIN"],
  ["showDlNumber", "Show DL No."],
  ["showPharmacistName", "Show Pharmacist Name"],
  ["showPrescriptionId", "Show Prescription ID"],
  ["showPaymentHistory", "Show Payment History"],
  ["showUpiQr", "Show UPI Payment Box"],
];

export default function PharmacistReceiptSettings({ embedded = false }) {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/pharmacist/receipt-settings")
      .then(({ data }) => {
        if (active) setForm(data);
      })
      .catch((error) => {
        if (!active) return;
        const message = error.response?.data?.message || "Could not load receipt settings.";
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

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
      const { data } = await api.post("/pharmacist/receipt-settings/upload-logo", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setForm((prev) => ({ ...prev, logoUrl: data.url }));
      toast.success("Receipt logo uploaded.");
    } catch (error) {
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
      const { data } = await api.put("/pharmacist/receipt-settings", form);
      setForm(data);
      toast.success("Pharmacy receipt settings saved.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save receipt settings.");
    } finally {
      setSaving(false);
    }
  };

  const isThermal = form?.paperSize === "THERMAL_80";

  return (
    <div className="space-y-6 animate-in fade-in">
      {!embedded && (
        <header className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#082B59] via-[#085A8C] to-[#00877F] px-6 py-6 text-white shadow-[0_18px_40px_-20px_rgba(8,43,89,0.5)] sm:px-8">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <Link
              to="/pharmacist/settings"
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white/90 backdrop-blur-sm transition hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Settings
            </Link>
            <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.2em] text-[#7BE9DD]">
              Pharmacy Billing &amp; Print
            </p>
            <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Receipt Settings</h1>
            <p className="mt-2 max-w-2xl text-sm text-white/80">
              Customize your pharmacy invoice branding, GSTIN, drug license number, paper format, and footer message.
              All saved details automatically apply when viewing or printing bills.
            </p>
          </div>
        </header>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-[24px] border border-white/90 bg-white/90 py-20 text-xs font-bold uppercase tracking-widest text-[#082B59] shadow-sm">
          <LoaderCircle className="h-4 w-4 animate-spin text-[#00877F]" />
          Loading receipt settings…
        </div>
      ) : !form ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
          {loadError || "Receipt settings could not be loaded."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <form
            onSubmit={handleSave}
            className="overflow-hidden rounded-[24px] border border-white/90 bg-white/92 shadow-[0_16px_40px_-22px_rgba(8,43,89,0.28)] ring-1 ring-[#082B59]/10 backdrop-blur-md xl:col-span-7"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-[#f4f8fc] via-white to-[#eefaf7] px-5 py-4 sm:px-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#082B59] to-[#00877F] text-white shadow-sm">
                <ReceiptText className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-[#082B59]">Receipt Branding &amp; Layout</h2>
                <p className="text-xs text-slate-500">Reflected automatically on `/pharmacist/sales` and printed receipts.</p>
              </div>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              <section className="grid gap-3 md:grid-cols-3">
                <IdentityPill icon={Building2} label="Hospital" name={form.hospitalName} uuid={form.hospitalUuid} tone="blue" />
                <IdentityPill icon={ShieldCheck} label="Admin" name={form.adminName} uuid={form.adminUuid} tone="cyan" />
                <IdentityPill icon={UserRound} label="Pharmacist" name={form.pharmacistName} uuid={form.pharmacistId} tone="teal" />
              </section>

              <div>
                <p className={`${labelClass} mb-2`}>Receipt Logo</p>
                <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-[#00877F]/35 bg-[#f7fbfb] p-3.5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {form.logoUrl ? (
                      <img src={resolveMediaUrl(form.logoUrl)} alt="Receipt logo" className="h-full w-full object-contain" />
                    ) : (
                      <ImageIcon className="h-6 w-6 text-slate-400" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#082B59] to-[#00877F] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-95">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingLogo ? "Uploading…" : "Upload Logo"}
                      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoUpload} className="hidden" />
                    </label>
                    {form.logoUrl && (
                      <button
                        type="button"
                        onClick={() => updateField("logoUrl", "")}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    )}
                    <span className="text-[11px] text-slate-500">PNG, JPG, WEBP · max 5 MB</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className={labelClass}>
                  Pharmacy Name *
                  <input
                    type="text"
                    required
                    value={form.pharmacyName}
                    onChange={(e) => updateField("pharmacyName", e.target.value)}
                    placeholder="e.g. Vels Hospital Pharmacy"
                    className={inputClass}
                  />
                </label>

                <label className={labelClass}>
                  Tagline
                  <input
                    type="text"
                    value={form.tagline}
                    onChange={(e) => updateField("tagline", e.target.value)}
                    placeholder="Quality Medicines · Trusted Care"
                    className={inputClass}
                  />
                </label>

                <label className={labelClass}>
                  Phone Number
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    placeholder="+91 98765 43210"
                    className={inputClass}
                  />
                </label>

                <label className={labelClass}>
                  Email
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    placeholder="pharmacy@hospital.com"
                    className={inputClass}
                  />
                </label>

                <label className={labelClass}>
                  GSTIN / Tax ID
                  <input
                    type="text"
                    value={form.gstin}
                    onChange={(e) => updateField("gstin", e.target.value.toUpperCase())}
                    placeholder="33AAACD1234E1Z5"
                    className={`${inputClass} font-mono uppercase`}
                  />
                </label>

                <label className={labelClass}>
                  Drug License No. (DL No.)
                  <input
                    type="text"
                    value={form.dlNumber}
                    onChange={(e) => updateField("dlNumber", e.target.value.toUpperCase())}
                    placeholder="TN/CHN/20B/12345"
                    className={`${inputClass} font-mono uppercase`}
                  />
                </label>

                <label className={labelClass}>
                  Website
                  <input
                    type="text"
                    value={form.website}
                    onChange={(e) => updateField("website", e.target.value)}
                    placeholder="www.hospital.com"
                    className={inputClass}
                  />
                </label>

                <div>
                  <span className={labelClass}>Print Paper Size</span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {[
                      { value: "A4", label: "A4 Invoice", icon: FileText },
                      { value: "THERMAL_80", label: "80mm Thermal", icon: Printer },
                    ].map(({ value, label, icon: Icon }) => {
                      const active = form.paperSize === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => updateField("paperSize", value)}
                          className={`flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition ${
                            active
                              ? "border-[#00877F] bg-gradient-to-r from-[#082B59] to-[#00877F] text-white shadow-sm"
                              : "border-slate-200 bg-white text-[#082B59] hover:border-[#00877F]/50"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <label className={labelClass}>
                Pharmacy Address
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  placeholder="Enter full pharmacy address printed on bills"
                  className={textAreaClass}
                />
              </label>

              <label className={labelClass}>
                Terms &amp; Conditions
                <textarea
                  rows={2}
                  value={form.terms}
                  onChange={(e) => updateField("terms", e.target.value)}
                  placeholder="Goods once sold will not be taken back..."
                  className={textAreaClass}
                />
              </label>

              <label className={labelClass}>
                Footer Note
                <textarea
                  rows={2}
                  value={form.footerNote}
                  onChange={(e) => updateField("footerNote", e.target.value)}
                  placeholder="Thank you for visiting our pharmacy!"
                  className={textAreaClass}
                />
              </label>

              <div className="rounded-2xl border border-[#082B59]/10 bg-[#f6fafc] p-4">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[#082B59]">
                  Receipt Display Options
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {TOGGLE_FIELDS.map(([key, label]) => (
                    <label key={key} className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[#082B59]">
                      <input
                        type="checkbox"
                        checked={Boolean(form[key])}
                        onChange={(e) => updateField(key, e.target.checked)}
                        className="h-4 w-4 accent-[#00877F]"
                      />
                      {label}
                    </label>
                  ))}
                </div>
                {form.showUpiQr && (
                  <label className="mt-4 block text-xs font-bold text-[#082B59]">
                    UPI ID (shown on receipt)
                    <input
                      type="text"
                      value={form.upiId}
                      onChange={(e) => updateField("upiId", e.target.value)}
                      placeholder="hospital@upi"
                      className={`${inputClass} font-mono`}
                    />
                  </label>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#082B59] to-[#00877F] px-6 py-2.5 text-xs font-bold text-white shadow-[0_10px_22px_-10px_rgba(0,135,127,0.55)] transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {saving ? "Saving…" : "Save Receipt Settings"}
                </button>
              </div>
            </div>
          </form>

          <aside className="overflow-hidden rounded-[24px] border border-white/90 bg-white/92 shadow-[0_16px_40px_-22px_rgba(8,43,89,0.28)] ring-1 ring-[#082B59]/10 backdrop-blur-md xl:col-span-5 xl:sticky xl:top-24 xl:self-start">
            <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#f4f8fc] via-white to-[#eefaf7] px-5 py-4">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#082B59]">
                  Live Receipt Preview
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {isThermal ? "80mm thermal slip layout" : "A4 hospital invoice layout"}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e6f9f5] text-[#00877F]">
                <Printer className="h-4 w-4" />
              </span>
            </div>

            <div className="p-5">
              <div
                className={`mx-auto rounded-2xl border border-dashed border-slate-300 bg-white shadow-sm ${
                  isThermal ? "max-w-[290px] p-4 font-mono text-[11px]" : "overflow-hidden text-xs"
                }`}
              >
                {isThermal ? (
                  <div className="space-y-2 text-slate-800">
                    <div className="text-center">
                      {form.showLogo && form.logoUrl && (
                        <img src={resolveMediaUrl(form.logoUrl)} alt="Preview logo" className="mx-auto mb-2 h-11 object-contain" />
                      )}
                      <p className="text-sm font-black">{form.pharmacyName || "Hospital Pharmacy"}</p>
                      {form.tagline && <p className="text-[10px] text-slate-500">{form.tagline}</p>}
                      {form.address && <p className="mt-1 text-[10px] text-slate-500">{form.address}</p>}
                      {form.phone && <p className="text-[10px] text-slate-500">Ph: {form.phone}</p>}
                      {form.showGstNumber && form.gstin && <p className="mt-1 text-[10px] font-bold">GSTIN: {form.gstin}</p>}
                      {form.showDlNumber && form.dlNumber && <p className="text-[10px] font-bold">DL: {form.dlNumber}</p>}
                    </div>
                    <div className="border-t border-dashed border-slate-400 pt-2 text-[10px]">
                      <div className="flex justify-between"><span>INV:</span><span className="font-bold">PH-INV-0001</span></div>
                      <div className="flex justify-between"><span>Patient:</span><span>Sample Customer</span></div>
                      {form.showPrescriptionId && <div className="flex justify-between"><span>Rx ID:</span><span>PH-RX-0001</span></div>}
                      {form.showPharmacistName && <div className="flex justify-between"><span>Pharmacist:</span><span>{form.pharmacistName || "Staff"}</span></div>}
                    </div>
                    <div className="border-t border-dashed border-slate-400 pt-2 text-[10px]">
                      <div className="flex justify-between font-bold"><span>Paracetamol 500mg ×10</span><span>₹25.00</span></div>
                      <div className="flex justify-between font-bold"><span>Vitamin C ×5</span><span>₹40.00</span></div>
                    </div>
                    <div className="flex justify-between border-t border-dashed border-slate-400 pt-2 text-xs font-black">
                      <span>TOTAL</span><span>₹65.00</span>
                    </div>
                    {form.showUpiQr && form.upiId && (
                      <div className="rounded-lg border border-dashed border-slate-400 p-2 text-center text-[10px]">
                        <QrCode className="mx-auto h-8 w-8 text-slate-700" />
                        <p className="mt-1 font-bold">{form.upiId}</p>
                      </div>
                    )}
                    {form.terms && <p className="border-t border-dashed border-slate-300 pt-2 text-[9px] text-slate-500">{form.terms}</p>}
                    <p className="text-center text-[10px] italic text-slate-600">{form.footerNote}</p>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-start justify-between gap-3 bg-gradient-to-r from-[#082B59] via-[#085A8C] to-[#00877F] p-4 text-white">
                      <div className="flex min-w-0 items-center gap-3">
                        {form.showLogo && form.logoUrl && (
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1">
                            <img src={resolveMediaUrl(form.logoUrl)} alt="Preview logo" className="h-full w-full object-contain" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-black">{form.pharmacyName || "Hospital Pharmacy"}</p>
                          {form.tagline && <p className="truncate text-[10px] text-[#ccf4ed]">{form.tagline}</p>}
                          {form.address && <p className="mt-0.5 line-clamp-2 text-[10px] text-white/80">{form.address}</p>}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[9px] font-bold uppercase tracking-widest text-[#7BE9DD]">Invoice</p>
                        <p className="font-mono text-xs font-black">PH-INV-0001</p>
                      </div>
                    </div>

                    <div className="space-y-3 p-4">
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-600">
                        {form.phone && <span>Ph: {form.phone}</span>}
                        {form.email && <span>{form.email}</span>}
                        {form.showGstNumber && form.gstin && <span className="font-mono font-bold text-[#082B59]">GSTIN: {form.gstin}</span>}
                        {form.showDlNumber && form.dlNumber && <span className="font-mono font-bold text-[#00877F]">DL: {form.dlNumber}</span>}
                      </div>

                      <div className="flex justify-between rounded-xl bg-[#f4f8fc] px-3 py-2 text-[10px] text-slate-600">
                        <div>
                          <p className="font-bold text-[#082B59]">Sample Customer</p>
                          {form.showPrescriptionId && <p>Rx: PH-RX-0001</p>}
                        </div>
                        {form.showPharmacistName && (
                          <div className="text-right">
                            <p className="text-[9px] uppercase text-slate-400">Pharmacist</p>
                            <p className="font-bold text-[#082B59]">{form.pharmacistName || "Staff"}</p>
                          </div>
                        )}
                      </div>

                      <div className="overflow-hidden rounded-xl border border-slate-200">
                        <div className="grid grid-cols-[1fr_auto_auto] bg-[#082B59] px-3 py-1.5 text-[9.5px] font-bold uppercase text-white">
                          <span>Medicine</span>
                          <span className="px-3">Qty</span>
                          <span>Amount</span>
                        </div>
                        <div className="divide-y divide-slate-100 px-3 text-[10.5px]">
                          <div className="grid grid-cols-[1fr_auto_auto] py-1.5">
                            <span className="font-semibold text-[#082B59]">Paracetamol 500mg</span>
                            <span className="px-3 text-slate-500">10</span>
                            <span className="font-bold text-[#082B59]">₹25.00</span>
                          </div>
                          <div className="grid grid-cols-[1fr_auto_auto] py-1.5">
                            <span className="font-semibold text-[#082B59]">Vitamin C Tablet</span>
                            <span className="px-3 text-slate-500">5</span>
                            <span className="font-bold text-[#082B59]">₹40.00</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-end justify-between gap-3">
                        <div className="min-w-0 flex-1 text-[9.5px] text-slate-500">
                          {form.showUpiQr && form.upiId && (
                            <div className="inline-flex items-center gap-2 rounded-lg border border-dashed border-[#00877F]/50 bg-[#eefaf7] px-2.5 py-1.5 text-[#082B59]">
                              <QrCode className="h-5 w-5 text-[#00877F]" />
                              <span className="font-mono text-[9.5px] font-bold">{form.upiId}</span>
                            </div>
                          )}
                        </div>
                        <div className="w-36 rounded-xl border border-slate-200 bg-[#f8fafc] px-3 py-2 text-[10.5px]">
                          <div className="flex justify-between font-black text-[#082B59]">
                            <span>Total</span><span>₹65.00</span>
                          </div>
                          <div className="mt-0.5 flex justify-between font-bold text-[#00877F]">
                            <span>Paid</span><span>₹65.00</span>
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-dashed border-slate-300 pt-2.5 text-center text-[10px] text-slate-500">
                        {form.terms && <p className="mb-1 text-[9px]">{form.terms}</p>}
                        <p className="italic">{form.footerNote}</p>
                        {form.website && <p className="mt-0.5 font-bold text-[#082B59]">{form.website}</p>}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
