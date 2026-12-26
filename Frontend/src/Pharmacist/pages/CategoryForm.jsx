import { useState } from "react";
import { FolderKanban, Info } from "lucide-react";
import { FormActions, FormField, ImageUpload, StatusToggle } from "../components/FormControls";
import { PageHeading } from "../components/SectionPage";

const initialForm = { name: "", description: "" };

export default function CategoryForm() {
  const [form, setForm] = useState(initialForm);
  const [image, setImage] = useState("");
  const [active, setActive] = useState(true);
  const [saved, setSaved] = useState("");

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
    setSaved("Form preview validated. No data was sent to a backend.");
  };

  return (
    <div className="animate-in fade-in">
      <PageHeading title="Medicine Category" description="Add a category to organize medicines in the pharmacy catalogue." />
      <div className="mx-auto max-w-4xl">
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <p className="text-xs leading-5 text-blue-800">The category code is generated automatically for this UI preview. Backend code generation can be connected later.</p>
        </div>
        <form onSubmit={submitForm} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-7">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><FolderKanban className="h-5 w-5" /></span>
            <div><h3 className="text-sm font-bold text-slate-800">Category details</h3><p className="mt-1 text-[11px] text-slate-500">Enter the basic category information below.</p></div>
          </div>
          <div className="grid gap-x-5 gap-y-5 p-5 sm:grid-cols-2 sm:p-7">
            <FormField label="Category code" name="categoryCode" value="CAT-0001" readOnly hint="Automatically generated" />
            <FormField label="Category name" name="name" value={form.name} onChange={updateForm} placeholder="e.g. Pain relief, Vitamins" required />
            <div className="sm:col-span-2"><ImageUpload value={image} onChange={(file) => { setImage(file); setSaved(""); }} /></div>
            <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">Description
              <textarea className="mt-2 min-h-24 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" name="description" onChange={updateForm} placeholder="Describe the category..." value={form.description} />
            </label>
            <StatusToggle checked={active} onChange={(value) => { setActive(value); setSaved(""); }} />
            <div className="hidden sm:block" />
            <div className="sm:col-span-2"><FormActions onReset={resetForm} saved={saved} submitLabel="Save category" /></div>
          </div>
        </form>
      </div>
    </div>
  );
}
