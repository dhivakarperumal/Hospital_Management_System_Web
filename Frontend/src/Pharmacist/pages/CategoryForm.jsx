import { useState } from "react";
import { FolderKanban, Info } from "lucide-react";
import { FormActions, FormField, ImageUpload, StatusToggle } from "../components/FormControls";
import FormModal from "../components/FormModal";
import { PageHeading } from "../components/SectionPage";

const initialForm = { name: "", description: "" };

export default function CategoryForm() {
  const [form, setForm] = useState(initialForm);
  const [image, setImage] = useState("");
  const [active, setActive] = useState(true);
  const [saved, setSaved] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [nextCode, setNextCode] = useState(1);
  const [categories, setCategories] = useState([]);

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
    setCategories((current) => [{
      code: `CAT-${String(nextCode).padStart(4, "0")}`,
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
        title="Medicine Category"
        description="View and manage categories used to organize your pharmacy catalogue."
        action={{ label: "Add category", onClick: () => setIsFormOpen(true) }}
      />
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Categories</h3>
            <p className="mt-1 text-xs text-slate-500">{categories.length} {categories.length === 1 ? "category" : "categories"} added</p>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-semibold text-blue-700">UI preview · local only</span>
        </div>
        {categories.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left">
              <thead className="bg-slate-50/80">
                <tr>{["Category code", "Category name", "Description", "Status"].map((column) => <th key={column} className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">{column}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((category) => (
                  <tr key={category.code} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 text-xs font-semibold text-teal-700">{category.code}</td>
                    <td className="px-5 py-4"><span className="block text-xs font-semibold text-slate-800">{category.name}</span>{category.imageName && <span className="mt-1 block max-w-40 truncate text-[10px] text-slate-400">{category.imageName}</span>}</td>
                    <td className="max-w-sm px-5 py-4 text-xs text-slate-600">{category.description || "—"}</td>
                    <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${category.status === "Active" ? "bg-teal-50 text-teal-700" : "bg-slate-100 text-slate-600"}`}>{category.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><FolderKanban className="h-5 w-5" /></span>
            <h4 className="mt-4 text-sm font-bold text-slate-800">No categories added yet</h4>
            <p className="mt-1.5 max-w-sm text-xs leading-5 text-slate-500">Add a category to see it listed here. Entries are kept in this page preview only.</p>
            <button className="mt-5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-700" onClick={() => setIsFormOpen(true)}>Add your first category</button>
          </div>
        )}
      </section>

      {isFormOpen && (
        <FormModal title="Add category" onClose={() => setIsFormOpen(false)}>
          <div className="flex items-start gap-3 border-b border-blue-100 bg-blue-50/70 px-5 py-3.5 sm:px-7">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <p className="text-xs leading-5 text-blue-800">Category code CAT-{String(nextCode).padStart(4, "0")} will be generated automatically in this UI preview.</p>
          </div>
          <form onSubmit={submitForm}>
            <div className="grid gap-x-5 gap-y-5 p-5 sm:grid-cols-2 sm:p-7">
              <FormField label="Category code" name="categoryCode" value={`CAT-${String(nextCode).padStart(4, "0")}`} readOnly hint="Automatically generated" />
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
        </FormModal>
      )}
    </div>
  );
}
