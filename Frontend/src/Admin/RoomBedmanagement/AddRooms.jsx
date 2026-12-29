import { useState } from "react";
import { ChevronDown, LoaderCircle, Save } from "lucide-react";

const EMPTY_ROOM = {
  floorId: "",
  roomNumber: "",
  roomName: "",
  wardName: "",
  roomType: "General",
  description: "",
  status: "active",
};

const labelClass = "superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider";
const inputClass =
  "superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-[var(--color-text-secondary)]/70";

export default function AddRooms({ initialValue, floors = [], onSubmit, onCancel, saving = false }) {
  const [form, setForm] = useState(() => ({ ...EMPTY_ROOM, ...initialValue }));
  const isEditing = Boolean(initialValue?.id);
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSubmit(form); }}>
      <label className={labelClass}>
        Floor<span className="ml-1 text-rose-600">*</span>
        <span className="relative block">
          <select
            required
            name="floorId"
            value={form.floorId}
            onChange={change}
            className={`${inputClass} cursor-pointer appearance-none pr-9`}
          >
            <option value="">Select a floor</option>
            {floors
              .filter((floor) => floor.status === "active" || (isEditing && floor.id === form.floorId))
              .map((floor) => (
                <option key={floor.id} value={floor.id}>
                  {floor.floorName} · {floor.floorNumber}
                </option>
              ))}
          </select>
          <ChevronDown
            size={15}
            aria-hidden="true"
            className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 mt-0.5 -translate-y-1/2"
          />
        </span>
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Room Number<span className="ml-1 text-rose-600">*</span>
          <input
            required
            maxLength={32}
            name="roomNumber"
            value={form.roomNumber}
            onChange={change}
            placeholder="e.g. 201"
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Room Name<span className="ml-1 text-rose-600">*</span>
          <input
            required
            maxLength={120}
            name="roomName"
            value={form.roomName}
            onChange={change}
            placeholder="e.g. Cardiology Ward"
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Ward Name
          <input
            maxLength={120}
            name="wardName"
            value={form.wardName || ""}
            onChange={change}
            placeholder="e.g. East Wing Ward"
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Room Type
          <span className="relative block">
            <select
              name="roomType"
              value={form.roomType}
              onChange={change}
              className={`${inputClass} cursor-pointer appearance-none pr-9`}
            >
              {["General", "Private", "ICU", "Emergency", "Deluxe"].map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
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
          rows={2}
          name="description"
          value={form.description || ""}
          onChange={change}
          placeholder="Optional amenities or access notes..."
          className={`${inputClass} min-h-20 resize-y`}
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

      <p className="superadmin-shop-info-card rounded-xl border px-3.5 py-2.5 text-xs font-medium text-[var(--color-text-secondary)]">
        Total beds are calculated automatically from the beds assigned to this room.
      </p>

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
          {saving ? "Saving…" : isEditing ? "Save Room" : "Create Room"}
        </button>
      </div>
    </form>
  );
}
