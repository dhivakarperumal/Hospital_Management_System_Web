import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  CircleCheck,
  CircleX,
  Eye,
  FolderKanban,
  Info,
  LayoutGrid,
  Pencil,
  Plus,
  Search,
  Table2,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { FormField, ImageUpload, StatusToggle } from "../FormControls";
import FormModal from "../FormModal";
import {
  CustomFilterSelect,
  formatRecordDate,
  GlassMetric,
  PageSizePicker,
  RecordDeleteModal,
  RecordStatusBadge,
  RecordThumbnail,
} from "./CatalogueUI";

const initialForm = { name: "", description: "" };

function DetailTile({ label, value }) {
  return (
    <div className="rounded-2xl border border-white/90 bg-white/85 px-4 py-3.5 shadow-[0_6px_18px_-14px_rgba(8,43,89,0.2)] ring-1 ring-[#082B59]/8 backdrop-blur-sm">
      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#00877F]">{label}</p>
      <p className="mt-1.5 break-words text-xs font-semibold leading-5 text-[#082B59]">{value || "—"}</p>
    </div>
  );
}

export default function CategoryForm() {
  const [form, setForm] = useState(initialForm);
  const [image, setImage] = useState(null);
  const [existingImage, setExistingImage] = useState("");
  const [active, setActive] = useState(true);
  const [editingCategory, setEditingCategory] = useState(null);
  const [viewingCategory, setViewingCategory] = useState(null);
  const [deletingCategory, setDeletingCategory] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("recent");
  const [view, setView] = useState("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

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

  const pageCount = Math.max(1, Math.ceil(filteredCategories.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageCategories = filteredCategories.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredCategories.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredCategories.length);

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
    setViewingCategory(null);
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

  const openDeleteModal = (category) => {
    setViewingCategory(null);
    setDeleteError("");
    setDeletingCategory(category);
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
      setNotice(
        editingCategory
          ? `Category ${data.category.name} updated successfully.`
          : `Category ${data.category.name} created successfully.`,
      );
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

  const confirmDeleteCategory = async () => {
    if (!deletingCategory) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await api.delete(`/medicine-categories/${encodeURIComponent(deletingCategory.id)}`);
      const deletedName = deletingCategory.name;
      setCategories((current) => current.filter((item) => item.id !== deletingCategory.id));
      setDeletingCategory(null);
      setNotice(`Category ${deletedName} deleted successfully.`);
    } catch (requestError) {
      setDeleteError(requestError.response?.data?.message || "Could not delete the medicine category.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <GlassMetric
          label="Total Categories"
          value={statsAvailable ? categories.length : "—"}
          trend="+ saved records"
          icon={FolderKanban}
          tone="teal"
        />
        <GlassMetric
          label="Active Categories"
          value={statsAvailable ? activeCount : "—"}
          trend="+ available for use"
          icon={CircleCheck}
          tone="blue"
        />
        <GlassMetric
          label="Inactive Categories"
          value={statsAvailable ? inactiveCount : "—"}
          trend="currently disabled"
          icon={CircleX}
          tone="cyan"
          direction="down"
        />
      </section>

      {error && !isFormOpen && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">
          {error}
        </p>
      )}

      <section
        className="relative z-20 rounded-[20px] border border-white/90 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-5"
        style={{
          background: "linear-gradient(135deg, rgba(232,241,252,0.48) 0%, rgba(255,255,255,0.97) 50%, rgba(215,245,240,0.58) 100%)",
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -10px rgba(0, 135, 127, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[20px]">
          <div className="absolute -bottom-24 -right-12 h-48 w-72 rounded-full bg-teal-100/45 blur-sm" />
        </div>
        <div className="relative space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex h-10 w-full min-w-0 items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/95 px-4 shadow-[0_2px_8px_-4px_rgba(8,43,89,0.09)] transition focus-within:border-[#00877F] focus-within:ring-4 focus-within:ring-[#00A99D]/15 sm:max-w-sm">
              <Search className="h-4 w-4 shrink-0 text-[#00877F]" strokeWidth={2} />
              <input
                aria-label="Search categories"
                className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search category name, code, description..."
                value={query}
              />
              {query && (
                <button
                  aria-label="Clear search"
                  className="cursor-pointer text-slate-400 hover:text-[#082B59]"
                  onClick={() => {
                    setQuery("");
                    setCurrentPage(1);
                  }}
                  type="button"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
            <button
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
              onClick={openCreateForm}
              type="button"
            >
              <Plus className="h-4 w-4" strokeWidth={2.25} />
              Add Category
            </button>
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-1 flex-wrap items-end gap-3.5">
              <CustomFilterSelect
                icon={Activity}
                label="Status"
                value={statusFilter}
                onChange={(nextValue) => {
                  setStatusFilter(nextValue);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "", label: "All Status" },
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                ]}
              />
              <CustomFilterSelect
                icon={ArrowUpDown}
                label="Sort By"
                value={sortBy}
                onChange={(nextValue) => {
                  setSortBy(nextValue);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "recent", label: "Recently Added" },
                  { value: "name-asc", label: "Name (A–Z)" },
                  { value: "name-desc", label: "Name (Z–A)" },
                  { value: "code", label: "Category Code" },
                ]}
              />
            </div>
            <div
              aria-label="Category display mode"
              className="flex h-10 shrink-0 items-center gap-0.5 self-end rounded-xl border border-[#082B59]/15 bg-white/95 p-1 shadow-[0_2px_8px_-4px_rgba(8,43,89,0.1)]"
            >
              <button
                aria-label="Card view"
                aria-pressed={view === "cards"}
                className={`flex h-8 w-9 cursor-pointer items-center justify-center rounded-lg transition ${
                  view === "cards" ? "bg-[#082B59] text-white shadow-sm" : "text-[#082B59]/75 hover:bg-[#e5f6f3] hover:text-[#007a73]"
                }`}
                onClick={() => setView("cards")}
                title="Card view"
                type="button"
              >
                <LayoutGrid className="h-4 w-4" strokeWidth={2} />
              </button>
              <button
                aria-label="Table view"
                aria-pressed={view === "table"}
                className={`flex h-8 w-9 cursor-pointer items-center justify-center rounded-lg transition ${
                  view === "table" ? "bg-[#082B59] text-white shadow-sm" : "text-[#082B59]/75 hover:bg-[#e5f6f3] hover:text-[#007a73]"
                }`}
                onClick={() => setView("table")}
                title="Table view"
                type="button"
              >
                <Table2 className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>
      </section>

      <section
        className="relative z-10 rounded-[20px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 backdrop-blur-md"
        style={{
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div className="flex flex-col justify-between gap-3 rounded-t-[20px] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73] shadow-[0_6px_12px_-6px_rgba(0,135,127,0.35)]">
              <FolderKanban className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Categories</h3>
              <span className="text-xs font-medium text-slate-500">({filteredCategories.length} records)</span>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#00877F]/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#007a73]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00A99D]" />
            Saved to database
          </span>
        </div>

        {notice && (
          <div className="flex items-center justify-between gap-3 border-y border-blue-100 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-800">
            <span>{notice}</span>
            <button aria-label="Dismiss message" className="cursor-pointer" onClick={() => setNotice("")} type="button">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {isLoading ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading categories…</p>
        ) : pageCategories.length ? (
          view === "table" ? (
            <div className="px-4 pb-4 sm:px-5">
              <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] border-separate border-spacing-0 text-left">
                    <thead className="bg-[#082B59]">
                      <tr>
                        {[
                          { label: "Image", sortable: false },
                          { label: "Category code", sortable: true },
                          { label: "Category name", sortable: true },
                          { label: "Description", sortable: false },
                          { label: "Status", sortable: false },
                          { label: "Actions", sortable: false },
                        ].map(({ label, sortable }) => (
                          <th
                            key={label}
                            className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.07em] text-white first:rounded-tl-2xl last:rounded-tr-2xl"
                          >
                            <span className="inline-flex items-center gap-1">
                              {label}
                              {sortable && <ChevronsUpDown className="h-3 w-3 text-[#5FE3D4]" strokeWidth={2} />}
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {pageCategories.map((category) => (
                        <tr key={category.id} className="group transition hover:bg-[#f2f6fb]">
                          <td className="border-b border-slate-100 px-4 py-3 group-last:border-b-0">
                            <RecordThumbnail alt={category.name} icon={FolderKanban} image={category.image} />
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 text-xs font-semibold text-[#00877F] group-last:border-b-0">
                            {category.categoryCode}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 text-xs font-bold text-[#082B59] group-last:border-b-0">
                            <button
                              className="cursor-pointer text-left transition hover:text-[#00877F]"
                              onClick={() => setViewingCategory(category)}
                              type="button"
                            >
                              {category.name}
                            </button>
                          </td>
                          <td className="max-w-sm border-b border-slate-100 px-4 py-3 text-xs text-slate-500 group-last:border-b-0">
                            <span className="line-clamp-2">{category.description || "—"}</span>
                          </td>
                          <td className="border-b border-slate-100 px-4 py-3 group-last:border-b-0">
                            <RecordStatusBadge status={category.status} />
                          </td>
                          <td className="border-b border-slate-100 px-4 py-3 group-last:border-b-0">
                            <div className="flex items-center gap-1.5">
                              <button
                                aria-label={`View ${category.name}`}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#00877F] bg-[#00877F] text-white shadow-xs transition hover:bg-white hover:text-[#00877F]"
                                onClick={() => setViewingCategory(category)}
                                title="View details"
                                type="button"
                              >
                                <Eye className="h-3.5 w-3.5" strokeWidth={2} />
                              </button>
                              <button
                                aria-label={`Edit ${category.name}`}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#00877F]/50 bg-white text-[#00877F] transition hover:border-[#00877F] hover:bg-[#00877F] hover:text-white"
                                onClick={() => openEditForm(category)}
                                title="Edit category"
                                type="button"
                              >
                                <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                              </button>
                              <button
                                aria-label={`Delete ${category.name}`}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#00877F] bg-[#00877F] text-white shadow-xs transition hover:bg-white hover:text-[#00877F]"
                                onClick={() => openDeleteModal(category)}
                                title="Delete category"
                                type="button"
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid gap-3.5 border-t border-slate-100 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
              {pageCategories.map((category) => (
                <article
                  key={category.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:border-[#00877F]/40 hover:shadow-[0_10px_24px_-16px_rgba(0,135,127,0.3)]"
                >
                  <div className="flex items-start gap-3">
                    <RecordThumbnail alt={category.name} icon={FolderKanban} image={category.image} />
                    <div className="min-w-0 flex-1">
                      <h4 className="truncate text-sm font-bold text-[#082B59]">{category.name}</h4>
                      <p className="mt-0.5 truncate text-[11px] font-medium text-[#00877F]">{category.categoryCode}</p>
                    </div>
                    <RecordStatusBadge status={category.status} />
                  </div>
                  <p className="mt-4 min-h-10 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-600 line-clamp-2">
                    {category.description || "No description provided."}
                  </p>
                  <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-3">
                    <button
                      aria-label={`View ${category.name}`}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#00877F] bg-[#00877F] px-2.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-white hover:text-[#00877F]"
                      onClick={() => setViewingCategory(category)}
                      type="button"
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={2} /> View
                    </button>
                    <button
                      aria-label={`Edit ${category.name}`}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#00877F]/50 bg-white px-2.5 text-[11px] font-semibold text-[#00877F] transition hover:border-[#00877F] hover:bg-[#00877F] hover:text-white"
                      onClick={() => openEditForm(category)}
                      type="button"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={2} /> Edit
                    </button>
                    <button
                      aria-label={`Delete ${category.name}`}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#00877F] bg-[#00877F] px-2.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-white hover:text-[#00877F]"
                      onClick={() => openDeleteModal(category)}
                      type="button"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={2} /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : categories.length ? (
          <div className="px-5 py-14 text-center text-sm text-slate-500">
            <TriangleAlert className="mx-auto mb-2 h-5 w-5 text-[#00877F]" />
            No categories match these filters.
          </div>
        ) : (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e3f5fc] text-[#087EBD]">
              <FolderKanban className="h-5 w-5" />
            </span>
            <h4 className="mt-4 text-sm font-bold text-[#082B59]">No categories added yet</h4>
            <p className="mt-1.5 max-w-sm text-xs leading-5 text-slate-500">
              Add a category to save it to the pharmacy database.
            </p>
            <button
              className="mt-5 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:from-[#00736C] hover:to-[#009389]"
              onClick={openCreateForm}
              type="button"
            >
              Add your first category
            </button>
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="font-medium">
            Showing {firstRecord}–{lastRecord} of {filteredCategories.length} records
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label="Previous page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              type="button"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#00877F] to-[#00A99D] px-2.5 text-xs font-bold text-white shadow-sm">
              {safePage}
            </span>
            <span className="px-0.5 text-xs font-medium text-slate-500">of {pageCount}</span>
            <button
              aria-label="Next page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage >= pageCount}
              onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
              type="button"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <PageSizePicker
              onChange={(nextSize) => {
                setPageSize(nextSize);
                setCurrentPage(1);
              }}
              value={pageSize}
            />
          </div>
        </div>
      </section>

      {viewingCategory && (
        <FormModal
          className="max-w-2xl"
          footer={(
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                className="cursor-pointer rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                onClick={() => setViewingCategory(null)}
                type="button"
              >
                Close
              </button>
              <button
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#00877F] bg-[#00877F] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-white hover:text-[#00877F]"
                onClick={() => openDeleteModal(viewingCategory)}
                type="button"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
              <button
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#082B59] to-[#0A5273] px-5 py-2 text-xs font-semibold text-white shadow-[0_8px_18px_-10px_rgba(8,43,89,0.7)] transition hover:from-[#061F40] hover:to-[#083F59]"
                onClick={() => openEditForm(viewingCategory)}
                type="button"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit Category
              </button>
            </div>
          )}
          icon={FolderKanban}
          kicker="Medicine Catalogue"
          onClose={() => setViewingCategory(null)}
          subtitle={viewingCategory.categoryCode}
          title="Category Details"
        >
          <div className="space-y-4 p-5 sm:p-7">
            <div className="flex flex-col gap-4 rounded-2xl border border-white/90 bg-white/85 p-4 shadow-[0_10px_24px_-18px_rgba(8,43,89,0.28)] ring-1 ring-[#00877F]/15 backdrop-blur-md sm:flex-row sm:items-center">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white bg-gradient-to-br from-[#e2faf5] to-[#c7f0e9] text-[#00877F] shadow-sm">
                {viewingCategory.image ? (
                  <img alt={viewingCategory.name} className="h-full w-full object-cover" src={resolveMediaUrl(viewingCategory.image)} />
                ) : (
                  <FolderKanban className="h-7 w-7" strokeWidth={2} />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold tracking-tight text-[#082B59]">{viewingCategory.name}</h3>
                  <RecordStatusBadge status={viewingCategory.status} />
                </div>
                <p className="mt-1 font-mono text-xs font-medium text-[#00877F]">{viewingCategory.categoryCode}</p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <DetailTile label="Category Code" value={viewingCategory.categoryCode} />
              <DetailTile label="Status" value={viewingCategory.status === "active" ? "Active" : "Inactive"} />
              <DetailTile label="Created At" value={formatRecordDate(viewingCategory.created_at || viewingCategory.createdAt)} />
              <DetailTile label="Updated At" value={formatRecordDate(viewingCategory.updated_at || viewingCategory.updatedAt)} />
            </div>

            <DetailTile label="Description" value={viewingCategory.description || "No description provided."} />
          </div>
        </FormModal>
      )}

      {isFormOpen && (
        <FormModal
          footer={(
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p aria-live="polite" className="text-xs font-medium text-[#00877F]">
                {isSubmitting ? "Saving category…" : "Fields marked with * are required."}
              </p>
              <div className="flex gap-2.5">
                <button
                  className="flex-1 cursor-pointer rounded-full border border-[#082B59]/25 bg-white px-4 py-2 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
                  disabled={isSubmitting}
                  onClick={resetForm}
                  type="button"
                >
                  Reset
                </button>
                <button
                  className="flex-1 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 py-2 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.65)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
                  disabled={isSubmitting}
                  form="category-modal-form"
                  type="submit"
                >
                  {isSubmitting ? "Saving…" : editingCategory ? "Update category" : "Save category"}
                </button>
              </div>
            </div>
          )}
          icon={editingCategory ? Pencil : Plus}
          kicker="Medicine Catalogue"
          onClose={closeForm}
          subtitle={editingCategory ? `Editing ${editingCategory.name}` : "Create a new medicine category record"}
          title={editingCategory ? "Edit category" : "Add category"}
        >
          <div className="mx-5 mt-5 flex items-start gap-3 rounded-2xl border border-[#087EBD]/20 bg-[#e9f5fc]/85 px-4 py-3 backdrop-blur-sm sm:mx-7">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#087EBD]" />
            <p className="text-xs leading-5 text-[#082B59]">
              {editingCategory
                ? "Category code is fixed. Renaming this category also updates medicines that use it."
                : "A category code will be assigned by the backend when this category is saved."}
            </p>
          </div>
          <form id="category-modal-form" onSubmit={submitForm}>
            <div className="grid gap-x-5 gap-y-4 p-5 sm:grid-cols-2 sm:p-7">
              <FormField label="Category code" name="categoryCode" value={editingCategory?.categoryCode || "Assigned when saved"} readOnly hint={editingCategory ? "Cannot be changed" : "Automatically generated"} />
              <FormField label="Category name" name="name" value={form.name} onChange={updateForm} placeholder="e.g. Pain relief, Vitamins" required />
              <div className="sm:col-span-2">
                <ImageUpload value={image} onChange={(file) => { setImage(file || null); setError(""); }} />
              </div>
              {existingImage && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#00877F]/20 bg-white/90 px-3 py-2 text-[11px] text-slate-600 shadow-xs sm:col-span-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" src={resolveMediaUrl(existingImage)} />
                    <span className="truncate font-medium text-[#082B59]">Current image: {existingImage.split("/").pop()}</span>
                  </div>
                  <button
                    className="shrink-0 cursor-pointer font-semibold text-[#00877F] hover:text-[#082B59]"
                    onClick={() => { setExistingImage(""); setImage(null); }}
                    type="button"
                  >
                    Remove image
                  </button>
                </div>
              )}
              <label className="block text-xs font-semibold text-[#082B59] sm:col-span-2">Description
                <textarea className="mt-2 min-h-24 w-full resize-y rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-3 text-sm font-normal text-slate-800 shadow-[0_2px_6px_-4px_rgba(8,43,89,0.08)] outline-none transition placeholder:text-slate-400 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15" name="description" onChange={updateForm} placeholder="Describe the category..." value={form.description} />
              </label>
              <StatusToggle checked={active} onChange={(value) => { setActive(value); setError(""); }} />
              <div className="hidden sm:block" />
              {error && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 sm:col-span-2" role="alert">
                  {error}
                </p>
              )}
            </div>
          </form>
        </FormModal>
      )}

      {deletingCategory && (
        <RecordDeleteModal
          error={deleteError}
          isDeleting={isDeleting}
          name={deletingCategory.name}
          onClose={() => {
            if (!isDeleting) {
              setDeletingCategory(null);
              setDeleteError("");
            }
          }}
          onConfirm={confirmDeleteCategory}
          title="Delete Category?"
        />
      )}
    </div>
  );
}
