import { useEffect, useMemo, useState } from "react";
import { CircleCheck, CircleX, Info, LayoutGrid, Pencil, Pill, Search, Table2, Trash2 } from "lucide-react";
import api from "../../api";
import { FormActions, FormField, ImageUpload, StatusToggle } from "../components/FormControls";
import FormModal from "../components/FormModal";
import { MetricCard, PageHeading } from "../components/SectionPage";

const initialForm = {
  name: "",
  description: "",
  administrationRoute: "",
  storageInstruction: "",
};

export default function MedicineTypeForm() {
  const [form, setForm] = useState(initialForm);
  const [image, setImage] = useState(null);
  const [existingImage, setExistingImage] = useState("");
  const [active, setActive] = useState(true);
  const [editingType, setEditingType] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [medicineTypes, setMedicineTypes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingTypeId, setDeletingTypeId] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("recent");
  const [view, setView] = useState("table");

  useEffect(() => {
    let cancelled = false;
    api.get("/medicine-types")
      .then(({ data }) => {
        if (!cancelled) {
          setMedicineTypes(data.medicineTypes || []);
          setHasLoaded(true);
        }
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.response?.data?.message || "Could not load medicine types.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredMedicineTypes = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return medicineTypes
      .filter((type) => {
        const matchesQuery = !normalizedQuery || [
          type.typeCode,
          type.name,
          type.description,
          type.administrationRoute,
          type.storageInstruction,
        ].some((value) => String(value || "").toLowerCase().includes(normalizedQuery));
        return matchesQuery && (!statusFilter || type.status === statusFilter);
      })
      .sort((first, second) => {
        if (sortBy === "name-asc") return String(first.name).localeCompare(String(second.name));
        if (sortBy === "name-desc") return String(second.name).localeCompare(String(first.name));
        if (sortBy === "code") return String(first.typeCode).localeCompare(String(second.typeCode));
        if (sortBy === "route") return String(first.administrationRoute || "").localeCompare(String(second.administrationRoute || ""));
        return 0;
      });
  }, [medicineTypes, query, sortBy, statusFilter]);

  const activeCount = medicineTypes.filter((type) => type.status === "active").length;
  const inactiveCount = medicineTypes.length - activeCount;
  const statsAvailable = hasLoaded;

  const updateForm = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError("");
  };

  const resetForm = () => {
    setForm(editingType ? {
      name: editingType.name || "",
      description: editingType.description || "",
      administrationRoute: editingType.administrationRoute || "",
      storageInstruction: editingType.storageInstruction || "",
    } : initialForm);
    setImage(null);
    setExistingImage(editingType?.image || "");
    setActive(editingType ? editingType.status === "active" : true);
    setError("");
  };

  const openCreateForm = () => {
    setEditingType(null);
    setForm(initialForm);
    setImage(null);
    setExistingImage("");
    setActive(true);
    setError("");
    setIsFormOpen(true);
  };

  const openEditForm = (type) => {
    setEditingType(type);
    setForm({
      name: type.name || "",
      description: type.description || "",
      administrationRoute: type.administrationRoute || "",
      storageInstruction: type.storageInstruction || "",
    });
    setImage(null);
    setExistingImage(type.image || "");
    setActive(type.status === "active");
    setError("");
    setIsFormOpen(true);
  };

  const closeForm = () => {
    if (isSubmitting) return;
    setIsFormOpen(false);
    setEditingType(null);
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
        const uploadResponse = await api.post("/medicine-types/upload-image", uploadData);
        imageUrl = uploadResponse.data?.url;
        if (!imageUrl) throw new Error("The server did not return the medicine type image path.");
      }
      const payload = {
        ...form,
        image: imageUrl,
        status: active ? "active" : "inactive",
      };
      const { data } = editingType
        ? await api.put(`/medicine-types/${encodeURIComponent(editingType.id)}`, payload)
        : await api.post("/medicine-types", payload);
      setMedicineTypes((current) => editingType
        ? current.map((type) => type.id === editingType.id ? data.medicineType : type)
        : [data.medicineType, ...current]);
      setIsFormOpen(false);
      setEditingType(null);
      setForm(initialForm);
      setImage(null);
      setExistingImage("");
      setActive(true);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Could not save the medicine type.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteType = async (type) => {
    if (!window.confirm(`Delete medicine type "${type.name}"? This cannot be undone.`)) return;
    setDeletingTypeId(type.id);
    setError("");
    try {
      await api.delete(`/medicine-types/${encodeURIComponent(type.id)}`);
      setMedicineTypes((current) => current.filter((item) => item.id !== type.id));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not delete the medicine type.");
    } finally {
      setDeletingTypeId("");
    }
  };

  return (
    <div className="animate-in fade-in">
      <PageHeading
        title="Medicine Type"
        description="View and manage medicine types, administration routes, and storage instructions."
        action={{ label: "Add medicine type", onClick: openCreateForm }}
      />
      <section className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MetricCard label="Total medicine types" value={statsAvailable ? medicineTypes.length : "—"} change="Saved type records" icon={Pill} tone="teal" />
        <MetricCard label="Active types" value={statsAvailable ? activeCount : "—"} change="Available for medicines" icon={CircleCheck} tone="blue" />
        <MetricCard label="Inactive types" value={statsAvailable ? inactiveCount : "—"} change="Not currently available" icon={CircleX} tone="amber" />
      </section>
      <section className="mb-5 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm shadow-slate-200/40 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <label className="flex h-10 min-w-[210px] flex-[1.5] items-center gap-2 rounded-xl border border-slate-200 px-3">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input aria-label="Search medicine types" className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400" onChange={(event) => setQuery(event.target.value)} placeholder="Search type, code, route, storage..." value={query} />
          </label>
          <label className="min-w-[145px] flex-1 text-[10px] font-semibold text-slate-500">STATUS
            <select className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none focus:border-teal-500" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
              <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
            </select>
          </label>
          <label className="min-w-[160px] flex-1 text-[10px] font-semibold text-slate-500">SORT BY
            <select className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none focus:border-teal-500" onChange={(event) => setSortBy(event.target.value)} value={sortBy}>
              <option value="recent">Recently added</option><option value="name-asc">Name (A–Z)</option><option value="name-desc">Name (Z–A)</option><option value="code">Type code</option><option value="route">Administration route</option>
            </select>
          </label>
          <div aria-label="Medicine type display mode" className="flex h-10 shrink-0 items-center self-end rounded-xl border border-slate-200 p-1">
            <button aria-label="Table view" aria-pressed={view === "table"} className={`flex h-8 w-9 items-center justify-center rounded-lg ${view === "table" ? "bg-teal-600 text-white" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setView("table")} title="Table view" type="button"><Table2 className="h-4 w-4" /></button>
            <button aria-label="Card view" aria-pressed={view === "cards"} className={`flex h-8 w-9 items-center justify-center rounded-lg ${view === "cards" ? "bg-teal-600 text-white" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setView("cards")} title="Card view" type="button"><LayoutGrid className="h-4 w-4" /></button>
          </div>
        </div>
      </section>
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Medicine types</h3>
            <p className="mt-1 text-xs text-slate-500">Showing {filteredMedicineTypes.length} of {medicineTypes.length} types</p>
          </div>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-[10px] font-semibold text-teal-700">Saved to database</span>
        </div>
        {error && !isFormOpen && <p className="px-5 py-3 text-xs text-rose-700" role="alert">{error}</p>}
        {isLoading ? (
          <p className="px-6 py-14 text-center text-xs text-slate-500">Loading medicine types…</p>
        ) : filteredMedicineTypes.length ? view === "table" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left">
              <thead className="bg-slate-50/80">
                <tr>{["Type code", "Type name", "Administration route", "Storage instruction", "Status", "Actions"].map((column) => <th key={column} className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">{column}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMedicineTypes.map((type) => (
                  <tr key={type.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 text-xs font-semibold text-teal-700">{type.typeCode}</td>
                    <td className="px-5 py-4"><span className="block text-xs font-semibold text-slate-800">{type.name}</span>{type.image && <span className="mt-1 block max-w-40 truncate text-[10px] text-slate-400" title={type.image}>{type.image.split("/").pop()}</span>}</td>
                    <td className="px-5 py-4 text-xs text-slate-600">{type.administrationRoute || "—"}</td>
                    <td className="max-w-xs px-5 py-4 text-xs text-slate-600">{type.storageInstruction || "—"}</td>
                    <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${type.status === "active" ? "bg-teal-50 text-teal-700" : "bg-slate-100 text-slate-600"}`}>{type.status === "active" ? "Active" : "Inactive"}</span></td>
                    <td className="px-5 py-4">
                      <div className="flex gap-2">
                        <button aria-label={`Edit ${type.name}`} className="rounded-lg bg-blue-50 p-2 text-blue-700 transition hover:bg-blue-100" onClick={() => openEditForm(type)} type="button"><Pencil className="h-3.5 w-3.5" /></button>
                        <button aria-label={`Delete ${type.name}`} className="rounded-lg bg-rose-50 p-2 text-rose-600 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50" disabled={deletingTypeId === type.id} onClick={() => deleteType(type)} type="button"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredMedicineTypes.map((type) => (
              <article key={type.id} className="rounded-xl border border-slate-200 p-4 transition hover:border-teal-200 hover:shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-teal-700">{type.typeCode}</p>
                    <h4 className="mt-1 truncate text-sm font-semibold text-slate-800">{type.name}</h4>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${type.status === "active" ? "bg-teal-50 text-teal-700" : "bg-slate-100 text-slate-600"}`}>{type.status === "active" ? "Active" : "Inactive"}</span>
                </div>
                <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 text-xs">
                  <div><dt className="text-[10px] text-slate-400">Administration route</dt><dd className="mt-1 font-medium text-slate-700">{type.administrationRoute || "—"}</dd></div>
                  <div><dt className="text-[10px] text-slate-400">Storage instruction</dt><dd className="mt-1 font-medium text-slate-700">{type.storageInstruction || "—"}</dd></div>
                  <div><dt className="text-[10px] text-slate-400">Description</dt><dd className="mt-1 text-slate-600">{type.description || "No description provided."}</dd></div>
                </dl>
                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                  <button className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-[10px] font-semibold text-blue-700 hover:bg-blue-100" onClick={() => openEditForm(type)} type="button"><Pencil className="h-3 w-3" /> Edit</button>
                  <button className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-[10px] font-semibold text-rose-600 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50" disabled={deletingTypeId === type.id} onClick={() => deleteType(type)} type="button"><Trash2 className="h-3 w-3" /> Delete</button>
                </div>
              </article>
            ))}
          </div>
        )
        : medicineTypes.length ? (
          <p className="px-6 py-14 text-center text-sm text-slate-500">No medicine types match the selected filters.</p>
        ) : (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700"><Pill className="h-5 w-5" /></span>
            <h4 className="mt-4 text-sm font-bold text-slate-800">No medicine types added yet</h4>
            <p className="mt-1.5 max-w-sm text-xs leading-5 text-slate-500">Add a medicine type to save it to the pharmacy database.</p>
            <button className="mt-5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-700" onClick={openCreateForm} type="button">Add your first type</button>
          </div>
        )}
      </section>

      {isFormOpen && (
        <FormModal title={editingType ? "Edit medicine type" : "Add medicine type"} onClose={closeForm}>
          <div className="flex items-start gap-3 border-b border-blue-100 bg-blue-50/70 px-5 py-3.5 sm:px-7">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <p className="text-xs leading-5 text-blue-800">{editingType ? "Type code is fixed. Renaming this type also updates medicines that use it." : "A type code will be assigned by the backend when this medicine type is saved."}</p>
          </div>
          <form onSubmit={submitForm}>
            <div className="grid gap-x-5 gap-y-5 p-5 sm:grid-cols-2 sm:p-7">
              <FormField label="Type code" name="typeCode" value={editingType?.typeCode || "Assigned when saved"} readOnly hint={editingType ? "Cannot be changed" : "Automatically generated"} />
              <FormField label="Type name" name="name" value={form.name} onChange={updateForm} placeholder="e.g. Tablet, Capsule, Syrup" required />
              <div className="sm:col-span-2"><ImageUpload value={image} onChange={(file) => { setImage(file || null); setError(""); }} /></div>
              {existingImage && (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600 sm:col-span-2">
                  <span className="truncate">Current image: {existingImage.split("/").pop()}</span>
                  <button className="shrink-0 font-semibold text-rose-600 hover:text-rose-700" onClick={() => { setExistingImage(""); setImage(null); }} type="button">Remove image</button>
                </div>
              )}
              <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">Description
                <textarea className="mt-2 min-h-24 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" name="description" onChange={updateForm} placeholder="Describe this medicine type..." value={form.description} />
              </label>
              <StatusToggle checked={active} onChange={(value) => { setActive(value); setError(""); }} />
              <FormField label="Administration route" name="administrationRoute" value={form.administrationRoute} onChange={updateForm} placeholder="e.g. Oral, Topical, Injection" />
              <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">Storage instruction
                <textarea className="mt-2 min-h-20 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" name="storageInstruction" onChange={updateForm} placeholder="e.g. Store below 25°C, away from direct sunlight" value={form.storageInstruction} />
              </label>
              {error && <p className="text-xs text-rose-700 sm:col-span-2" role="alert">{error}</p>}
              <div className="sm:col-span-2">
                <FormActions disabled={isSubmitting} onReset={resetForm} saved={isSubmitting ? "Saving medicine type…" : ""} submitLabel={isSubmitting ? "Saving…" : editingType ? "Update medicine type" : "Save medicine type"} />
              </div>
            </div>
          </form>
        </FormModal>
      )}
    </div>
  );
}
