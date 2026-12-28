import { useState } from "react";

const EMPTY_FLOOR = { floorName: "", floorNumber: "", description: "", status: "active" };

export default function AddFloor({ initialValue, onSubmit, onCancel, saving = false }) {
  const [form, setForm] = useState(() => ({ ...EMPTY_FLOOR, ...initialValue }));
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSubmit(form); }}>
      <label className="block text-sm font-semibold text-slate-700">
        Floor name
        <input autoFocus required maxLength={120} name="floorName" value={form.floorName} onChange={change}
          placeholder="e.g. North Wing" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" />
      </label>
      <label className="block text-sm font-semibold text-slate-700">
        Floor number
        <input required maxLength={32} name="floorNumber" value={form.floorNumber} onChange={change}
          placeholder="e.g. 1 or Ground" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" />
      </label>
      <label className="block text-sm font-semibold text-slate-700">
        Description
        <textarea maxLength={1000} rows={3} name="description" value={form.description || ""} onChange={change}
          className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" />
      </label>
      <label className="block text-sm font-semibold text-slate-700">
        Status
        <select name="status" value={form.status} onChange={change}
          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <option value="active">Active</option><option value="inactive">Inactive</option>
        </select>
      </label>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">Cancel</button>
        <button disabled={saving} className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? "Saving…" : initialValue ? "Save floor" : "Create floor"}
        </button>
      </div>
    </form>
  );
}