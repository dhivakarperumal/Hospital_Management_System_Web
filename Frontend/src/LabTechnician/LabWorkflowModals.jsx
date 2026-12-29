import { useState } from "react";
import { AlertTriangle, CheckCircle2, Droplets, FileCheck2, FlaskConical, Plus, Trash2 } from "lucide-react";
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

function suggestContainerId(sampleType, itemId) {
  const year = new Date().getFullYear();
  const prefix = String(sampleType || "LAB").toUpperCase().startsWith("URI")
    ? "URN"
    : String(sampleType || "LAB").toUpperCase().startsWith("BLO")
      ? "BLD"
      : String(sampleType || "LAB").replace(/[^A-Z]/gi, "").slice(0, 3).toUpperCase() || "LAB";
  return `${prefix}-${year}-${String(itemId || 1).padStart(4, "0")}`;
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
  const containerOptions = typeLower.includes("urine")
    ? URINE_CONTAINERS
    : typeLower.includes("blood")
      ? BLOOD_CONTAINERS
      : DIAGNOSTIC_CONTAINERS;

  const [form, setForm] = useState({
    sampleVolumeMl: item?.sampleVolumeMl ? String(item.sampleVolumeMl) : (typeLower.includes("urine") ? "30" : "5"),
    containerId: item?.containerId || suggestContainerId(item?.sampleType, item?.id),
    containerType: item?.containerType || containerOptions[0],
    collectedAt: item?.collectedAt ? toLocalDateTimeInput(item.collectedAt) : nowLocalInput(),
    fastingStatus: item?.fastingStatus || (typeLower.includes("blood") ? "Random" : "N/A"),
    sampleQuality: item?.sampleQuality || "Adequate",
    storageLocation: item?.storageLocation || "",
    collectionSite: item?.collectionSite || (typeLower.includes("urine") ? "Mid-stream clean catch" : "Antecubital vein"),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { data } = await api.post(`/lab-tests/${item.id}/collect-sample`, {
        ...form,
        sampleVolumeMl: Number(form.sampleVolumeMl),
      });
      toast.success("Sample collection details saved.");
      onSaved?.(data.sampleRecord);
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
              placeholder="e.g. 5.0"
              className={fieldClass}
            />
          </label>

          <label className={labelClass}>
            Stored Container / Tube ID <span className="text-rose-500">*</span>
            <input
              type="text"
              required
              value={form.containerId}
              onChange={(e) => setForm((f) => ({ ...f, containerId: e.target.value.toUpperCase() }))}
              placeholder="e.g. BLD-2026-0001"
              className={`${fieldClass} font-mono uppercase`}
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
            Fasting Status
            <select
              value={form.fastingStatus}
              onChange={(e) => setForm((f) => ({ ...f, fastingStatus: e.target.value }))}
              className={fieldClass}
            >
              {["Fasting", "Non-Fasting", "Post-Prandial", "Random", "N/A"].map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </label>

          <label className={labelClass}>
            Sample Quality
            <select
              value={form.sampleQuality}
              onChange={(e) => setForm((f) => ({ ...f, sampleQuality: e.target.value }))}
              className={fieldClass}
            >
              {["Adequate", "Insufficient", "Hemolyzed", "Lipemic", "Clotted", "Contaminated"].map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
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
      kicker={`Container: ${item.containerId || "—"} · ${item.sampleVolumeMl || 0} mL`}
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
      const { data } = await api.post(`/lab-tests/${item.id}/handover`, form);
      toast.success("Report handover recorded.");
      onSaved?.(data.sampleRecord);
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
