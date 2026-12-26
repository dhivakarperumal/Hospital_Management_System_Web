import { ImagePlus, Upload } from "lucide-react";
import { useEffect, useMemo } from "react";

export function FormField({ label, name, value, onChange, placeholder, required = false, type = "text", readOnly = false, hint, min, max, step }) {
  return (
    <label className="block text-xs font-semibold text-slate-700">
      {label}{required && <span className="ml-1 text-rose-500">*</span>}
      <input
        className={`mt-2 h-11 w-full rounded-xl border px-3.5 text-sm font-normal outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 ${
          readOnly ? "border-slate-200 bg-slate-50 text-slate-500" : "border-slate-200 bg-white text-slate-800"
        }`}
        name={name}
        min={min}
        max={max}
        onChange={onChange}
        placeholder={placeholder}
        readOnly={readOnly}
        required={required}
        step={step}
        type={type}
        value={value}
      />
      {hint && <span className="mt-1.5 block text-[10px] font-normal text-slate-500">{hint}</span>}
    </label>
  );
}

export function ImageUpload({ value, onChange }) {
  const preview = useMemo(() => value ? URL.createObjectURL(value) : "", [value]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  return (
    <div>
      <span className="text-xs font-semibold text-slate-700">Image</span>
      <label className="mt-2 flex min-h-[116px] cursor-pointer items-center gap-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-4 transition hover:border-teal-400 hover:bg-teal-50/40">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-teal-700 shadow-sm">
          {preview ? <img src={preview} alt="Selected image preview" className="h-12 w-12 rounded-xl object-cover" /> : <ImagePlus className="h-5 w-5" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-slate-700">{value ? value.name : "Upload an image"}</span>
          <span className="mt-1 block text-[10px] font-normal text-slate-500">PNG, JPG or WEBP · Saved with the record</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[10px] font-semibold text-slate-600">
          <Upload className="h-3.5 w-3.5" /> Browse
        </span>
        <input accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => onChange(event.target.files?.[0])} type="file" />
      </label>
    </div>
  );
}

export function StatusToggle({ checked, onChange }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
      <span>
        <span className="block text-xs font-semibold text-slate-700">Status</span>
        <span className="mt-1 block text-[10px] text-slate-500">{checked ? "Active and available" : "Inactive and unavailable"}</span>
      </span>
      <button
        aria-checked={checked}
        aria-label="Status"
        className={`relative h-6 w-11 rounded-full transition ${checked ? "bg-teal-600" : "bg-slate-300"}`}
        onClick={() => onChange(!checked)}
        role="switch"
        type="button"
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </div>
  );
}

export function FormActions({ submitLabel, onReset, saved, disabled = false }) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
      <p aria-live="polite" className="text-xs text-teal-700">{saved || "Fields marked with * are required."}</p>
      <div className="flex gap-3">
        <button className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none" disabled={disabled} onClick={onReset} type="button">Reset</button>
        <button className="flex-1 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-teal-700/20 transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none" disabled={disabled} type="submit">{submitLabel}</button>
      </div>
    </div>
  );
}
