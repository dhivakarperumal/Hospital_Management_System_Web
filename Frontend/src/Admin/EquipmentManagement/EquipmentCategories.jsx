import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  FolderTree,
  Layers,
  LoaderCircle,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import CustomSelect from "../../Components/CustomSelect.jsx";
import api from "../../api";

function StatusBadge({ status }) {
  const isActive = String(status || "").toLowerCase() === "active";
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold capitalize ${
        isActive ? "superadmin-badge-success" : "superadmin-badge-muted"
      }`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {isActive ? "active" : "inactive"}
    </span>
  );
}

function StatCard({ label, value, note, icon: Icon, theme }) {
  const themes = {
    teal: {
      card: "superadmin-stat-card-purple",
      icon: "superadmin-metric-forest",
      note: "superadmin-stat-note-purple",
      dot: "superadmin-metric-dot-forest",
      glow: "superadmin-metric-glow-forest",
      bar: "superadmin-stat-bar-purple",
    },
    emerald: {
      card: "superadmin-stat-card-emerald",
      icon: "superadmin-metric-gold",
      note: "superadmin-stat-note-emerald",
      dot: "superadmin-metric-dot-gold",
      glow: "superadmin-metric-glow-gold",
      bar: "superadmin-stat-bar-emerald",
    },
    rose: {
      card: "superadmin-stat-card-rose",
      icon: "superadmin-metric-rust",
      note: "superadmin-stat-note-rose",
      dot: "superadmin-metric-dot-rust",
      glow: "superadmin-metric-glow-rust",
      bar: "superadmin-stat-bar-rose",
    },
    amber: {
      card: "superadmin-stat-card-amber",
      icon: "superadmin-metric-blue",
      note: "superadmin-stat-note-amber",
      dot: "superadmin-metric-dot-blue",
      glow: "superadmin-metric-glow-blue",
      bar: "superadmin-stat-bar-amber",
    },
  };
  const colors = themes[theme];

  return (
    <article
      className={`group relative isolate flex min-h-32 flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl ${colors.card}`}
    >
      <span
        aria-hidden="true"
        className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`}
      />
      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="superadmin-text-subtle truncate text-[11px] font-extrabold uppercase tracking-[0.12em]">
            {label}
          </p>
          <p className="superadmin-heading mt-2 text-3xl font-black leading-none tracking-tight tabular-nums">
            {Number(value || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
          <Icon size={21} strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
      <div className="relative mt-4 flex items-center justify-between gap-2">
        <p className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[11px] font-bold ${colors.note}`}>
          <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${colors.dot}`} />
          <span className="truncate">{note}</span>
        </p>
        <span className="flex shrink-0 items-end gap-0.5 opacity-65" aria-hidden="true">
          <span className={`h-2 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-3.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-2.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-4 w-1 rounded-full ${colors.bar}`} />
        </span>
      </div>
    </article>
  );
}

export default function EquipmentCategories({ basePath = "/admin/equipment" }) {
  const isSuperAdminView = basePath.startsWith("/superadmin");

  const [hospitals, setHospitals] = useState([]);
  const [hospitalId, setHospitalId] = useState("");
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryChoice, setCategoryChoice] = useState("new");
  const [newCategory, setNewCategory] = useState("");
  const [newSubcategory, setNewSubcategory] = useState("");
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editingSubcategory, setEditingSubcategory] = useState(null);
  const [categoryEditSubcategories, setCategoryEditSubcategories] = useState([]);
  const [editingNewSubcategories, setEditingNewSubcategories] = useState("");
  const [categoryEditSubcategoriesLoading, setCategoryEditSubcategoriesLoading] = useState(false);
  const categoryEditRequest = useRef(0);
  const [loading, setLoading] = useState(true);
  const [subLoading, setSubLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const isEditDialogOpen = Boolean(editing || editingSubcategory);

  useEffect(() => {
    let active = true;
    api
      .get("/equipment/hospitals")
      .then(({ data }) => {
        if (!active) return;
        const rows = data?.data || [];
        setHospitals(rows);
        setHospitalId(rows[0]?.id || "");
        if (!rows.length) {
          setLoading(false);
          setError("No hospital is linked to your account. Contact your system administrator.");
        }
      })
      .catch((requestError) => {
        if (!active) return;
        setLoading(false);
        setError(requestError.response?.data?.message || "Hospitals could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, []);

  const loadCategories = useCallback(async () => {
    if (!hospitalId) return;
    setLoading(true);
    try {
      const { data } = await api.get("/equipment/categories", {
        params: { hospitalId, includeInactive: true },
      });
      const rows = data?.data?.categories || [];
      setCategories(rows);
      setSelectedCategory((current) =>
        rows.some((row) => row.id === current) ? current : rows[0]?.id || "",
      );
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Equipment categories could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [hospitalId]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const loadSubcategories = useCallback(async (categoryId, activeHospitalId) => {
    if (!activeHospitalId || !categoryId) return;
    setSubLoading(true);
    try {
      const { data } = await api.get(`/equipment/subcategories/${categoryId}`, {
        params: { hospitalId: activeHospitalId, includeInactive: true },
      });
      setSubcategories(data?.data?.subcategories || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Subcategories could not be loaded.");
    } finally {
      setSubLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hospitalId || !selectedCategory) return undefined;
    let active = true;
    api
      .get(`/equipment/subcategories/${selectedCategory}`, {
        params: { hospitalId, includeInactive: true },
      })
      .then(({ data }) => {
        if (active) setSubcategories(data?.data?.subcategories || []);
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || "Subcategories could not be loaded.");
        }
      });
    return () => {
      active = false;
    };
  }, [hospitalId, selectedCategory]);

  const closeNewCategory = useCallback(() => {
    if (saving) return;
    categoryEditRequest.current += 1;
    setShowNewCategory(false);
    setEditing(null);
    setEditingSubcategory(null);
    setCategoryEditSubcategories([]);
    setEditingNewSubcategories("");
    setCategoryEditSubcategoriesLoading(false);
    setNewCategory("");
    setNewSubcategory("");
    setCategoryChoice("new");
    setModalError("");
  }, [saving]);

  useEffect(() => {
    if (!showNewCategory && !isEditDialogOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") closeNewCategory();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [showNewCategory, isEditDialogOpen, closeNewCategory]);

  const visibleSubcategories = useMemo(
    () => (selectedCategory ? subcategories : []),
    [selectedCategory, subcategories],
  );

  const selectedCategoryObj = useMemo(
    () => categories.find((item) => item.id === selectedCategory) || null,
    [categories, selectedCategory],
  );

  const summary = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const category of categories) {
      if (category.status === "active") active += 1;
      else inactive += 1;
    }
    return { total: categories.length, active, inactive };
  }, [categories]);

  const filteredCategories = useMemo(() => {
    const query = search.trim().toLowerCase();
    return categories.filter((category) => {
      if (statusFilter !== "all" && category.status !== statusFilter) return false;
      if (query && !String(category.name || "").toLowerCase().includes(query)) return false;
      return true;
    });
  }, [categories, search, statusFilter]);

  const hasFilters = Boolean(search.trim()) || statusFilter !== "all";
  const pendingSubcategoryCount = newSubcategory
    .split(/\r?\n/)
    .map((name) => name.trim())
    .filter(Boolean).length;
  const editingPendingSubcategoryCount = editingNewSubcategories
    .split(/\r?\n/)
    .map((name) => name.trim())
    .filter(Boolean).length;

  function handleHospitalChange(nextHospitalId) {
    categoryEditRequest.current += 1;
    setHospitalId(nextHospitalId);
    setSelectedCategory("");
    setCategories([]);
    setSubcategories([]);
    setEditing(null);
    setEditingSubcategory(null);
    setCategoryEditSubcategories([]);
    setEditingNewSubcategories("");
    setCategoryEditSubcategoriesLoading(false);
    setShowNewCategory(false);
    setSearch("");
    setStatusFilter("all");
    setError("");
  }

  function handleSelectCategory(categoryId) {
    if (categoryId === selectedCategory) return;
    setSelectedCategory(categoryId);
    setSubcategories([]);
    setEditingSubcategory(null);
    setNewSubcategory("");
  }

  function openCategoryForm(categoryId = "new") {
    categoryEditRequest.current += 1;
    setModalError("");
    setEditing(null);
    setEditingSubcategory(null);
    setCategoryEditSubcategories([]);
    setCategoryEditSubcategoriesLoading(false);
    setCategoryChoice(categoryId);
    setNewCategory("");
    setNewSubcategory("");
    setShowNewCategory(true);
  }

  async function openCategoryEdit(category) {
    const requestId = categoryEditRequest.current + 1;
    categoryEditRequest.current = requestId;
    setModalError("");
    setEditing({ id: category.id, name: category.name });
    setEditingSubcategory(null);
    setCategoryEditSubcategories([]);
    setEditingNewSubcategories("");
    setCategoryEditSubcategoriesLoading(true);
    setShowNewCategory(false);
    try {
      const { data } = await api.get(`/equipment/subcategories/${category.id}`, {
        params: { hospitalId, includeInactive: true },
      });
      if (categoryEditRequest.current === requestId) {
        setCategoryEditSubcategories(data?.data?.subcategories || []);
      }
    } catch (requestError) {
      if (categoryEditRequest.current === requestId) {
        setModalError(requestError.response?.data?.message || "Category subcategories could not be loaded.");
      }
    } finally {
      if (categoryEditRequest.current === requestId) setCategoryEditSubcategoriesLoading(false);
    }
  }

  function openSubcategoryEdit(subcategory) {
    categoryEditRequest.current += 1;
    setModalError("");
    setEditing(null);
    setEditingSubcategory({ id: subcategory.id, name: subcategory.name });
    setCategoryEditSubcategories([]);
    setEditingNewSubcategories("");
    setCategoryEditSubcategoriesLoading(false);
    setShowNewCategory(false);
  }

  async function createCategory(event) {
    event.preventDefault();
    const categoryName = newCategory.trim();
    const subcategoryNames = newSubcategory
      .split(/\r?\n/)
      .map((name) => name.trim())
      .filter(Boolean);
    const creatingCategory = categoryChoice === "new";
    if (creatingCategory && !categoryName) {
      setModalError("Enter a category name.");
      return;
    }
    if (!creatingCategory && !subcategoryNames.length) {
      setModalError("Enter at least one subcategory name.");
      return;
    }
    if (subcategoryNames.some((name) => name.length > 120)) {
      setModalError("Each subcategory name must be 120 characters or fewer.");
      return;
    }
    const normalizedNames = subcategoryNames.map((name) => name.toLowerCase());
    if (new Set(normalizedNames).size !== normalizedNames.length) {
      setModalError("Remove duplicate subcategory names before saving.");
      return;
    }
    setSaving(true);
    setModalError("");
    let targetCategoryId = categoryChoice;
    let categoryCreated = false;
    try {
      if (creatingCategory) {
        const { data } = await api.post("/equipment/categories", { hospitalId, name: categoryName });
        targetCategoryId = data?.data?.id;
        if (!targetCategoryId) throw new Error("Category was created, but its ID was not returned.");
        categoryCreated = true;
      }

      let savedSubcategoryCount = 0;
      for (let index = 0; index < subcategoryNames.length; index += 1) {
        try {
          await api.post("/equipment/subcategories", {
            hospitalId,
            categoryId: targetCategoryId,
            name: subcategoryNames[index],
          });
        } catch (requestError) {
          if (!categoryCreated && !savedSubcategoryCount) throw requestError;
          if (categoryCreated) await loadCategories();
          handleSelectCategory(targetCategoryId);
          if (categoryCreated) {
            setCategoryChoice(targetCategoryId);
            setNewCategory("");
          }
          await loadSubcategories(targetCategoryId, hospitalId);
          setNewSubcategory(subcategoryNames.slice(index).join("\n"));
          const savedSummary = savedSubcategoryCount
            ? `${savedSubcategoryCount} subcategor${savedSubcategoryCount === 1 ? "y" : "ies"} saved. `
            : "";
          const categorySummary = categoryCreated ? "Category created. " : "";
          setModalError(`${categorySummary}${savedSummary}Could not save "${subcategoryNames[index]}": ${requestError.response?.data?.message || "Please try again."} Remaining names are kept in the form.`);
          return;
        }
        savedSubcategoryCount += 1;
      }

      await loadCategories();
      handleSelectCategory(targetCategoryId);
      if (subcategoryNames.length) await loadSubcategories(targetCategoryId, hospitalId);
      setShowNewCategory(false);
      setEditing(null);
      setEditingSubcategory(null);
      setNewCategory("");
      setNewSubcategory("");
      setCategoryChoice("new");
      toast.success(categoryCreated
        ? subcategoryNames.length
          ? `Category and ${subcategoryNames.length} subcategor${subcategoryNames.length === 1 ? "y" : "ies"} created.`
          : "Category created."
        : `${subcategoryNames.length} subcategor${subcategoryNames.length === 1 ? "y" : "ies"} created.`);
    } catch (requestError) {
      setModalError(requestError.response?.data?.message || requestError.message || "Category or subcategory could not be created.");
    } finally {
      setSaving(false);
    }
  }

  async function refreshEditingCategorySubcategories(categoryId) {
    const { data } = await api.get(`/equipment/subcategories/${categoryId}`, {
      params: { hospitalId, includeInactive: true },
    });
    const rows = data?.data?.subcategories || [];
    setCategoryEditSubcategories(rows);
    if (selectedCategory === categoryId) setSubcategories(rows);
  }

  async function updateCategory() {
    if (!editing) return;
    const name = String(editing.name || "").trim();
    if (!name) {
      toast.error("Category name cannot be empty.");
      return;
    }
    if (categoryEditSubcategoriesLoading) {
      setModalError("Wait for the existing subcategories to finish loading.");
      return;
    }
    const subcategoryNames = editingNewSubcategories
      .split(/\r?\n/)
      .map((subcategoryName) => subcategoryName.trim())
      .filter(Boolean);
    if (subcategoryNames.some((subcategoryName) => subcategoryName.length > 120)) {
      setModalError("Each subcategory name must be 120 characters or fewer.");
      return;
    }
    const normalizedNames = subcategoryNames.map((subcategoryName) => subcategoryName.toLowerCase());
    if (new Set(normalizedNames).size !== normalizedNames.length) {
      setModalError("Remove duplicate subcategory names before saving.");
      return;
    }
    const existingNames = new Set(categoryEditSubcategories.map((subcategory) =>
      String(subcategory.name || "").trim().toLowerCase()));
    if (normalizedNames.some((subcategoryName) => existingNames.has(subcategoryName))) {
      setModalError("One or more subcategories already exist in this category.");
      return;
    }
    setSaving(true);
    setModalError("");
    const categoryId = editing.id;
    try {
      await api.put(`/equipment/categories/${categoryId}`, { hospitalId, name });
      for (let index = 0; index < subcategoryNames.length; index += 1) {
        try {
          await api.post("/equipment/subcategories", {
            hospitalId,
            categoryId,
            name: subcategoryNames[index],
          });
        } catch (requestError) {
          setEditingNewSubcategories(subcategoryNames.slice(index).join("\n"));
          let refreshMessage = "";
          try {
            await refreshEditingCategorySubcategories(categoryId);
          } catch {
            refreshMessage = " The subcategory list could not be refreshed; close and reopen the category to reload it.";
          }
          const savedSummary = index
            ? `${index} subcategor${index === 1 ? "y" : "ies"} saved. `
            : "";
          const message = `Category updated. ${savedSummary}Could not add "${subcategoryNames[index]}": ${requestError.response?.data?.message || "Please try again."} Remaining names are kept in the form.${refreshMessage}`;
          setModalError(message);
          toast.error(message);
          return;
        }
      }

      if (subcategoryNames.length) {
        setEditingNewSubcategories("");
        try {
          await refreshEditingCategorySubcategories(categoryId);
        } catch {
          const message = "Category and subcategories were saved, but the list could not be refreshed. Close and reopen the category to reload it.";
          setModalError(message);
          toast.error(message);
          await loadCategories();
          return;
        }
      }

      setEditing(null);
      setCategoryEditSubcategories([]);
      setEditingNewSubcategories("");
      toast.success(subcategoryNames.length
        ? `Category updated and ${subcategoryNames.length} subcategor${subcategoryNames.length === 1 ? "y" : "ies"} added.`
        : "Category updated.");
      await loadCategories();
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Category could not be updated.";
      setModalError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleCategory(category) {
    if (togglingId) return;
    const nextStatus = category.status === "active" ? "inactive" : "active";
    setTogglingId(category.id);
    try {
      await api.patch(`/equipment/categories/${category.id}/status`, {
        hospitalId,
        status: nextStatus,
      });
      toast.success(`Category ${nextStatus === "active" ? "activated" : "deactivated"}.`);
      await loadCategories();
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Category status could not be updated.";
      setError(message);
      toast.error(message);
    } finally {
      setTogglingId("");
    }
  }

  async function deleteCategory(category) {
    if (deletingId) return;
    const confirmed = window.confirm(
      `Delete "${category.name}" and its subcategories? It will be removed from equipment selection.`,
    );
    if (!confirmed) return;

    setDeletingId(category.id);
    try {
      await api.delete(`/equipment/categories/${category.id}`, { data: { hospitalId } });
      toast.success("Category deleted.");
      await loadCategories();
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Category could not be deleted.";
      setError(message);
      toast.error(message);
    } finally {
      setDeletingId("");
    }
  }

  async function toggleSubcategory(subcategory) {
    if (togglingId) return;
    const nextStatus = subcategory.status === "active" ? "inactive" : "active";
    setTogglingId(subcategory.id);
    try {
      await api.patch(`/equipment/subcategories/${subcategory.id}/status`, {
        hospitalId,
        status: nextStatus,
      });
      await loadSubcategories(selectedCategory, hospitalId);
      toast.success(`Subcategory ${nextStatus === "active" ? "activated" : "deactivated"}.`);
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Subcategory status could not be updated.";
      setError(message);
      toast.error(message);
    } finally {
      setTogglingId("");
    }
  }

  async function updateSubcategory() {
    if (!editingSubcategory) return;
    const name = String(editingSubcategory.name || "").trim();
    if (!name) {
      toast.error("Subcategory name cannot be empty.");
      return;
    }
    setSaving(true);
    try {
      await api.put(`/equipment/subcategories/${editingSubcategory.id}`, {
        hospitalId,
        name,
      });
      setEditingSubcategory(null);
      await loadSubcategories(selectedCategory, hospitalId);
      toast.success("Subcategory updated.");
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Subcategory could not be updated.";
      setModalError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  const editDialogName = editing?.name ?? editingSubcategory?.name ?? "";
  const editDialogLabel = editing ? "Category" : "Subcategory";

  return (
    <main className="space-y-5 pb-6">
      {/* Hero Banner */}
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-3xl border p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="superadmin-profile-hero-ring absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[28px]"
        />
        <div
          aria-hidden="true"
          className="superadmin-profile-hero-glow-gold absolute -right-2 -top-14 -z-10 h-44 w-44 rounded-full blur-2xl"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="superadmin-profile-code-icon mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner">
              <Tags size={22} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                {isSuperAdminView ? "Super Admin" : "Admin"} · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                Equipment Categories
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                Organize equipment categories and nested subcategories for accurate hospital asset tracking.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <Link
              to={basePath}
              className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition"
            >
              <ArrowLeft size={16} aria-hidden="true" /> Equipment List
            </Link>
            <button
              type="button"
              disabled={!hospitalId}
              onClick={() => openCategoryForm()}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={17} aria-hidden="true" /> New Category
            </button>
          </div>
        </div>
      </section>

      {/* KPI Summary Cards */}
      <section aria-label="Category summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Categories"
          value={summary.total}
          note="Configured asset groups"
          icon={Tags}
          theme="teal"
        />
        <StatCard
          label="Active Categories"
          value={summary.active}
          note="Available in asset forms"
          icon={CheckCircle2}
          theme="emerald"
        />
        <StatCard
          label="Inactive"
          value={summary.inactive}
          note="Hidden from selection"
          icon={ShieldAlert}
          theme="rose"
        />
        <StatCard
          label="Subcategories"
          value={visibleSubcategories.length}
          note={selectedCategoryObj ? selectedCategoryObj.name : "Select a category"}
          icon={Layers}
          theme="amber"
        />
      </section>

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
        >
          <ShieldAlert size={18} className="mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
            className="cursor-pointer rounded-lg p-1 text-rose-500 transition hover:bg-rose-100 hover:text-rose-700"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Search & Filters Bar */}
      <section aria-label="Category search and filters" className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative w-full min-w-0 lg:max-w-sm">
            <span className="sr-only">Search categories</span>
            <Search
              className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search category name..."
              className="superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none transition"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2 lg:ml-auto lg:justify-end">
            <span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-1 text-[11px] font-bold uppercase tracking-wide">
              <SlidersHorizontal size={14} aria-hidden="true" /> Filters
            </span>

            {hospitals.length > 1 && (
              <div className="relative">
                <CustomSelect
                  aria-label="Select hospital"
                  value={hospitalId}
                  onChange={(event) => handleHospitalChange(event.target.value)}
                  className="superadmin-profile-input min-h-10 min-w-[165px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                >
                  {hospitals.map((hospital) => (
                    <option key={hospital.id} value={hospital.id}>{hospital.name}</option>
                  ))}
                </CustomSelect>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                />
              </div>
            )}

            <div className="relative">
              <CustomSelect
                aria-label="Filter by category status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="superadmin-profile-input min-h-10 min-w-[140px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </CustomSelect>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
              />
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                }}
                className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Master-Detail Workspace */}
      <div className="grid items-start gap-5">
        {/* Left: Categories Table */}
        <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
          {loading ? (
            <div className="space-y-3 p-5" aria-label="Loading categories" role="status">
              {[1, 2, 3, 4, 5].map((skeleton) => (
                <div key={skeleton} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />
              ))}
            </div>
          ) : !filteredCategories.length ? (
            <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
              <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
                <Tags size={24} aria-hidden="true" />
              </span>
              <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
                {hasFilters ? "No categories match these filters" : "No equipment categories yet"}
              </h3>
              <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
                {hasFilters
                  ? "Adjust the search term or status filter to view more categories."
                  : "Create your first equipment category to organize hospital assets."}
              </p>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                  }}
                  className="superadmin-action-pill mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition"
                >
                  <RotateCcw size={14} aria-hidden="true" /> Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!hospitalId}
                  onClick={() => openCategoryForm()}
                  className="superadmin-dashboard-accent-button mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition"
                >
                  <Plus size={15} aria-hidden="true" /> New Category
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[540px] table-auto border-separate border-spacing-0 text-left text-sm">
                <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                  <tr>
                    <th className="px-4 py-4">Category</th>
                    <th className="whitespace-nowrap px-4 py-4">Status</th>
                    <th className="whitespace-nowrap px-4 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCategories.map((category) => {
                    const isSelected = category.id === selectedCategory;
                    const isToggling = togglingId === category.id;
                    const isActive = category.status === "active";

                    return (
                      <tr
                        key={category.id}
                        className={`group/row transition-colors ${
                          isSelected
                            ? "bg-[var(--color-light-teal)]/55"
                            : "superadmin-table-row"
                        }`}
                      >
                        <td className="border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                          <button
                            type="button"
                            onClick={() => handleSelectCategory(category.id)}
                            className="flex w-full min-w-0 cursor-pointer items-center gap-3 text-left"
                          >
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                                isSelected
                                  ? "superadmin-profile-tab-icon-active shadow-sm"
                                  : "superadmin-metric-forest"
                              }`}
                            >
                              <Tags size={15} aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="superadmin-heading block truncate font-extrabold tracking-tight">
                                {category.name}
                              </span>
                              <span className="superadmin-text-muted mt-0.5 block text-[11px] font-medium">
                                {isSelected ? "Selected category" : "Click to select category"}
                              </span>
                            </span>
                          </button>
                        </td>

                        <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                          <StatusBadge status={category.status} />
                        </td>

                        <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 text-right group-last/row:border-b-0">
                          <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                            <button
                              type="button"
                              onClick={() => openCategoryEdit(category)}
                              title="Rename category"
                              aria-label={`Rename ${category.name}`}
                              className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-2 transition"
                            >
                              <Pencil size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isActive}
                              aria-label={`${category.name} status`}
                              disabled={isToggling}
                              onClick={() => toggleCategory(category)}
                              title={isActive ? "Deactivate category" : "Activate category"}
                              className={`superadmin-profile-switch relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-wait disabled:opacity-50 ${
                                isActive ? "superadmin-profile-switch-on" : "superadmin-profile-switch-off"
                              }`}
                            >
                              {isToggling ? (
                                <LoaderCircle size={13} className="absolute left-1 top-1 animate-spin text-white" aria-hidden="true" />
                              ) : (
                                <span
                                  className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all ${
                                    isActive ? "left-6" : "left-1"
                                  }`}
                                />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(deletingId)}
                              onClick={() => deleteCategory(category)}
                              title="Delete category"
                              aria-label={`Delete ${category.name}`}
                              className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-2 transition disabled:cursor-wait disabled:opacity-50"
                            >
                              {deletingId === category.id ? (
                                <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                              ) : (
                                <Trash2 size={15} aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <footer className="superadmin-table-toolbar flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 sm:px-5">
            <p className="superadmin-text-muted text-xs">
              Showing{" "}
              <span className="superadmin-heading font-bold">{filteredCategories.length}</span> of{" "}
              <span className="superadmin-heading font-bold">{categories.length}</span>{" "}
              {categories.length === 1 ? "category" : "categories"}
            </p>
            <span className="superadmin-text-subtle text-[11px] font-semibold">
              Equipment classification categories
            </span>
          </footer>
        </section>

        {/* Right: Subcategories Panel */}
        <section className="hidden superadmin-dashboard-section overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.18)] xl:sticky xl:top-24">
          <header className="superadmin-divider flex items-center justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <FolderTree size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="superadmin-heading truncate text-base font-extrabold tracking-tight">
                  Subcategories
                </h3>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  {selectedCategoryObj ? selectedCategoryObj.name : "Choose a parent category"}
                </p>
              </div>
            </div>
            <span className="superadmin-dashboard-badge-accent shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-black tabular-nums">
              {visibleSubcategories.length}
            </span>
            <button
              type="button"
              disabled={!selectedCategory || selectedCategoryObj?.status !== "active"}
              onClick={() => openCategoryForm(selectedCategory)}
              className="superadmin-dashboard-accent-button inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[11px] font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={14} aria-hidden="true" /> Add
            </button>
          </header>

          <div className="space-y-4 p-4 sm:p-5">
            <div>
              <label className="superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider">
                Parent Category
                <span className="relative mt-1.5 block">
                  <CustomSelect
                    value={selectedCategory}
                    onChange={(event) => handleSelectCategory(event.target.value)}
                    disabled={!categories.length}
                    className="superadmin-profile-input min-h-11 w-full cursor-pointer appearance-none rounded-xl border pl-3.5 pr-9 text-sm font-semibold outline-none transition disabled:opacity-60"
                  >
                    <option value="">Select category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}{category.status === "inactive" ? " (Inactive)" : ""}
                      </option>
                    ))}
                  </CustomSelect>
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                  />
                </span>
              </label>
            </div>

            {!selectedCategory ? (
              <div className="superadmin-shop-info-card rounded-2xl border p-6 text-center">
                <FolderTree size={24} className="superadmin-icon-muted mx-auto" aria-hidden="true" />
                <p className="superadmin-heading mt-2 text-sm font-bold">No category selected</p>
                <p className="superadmin-text-muted mt-0.5 text-xs">
                  Select a category from the table or dropdown to view and add subcategories.
                </p>
              </div>
            ) : subLoading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-[var(--color-text-secondary)]">
                <LoaderCircle size={16} className="animate-spin text-[var(--color-primary)]" aria-hidden="true" />
                Refreshing subcategories...
              </div>
            ) : visibleSubcategories.length === 0 ? (
              <div className="superadmin-shop-info-card rounded-2xl border border-dashed p-6 text-center">
                <Layers size={24} className="superadmin-icon-muted mx-auto" aria-hidden="true" />
                <p className="superadmin-heading mt-2 text-sm font-bold">No subcategories yet</p>
                <p className="superadmin-text-muted mt-0.5 text-xs">
                  Add a subcategory above to classify assets inside {selectedCategoryObj?.name || "this category"}.
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {visibleSubcategories.map((subcategory) => {
                  const isActive = subcategory.status === "active";
                  const isToggling = togglingId === subcategory.id;

                  return (
                    <li
                      key={subcategory.id}
                      className="superadmin-shop-info-card flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="superadmin-heading truncate text-sm font-bold">
                          {subcategory.name}
                        </p>
                        <div className="mt-1">
                          <StatusBadge status={subcategory.status} />
                        </div>
                      </div>

                      <div className="superadmin-shop-view-shell inline-flex shrink-0 items-center gap-0.5 rounded-xl border p-1">
                        <button
                          type="button"
                          onClick={() => openSubcategoryEdit(subcategory)}
                          title="Rename subcategory"
                          aria-label={`Rename ${subcategory.name}`}
                          className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-1.5 transition"
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => toggleSubcategory(subcategory)}
                          title={isActive ? "Deactivate subcategory" : "Activate subcategory"}
                          aria-label={`${isActive ? "Deactivate" : "Activate"} ${subcategory.name}`}
                          className={`cursor-pointer rounded-lg p-1.5 transition disabled:cursor-wait disabled:opacity-50 ${
                            isActive
                              ? "superadmin-shop-icon-btn-rose"
                              : "text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          {isToggling ? (
                            <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                          ) : (
                            <Power size={14} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Shared Category & Subcategory Form */}
      {(showNewCategory || isEditDialogOpen) && (
        <div
          className="superadmin-modal-backdrop fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto p-4 backdrop-blur-md"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeNewCategory();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-equipment-category-title"
            className="superadmin-modal-shell w-full max-w-md overflow-hidden rounded-3xl"
          >
            <div className="superadmin-profile-hero relative isolate overflow-hidden px-6 py-5">
              <div
                aria-hidden="true"
                className="superadmin-profile-hero-ring absolute -right-10 -top-20 -z-10 h-44 w-44 rounded-full border-[22px]"
              />
              <button
                type="button"
                aria-label="Close dialog"
                disabled={saving}
                onClick={closeNewCategory}
                className="superadmin-modal-close absolute right-4 top-4 cursor-pointer rounded-full p-2 transition disabled:opacity-50"
              >
                <X size={17} aria-hidden="true" />
              </button>
              <div className="flex items-center gap-3">
                <span className="superadmin-profile-code-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                  <Tags size={20} aria-hidden="true" />
                </span>
                <div>
                  <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                    Equipment Setup
                  </p>
                  <h2
                    id="new-equipment-category-title"
                    className="superadmin-profile-hero-name text-lg font-black"
                  >
                    {isEditDialogOpen ? `Edit ${editDialogLabel}` : "Category & Subcategory"}
                  </h2>
                </div>
              </div>
            </div>

            <form
              onSubmit={(event) => {
                if (editing) {
                  event.preventDefault();
                  updateCategory();
                } else if (editingSubcategory) {
                  event.preventDefault();
                  updateSubcategory();
                } else {
                  createCategory(event);
                }
              }}
              className="space-y-4 p-5 sm:p-6"
            >
              {modalError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
                >
                  {modalError}
                </p>
              )}

              {editing ? (
                <>
                  <label className="superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider">
                    Category Name<span className="ml-1 text-rose-600">*</span>
                    <input
                      required
                      autoFocus
                      value={editDialogName}
                      onChange={(event) => {
                        setEditing({ ...editing, name: event.target.value });
                        if (modalError) setModalError("");
                      }}
                      maxLength="120"
                      placeholder="Enter category name"
                      className="superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 text-sm font-medium outline-none transition"
                    />
                  </label>
                  <section className="superadmin-shop-info-card rounded-xl border p-3.5">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <h3 className="superadmin-heading text-[11px] font-extrabold uppercase tracking-wider">
                        Subcategories
                      </h3>
                      <span className="superadmin-text-muted text-[11px] font-semibold">
                        {categoryEditSubcategories.length} total
                      </span>
                    </div>
                    {categoryEditSubcategoriesLoading ? (
                      <div className="superadmin-text-muted flex items-center gap-2 py-4 text-xs font-semibold">
                        <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                        Loading subcategories...
                      </div>
                    ) : categoryEditSubcategories.length ? (
                      <ul className="max-h-48 space-y-2 overflow-y-auto pr-1">
                        {categoryEditSubcategories.map((subcategory) => (
                          <li
                            key={subcategory.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-white/70 px-3 py-2"
                          >
                            <span className="superadmin-heading min-w-0 truncate text-xs font-semibold">
                              {subcategory.name}
                            </span>
                            <StatusBadge status={subcategory.status} />
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="superadmin-text-muted py-3 text-xs">
                        No subcategories have been added to this category.
                      </p>
                    )}
                  </section>
                  <label className="superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider">
                    Add Multiple Subcategories
                    <textarea
                      value={editingNewSubcategories}
                      onChange={(event) => {
                        setEditingNewSubcategories(event.target.value);
                        if (modalError) setModalError("");
                      }}
                      maxLength="3000"
                      rows={3}
                      placeholder="Enter one subcategory per line"
                      className="superadmin-profile-input mt-1.5 min-h-20 w-full resize-y rounded-xl border px-3.5 py-3 text-sm font-medium outline-none transition"
                    />
                    <span className="superadmin-text-muted mt-1 block normal-case tracking-normal">
                      {editingPendingSubcategoryCount} new subcategories ready to add.
                    </span>
                  </label>
                </>
              ) : editingSubcategory ? (
                <label className="superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider">
                  Subcategory Name<span className="ml-1 text-rose-600">*</span>
                  <input
                    required
                    autoFocus
                    value={editDialogName}
                    onChange={(event) => {
                      setEditingSubcategory({ ...editingSubcategory, name: event.target.value });
                      if (modalError) setModalError("");
                    }}
                    maxLength="120"
                    placeholder="Enter subcategory name"
                    className="superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 text-sm font-medium outline-none transition"
                  />
                </label>
              ) : (
                <>
                  <label className="superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider">
                    Category
                    <span className="relative mt-1.5 block">
                      <CustomSelect
                        autoFocus
                        value={categoryChoice}
                        onChange={(event) => {
                          setCategoryChoice(event.target.value);
                          setNewCategory("");
                          setNewSubcategory("");
                          setModalError("");
                        }}
                        className="superadmin-profile-input min-h-11 w-full cursor-pointer appearance-none rounded-xl border px-3.5 text-sm font-medium outline-none transition"
                      >
                        <option value="new">Create a new category</option>
                        {categories
                          .filter((category) => category.status === "active")
                          .map((category) => (
                            <option key={category.id} value={category.id}>{category.name}</option>
                          ))}
                      </CustomSelect>
                      <ChevronDown
                        size={15}
                        aria-hidden="true"
                        className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                      />
                    </span>
                  </label>

                  {categoryChoice === "new" && (
                    <label className="superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider">
                      New Category Name<span className="ml-1 text-rose-600">*</span>
                      <input
                        required
                        value={newCategory}
                        onChange={(event) => {
                          setNewCategory(event.target.value);
                          if (modalError) setModalError("");
                        }}
                        maxLength="120"
                        placeholder="e.g. Imaging Equipment"
                        className="superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 text-sm font-medium outline-none transition"
                      />
                    </label>
                  )}

                  <label className="superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider">
                    Subcategory {categoryChoice !== "new" && <span className="text-rose-600">*</span>}
                    <textarea
                      required={categoryChoice !== "new"}
                      value={newSubcategory}
                      onChange={(event) => {
                        setNewSubcategory(event.target.value);
                        if (modalError) setModalError("");
                      }}
                      maxLength="2000"
                      rows={4}
                      placeholder={categoryChoice === "new" ? "Optional: enter one subcategory per line" : "Enter one subcategory per line"}
                      className="superadmin-profile-input mt-1.5 min-h-24 w-full resize-y rounded-xl border px-3.5 py-3 text-sm font-medium outline-none transition"
                    />
                    <span className="mt-1 block normal-case tracking-normal text-slate-500">
                      {categoryChoice === "new" && !pendingSubcategoryCount
                        ? "Leave blank to create only the category. "
                        : ""}
                      {pendingSubcategoryCount ? `${pendingSubcategoryCount} subcategor${pendingSubcategoryCount === 1 ? "y" : "ies"} ready to add.` : ""}
                    </span>
                  </label>
                </>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={closeNewCategory}
                  className="superadmin-action-pill min-h-10 cursor-pointer rounded-xl border px-4 text-xs font-bold transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || (isEditDialogOpen
                    ? !editDialogName.trim() || Boolean(editing && categoryEditSubcategoriesLoading)
                    : categoryChoice === "new"
                      ? !newCategory.trim()
                      : !pendingSubcategoryCount)}
                  className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                  ) : isEditDialogOpen ? (
                    <Check size={15} aria-hidden="true" />
                  ) : (
                    <Plus size={15} aria-hidden="true" />
                  )}
                  {saving
                    ? "Saving..."
                    : isEditDialogOpen
                      ? "Save Changes"
                      : categoryChoice === "new"
                      ? pendingSubcategoryCount
                        ? `Create Category + ${pendingSubcategoryCount} Subcategor${pendingSubcategoryCount === 1 ? "y" : "ies"}`
                        : "Create Category"
                      : `Add ${pendingSubcategoryCount} Subcategor${pendingSubcategoryCount === 1 ? "y" : "ies"}`}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
