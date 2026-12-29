import { useMemo, useState } from "react";
import { ChevronDown, LoaderCircle, Save } from "lucide-react";

const EMPTY_BED = {
  floorId: "",
  roomId: "",
  bedNumber: "",
  bedType: "General",
  dailyCharge: "0",
  status: "available",
  description: "",
};

const labelClass = "superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider";
const inputClass =
  "superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-[var(--color-text-secondary)]/70 disabled:cursor-not-allowed disabled:opacity-60";

export default function AddBed({
  initialValue,
  floors = [],
  rooms = [],
  onSubmit,
  onCancel,
  onCreateRoom,
  saving = false,
}) {
  const [form, setForm] = useState(() => ({ ...EMPTY_BED, ...initialValue }));
  const isEditing = Boolean(initialValue?.id);
  const visibleRooms = useMemo(
    () => rooms.filter((room) => room.floorId === form.floorId
      && (room.status === "active" || (isEditing && room.id === form.roomId))),
    [rooms, form.floorId, form.roomId, isEditing],
  );
  const change = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value, ...(name === "floorId" ? { roomId: "" } : {}) }));
  };

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSubmit(form); }}>
      <div className="grid gap-4 sm:grid-cols-2">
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

        <label className={labelClass}>
          Room<span className="ml-1 text-rose-600">*</span>
          <span className="relative block">
            <select
              required
              name="roomId"
              value={form.roomId}
              onChange={change}
              disabled={!form.floorId || visibleRooms.length === 0}
              className={`${inputClass} cursor-pointer appearance-none pr-9`}
            >
              <option value="">
                {!form.floorId
                  ? "Select a floor first"
                  : visibleRooms.length
                    ? "Select a room"
                    : "No active rooms on this floor"}
              </option>
              {visibleRooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.roomNumber} · {room.roomName}
                </option>
              ))}
            </select>
            <ChevronDown
              size={15}
              aria-hidden="true"
              className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 mt-0.5 -translate-y-1/2"
            />
          </span>
          {form.floorId && visibleRooms.length === 0 && (
            <span className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px] font-medium normal-case tracking-normal text-amber-700">
              Create a room on this floor before adding a bed.
              {onCreateRoom && (
                <button
                  type="button"
                  onClick={onCreateRoom}
                  className="cursor-pointer font-bold text-[var(--color-primary-dark)] underline underline-offset-2"
                >
                  Add room
                </button>
              )}
            </span>
          )}
        </label>

        <label className={labelClass}>
          Bed Number<span className="ml-1 text-rose-600">*</span>
          <input
            required
            maxLength={32}
            name="bedNumber"
            value={form.bedNumber}
            onChange={change}
            placeholder="e.g. A-01"
            className={inputClass}
          />
        </label>

        <label className={labelClass}>
          Bed Type
          <span className="relative block">
            <select
              name="bedType"
              value={form.bedType}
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

        <label className={labelClass}>
          Daily Bed Charge (INR)<span className="ml-1 text-rose-600">*</span>
          <input
            required
            min="0"
            step="0.01"
            type="number"
            name="dailyCharge"
            value={form.dailyCharge}
            onChange={change}
            className={inputClass}
          />
        </label>

        <label className={labelClass}>
          Bed Status
          <span className="relative block">
            <select
              name="status"
              value={form.status}
              onChange={change}
              className={`${inputClass} cursor-pointer appearance-none pr-9`}
            >
              {["available", "reserved", "maintenance"].map((status) => (
                <option key={status} value={status}>
                  {status[0].toUpperCase() + status.slice(1)}
                </option>
              ))}
              {initialValue?.status === "occupied" && <option value="occupied">Occupied</option>}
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
          placeholder="Optional equipment or patient suitability notes..."
          className={`${inputClass} min-h-20 resize-y`}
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
          disabled={
            saving
            || !form.floorId
            || !form.roomId
            || !visibleRooms.some((room) => room.id === form.roomId)
          }
          className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? (
            <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
          ) : (
            <Save size={15} aria-hidden="true" />
          )}
          {saving ? "Saving…" : isEditing ? "Save Bed" : "Create Bed"}
        </button>
      </div>
    </form>
  );
}
