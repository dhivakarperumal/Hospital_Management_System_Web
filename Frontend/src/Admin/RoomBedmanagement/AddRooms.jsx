import { useState } from "react";

const EMPTY_ROOM = {
  floorId: "", roomNumber: "", roomName: "", wardName: "", roomType: "General",
  description: "", status: "active",
};

export default function AddRooms({ initialValue, floors = [], onSubmit, onCancel, saving = false }) {
  const [form, setForm] = useState(() => ({ ...EMPTY_ROOM, ...initialValue }));
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSubmit(form); }}>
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
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-slate-700">
          Room number
          <input required maxLength={32} name="roomNumber" value={form.roomNumber} onChange={change}
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Room name
          <input required maxLength={120} name="roomName" value={form.roomName} onChange={change}
            placeholder="e.g. Cardiology Ward" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Ward name
          <input maxLength={120} name="wardName" value={form.wardName || ""} onChange={change}
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Room type
          <select name="roomType" value={form.roomType} onChange={change}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
            {["General", "Private", "ICU", "Emergency", "Deluxe"].map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
      </div>
      <label className="block text-sm font-semibold text-slate-700">
        Description
        <textarea maxLength={1000} rows={2} name="description" value={form.description || ""} onChange={change}
          className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5" />
      </label>
      <label className="block text-sm font-semibold text-slate-700">
        Status
        <select name="status" value={form.status} onChange={change}
          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <option value="active">Active</option><option value="inactive">Inactive</option>
        </select>
      </label>
      <p className="text-xs text-slate-500">Total beds are calculated from the beds assigned to this room.</p>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">Cancel</button>
        <button disabled={saving} className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? "Saving…" : initialValue ? "Save room" : "Create room"}
        </button>
      </div>
    </form>
  );
}