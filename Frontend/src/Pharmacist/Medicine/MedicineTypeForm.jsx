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
  Info,
  LayoutGrid,
  Pencil,
  Pill,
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

const initialForm = {
  name: "",
  description: "",
  administrationRoute: "",
  storageInstruction: "",
};

function DetailTile({ label, value }) {
  return (
    <div className="rounded-2xl border border-white/90 bg-white/85 px-4 py-3.5 shadow-[0_6px_18px_-14px_rgba(8,43,89,0.2)] ring-1 ring-[#082B59]/8 backdrop-blur-sm">
      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#00877F]">{label}</p>
      <p className="mt-1.5 break-words text-xs font-semibold leading-5 text-[#082B59]">{value || "—"}</p>
    </div>
  );
}

export default function MedicineTypeForm() {
  const [form, setForm] = useState(initialForm);
  const [image, setImage] = useState(null);
  const [existingImage, setExistingImage] = useState("");
  const [active, setActive] = useState(true);
  const [editingType, setEditingType] = useState(null);
  const [viewingType, setViewingType] = useState(null);
  const [deletingType, setDeletingType] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [medicineTypes, setMedicineTypes] = useState([]);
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

  const pageCount = Math.max(1, Math.ceil(filteredMedicineTypes.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageTypes = filteredMedicineTypes.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredMedicineTypes.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredMedicineTypes.length);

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
    setViewingType(null);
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

  const openDeleteModal = (type) => {
    setViewingType(null);
    setDeleteError("");
    setDeletingType(type);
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
      setNotice(
        editingType
          ? `Medicine type ${data.medicineType.name} updated successfully.`
          : `Medicine type ${data.medicineType.name} created successfully.`,
      );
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

  const confirmDeleteType = async () => {
    if (!deletingType) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await api.delete(`/medicine-types/${encodeURIComponent(deletingType.id)}`);
      const deletedName = deletingType.name;
      setMedicineTypes((current) => current.filter((item) => item.id !== deletingType.id));
      setDeletingType(null);
      setNotice(`Medicine type ${deletedName} deleted successfully.`);
    } catch (requestError) {
      setDeleteError(requestError.response?.data?.message || "Could not delete the medicine type.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <GlassMetric
          label="Total Medicine Types"
          value={statsAvailable ? medicineTypes.length : "—"}
          trend="+ saved records"
          icon={Pill}
          tone="teal"
        />
        <GlassMetric
          label="Active Types"
          value={statsAvailable ? activeCount : "—"}
          trend="+ available for use"
          icon={CircleCheck}
          tone="blue"
        />
        <GlassMetric
          label="Inactive Types"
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
                aria-label="Search medicine types"
                className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search type, code, route, storage..."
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
              Add Medicine Type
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
                  { value: "code", label: "Type Code" },
                  { value: "route", label: "Administration Route" },
                ]}
              />
            </div>
            <div
              aria-label="Medicine type display mode"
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
              <Pill className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Medicine Types</h3>
              <span className="text-xs font-medium text-slate-500">({filteredMedicineTypes.length} records)</span>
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
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading medicine types…</p>
        ) : pageTypes.length ? (
          view === "table" ? (
            <div className="px-4 pb-4 sm:px-5">
              <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] border-separate border-spacing-0 text-left">
                    <thead className="bg-[#082B59]">
                      <tr>
                        {[
                          { label: "Image", sortable: false },
                          { label: "Type code", sortable: true },
                          { label: "Type name", sortable: true },
                          { label: "Administration route", sortable: true },
                          { label: "Storage instruction", sortable: false },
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
                      {pageTypes.map((type) => (
                        <tr key={type.id} className="group transition hover:bg-[#f2f6fb]">
                          <td className="border-b border-slate-100 px-4 py-3 group-last:border-b-0">
                            <RecordThumbnail alt={type.name} icon={Pill} image={type.image} />
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 text-xs font-semibold text-[#00877F] group-last:border-b-0">
                            {type.typeCode}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 text-xs font-bold text-[#082B59] group-last:border-b-0">
                            <button
                              className="cursor-pointer text-left transition hover:text-[#00877F]"
                              onClick={() => setViewingType(type)}
                              type="button"
                            >
                              {type.name}
                            </button>
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 text-xs text-slate-600 group-last:border-b-0">
                            {type.administrationRoute ? (
                              <span className="inline-flex rounded-full bg-[#e4efff] px-3 py-1 text-[11px] font-semibold text-[#087EBD]">
                                {type.administrationRoute}
                              </span>
                            ) : "—"}
                          </td>
                          <td className="max-w-xs border-b border-slate-100 px-4 py-3 text-xs text-slate-500 group-last:border-b-0">
                            <span className="line-clamp-2">{type.storageInstruction || "—"}</span>
                          </td>
                          <td className="border-b border-slate-100 px-4 py-3 group-last:border-b-0">
                            <RecordStatusBadge status={type.status} />
                          </td>
                          <td className="border-b border-slate-100 px-4 py-3 group-last:border-b-0">
                            <div className="flex items-center gap-1.5">
                              <button
                                aria-label={`View ${type.name}`}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#00877F] bg-[#00877F] text-white shadow-xs transition hover:bg-white hover:text-[#00877F]"
                                onClick={() => setViewingType(type)}
                                title="View details"
                                type="button"
                              >
                                <Eye className="h-3.5 w-3.5" strokeWidth={2} />
                              </button>
                              <button
                                aria-label={`Edit ${type.name}`}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#00877F]/50 bg-white text-[#00877F] transition hover:border-[#00877F] hover:bg-[#00877F] hover:text-white"
                                onClick={() => openEditForm(type)}
                                title="Edit medicine type"
                                type="button"
                              >
                                <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                              </button>
                              <button
                                aria-label={`Delete ${type.name}`}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#00877F] bg-[#00877F] text-white shadow-xs transition hover:bg-white hover:text-[#00877F]"
                                onClick={() => openDeleteModal(type)}
                                title="Delete medicine type"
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
              {pageTypes.map((type) => (
                <article
                  key={type.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:border-[#00877F]/40 hover:shadow-[0_10px_24px_-16px_rgba(0,135,127,0.3)]"
                >
                  <div className="flex items-start gap-3">
                    <RecordThumbnail alt={type.name} icon={Pill} image={type.image} />
                    <div className="min-w-0 flex-1">
                      <h4 className="truncate text-sm font-bold text-[#082B59]">{type.name}</h4>
                      <p className="mt-0.5 truncate text-[11px] font-medium text-[#00877F]">{type.typeCode}</p>
                    </div>
                    <RecordStatusBadge status={type.status} />
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 text-xs">
                    <div>
                      <p className="text-[10px] font-medium text-slate-400">Administration route</p>
                      <p className="mt-0.5 font-semibold text-slate-700">{type.administrationRoute || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-medium text-slate-400">Storage instruction</p>
                      <p className="mt-0.5 line-clamp-2 text-slate-600">{type.storageInstruction || "—"}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-3">
                    <button
                      aria-label={`View ${type.name}`}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#00877F] bg-[#00877F] px-2.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-white hover:text-[#00877F]"
                      onClick={() => setViewingType(type)}
                      type="button"
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={2} /> View
                    </button>
                    <button
                      aria-label={`Edit ${type.name}`}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#00877F]/50 bg-white px-2.5 text-[11px] font-semibold text-[#00877F] transition hover:border-[#00877F] hover:bg-[#00877F] hover:text-white"
                      onClick={() => openEditForm(type)}
                      type="button"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={2} /> Edit
                    </button>
                    <button
                      aria-label={`Delete ${type.name}`}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#00877F] bg-[#00877F] px-2.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-white hover:text-[#00877F]"
                      onClick={() => openDeleteModal(type)}
                      type="button"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={2} /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : medicineTypes.length ? (
          <div className="px-5 py-14 text-center text-sm text-slate-500">
            <TriangleAlert className="mx-auto mb-2 h-5 w-5 text-[#00877F]" />
            No medicine types match these filters.
          </div>
        ) : (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e2faf5] text-[#00877F]">
              <Pill className="h-5 w-5" />
            </span>
            <h4 className="mt-4 text-sm font-bold text-[#082B59]">No medicine types added yet</h4>
            <p className="mt-1.5 max-w-sm text-xs leading-5 text-slate-500">
              Add a medicine type to save it to the pharmacy database.
            </p>
            <button
              className="mt-5 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:from-[#00736C] hover:to-[#009389]"
              onClick={openCreateForm}
              type="button"
            >
              Add your first type
            </button>
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="font-medium">
            Showing {firstRecord}–{lastRecord} of {filteredMedicineTypes.length} records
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

      {viewingType && (
        <FormModal
          className="max-w-2xl"
          footer={(
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                className="cursor-pointer rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                onClick={() => setViewingType(null)}
                type="button"
              >
                Close
              </button>
              <button
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#00877F] bg-[#00877F] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-white hover:text-[#00877F]"
                onClick={() => openDeleteModal(viewingType)}
                type="button"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
              <button
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#082B59] to-[#0A5273] px-5 py-2 text-xs font-semibold text-white shadow-[0_8px_18px_-10px_rgba(8,43,89,0.7)] transition hover:from-[#061F40] hover:to-[#083F59]"
                onClick={() => openEditForm(viewingType)}
                type="button"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit Type
              </button>
            </div>
          )}
          icon={Pill}
          kicker="Medicine Catalogue"
          onClose={() => setViewingType(null)}
          subtitle={viewingType.typeCode}
          title="Medicine Type Details"
        >
          <div className="space-y-4 p-5 sm:p-7">
            <div className="flex flex-col gap-4 rounded-2xl border border-white/90 bg-white/85 p-4 shadow-[0_10px_24px_-18px_rgba(8,43,89,0.28)] ring-1 ring-[#00877F]/15 backdrop-blur-md sm:flex-row sm:items-center">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white bg-gradient-to-br from-[#e2faf5] to-[#c7f0e9] text-[#00877F] shadow-sm">
                {viewingType.image ? (
                  <img alt={viewingType.name} className="h-full w-full object-cover" src={resolveMediaUrl(viewingType.image)} />
                ) : (
                  <Pill className="h-7 w-7" strokeWidth={2} />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold tracking-tight text-[#082B59]">{viewingType.name}</h3>
                  <RecordStatusBadge status={viewingType.status} />
                </div>
                <p className="mt-1 font-mono text-xs font-medium text-[#00877F]">{viewingType.typeCode}</p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <DetailTile label="Type Code" value={viewingType.typeCode} />
              <DetailTile label="Administration Route" value={viewingType.administrationRoute} />
              <DetailTile label="Created At" value={formatRecordDate(viewingType.created_at || viewingType.createdAt)} />
              <DetailTile label="Updated At" value={formatRecordDate(viewingType.updated_at || viewingType.updatedAt)} />
            </div>

            <DetailTile label="Storage Instruction" value={viewingType.storageInstruction || "No storage instructions provided."} />
            <DetailTile label="Description" value={viewingType.description || "No description provided."} />
          </div>
        </FormModal>
      )}

      {isFormOpen && (
        <FormModal
          footer={(
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p aria-live="polite" className="text-xs font-medium text-[#00877F]">
                {isSubmitting ? "Saving medicine type…" : "Fields marked with * are required."}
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
                  form="medicine-type-modal-form"
                  type="submit"
                >
                  {isSubmitting ? "Saving…" : editingType ? "Update medicine type" : "Save medicine type"}
                </button>
              </div>
            </div>
          )}
          icon={editingType ? Pencil : Plus}
          kicker="Medicine Catalogue"
          onClose={closeForm}
          subtitle={editingType ? `Editing ${editingType.name}` : "Create a new medicine type record"}
          title={editingType ? "Edit medicine type" : "Add medicine type"}
        >
          <div className="mx-5 mt-5 flex items-start gap-3 rounded-2xl border border-[#087EBD]/20 bg-[#e9f5fc]/85 px-4 py-3 backdrop-blur-sm sm:mx-7">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#087EBD]" />
            <p className="text-xs leading-5 text-[#082B59]">
              {editingType
                ? "Type code is fixed. Renaming this type also updates medicines that use it."
                : "A type code will be assigned by the backend when this medicine type is saved."}
            </p>
          </div>
          <form id="medicine-type-modal-form" onSubmit={submitForm}>
            <div className="grid gap-x-5 gap-y-4 p-5 sm:grid-cols-2 sm:p-7">
              <FormField label="Type code" name="typeCode" value={editingType?.typeCode || "Assigned when saved"} readOnly hint={editingType ? "Cannot be changed" : "Automatically generated"} />
              <FormField label="Type name" name="name" value={form.name} onChange={updateForm} placeholder="e.g. Tablet, Capsule, Syrup" required />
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
                <textarea className="mt-2 min-h-24 w-full resize-y rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-3 text-sm font-normal text-slate-800 shadow-[0_2px_6px_-4px_rgba(8,43,89,0.08)] outline-none transition placeholder:text-slate-400 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15" name="description" onChange={updateForm} placeholder="Describe this medicine type..." value={form.description} />
              </label>
              <StatusToggle checked={active} onChange={(value) => { setActive(value); setError(""); }} />
              <FormField label="Administration route" name="administrationRoute" value={form.administrationRoute} onChange={updateForm} placeholder="e.g. Oral, Topical, Injection" />
              <label className="block text-xs font-semibold text-[#082B59] sm:col-span-2">Storage instruction
                <textarea className="mt-2 min-h-20 w-full resize-y rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-3 text-sm font-normal text-slate-800 shadow-[0_2px_6px_-4px_rgba(8,43,89,0.08)] outline-none transition placeholder:text-slate-400 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15" name="storageInstruction" onChange={updateForm} placeholder="e.g. Store below 25°C, away from direct sunlight" value={form.storageInstruction} />
              </label>
              {error && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 sm:col-span-2" role="alert">
                  {error}
                </p>
              )}
            </div>
          </form>
        </FormModal>
      )}

      {deletingType && (
        <RecordDeleteModal
          error={deleteError}
          isDeleting={isDeleting}
          name={deletingType.name}
          onClose={() => {
            if (!isDeleting) {
              setDeletingType(null);
              setDeleteError("");
            }
          }}
          onConfirm={confirmDeleteType}
          title="Delete Medicine Type?"
        />
      )}
    </div>
  );
}
