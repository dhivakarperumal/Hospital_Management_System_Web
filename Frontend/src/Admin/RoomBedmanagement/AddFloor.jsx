import { useState } from "react";
import { ChevronDown, LoaderCircle, Save } from "lucide-react";

const EMPTY_FLOOR = { floorName: "", floorNumber: "", description: "", status: "active" };

const labelClass = "superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider";
const inputClass =
  "superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-[var(--color-text-secondary)]/70";

export default function AddFloor({ initialValue, onSubmit, onCancel, saving = false }) {
  const [form, setForm] = useState(() => ({ ...EMPTY_FLOOR, ...initialValue }));
  const isEditing = Boolean(initialValue?.id);
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSubmit(form); }}>
      <label className={labelClass}>
        Floor Name<span className="ml-1 text-rose-600">*</span>
        <input
          autoFocus
          required
          maxLength={120}
          name="floorName"
          value={form.floorName}
          onChange={change}
          placeholder="e.g. North Wing"
          className={inputClass}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Floor Number<span className="ml-1 text-rose-600">*</span>
          <input
            required
            maxLength={32}
            name="floorNumber"
            value={form.floorNumber}
            onChange={change}
            placeholder="e.g. 1 or Ground"
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Status
          <span className="relative block">
            <select
              name="status"
              value={form.status}
              onChange={change}
              className={`${inputClass} cursor-pointer appearance-none pr-9`}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <ChevronDown
              size={15}
              aria-hidden="true"
              className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 mt-0.5 -translate-y-1/2"
            />
          </span>
        </label>
      </div>

      <label className={labelClass}>
        Description
        <textarea
          maxLength={1000}
          rows={3}
          name="description"
          value={form.description || ""}
          onChange={change}
          placeholder="Optional wing or department notes..."
          className={`${inputClass} min-h-24 resize-y`}
        />
      </label>

      <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)]/70 pt-4">
        <button
          type="button"
          disabled={saving}
          onClick={onCancel}
          className="superadmin-action-pill min-h-10 cursor-pointer rounded-xl border px-4 text-xs font-bold transition disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? (
            <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
          ) : (
            <Save size={15} aria-hidden="true" />
          )}
          {saving ? "Saving…" : isEditing ? "Save Floor" : "Create Floor"}
        </button>
      </div>
    </form>
  );
}
