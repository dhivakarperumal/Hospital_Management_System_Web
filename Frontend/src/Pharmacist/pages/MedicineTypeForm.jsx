import { useState } from "react";
import { Info, Pill } from "lucide-react";
import { FormActions, FormField, ImageUpload, StatusToggle } from "../components/FormControls";
import FormModal from "../components/FormModal";
import { PageHeading } from "../components/SectionPage";

const initialForm = {
  name: "",
  description: "",
  administrationRoute: "",
  storageInstruction: "",
};

export default function MedicineTypeForm() {
  const [form, setForm] = useState(initialForm);
  const [image, setImage] = useState("");
  const [active, setActive] = useState(true);
  const [saved, setSaved] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [nextCode, setNextCode] = useState(1);
  const [medicineTypes, setMedicineTypes] = useState([]);

  const updateForm = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setSaved("");
  };

  const resetForm = () => {
    setForm(initialForm);
    setImage("");
    setActive(true);
    setSaved("");
  };

  const submitForm = (event) => {
    event.preventDefault();
    setMedicineTypes((current) => [{
      code: `MT-${String(nextCode).padStart(4, "0")}`,
      ...form,
      imageName: image?.name || "",
      status: active ? "Active" : "Inactive",
    }, ...current]);
    setNextCode((current) => current + 1);
    resetForm();
    setIsFormOpen(false);
  };

  return (
    <div className="animate-in fade-in">
      <PageHeading
        title="Medicine Type"
        description="View and manage medicine types, administration routes, and storage instructions."
        action={{ label: "Add medicine type", onClick: () => setIsFormOpen(true) }}
      />
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Medicine types</h3>
            <p className="mt-1 text-xs text-slate-500">{medicineTypes.length} {medicineTypes.length === 1 ? "type" : "types"} added</p>
          </div>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-[10px] font-semibold text-teal-700">UI preview · local only</span>
        </div>
        {medicineTypes.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-slate-50/80">
                <tr>{["Type code", "Type name", "Administration route", "Storage instruction", "Status"].map((column) => <th key={column} className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">{column}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {medicineTypes.map((type) => (
                  <tr key={type.code} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 text-xs font-semibold text-teal-700">{type.code}</td>
                    <td className="px-5 py-4"><span className="block text-xs font-semibold text-slate-800">{type.name}</span>{type.imageName && <span className="mt-1 block max-w-40 truncate text-[10px] text-slate-400">{type.imageName}</span>}</td>
                    <td className="px-5 py-4 text-xs text-slate-600">{type.administrationRoute || "—"}</td>
                    <td className="max-w-xs px-5 py-4 text-xs text-slate-600">{type.storageInstruction || "—"}</td>
                    <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${type.status === "Active" ? "bg-teal-50 text-teal-700" : "bg-slate-100 text-slate-600"}`}>{type.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700"><Pill className="h-5 w-5" /></span>
            <h4 className="mt-4 text-sm font-bold text-slate-800">No medicine types added yet</h4>
            <p className="mt-1.5 max-w-sm text-xs leading-5 text-slate-500">Add a medicine type to see it listed here. Entries are kept in this page preview only.</p>
            <button className="mt-5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-700" onClick={() => setIsFormOpen(true)}>Add your first type</button>
          </div>
        )}
      </section>

      {isFormOpen && (
        <FormModal title="Add medicine type" onClose={() => setIsFormOpen(false)}>
          <div className="flex items-start gap-3 border-b border-blue-100 bg-blue-50/70 px-5 py-3.5 sm:px-7">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <p className="text-xs leading-5 text-blue-800">Type code MT-{String(nextCode).padStart(4, "0")} will be generated automatically in this UI preview.</p>
          </div>
          <form onSubmit={submitForm}>
            <div className="grid gap-x-5 gap-y-5 p-5 sm:grid-cols-2 sm:p-7">
              <FormField label="Type code" name="typeCode" value={`MT-${String(nextCode).padStart(4, "0")}`} readOnly hint="Automatically generated" />
              <FormField label="Type name" name="name" value={form.name} onChange={updateForm} placeholder="e.g. Tablet, Capsule, Syrup" required />
              <div className="sm:col-span-2"><ImageUpload value={image} onChange={(file) => { setImage(file); setSaved(""); }} /></div>
              <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">Description
                <textarea className="mt-2 min-h-24 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" name="description" onChange={updateForm} placeholder="Describe this medicine type..." value={form.description} />
              </label>
              <StatusToggle checked={active} onChange={(value) => { setActive(value); setSaved(""); }} />
              <FormField label="Administration route" name="administrationRoute" value={form.administrationRoute} onChange={updateForm} placeholder="e.g. Oral, Topical, Injection" />
              <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">Storage instruction
                <textarea className="mt-2 min-h-20 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" name="storageInstruction" onChange={updateForm} placeholder="e.g. Store below 25°C, away from direct sunlight" value={form.storageInstruction} />
              </label>
              <div className="sm:col-span-2"><FormActions onReset={resetForm} saved={saved} submitLabel="Save medicine type" /></div>
            </div>
          </form>
        </FormModal>
      )}
    </div>
  );
}
