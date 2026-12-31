import { getDiagnosticKind } from "./diagnosticWorkflowUtils";

export default function DiagnosticAcquisitionFields({ sampleType, details, onChange }) {
  const kind = getDiagnosticKind(sampleType);
  if (!kind) return null;

  const fieldClass = "mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white px-3.5 text-sm text-[#082B59] outline-none focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15";
  const update = (name, value) => onChange((current) => ({ ...current, [name]: value }));
  const studyReferenceLabel = kind === "ecg" ? "Tracing reference" : "Study / PACS reference";
  const timingLabel = kind === "scan" ? "Scan timing" : kind === "xray" ? "X-Ray timing" : kind === "ecg" ? "ECG timing" : "Diagnostic timing";

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div>
        <h3 className="text-xs font-bold text-[#082B59]">Acquisition details</h3>
        <p className="mt-1 text-[10px] text-slate-500">Record technical details only. The ordering doctor reviews and interprets the report.</p>
      </div>
      <label className="block text-xs font-semibold text-[#082B59]">
        {timingLabel} <span className="text-rose-500">*</span>
        <input
          className={fieldClass}
          onChange={(event) => update("diagnosticTiming", event.target.value)}
          required
          type="datetime-local"
          value={details.diagnosticTiming || ""}
        />
      </label>
      {kind === "scan" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[#082B59]">
            Modality <span className="text-rose-500">*</span>
            <select className={fieldClass} onChange={(event) => update("modality", event.target.value)} required value={details.modality}>
              <option value="">Select modality</option>
              <option value="Ultrasound">Ultrasound</option>
              <option value="CT">CT</option>
              <option value="MRI">MRI</option>
              <option value="Other">Other</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-[#082B59]">
            Body region <span className="text-rose-500">*</span>
            <input className={fieldClass} onChange={(event) => update("bodyRegion", event.target.value)} required value={details.bodyRegion} />
          </label>
          <label className="block text-xs font-semibold text-[#082B59] sm:col-span-2">
            {studyReferenceLabel}
            <input className={fieldClass} onChange={(event) => update("studyReference", event.target.value)} value={details.studyReference} />
          </label>
        </div>
      )}
      {kind === "xray" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[#082B59]">
            Body region <span className="text-rose-500">*</span>
            <input className={fieldClass} onChange={(event) => update("bodyRegion", event.target.value)} required value={details.bodyRegion} />
          </label>
          <label className="block text-xs font-semibold text-[#082B59]">
            View / projection <span className="text-rose-500">*</span>
            <input className={fieldClass} onChange={(event) => update("projection", event.target.value)} required value={details.projection} />
          </label>
          <label className="block text-xs font-semibold text-[#082B59] sm:col-span-2">
            {studyReferenceLabel}
            <input className={fieldClass} onChange={(event) => update("studyReference", event.target.value)} value={details.studyReference} />
          </label>
        </div>
      )}
      {kind === "ecg" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[#082B59]">
            ECG type <span className="text-rose-500">*</span>
            <input className={fieldClass} onChange={(event) => update("ecgType", event.target.value)} required value={details.ecgType} />
          </label>
          <label className="block text-xs font-semibold text-[#082B59]">
            Acquisition quality <span className="text-rose-500">*</span>
            <select className={fieldClass} onChange={(event) => update("acquisitionQuality", event.target.value)} required value={details.acquisitionQuality}>
              <option value="Adequate">Adequate</option>
              <option value="Limited">Limited</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-[#082B59] sm:col-span-2">
            {studyReferenceLabel}
            <input className={fieldClass} onChange={(event) => update("studyReference", event.target.value)} value={details.studyReference} />
          </label>
        </div>
      )}
      {kind === "scan" && details.modality === "Other" && (
        <label className="block text-xs font-semibold text-[#082B59]">
          Specify modality <span className="text-rose-500">*</span>
          <input className={fieldClass} onChange={(event) => update("otherModality", event.target.value)} required value={details.otherModality || ""} />
        </label>
      )}
    </section>
  );
}
