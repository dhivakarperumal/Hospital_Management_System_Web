import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { ArrowLeft, LoaderCircle, Pencil, Plus, Save, Tags } from "lucide-react";
import api from "../../api";

const inputClass = "w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10";

export default function EquipmentCategories({ basePath = "/admin/equipment" }) {
  const [hospitals, setHospitals] = useState([]);
  const [hospitalId, setHospitalId] = useState("");
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newSubcategory, setNewSubcategory] = useState("");
  const [editing, setEditing] = useState(null);
  const [editingSubcategory, setEditingSubcategory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/equipment/hospitals")
      .then(({ data }) => {
        if (!active) return;
        const rows = data?.data || [];
        setHospitals(rows);
        setHospitalId(rows[0]?.id || "");
      })
      .catch((requestError) => active && setError(requestError.response?.data?.message || "Hospitals could not be loaded."));
    return () => { active = false; };
  }, []);

  const loadCategories = useCallback(async () => {
    if (!hospitalId) return;
    setLoading(true);
    try {
      const { data } = await api.get("/equipment/categories", { params: { hospitalId, includeInactive: true } });
      const rows = data?.data?.categories || [];
      setCategories(rows);
      setSelectedCategory((current) => rows.some((row) => row.id === current) ? current : rows[0]?.id || "");
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Equipment categories could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [hospitalId]);

  useEffect(() => { loadCategories(); }, [loadCategories]);

  useEffect(() => {
    if (!hospitalId || !selectedCategory) {
      setSubcategories([]);
      return undefined;
    }
    let active = true;
    api.get(`/equipment/subcategories/${selectedCategory}`, { params: { hospitalId, includeInactive: true } })
      .then(({ data }) => active && setSubcategories(data?.data?.subcategories || []))
      .catch((requestError) => active && setError(requestError.response?.data?.message || "Subcategories could not be loaded."));
    return () => { active = false; };
  }, [hospitalId, selectedCategory]);

  async function createCategory(event) {
    event.preventDefault();
    const name = newCategory.trim();
    if (!name) return;
    setSaving(true);
    try {
      await api.post("/equipment/categories", { hospitalId, name });
      setNewCategory("");
      toast.success("Category created.");
      await loadCategories();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Category could not be created.");
    } finally {
      setSaving(false);
    }
  }

  async function updateCategory() {
    if (!editing) return;
    setSaving(true);
    try {
      await api.put(`/equipment/categories/${editing.id}`, { hospitalId, name: editing.name });
      setEditing(null);
      toast.success("Category updated.");
      await loadCategories();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Category could not be updated.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleCategory(category) {
    try {
      await api.patch(`/equipment/categories/${category.id}/status`, {
        hospitalId,
        status: category.status === "active" ? "inactive" : "active",
      });
      toast.success(`Category ${category.status === "active" ? "deactivated" : "activated"}.`);
      await loadCategories();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Category status could not be updated.");
    }
  }

  async function createSubcategory(event) {
    event.preventDefault();
    const name = newSubcategory.trim();
    if (!name || !selectedCategory) return;
    setSaving(true);
    try {
      await api.post("/equipment/subcategories", { hospitalId, categoryId: selectedCategory, name });
      setNewSubcategory("");
      const { data } = await api.get(`/equipment/subcategories/${selectedCategory}`, {
        params: { hospitalId, includeInactive: true },
      });
      setSubcategories(data?.data?.subcategories || []);
      toast.success("Subcategory created.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Subcategory could not be created.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleSubcategory(subcategory) {
    try {
      await api.patch(`/equipment/subcategories/${subcategory.id}/status`, {
        hospitalId,
        status: subcategory.status === "active" ? "inactive" : "active",
      });
      const { data } = await api.get(`/equipment/subcategories/${selectedCategory}`, {
        params: { hospitalId, includeInactive: true },
      });
      setSubcategories(data?.data?.subcategories || []);
      toast.success(`Subcategory ${subcategory.status === "active" ? "deactivated" : "activated"}.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Subcategory status could not be updated.");
    }
  }

  async function updateSubcategory() {
    if (!editingSubcategory) return;
    setSaving(true);
    try {
      await api.put(`/equipment/subcategories/${editingSubcategory.id}`, {
        hospitalId,
        name: editingSubcategory.name,
      });
      setEditingSubcategory(null);
      const { data } = await api.get(`/equipment/subcategories/${selectedCategory}`, {
        params: { hospitalId, includeInactive: true },
      });
      setSubcategories(data?.data?.subcategories || []);
      toast.success("Subcategory updated.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Subcategory could not be updated.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="rounded-3xl bg-gradient-to-r from-[#082B59] via-[#086A83] to-[#009F96] p-5 text-white shadow-lg sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15"><Tags className="h-5 w-5" /></span><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-100">Equipment setup</p><h1 className="mt-1 text-xl font-extrabold sm:text-2xl">Categories & subcategories</h1><p className="mt-1 text-sm text-white/75">Organize equipment classifications for this hospital.</p></div></div>
          <Link to={basePath} className="inline-flex items-center gap-2 self-start rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20"><ArrowLeft className="h-4 w-4" />Equipment list</Link>
        </div>
      </header>

      {hospitals.length > 1 && <label className="block rounded-2xl border border-slate-200 bg-white p-4 text-xs font-bold text-slate-600">Hospital<select value={hospitalId} onChange={(e) => setHospitalId(e.target.value)} className={`${inputClass} mt-2`}>{hospitals.map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}</select></label>}
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800">{error}</p>}

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-sm font-extrabold text-slate-900">Equipment categories</h2>
          <form onSubmit={createCategory} className="mt-4 flex gap-2">
            <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} maxLength="120" placeholder="New category name" className={inputClass} />
            <button type="submit" disabled={saving || !newCategory.trim()} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#082B59] px-4 text-sm font-bold text-white disabled:opacity-50"><Plus className="h-4 w-4" />Add</button>
          </form>
          {loading ? <div className="flex min-h-40 items-center justify-center"><LoaderCircle className="h-5 w-5 animate-spin text-teal-700" /></div> : (
            <ul className="mt-4 divide-y divide-slate-100">
              {categories.map((category) => (
                <li key={category.id} className={`flex items-center gap-2 py-3 ${category.id === selectedCategory ? "rounded-lg bg-teal-50 px-2" : ""}`}>
                  {editing?.id === category.id ? <input autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className={`${inputClass} flex-1`} /> : (
                    <button type="button" onClick={() => setSelectedCategory(category.id)} className="min-w-0 flex-1 truncate text-left text-sm font-bold text-slate-800">{category.name}<span className={`ml-2 text-[10px] uppercase ${category.status === "active" ? "text-emerald-700" : "text-slate-400"}`}>{category.status}</span></button>
                  )}
                  {editing?.id === category.id ? <button type="button" onClick={updateCategory} disabled={saving} className="rounded-lg p-2 text-teal-700 hover:bg-teal-50"><Save className="h-4 w-4" /></button> : <button type="button" onClick={() => setEditing({ id: category.id, name: category.name })} title="Edit category" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Pencil className="h-4 w-4" /></button>}
                  <button type="button" onClick={() => toggleCategory(category)} className="shrink-0 rounded-lg border border-slate-200 px-2 py-1.5 text-[10px] font-bold text-slate-600 hover:bg-slate-50">{category.status === "active" ? "Deactivate" : "Activate"}</button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-sm font-extrabold text-slate-900">Subcategories</h2>
          <label className="mt-4 block text-xs font-bold text-slate-600">Category<select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)} className={`${inputClass} mt-2`}><option value="">Select category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <form onSubmit={createSubcategory} className="mt-3 flex gap-2">
            <input value={newSubcategory} onChange={(e) => setNewSubcategory(e.target.value)} maxLength="120" placeholder="New subcategory name" className={inputClass} disabled={!selectedCategory} />
            <button type="submit" disabled={saving || !selectedCategory || !newSubcategory.trim()} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#082B59] px-4 text-sm font-bold text-white disabled:opacity-50"><Plus className="h-4 w-4" />Add</button>
          </form>
          {!selectedCategory ? <p className="mt-5 text-sm text-slate-500">Choose a category to manage its subcategories.</p> : (
            <ul className="mt-4 divide-y divide-slate-100">
              {subcategories.map((subcategory) => <li key={subcategory.id} className="flex items-center justify-between gap-2 py-3">
                {editingSubcategory?.id === subcategory.id
                  ? <input autoFocus value={editingSubcategory.name} onChange={(e) => setEditingSubcategory({ ...editingSubcategory, name: e.target.value })} className={`${inputClass} flex-1`} />
                  : <button type="button" onClick={() => setSelectedCategory(subcategory.categoryId || selectedCategory)} className="min-w-0 flex-1 truncate text-left text-sm font-semibold text-slate-700">{subcategory.name}<span className={`ml-2 text-[10px] uppercase ${subcategory.status === "active" ? "text-emerald-700" : "text-slate-400"}`}>{subcategory.status}</span></button>}
                {editingSubcategory?.id === subcategory.id
                  ? <button type="button" disabled={saving} onClick={updateSubcategory} className="rounded-lg p-2 text-teal-700 hover:bg-teal-50"><Save className="h-4 w-4" /></button>
                  : <button type="button" title="Edit subcategory" onClick={() => setEditingSubcategory({ id: subcategory.id, name: subcategory.name })} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Pencil className="h-4 w-4" /></button>}
                <button type="button" onClick={() => toggleSubcategory(subcategory)} className="shrink-0 rounded-lg border border-slate-200 px-2 py-1.5 text-[10px] font-bold text-slate-600 hover:bg-slate-50">{subcategory.status === "active" ? "Deactivate" : "Activate"}</button>
              </li>)}
              {!subcategories.length && <li className="py-4 text-sm text-slate-500">No subcategories for this category yet.</li>}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
