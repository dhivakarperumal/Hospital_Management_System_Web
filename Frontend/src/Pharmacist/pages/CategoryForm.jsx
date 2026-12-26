import { useEffect, useState } from "react";
import { FolderKanban, Info } from "lucide-react";
import api from "../../api";
import { FormActions, FormField, ImageUpload, StatusToggle } from "../components/FormControls";
import FormModal from "../components/FormModal";
import { PageHeading } from "../components/SectionPage";

const initialForm = { name: "", description: "" };

export default function CategoryForm() {
  const [form, setForm] = useState(initialForm);
  const [image, setImage] = useState(null);
  const [active, setActive] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api.get("/medicine-categories")
      .then(({ data }) => {
        if (!cancelled) setCategories(data.categories || []);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.response?.data?.message || "Could not load medicine categories.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateForm = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError("");
  };

  const resetForm = () => {
    setForm(initialForm);
    setImage(null);
    setActive(true);
    setError("");
  };

  const submitForm = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    try {
      let imageUrl = "";
      if (image) {
        const uploadData = new FormData();
        uploadData.append("image", image);
        const uploadResponse = await api.post("/medicine-categories/upload-image", uploadData);
        imageUrl = uploadResponse.data?.url;
        if (!imageUrl) throw new Error("The server did not return the category image path.");
      }
      const { data } = await api.post("/medicine-categories", {
        ...form,
        image: imageUrl,
        status: active ? "active" : "inactive",
      });
      setCategories((current) => [data.category, ...current]);
      resetForm();
      setIsFormOpen(false);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Could not save the medicine category.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="animate-in fade-in">
      <PageHeading
        title="Medicine Category"
        description="View and manage categories used to organize your pharmacy catalogue."
        action={{ label: "Add category", onClick: () => { setError(""); setIsFormOpen(true); } }}
      />
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Categories</h3>
            <p className="mt-1 text-xs text-slate-500">{categories.length} {categories.length === 1 ? "category" : "categories"} added</p>
          </div>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-[10px] font-semibold text-teal-700">Saved to database</span>
        </div>
        {error && !isFormOpen && <p className="px-5 py-3 text-xs text-rose-700" role="alert">{error}</p>}
        {isLoading ? (
          <p className="px-6 py-14 text-center text-xs text-slate-500">Loading categories…</p>
        ) : categories.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left">
              <thead className="bg-slate-50/80">
                <tr>{["Category code", "Category name", "Description", "Status"].map((column) => <th key={column} className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">{column}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((category) => (
                  <tr key={category.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 text-xs font-semibold text-teal-700">{category.categoryCode}</td>
                    <td className="px-5 py-4"><span className="block text-xs font-semibold text-slate-800">{category.name}</span>{category.image && <span className="mt-1 block max-w-40 truncate text-[10px] text-slate-400" title={category.image}>{category.image.split("/").pop()}</span>}</td>
                    <td className="max-w-sm px-5 py-4 text-xs text-slate-600">{category.description || "—"}</td>
                    <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${category.status === "active" ? "bg-teal-50 text-teal-700" : "bg-slate-100 text-slate-600"}`}>{category.status === "active" ? "Active" : "Inactive"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><FolderKanban className="h-5 w-5" /></span>
            <h4 className="mt-4 text-sm font-bold text-slate-800">No categories added yet</h4>
            <p className="mt-1.5 max-w-sm text-xs leading-5 text-slate-500">Add a category to save it to the pharmacy database.</p>
            <button className="mt-5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-700" onClick={() => { setError(""); setIsFormOpen(true); }}>Add your first category</button>
          </div>
        )}
      </section>

      {isFormOpen && (
        <FormModal title="Add category" onClose={() => !isSubmitting && setIsFormOpen(false)}>
          <div className="flex items-start gap-3 border-b border-blue-100 bg-blue-50/70 px-5 py-3.5 sm:px-7">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <p className="text-xs leading-5 text-blue-800">A category code will be assigned by the backend when this category is saved.</p>
          </div>
          <form onSubmit={submitForm}>
            <div className="grid gap-x-5 gap-y-5 p-5 sm:grid-cols-2 sm:p-7">
              <FormField label="Category code" name="categoryCode" value="Assigned when saved" readOnly hint="Automatically generated" />
              <FormField label="Category name" name="name" value={form.name} onChange={updateForm} placeholder="e.g. Pain relief, Vitamins" required />
              <div className="sm:col-span-2"><ImageUpload value={image} onChange={(file) => { setImage(file || null); setError(""); }} /></div>
              <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">Description
                <textarea className="mt-2 min-h-24 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" name="description" onChange={updateForm} placeholder="Describe the category..." value={form.description} />
              </label>
              <StatusToggle checked={active} onChange={(value) => { setActive(value); setError(""); }} />
              <div className="hidden sm:block" />
              {error && <p className="text-xs text-rose-700 sm:col-span-2" role="alert">{error}</p>}
              <div className="sm:col-span-2">
                <FormActions disabled={isSubmitting} onReset={resetForm} saved={isSubmitting ? "Saving category…" : ""} submitLabel={isSubmitting ? "Saving…" : "Save category"} />
              </div>
            </div>
          </form>
        </FormModal>
      )}
    </div>
  );
}
