import { useState } from "react";
import { AlertTriangle, CheckCircle2, CreditCard, Droplets, FileCheck2, FlaskConical, Plus, Trash2 } from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../api";
import FormModal from "../Pharmacist/FormModal";

const BLOOD_CONTAINERS = [
  "EDTA (Purple Top)",
  "SST / Serum (Yellow Top)",
  "Sodium Fluoride (Grey Top)",
  "Sodium Citrate (Blue Top)",
  "Heparin (Green Top)",
  "Plain Red Top",
];

const URINE_CONTAINERS = [
  "Sterile Urine Container (60 mL)",
  "Plain Urine Cup",
  "24-Hour Urine Collection Can",
  "Boric Acid Transport Tube",
];

const DIAGNOSTIC_CONTAINERS = [
  "Digital Study / Film",
  "PACS Record",
  "Thermal Strip",
  "CD / Printed Report",
];

function nowLocalInput() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function toLocalDateTimeInput(value) {
  if (!value) return nowLocalInput();
  const raw = String(value).replace(" ", "T");
  return raw.slice(0, 16);
}

const fieldClass =
  "mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-[#082B59] outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15";
const labelClass = "block text-xs font-bold text-[#082B59]";

export function CollectSampleModal({ item, onClose, onSaved }) {
  const typeLower = String(item?.sampleType || "").toLowerCase();
  const catalogTestFee = item?.testFee !== null && item?.testFee !== undefined && Number.isFinite(Number(item.testFee))
    ? Number(item.testFee)
    : null;
  const containerOptions = typeLower.includes("urine")
    ? URINE_CONTAINERS
    : typeLower.includes("blood")
      ? BLOOD_CONTAINERS
      : DIAGNOSTIC_CONTAINERS;

  const [form, setForm] = useState({
    sampleVolumeMl: item?.sampleVolumeMl ? String(item.sampleVolumeMl) : "",
    containerId: item?.containerId || "",
    containerType: item?.containerType || containerOptions[0],
    collectedAt: item?.collectedAt ? toLocalDateTimeInput(item.collectedAt) : nowLocalInput(),
    resultDate: item?.resultDate ? toLocalDateTimeInput(item.resultDate) : nowLocalInput(),
    storageLocation: item?.storageLocation || "",
    collectionSite: item?.collectionSite || (typeLower.includes("urine") ? "Mid-stream clean catch" : "Antecubital vein"),
    reportAmount: catalogTestFee !== null
      ? catalogTestFee.toFixed(2)
      : item?.reportAmount !== null && item?.reportAmount !== undefined ? String(item.reportAmount) : "",
    paymentStatus: item?.paymentStatus || "Unpaid",
    amountPaid: item?.amountPaid ? String(item.amountPaid) : "",
    paymentMethod: item?.paymentMethod || "Cash",
    paymentReference: item?.paymentReference || "",
  });
  const [autoContainerId, setAutoContainerId] = useState(!item?.containerId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...form,
        containerId: autoContainerId ? "AUTO" : form.containerId.trim(),
        sampleVolumeMl: Number(form.sampleVolumeMl),
      };
      const itemIds = Array.isArray(item.itemIds) && item.itemIds.length
        ? item.itemIds
        : [item.id];
      const testFees = Array.isArray(item.testFees) && item.testFees.length
        ? item.testFees
        : [{ itemId: item.id, amount: catalogTestFee }];
      const testFeeById = new Map(testFees.map((testFee) => [String(testFee.itemId), testFee.amount]));
      const hasCompleteTestFees = itemIds.every((itemId) => {
        const amount = testFeeById.get(String(itemId));
        return amount !== null && amount !== undefined && Number.isFinite(Number(amount));
      });
      const manualTotalCents = form.reportAmount === ""
        ? null
        : Math.max(0, Math.round(Number(form.reportAmount) * 100));
      const totalFeeCents = hasCompleteTestFees
        ? itemIds.reduce((total, itemId) => total + Math.round(Number(testFeeById.get(String(itemId))) * 100), 0)
        : manualTotalCents || 0;
      const enteredPaidCents = Math.max(0, Math.round(Number(form.amountPaid || 0) * 100));
      let remainingPaidCents = form.paymentStatus === "Unpaid"
        ? 0
        : form.paymentStatus === "Paid" && enteredPaidCents === 0
          ? totalFeeCents
          : enteredPaidCents;
      let lastSampleRecord = null;
      for (const [index, itemId] of itemIds.entries()) {
        const feeCents = hasCompleteTestFees
          ? Math.round(Number(testFeeById.get(String(itemId))) * 100)
          : itemIds.length === 1 || index === 0 ? manualTotalCents : manualTotalCents === null ? null : 0;
        const paidCents = Math.min(remainingPaidCents, feeCents || 0);
        remainingPaidCents -= paidCents;
        const paymentStatus = feeCents > 0 && paidCents >= feeCents
          ? "Paid"
          : paidCents > 0 ? "Partial" : "Unpaid";
        const { data } = await api.post(`/lab-tests/${itemId}/collect-sample`, {
          ...payload,
          reportAmount: feeCents === null ? null : feeCents / 100,
          amountPaid: paidCents / 100,
          paymentStatus,
        });
        lastSampleRecord = data.sampleRecord;
      }
      toast.success(itemIds.length > 1
        ? "Blood sample collection saved for all grouped tests."
        : "Sample collection details saved.");
      onSaved?.(lastSampleRecord);
      onClose();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not save sample details.");
    } finally {
      setSaving(false);
    }
  };

  const patientName = item.patientName || [item.patientFirstName, item.patientLastName].filter(Boolean).join(" ");

  return (
    <FormModal
      className="max-w-2xl"
      footer={(
        <div className="flex justify-end gap-2.5">
          <button
            className="h-10 cursor-pointer rounded-full border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            disabled={saving}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#082B59] to-[#00877F] px-6 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-55"
            disabled={saving}
            form="collect-sample-form"
            type="submit"
          >
            <Droplets className="h-4 w-4" />
            {saving ? "Saving…" : "Save Sample Collection"}
          </button>
        </div>
      )}
      icon={Droplets}
      kicker={`${item.sampleType || "Lab"} Specimen Collection`}
      onClose={onClose}
      subtitle={`${patientName} (${item.patientId}) · Ref: ${item.doctorName || "—"}`}
      title={item.testName || "Collect Sample"}
    >
      <form className="space-y-4 p-5 sm:p-6" id="collect-sample-form" onSubmit={submit}>
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">{error}</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Sample Volume Collected (mL) <span className="text-rose-500">*</span>
            <input
              type="number"
              min="0.1"
              step="0.1"
              required
              value={form.sampleVolumeMl}
              onChange={(e) => setForm((f) => ({ ...f, sampleVolumeMl: e.target.value }))}
              placeholder="Enter volume in mL"
              className={fieldClass}
            />
          </label>

          <label className={`${labelClass} sm:col-span-2`}>
            <span className="flex items-center justify-between gap-3">
              <span>Stored Container / Tube ID {!autoContainerId && <span className="text-rose-500">*</span>}</span>
              <span className="inline-flex items-center gap-2 text-[11px] font-semibold normal-case text-slate-600">
                <input
                  type="checkbox"
                  checked={autoContainerId}
                  onChange={(event) => setAutoContainerId(event.target.checked)}
                  className="accent-[#00877F]"
                />
                Generate from Admin Code Settings
              </span>
            </span>
            <input
              type="text"
              required={!autoContainerId}
              disabled={autoContainerId}
              value={form.containerId}
              onChange={(e) => setForm((f) => ({ ...f, containerId: e.target.value.toUpperCase() }))}
              placeholder={autoContainerId ? "Generated when sample collection is saved" : "Enter container or tube ID"}
              className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 font-mono text-sm uppercase text-[#082B59] outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15 disabled:bg-slate-100"
            />
          </label>

          <label className={labelClass}>
            Container / Tube Type
            <select
              value={form.containerType}
              onChange={(e) => setForm((f) => ({ ...f, containerType: e.target.value }))}
              className={fieldClass}
            >
              {containerOptions.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </label>

          <label className={labelClass}>
            Collected Date &amp; Time <span className="text-rose-500">*</span>
            <input
              type="datetime-local"
              required
              value={form.collectedAt}
              onChange={(e) => setForm((f) => ({ ...f, collectedAt: e.target.value }))}
              className={fieldClass}
            />
          </label>

          <label className={labelClass}>
            Result Date &amp; Time <span className="text-rose-500">*</span>
            <input
              type="datetime-local"
              required
              value={form.resultDate}
              onChange={(e) => setForm((f) => ({ ...f, resultDate: e.target.value }))}
              className={fieldClass}
            />
          </label>

          <label className={labelClass}>
            Storage Location / Rack
            <input
              type="text"
              value={form.storageLocation}
              onChange={(e) => setForm((f) => ({ ...f, storageLocation: e.target.value }))}
              placeholder="e.g. Fridge-A / Rack-2"
              className={fieldClass}
            />
          </label>

          <label className={labelClass}>
            Collection Site / Method
            <input
              type="text"
              value={form.collectionSite}
              onChange={(e) => setForm((f) => ({ ...f, collectionSite: e.target.value }))}
              placeholder="e.g. Left arm vein"
              className={fieldClass}
            />
          </label>
        </div>

        <div className="rounded-2xl border border-[#00877F]/20 bg-[#f4fbfa] p-4">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[#007a73]">
            Test Fee &amp; Payment Status
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className={labelClass}>
              Test Fee (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                readOnly={catalogTestFee !== null}
                value={form.reportAmount}
                onChange={(e) => setForm((f) => ({ ...f, reportAmount: e.target.value }))}
                placeholder="e.g. 350"
                className={`${fieldClass} ${catalogTestFee !== null ? "cursor-not-allowed bg-slate-50" : ""}`}
              />
              {catalogTestFee !== null && (
                <span className="mt-1 block text-[10px] font-medium text-slate-500">
                  Automatically calculated from the selected test price{Array.isArray(item.itemIds) && item.itemIds.length > 1 ? "s" : ""}.
                </span>
              )}
            </label>
            <label className={labelClass}>
              Payment Status
              <select
                value={form.paymentStatus}
                onChange={(e) => setForm((f) => ({
                  ...f,
                  paymentStatus: e.target.value,
                  amountPaid: e.target.value === "Paid" && f.reportAmount ? f.reportAmount : f.amountPaid,
                }))}
                className={fieldClass}
              >
                {["Unpaid", "Partial", "Paid"].map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Amount Paid (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.amountPaid}
                onChange={(e) => setForm((f) => ({ ...f, amountPaid: e.target.value }))}
                placeholder="0.00"
                className={fieldClass}
              />
            </label>
            <label className={labelClass}>
              Payment Mode
              <select
                value={form.paymentMethod}
                onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))}
                className={fieldClass}
              >
                {["Cash", "UPI", "Card", "Bank Transfer"].map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </form>
    </FormModal>
  );
}

export function LabPaymentModal({ item, onClose, onSaved }) {
  const [form, setForm] = useState({
    reportAmount: item?.reportAmount !== null && item?.reportAmount !== undefined ? String(item.reportAmount) : "",
    paymentStatus: item?.paymentStatus || "Unpaid",
    amountPaid: item?.amountPaid ? String(item.amountPaid) : "",
    paymentMethod: item?.paymentMethod || "Cash",
    paymentReference: item?.paymentReference || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { data } = await api.post(`/lab-tests/${item.id}/payment`, {
        ...form,
        reportAmount: form.reportAmount === "" ? null : Number(form.reportAmount),
        amountPaid: form.amountPaid === "" ? 0 : Number(form.amountPaid),
      });
      toast.success("Lab test payment updated.");
      onSaved?.(data.sampleRecord);
      onClose();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update payment status.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormModal
      className="max-w-lg"
      footer={(
        <div className="flex justify-end gap-2.5">
          <button
            className="h-10 cursor-pointer rounded-full border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            disabled={saving}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#082B59] to-[#00877F] px-6 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-55"
            disabled={saving}
            form="lab-payment-form"
            type="submit"
          >
            <CreditCard className="h-4 w-4" />
            {saving ? "Saving…" : "Update Payment"}
          </button>
        </div>
      )}
      icon={CreditCard}
      kicker={`Container: ${item.containerId || "—"}`}
      onClose={onClose}
      subtitle={`${item.testName} · Auto-posts Credit to Admin Ledger when paid`}
      title="Test Fee & Payment Status"
    >
      <form className="space-y-4 p-5 sm:p-6" id="lab-payment-form" onSubmit={submit}>
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">{error}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Test Fee (₹) <span className="text-rose-500">*</span>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={form.reportAmount}
              onChange={(e) => setForm((f) => ({ ...f, reportAmount: e.target.value }))}
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Payment Status
            <select
              value={form.paymentStatus}
              onChange={(e) => setForm((f) => ({
                ...f,
                paymentStatus: e.target.value,
                amountPaid: e.target.value === "Paid" && f.reportAmount ? f.reportAmount : f.amountPaid,
              }))}
              className={fieldClass}
            >
              {["Unpaid", "Partial", "Paid"].map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Amount Paid (₹)
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.amountPaid}
              onChange={(e) => setForm((f) => ({ ...f, amountPaid: e.target.value }))}
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Payment Mode
            <select
              value={form.paymentMethod}
              onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))}
              className={fieldClass}
            >
              {["Cash", "UPI", "Card", "Bank Transfer"].map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </label>
        </div>
        <label className={labelClass}>
          Transaction Reference
          <input
            type="text"
            value={form.paymentReference}
            onChange={(e) => setForm((f) => ({ ...f, paymentReference: e.target.value }))}
            placeholder="Optional UPI / receipt reference"
            className={fieldClass}
          />
        </label>
      </form>
    </FormModal>
  );
}

export function EnterResultModal({ item, onClose, onSaved }) {
  const initialRows = Array.isArray(item?.resultValues) && item.resultValues.length > 0
    ? item.resultValues
    : typeof item?.resultValues === "string"
      ? (() => {
        try {
          const parsed = JSON.parse(item.resultValues);
          return Array.isArray(parsed) && parsed.length ? parsed : [{ parameter: item.testName || "", value: "", unit: "", referenceRange: "", flag: "Normal" }];
        } catch {
          return [{ parameter: item.testName || "", value: "", unit: "", referenceRange: "", flag: "Normal" }];
        }
      })()
      : [{ parameter: item.testName || "", value: "", unit: "", referenceRange: "", flag: "Normal" }];

  const [resultDate, setResultDate] = useState(
    item?.resultDate ? toLocalDateTimeInput(item.resultDate) : nowLocalInput(),
  );
  const [rows, setRows] = useState(initialRows);
  const [resultSummary, setResultSummary] = useState(item?.sampleResultSummary || item?.resultSummary || "");
  const [reportAmount, setReportAmount] = useState(item?.reportAmount !== null && item?.reportAmount !== undefined ? String(item.reportAmount) : "");
  const [isCriticalValue, setIsCriticalValue] = useState(Boolean(item?.isCriticalValue));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const updateRow = (index, field, value) => {
    setRows((current) => current.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { data } = await api.post(`/lab-tests/${item.id}/result`, {
        resultDate,
        resultValues: rows,
        resultSummary,
        reportAmount: reportAmount === "" ? null : Number(reportAmount),
        isCriticalValue,
      });
      toast.success("Test results saved & marked ready for report.");
      onSaved?.(data.sampleRecord);
      onClose();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not save test results.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormModal
      className="max-w-3xl"
      footer={(
        <div className="flex justify-end gap-2.5">
          <button
            className="h-10 cursor-pointer rounded-full border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            disabled={saving}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#082B59] to-[#00877F] px-6 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-55"
            disabled={saving}
            form="enter-result-form"
            type="submit"
          >
            <FlaskConical className="h-4 w-4" />
            {saving ? "Saving…" : "Save Result & Complete"}
          </button>
        </div>
      )}
      icon={FlaskConical}
      kicker={`Container: ${item.containerId || "—"}`}
      onClose={onClose}
      subtitle="Record test values, result date, and optional report fee (auto-posted to Admin Expenses & Ledger)."
      title={`Enter Result — ${item.testName}`}
    >
      <form className="space-y-4 p-5 sm:p-6" id="enter-result-form" onSubmit={submit}>
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">{error}</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Result Date &amp; Time <span className="text-rose-500">*</span>
            <input
              type="datetime-local"
              required
              value={resultDate}
              onChange={(e) => setResultDate(e.target.value)}
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Report Fee (₹) <span className="font-normal text-slate-400">(optional · posts Credit to Admin Ledger)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={reportAmount}
              onChange={(e) => setReportAmount(e.target.value)}
              placeholder="e.g. 350.00"
              className={fieldClass}
            />
          </label>
        </div>

        <div className="rounded-2xl border border-[#082B59]/12 bg-[#f8fbfd] p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#082B59]">Observed Parameters</span>
            <button
              type="button"
              onClick={() => setRows((r) => [...r, { parameter: "", value: "", unit: "", referenceRange: "", flag: "Normal" }])}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#e2faf5] px-3 py-1 text-[11px] font-bold text-[#007a73] hover:bg-[#00877F] hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add Parameter
            </button>
          </div>
          <div className="space-y-2.5">
            {rows.map((row, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-[1.4fr_0.9fr_0.7fr_1fr_0.8fr_auto]">
                <input
                  value={row.parameter}
                  onChange={(e) => updateRow(idx, "parameter", e.target.value)}
                  placeholder="Parameter"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-[#00877F]"
                />
                <input
                  value={row.value}
                  onChange={(e) => updateRow(idx, "value", e.target.value)}
                  placeholder="Value"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#082B59] outline-none focus:border-[#00877F]"
                />
                <input
                  value={row.unit}
                  onChange={(e) => updateRow(idx, "unit", e.target.value)}
                  placeholder="Unit"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-[#00877F]"
                />
                <input
                  value={row.referenceRange}
                  onChange={(e) => updateRow(idx, "referenceRange", e.target.value)}
                  placeholder="Ref. Range"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-[#00877F]"
                />
                <select
                  value={row.flag}
                  onChange={(e) => updateRow(idx, "flag", e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold outline-none focus:border-[#00877F]"
                >
                  {["Normal", "High", "Low", "Critical"].map((flag) => (
                    <option key={flag} value={flag}>{flag}</option>
                  ))}
                </select>
                {rows.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remove parameter"
                    onClick={() => setRows((r) => r.filter((_, i) => i !== idx))}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <label className={labelClass}>
          Clinical Summary / Remarks
          <textarea
            rows={3}
            value={resultSummary}
            onChange={(e) => setResultSummary(e.target.value)}
            placeholder="Summary remarks visible to both doctor and patient on the report..."
            className="mt-1.5 w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
          />
        </label>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-xs font-bold text-rose-700">
          <input
            type="checkbox"
            checked={isCriticalValue}
            onChange={(e) => setIsCriticalValue(e.target.checked)}
            className="h-4 w-4 accent-rose-600"
          />
          <AlertTriangle className="h-4 w-4" />
          Flag as Critical Value (highlights urgently for referring doctor)
        </label>
      </form>
    </FormModal>
  );
}

export function HandoverReportModal({ item, onClose, onSaved }) {
  const defaultPatientName = item.patientName || [item.patientFirstName, item.patientLastName].filter(Boolean).join(" ");
  const [form, setForm] = useState({
    receivedByName: item?.receivedByName || defaultPatientName || "",
    receivedByRelation: item?.receivedByRelation || "Self",
    receivedByMobile: item?.receivedByMobile || item?.patientMobile || "",
    handoverMode: item?.handoverMode || "Printed Hardcopy",
    handedOverAt: item?.handedOverAt ? toLocalDateTimeInput(item.handedOverAt) : nowLocalInput(),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const itemIds = Array.isArray(item.itemIds) && item.itemIds.length
        ? item.itemIds
        : [item.id];
      let lastSampleRecord = null;
      for (const itemId of itemIds) {
        const { data } = await api.post(`/lab-tests/${itemId}/handover`, form);
        lastSampleRecord = data.sampleRecord;
      }
      toast.success("Report handover recorded.");
      onSaved?.(lastSampleRecord);
      onClose();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not record handover.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormModal
      className="max-w-lg"
      footer={(
        <div className="flex justify-end gap-2.5">
          <button
            className="h-10 cursor-pointer rounded-full border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            disabled={saving}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-55"
            disabled={saving}
            form="handover-report-form"
            type="submit"
          >
            <CheckCircle2 className="h-4 w-4" />
            {saving ? "Saving…" : "Confirm Handover"}
          </button>
        </div>
      )}
      icon={FileCheck2}
      kicker={`Container: ${item.containerId || "—"}`}
      onClose={onClose}
      subtitle={`${defaultPatientName} · ${item.testName}`}
      title="Hand Over Report to Patient"
    >
      <form className="space-y-4 p-5 sm:p-6" id="handover-report-form" onSubmit={submit}>
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">{error}</p>}

        <label className={labelClass}>
          Received By Name <span className="text-rose-500">*</span>
          <input
            type="text"
            required
            value={form.receivedByName}
            onChange={(e) => setForm((f) => ({ ...f, receivedByName: e.target.value }))}
            className={fieldClass}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Relationship
            <select
              value={form.receivedByRelation}
              onChange={(e) => setForm((f) => ({ ...f, receivedByRelation: e.target.value }))}
              className={fieldClass}
            >
              {["Self", "Spouse", "Parent", "Child", "Attender", "Other"].map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Receiver Mobile
            <input
              type="text"
              value={form.receivedByMobile}
              onChange={(e) => setForm((f) => ({ ...f, receivedByMobile: e.target.value }))}
              placeholder="Optional mobile"
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Handover Mode
            <select
              value={form.handoverMode}
              onChange={(e) => setForm((f) => ({ ...f, handoverMode: e.target.value }))}
              className={fieldClass}
            >
              {["Printed Hardcopy", "PDF / Email", "WhatsApp", "Both (Print & PDF)"].map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Handed Over Date &amp; Time <span className="text-rose-500">*</span>
            <input
              type="datetime-local"
              required
              value={form.handedOverAt}
              onChange={(e) => setForm((f) => ({ ...f, handedOverAt: e.target.value }))}
              className={fieldClass}
            />
          </label>
        </div>
      </form>
    </FormModal>
  );
}
