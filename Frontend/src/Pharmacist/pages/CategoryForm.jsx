import { useEffect, useMemo, useState } from "react";
import { CircleCheck, CircleX, FolderKanban, Info, LayoutGrid, Pencil, Search, Table2, Trash2 } from "lucide-react";
import api from "../../api";
import { FormActions, FormField, ImageUpload, StatusToggle } from "../components/FormControls";
import FormModal from "../components/FormModal";
import { MetricCard, PageHeading } from "../components/SectionPage";

const initialForm = { name: "", description: "" };

export default function CategoryForm() {
  const [form, setForm] = useState(initialForm);
  const [image, setImage] = useState(null);
  const [existingImage, setExistingImage] = useState("");
  const [active, setActive] = useState(true);
  const [editingCategory, setEditingCategory] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("recent");
  const [view, setView] = useState("table");

  useEffect(() => {
    let cancelled = false;
    api.get("/medicine-categories")
      .then(({ data }) => {
        if (!cancelled) {
          setCategories(data.categories || []);
          setHasLoaded(true);
        }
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

  const filteredCategories = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return categories
      .filter((category) => {
        const matchesQuery = !normalizedQuery || [
          category.categoryCode,
          category.name,
          category.description,
        ].some((value) => String(value || "").toLowerCase().includes(normalizedQuery));
        return matchesQuery && (!statusFilter || category.status === statusFilter);
      })
      .sort((first, second) => {
        if (sortBy === "name-asc") return String(first.name).localeCompare(String(second.name));
        if (sortBy === "name-desc") return String(second.name).localeCompare(String(first.name));
        if (sortBy === "code") return String(first.categoryCode).localeCompare(String(second.categoryCode));
        return 0;
      });
  }, [categories, query, sortBy, statusFilter]);

  const activeCount = categories.filter((category) => category.status === "active").length;
  const inactiveCount = categories.length - activeCount;
  const statsAvailable = hasLoaded;

  const updateForm = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError("");
  };

  const resetForm = () => {
    setForm(editingCategory ? {
      name: editingCategory.name || "",
      description: editingCategory.description || "",
    } : initialForm);
    setImage(null);
    setExistingImage(editingCategory?.image || "");
    setActive(editingCategory ? editingCategory.status === "active" : true);
    setError("");
  };

  const openCreateForm = () => {
    setEditingCategory(null);
    setForm(initialForm);
    setImage(null);
    setExistingImage("");
    setActive(true);
    setError("");
    setIsFormOpen(true);
  };

  const openEditForm = (category) => {
    setEditingCategory(category);
    setForm({
      name: category.name || "",
      description: category.description || "",
    });
    setImage(null);
    setExistingImage(category.image || "");
    setActive(category.status === "active");
    setError("");
    setIsFormOpen(true);
  };

  const closeForm = () => {
    if (isSubmitting) return;
    setIsFormOpen(false);
    setEditingCategory(null);
    setForm(initialForm);
    setImage(null);
    setExistingImage("");
    setActive(true);
    setError("");
  };

  const submitForm = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    try {
      let imageUrl = existingImage;
      if (image) {
        const uploadData = new FormData();
        uploadData.append("image", image);
        const uploadResponse = await api.post("/medicine-categories/upload-image", uploadData);
        imageUrl = uploadResponse.data?.url;
        if (!imageUrl) throw new Error("The server did not return the category image path.");
      }
      const payload = {
        ...form,
        image: imageUrl,
        status: active ? "active" : "inactive",
      };
      const { data } = editingCategory
        ? await api.put(`/medicine-categories/${encodeURIComponent(editingCategory.id)}`, payload)
        : await api.post("/medicine-categories", payload);
      setCategories((current) => editingCategory
        ? current.map((category) => category.id === editingCategory.id ? data.category : category)
        : [data.category, ...current]);
      setIsFormOpen(false);
      setEditingCategory(null);
      setForm(initialForm);
      setImage(null);
      setExistingImage("");
      setActive(true);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Could not save the medicine category.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteCategory = async (category) => {
    if (!window.confirm(`Delete category "${category.name}"? This cannot be undone.`)) return;
    setDeletingCategoryId(category.id);
    setError("");
    try {
      await api.delete(`/medicine-categories/${encodeURIComponent(category.id)}`);
      setCategories((current) => current.filter((item) => item.id !== category.id));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not delete the medicine category.");
    } finally {
      setDeletingCategoryId("");
    }
  };

  return (
    <div className="animate-in fade-in">
      <PageHeading
        title="Medicine Category"
        description="View and manage categories used to organize your pharmacy catalogue."
        action={{ label: "Add category", onClick: openCreateForm }}
      />
      <section className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MetricCard label="Total categories" value={statsAvailable ? categories.length : "—"} change="Saved category records" icon={FolderKanban} tone="teal" />
        <MetricCard label="Active categories" value={statsAvailable ? activeCount : "—"} change="Available for medicines" icon={CircleCheck} tone="blue" />
        <MetricCard label="Inactive categories" value={statsAvailable ? inactiveCount : "—"} change="Not currently available" icon={CircleX} tone="amber" />
      </section>
      <section className="mb-5 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm shadow-slate-200/40 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <label className="flex h-10 min-w-[210px] flex-[1.5] items-center gap-2 rounded-xl border border-slate-200 px-3">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input aria-label="Search categories" className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400" onChange={(event) => setQuery(event.target.value)} placeholder="Search category name, code, description..." value={query} />
          </label>
          <label className="min-w-[145px] flex-1 text-[10px] font-semibold text-slate-500">STATUS
            <select className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none focus:border-teal-500" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
              <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
            </select>
          </label>
          <label className="min-w-[160px] flex-1 text-[10px] font-semibold text-slate-500">SORT BY
            <select className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none focus:border-teal-500" onChange={(event) => setSortBy(event.target.value)} value={sortBy}>
              <option value="recent">Recently added</option><option value="name-asc">Name (A–Z)</option><option value="name-desc">Name (Z–A)</option><option value="code">Category code</option>
            </select>
          </label>
          <div aria-label="Category display mode" className="flex h-10 shrink-0 items-center self-end rounded-xl border border-slate-200 p-1">
            <button aria-label="Table view" aria-pressed={view === "table"} className={`flex h-8 w-9 items-center justify-center rounded-lg ${view === "table" ? "bg-teal-600 text-white" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setView("table")} title="Table view" type="button"><Table2 className="h-4 w-4" /></button>
            <button aria-label="Card view" aria-pressed={view === "cards"} className={`flex h-8 w-9 items-center justify-center rounded-lg ${view === "cards" ? "bg-teal-600 text-white" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setView("cards")} title="Card view" type="button"><LayoutGrid className="h-4 w-4" /></button>
          </div>
        </div>
      </section>
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Categories</h3>
            <p className="mt-1 text-xs text-slate-500">Showing {filteredCategories.length} of {categories.length} categories</p>
          </div>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-[10px] font-semibold text-teal-700">Saved to database</span>
        </div>
        {error && !isFormOpen && <p className="px-5 py-3 text-xs text-rose-700" role="alert">{error}</p>}
        {isLoading ? (
          <p className="px-6 py-14 text-center text-xs text-slate-500">Loading categories…</p>
        ) : filteredCategories.length ? view === "table" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-slate-50/80">
                <tr>{["Category code", "Category name", "Description", "Status", "Actions"].map((column) => <th key={column} className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">{column}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCategories.map((category) => (
                  <tr key={category.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 text-xs font-semibold text-teal-700">{category.categoryCode}</td>
                    <td className="px-5 py-4"><span className="block text-xs font-semibold text-slate-800">{category.name}</span>{category.image && <span className="mt-1 block max-w-40 truncate text-[10px] text-slate-400" title={category.image}>{category.image.split("/").pop()}</span>}</td>
                    <td className="max-w-sm px-5 py-4 text-xs text-slate-600">{category.description || "—"}</td>
                    <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${category.status === "active" ? "bg-teal-50 text-teal-700" : "bg-slate-100 text-slate-600"}`}>{category.status === "active" ? "Active" : "Inactive"}</span></td>
                    <td className="px-5 py-4">
                      <div className="flex gap-2">
                        <button aria-label={`Edit ${category.name}`} className="rounded-lg bg-blue-50 p-2 text-blue-700 transition hover:bg-blue-100" onClick={() => openEditForm(category)} type="button"><Pencil className="h-3.5 w-3.5" /></button>
                        <button aria-label={`Delete ${category.name}`} className="rounded-lg bg-rose-50 p-2 text-rose-600 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50" disabled={deletingCategoryId === category.id} onClick={() => deleteCategory(category)} type="button"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredCategories.map((category) => (
              <article key={category.id} className="rounded-xl border border-slate-200 p-4 transition hover:border-teal-200 hover:shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-teal-700">{category.categoryCode}</p>
                    <h4 className="mt-1 truncate text-sm font-semibold text-slate-800">{category.name}</h4>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${category.status === "active" ? "bg-teal-50 text-teal-700" : "bg-slate-100 text-slate-600"}`}>{category.status === "active" ? "Active" : "Inactive"}</span>
                </div>
                <p className="mt-4 min-h-10 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-600">{category.description || "No description provided."}</p>
                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                  <button className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-[10px] font-semibold text-blue-700 hover:bg-blue-100" onClick={() => openEditForm(category)} type="button"><Pencil className="h-3 w-3" /> Edit</button>
                  <button className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-[10px] font-semibold text-rose-600 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50" disabled={deletingCategoryId === category.id} onClick={() => deleteCategory(category)} type="button"><Trash2 className="h-3 w-3" /> Delete</button>
                </div>
              </article>
            ))}
          </div>
        )
        : categories.length ? (
          <p className="px-6 py-14 text-center text-sm text-slate-500">No categories match the selected filters.</p>
        ) : (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><FolderKanban className="h-5 w-5" /></span>
            <h4 className="mt-4 text-sm font-bold text-slate-800">No categories added yet</h4>
            <p className="mt-1.5 max-w-sm text-xs leading-5 text-slate-500">Add a category to save it to the pharmacy database.</p>
            <button className="mt-5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-700" onClick={openCreateForm} type="button">Add your first category</button>
          </div>
        )}
      </section>

      {isFormOpen && (
        <FormModal title={editingCategory ? "Edit category" : "Add category"} onClose={closeForm}>
          <div className="flex items-start gap-3 border-b border-blue-100 bg-blue-50/70 px-5 py-3.5 sm:px-7">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <p className="text-xs leading-5 text-blue-800">{editingCategory ? "Category code is fixed. Renaming this category also updates medicines that use it." : "A category code will be assigned by the backend when this category is saved."}</p>
          </div>
          <form onSubmit={submitForm}>
            <div className="grid gap-x-5 gap-y-5 p-5 sm:grid-cols-2 sm:p-7">
              <FormField label="Category code" name="categoryCode" value={editingCategory?.categoryCode || "Assigned when saved"} readOnly hint={editingCategory ? "Cannot be changed" : "Automatically generated"} />
              <FormField label="Category name" name="name" value={form.name} onChange={updateForm} placeholder="e.g. Pain relief, Vitamins" required />
              <div className="sm:col-span-2"><ImageUpload value={image} onChange={(file) => { setImage(file || null); setError(""); }} /></div>
              {existingImage && (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600 sm:col-span-2">
                  <span className="truncate">Current image: {existingImage.split("/").pop()}</span>
                  <button className="shrink-0 font-semibold text-rose-600 hover:text-rose-700" onClick={() => { setExistingImage(""); setImage(null); }} type="button">Remove image</button>
                </div>
              )}
              <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">Description
                <textarea className="mt-2 min-h-24 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" name="description" onChange={updateForm} placeholder="Describe the category..." value={form.description} />
              </label>
              <StatusToggle checked={active} onChange={(value) => { setActive(value); setError(""); }} />
              <div className="hidden sm:block" />
              {error && <p className="text-xs text-rose-700 sm:col-span-2" role="alert">{error}</p>}
              <div className="sm:col-span-2">
                <FormActions disabled={isSubmitting} onReset={resetForm} saved={isSubmitting ? "Saving category…" : ""} submitLabel={isSubmitting ? "Saving…" : editingCategory ? "Update category" : "Save category"} />
              </div>
            </div>
          </form>
        </FormModal>
      )}
    </div>
  );
}
