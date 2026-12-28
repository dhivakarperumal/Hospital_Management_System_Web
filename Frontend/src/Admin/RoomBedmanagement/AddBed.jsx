import { useMemo, useState } from "react";

const EMPTY_BED = {
  floorId: "", roomId: "", bedNumber: "", bedType: "General", dailyCharge: "0",
  status: "available", description: "",
};

export default function AddBed({
  initialValue, floors = [], rooms = [], onSubmit, onCancel, onCreateRoom, saving = false,
}) {
  const [form, setForm] = useState(() => ({ ...EMPTY_BED, ...initialValue }));
  const visibleRooms = useMemo(
    () => rooms.filter((room) => room.floorId === form.floorId
      && (room.status === "active" || room.id === form.roomId)),
    [rooms, form.floorId, form.roomId],
  );
  const change = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value, ...(name === "floorId" ? { roomId: "" } : {}) }));
  };

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSubmit(form); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-slate-700">
          Floor
          <select required name="floorId" value={form.floorId} onChange={change}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
            <option value="">Select a floor</option>
            {floors.filter((floor) => floor.status === "active" || floor.id === form.floorId).map((floor) => (
              <option key={floor.id} value={floor.id}>{floor.floorName} · {floor.floorNumber}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Room
          <select required name="roomId" value={form.roomId} onChange={change}
            disabled={!form.floorId || visibleRooms.length === 0}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 disabled:bg-slate-100">
            <option value="">
              {!form.floorId ? "Select a floor first" : visibleRooms.length ? "Select a room" : "No active rooms on this floor"}
            </option>
            {visibleRooms.map((room) => <option key={room.id} value={room.id}>{room.roomNumber} · {room.roomName}</option>)}
          </select>
          {form.floorId && visibleRooms.length === 0 && (
            <span className="mt-1.5 flex flex-wrap items-center gap-1 text-xs font-medium text-amber-700">
              Create a room on this floor before adding a bed.
              {onCreateRoom && (
                <button type="button" onClick={onCreateRoom} className="font-bold text-teal-700 underline underline-offset-2">
                  Add room
                </button>
              )}
            </span>
          )}
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Bed number
          <input required maxLength={32} name="bedNumber" value={form.bedNumber} onChange={change}
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Bed type
          <select name="bedType" value={form.bedType} onChange={change}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
            {["General", "Private", "ICU", "Emergency", "Deluxe"].map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Daily bed charge
          <input required min="0" step="0.01" type="number" name="dailyCharge" value={form.dailyCharge} onChange={change}
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Bed status
          <select name="status" value={form.status} onChange={change}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
            {["available", "reserved", "maintenance"].map((status) => (
              <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>
            ))}
            {initialValue?.status === "occupied" && <option value="occupied">Occupied</option>}
          </select>
        </label>
      </div>
      <label className="block text-sm font-semibold text-slate-700">
        Description
        <textarea maxLength={1000} rows={2} name="description" value={form.description || ""} onChange={change}
          className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5" />
      </label>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">Cancel</button>
        <button disabled={saving || !form.floorId || !form.roomId || !visibleRooms.some((room) => room.id === form.roomId)}
          className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? "Saving…" : initialValue ? "Save bed" : "Create bed"}
        </button>
      </div>
    </form>
  );
}