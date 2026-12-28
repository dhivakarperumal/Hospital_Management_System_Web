import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  LayoutGrid,
  List,
  LoaderCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  Wrench,
} from "lucide-react";
import CustomSelect from "../../Components/CustomSelect.jsx";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

const PAGE_SIZE = 10;
const STATUSES = [
  "Available",
  "Assigned",
  "In Use",
  "Under Maintenance",
  "Under Repair",
  "Out of Service",
];

const STATUS_BADGE_MAP = {
  available: "superadmin-badge-success",
  assigned: "superadmin-badge-info",
  "in use": "superadmin-badge-info",
  "under maintenance": "superadmin-badge-warning",
  "under repair": "superadmin-badge-orange",
  "out of service": "superadmin-badge-danger",
};

const WARRANTY_BADGE_MAP = {
  active: "superadmin-stat-note-emerald",
  expired: "superadmin-badge-danger",
  "no warranty": "superadmin-status-neutral",
};

const WARRANTY_DOT_MAP = {
  active: "superadmin-metric-dot-gold",
  expired: "bg-rose-500",
  "no warranty": "superadmin-status-dot-neutral",
};

const formatDate = (value) => {
  if (!value) return "—";
  const raw = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T00:00:00`
    : value;
  const date = new Date(raw);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

function StatusBadge({ value }) {
  const label = String(value || "Available").trim();
  const key = label.toLowerCase();
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        STATUS_BADGE_MAP[key] || "superadmin-badge-muted"
      }`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {label}
    </span>
  );
}

function WarrantyPill({ value, compact = false }) {
  const label = String(value || "No warranty").trim();
  const key = label.toLowerCase();
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border font-bold ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
      } ${WARRANTY_BADGE_MAP[key] || "superadmin-status-neutral"}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${WARRANTY_DOT_MAP[key] || "superadmin-status-dot-neutral"}`}
      />
      {label}
    </span>
  );
}

function EquipmentAvatar({ row, size = "md" }) {
  const [failedUrl, setFailedUrl] = useState("");
  const imageUrl = resolveMediaUrl(row?.imageUrl);
  const showImage = Boolean(imageUrl && imageUrl !== failedUrl);
  const dimensions = size === "lg" ? "h-12 w-12 rounded-2xl" : "h-10 w-10 rounded-xl";

  if (showImage) {
    return (
      <img
        src={imageUrl}
        alt={row?.name || "Equipment"}
        onError={() => setFailedUrl(imageUrl)}
        className={`${dimensions} shrink-0 border border-[var(--color-border)] object-cover shadow-sm`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`superadmin-metric-forest flex ${dimensions} shrink-0 items-center justify-center`}
    >
      <Wrench size={size === "lg" ? 20 : 17} aria-hidden="true" />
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
    amber: {
      card: "superadmin-stat-card-amber",
      icon: "superadmin-metric-blue",
      note: "superadmin-stat-note-amber",
      dot: "superadmin-metric-dot-blue",
      glow: "superadmin-metric-glow-blue",
      bar: "superadmin-stat-bar-amber",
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
  };
  const colors = themes[theme];

  return (
    <article
      className={`group relative isolate flex min-h-36 flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl ${colors.card}`}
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
        <span className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
          <Icon size={22} strokeWidth={2} aria-hidden="true" />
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

const EMPTY_FILTERS = (hospitalId = "") => ({
  search: "",
  hospitalId,
  categoryId: "",
  department: "",
  status: "",
  purchaseFrom: "",
  purchaseTo: "",
});

export default function AllEquipment({ basePath = "/admin/equipment" }) {
  const isSuperAdminView = basePath.startsWith("/superadmin");
  const [hospitals, setHospitals] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState(() => EMPTY_FILTERS());
  const [applied, setApplied] = useState(() => EMPTY_FILTERS());
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [viewMode, setViewMode] = useState("table");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ sortBy: "createdAt", sortOrder: "desc" });
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .get("/equipment/hospitals")
      .then(({ data }) => {
        if (!active) return;
        const available = data?.data || [];
        setHospitals(available);
        if (available.length === 1) {
          setFilters((current) => ({ ...current, hospitalId: available[0].id }));
          setApplied((current) => ({ ...current, hospitalId: available[0].id }));
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Hospitals could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get("/equipment/categories", { params: applied.hospitalId ? { hospitalId: applied.hospitalId } : {} })
      .then(({ data }) => {
        if (active) setCategories(data?.data?.categories || []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Categories could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, [applied.hospitalId]);

  // Debounce free-text search so filtering feels snappy like AllEmployees
  useEffect(() => {
    const timer = setTimeout(() => {
      setApplied((current) => (
        current.search === filters.search ? current : { ...current, search: filters.search }
      ));
      if (applied.search !== filters.search) setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [filters.search, applied.search]);

  const loadEquipment = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/equipment", {
        params: { ...applied, ...sort, page, pageSize: PAGE_SIZE },
      });
      setRows(data?.data?.equipment || []);
      setPagination(data?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Equipment list could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [applied, page, sort]);

  useEffect(() => {
    loadEquipment();
  }, [loadEquipment]);

  const pageSummary = useMemo(() => {
    let maintenance = 0;
    let operational = 0;
    let outOfService = 0;
    for (const row of rows) {
      if (row.status === "Under Maintenance" || row.status === "Under Repair") {
        maintenance += 1;
      } else if (row.status === "Out of Service") {
        outOfService += 1;
      } else {
        operational += 1;
      }
    }
    return { maintenance, operational, outOfService };
  }, [rows]);

  const isMultiPage = pagination.totalPages > 1;
  const defaultHospitalId = hospitals.length === 1 ? hospitals[0].id : "";
  const hasAdvancedFilters = Boolean(
    filters.department.trim() || filters.purchaseFrom || filters.purchaseTo,
  );
  const hasFilters = Boolean(
    filters.search.trim()
    || (hospitals.length > 1 && filters.hospitalId)
    || filters.categoryId
    || filters.status
    || hasAdvancedFilters,
  );

  const firstVisible = rows.length ? (pagination.page - 1) * PAGE_SIZE + 1 : 0;
  const lastVisible = rows.length ? firstVisible + rows.length - 1 : 0;

  function applyInstantFilter(key, value) {
    setFilters((current) => {
      const next = { ...current, [key]: value };
      if (key === "hospitalId") next.categoryId = "";
      return next;
    });
    setApplied((current) => {
      const next = { ...current, [key]: value };
      if (key === "hospitalId") next.categoryId = "";
      return next;
    });
    setPage(1);
  }

  function applyFilters(event) {
    event.preventDefault();
    setPage(1);
    setApplied({ ...filters });
  }

  function clearFilters() {
    const clean = EMPTY_FILTERS(defaultHospitalId);
    setFilters(clean);
    setApplied(clean);
    setPage(1);
  }

  function changeSort(sortBy) {
    setSort((current) => ({
      sortBy,
      sortOrder: current.sortBy === sortBy && current.sortOrder === "asc" ? "desc" : "asc",
    }));
  }

  async function removeEquipment(equipment) {
    if (!window.confirm(`Remove ${equipment.name} (${equipment.equipmentCode}) from the active equipment list?`)) {
      return;
    }
    setDeleting(equipment.id);
    try {
      const { data } = await api.delete(`/equipment/${equipment.id}`);
      toast.success(data?.message || "Equipment removed.");
      await loadEquipment();
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Equipment could not be removed.");
    } finally {
      setDeleting("");
    }
  }

  const sortButton = (label, key) => {
    const isActive = sort.sortBy === key;
    return (
      <button
        type="button"
        onClick={() => changeSort(key)}
        className={`inline-flex cursor-pointer items-center gap-1 font-extrabold uppercase tracking-[0.08em] transition hover:text-[#5FE3D4] ${
          isActive ? "text-[#5FE3D4]" : ""
        }`}
      >
        {label}
        <ChevronDown
          size={13}
          aria-hidden="true"
          className={`transition-transform ${isActive && sort.sortOrder === "asc" ? "rotate-180" : ""}`}
        />
      </button>
    );
  };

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
              <Wrench size={22} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                {isSuperAdminView ? "Super Admin" : "Admin"} · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                All Equipment
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                Manage hospital medical devices, facility assets, warranties, and maintenance status from one place.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur">
              <span aria-hidden="true" className="superadmin-dashboard-accent-bg h-2 w-2 animate-pulse rounded-full" />
              Asset directory
            </span>
            <Link
              to={`${basePath}/add`}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
            >
              <Plus size={17} aria-hidden="true" /> Add Equipment
            </Link>
          </div>
        </div>
      </section>

      {/* Summary Stat Cards */}
      <section aria-label="Equipment summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Equipment"
          value={pagination.total}
          note="All registered assets"
          icon={Wrench}
          theme="teal"
        />
        <StatCard
          label="Maintenance"
          value={pageSummary.maintenance}
          note={isMultiPage ? "Maintenance/repair (this page)" : "Maintenance or repair"}
          icon={Clock3}
          theme="amber"
        />
        <StatCard
          label="Operational"
          value={pageSummary.operational}
          note={isMultiPage ? "Available/in use (this page)" : "Available or in use"}
          icon={CheckCircle2}
          theme="emerald"
        />
        <StatCard
          label="Out of Service"
          value={pageSummary.outOfService}
          note={isMultiPage ? "Inactive assets (this page)" : "Retired or inactive assets"}
          icon={ShieldAlert}
          theme="rose"
        />
      </section>

      {/* Search & Filters Bar */}
      <form
        onSubmit={applyFilters}
        aria-label="Equipment search and filters"
        className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative w-full min-w-0 lg:max-w-sm">
            <span className="sr-only">Search equipment</span>
            <Search
              className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              value={filters.search}
              onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
              className="superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none transition"
              placeholder="Search ID, name, serial, or brand..."
            />
          </label>

          <div className="flex flex-wrap items-center gap-2 lg:ml-auto lg:justify-end">
            <span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-1 text-[11px] font-bold uppercase tracking-wide">
              <SlidersHorizontal size={14} aria-hidden="true" /> Filters
            </span>

            {hospitals.length > 1 && (
              <div className="relative">
                <CustomSelect
                  aria-label="Filter by hospital"
                  value={filters.hospitalId}
                  onChange={(event) => applyInstantFilter("hospitalId", event.target.value)}
                  className="superadmin-profile-input min-h-10 min-w-[155px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                >
                  <option value="">All hospitals</option>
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
                aria-label="Filter by category"
                value={filters.categoryId}
                onChange={(event) => applyInstantFilter("categoryId", event.target.value)}
                className="superadmin-profile-input min-h-10 min-w-[155px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
              >
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </CustomSelect>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
              />
            </div>

            <div className="relative">
              <CustomSelect
                aria-label="Filter by equipment status"
                value={filters.status}
                onChange={(event) => applyInstantFilter("status", event.target.value)}
                className="superadmin-profile-input min-h-10 min-w-[145px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
              >
                <option value="">All statuses</option>
                {STATUSES.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </CustomSelect>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
              />
            </div>

            <button
              type="button"
              aria-expanded={showMoreFilters}
              onClick={() => setShowMoreFilters((open) => !open)}
              className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                showMoreFilters || hasAdvancedFilters
                  ? "border-[var(--color-primary)]/40 bg-[var(--color-light-teal)] text-[var(--color-primary-dark)]"
                  : "superadmin-action-pill"
              }`}
            >
              More
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={`transition-transform ${showMoreFilters ? "rotate-180" : ""}`}
              />
            </button>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Reset
              </button>
            )}

            <div className="superadmin-shop-view-shell ml-auto inline-flex rounded-xl border p-1">
              <button
                type="button"
                title="Table view"
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition ${
                  viewMode === "table"
                    ? "superadmin-shop-view-active"
                    : "superadmin-text-subtle hover:text-[var(--color-primary)]"
                }`}
              >
                <List size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                title="Grid view"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition ${
                  viewMode === "grid"
                    ? "superadmin-shop-view-active"
                    : "superadmin-text-subtle hover:text-[var(--color-primary)]"
                }`}
              >
                <LayoutGrid size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {showMoreFilters && (
          <div className="mt-3 grid gap-3 border-t border-[var(--color-border)]/70 pt-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_180px_180px_auto]">
            <label className="block min-w-0">
              <span className="superadmin-text-subtle mb-1 block text-[10px] font-bold uppercase tracking-wider">
                Department
              </span>
              <input
                aria-label="Department"
                value={filters.department}
                onChange={(event) => setFilters((current) => ({ ...current, department: event.target.value }))}
                placeholder="Filter by department name..."
                className="superadmin-profile-input min-h-10 w-full rounded-xl border px-3 text-xs font-medium outline-none transition"
              />
            </label>
            <label className="block min-w-0">
              <span className="superadmin-text-subtle mb-1 block text-[10px] font-bold uppercase tracking-wider">
                Purchase From
              </span>
              <input
                aria-label="Purchase date from"
                type="date"
                value={filters.purchaseFrom}
                onChange={(event) => setFilters((current) => ({ ...current, purchaseFrom: event.target.value }))}
                className="superadmin-profile-input min-h-10 w-full rounded-xl border px-3 text-xs font-medium outline-none transition"
              />
            </label>
            <label className="block min-w-0">
              <span className="superadmin-text-subtle mb-1 block text-[10px] font-bold uppercase tracking-wider">
                Purchase To
              </span>
              <input
                aria-label="Purchase date to"
                type="date"
                value={filters.purchaseTo}
                onChange={(event) => setFilters((current) => ({ ...current, purchaseTo: event.target.value }))}
                className="superadmin-profile-input min-h-10 w-full rounded-xl border px-3 text-xs font-medium outline-none transition"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                className="superadmin-profile-primary-btn inline-flex min-h-10 w-full cursor-pointer items-center justify-center rounded-xl px-4 text-xs font-extrabold transition lg:w-auto"
              >
                Apply Filters
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Table / Grid Container */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        {loading ? (
          <div className="space-y-3 p-5" aria-label="Loading equipment" role="status">
            {[1, 2, 3, 4].map((skeleton) => (
              <div key={skeleton} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="flex flex-col items-center gap-3 p-10 text-center">
            <span className="superadmin-profile-error-icon flex h-12 w-12 items-center justify-center rounded-2xl">
              <ShieldAlert size={22} aria-hidden="true" />
            </span>
            <p className="superadmin-profile-error-text max-w-md text-sm font-semibold">{error}</p>
            <button
              type="button"
              onClick={loadEquipment}
              className="superadmin-profile-primary-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition"
            >
              Try again
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
              <Wrench size={24} aria-hidden="true" />
            </span>
            <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
              {hasFilters ? "No equipment matches these filters" : "No equipment yet"}
            </h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
              {hasFilters
                ? "Try adjusting your search or filter selections to find the asset you’re looking for."
                : "Add your first medical or facility asset to begin tracking inventory and maintenance."}
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="superadmin-action-pill mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Clear filters
              </button>
            ) : (
              <Link
                to={`${basePath}/add`}
                className="superadmin-dashboard-accent-button mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <Plus size={15} aria-hidden="true" /> Add Equipment
              </Link>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((row) => (
              <article
                key={row.id}
                className="superadmin-shop-grid-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <EquipmentAvatar row={row} />
                      <div className="min-w-0">
                        <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black tracking-wide">
                          {row.equipmentCode || "—"}
                        </span>
                        <h3 className="superadmin-heading mt-1 truncate font-bold">{row.name}</h3>
                        <p className="superadmin-text-muted truncate text-xs">
                          {row.manufacturer && row.manufacturer !== "—" ? row.manufacturer : "No manufacturer"}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <StatusBadge value={row.status} />
                    </div>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                    <div className="superadmin-shop-info-card rounded-xl border p-3">
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Category</dt>
                      <dd className="superadmin-heading mt-1 truncate font-semibold">{row.category || "—"}</dd>
                    </div>
                    <div className="superadmin-shop-info-card rounded-xl border p-3">
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Serial No.</dt>
                      <dd className="superadmin-heading mt-1 truncate font-mono font-semibold">{row.serialNumber || "—"}</dd>
                    </div>
                    <div className="superadmin-shop-info-card rounded-xl border p-3">
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Department</dt>
                      <dd className="superadmin-heading mt-1 truncate font-semibold">{row.department || "—"}</dd>
                    </div>
                    <div className="superadmin-shop-info-card rounded-xl border p-3">
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Warranty</dt>
                      <dd className="mt-1">
                        <WarrantyPill value={row.warrantyStatus} compact />
                      </dd>
                    </div>
                    {hospitals.length > 1 && (
                      <div className="superadmin-shop-info-card col-span-2 rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Hospital</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{row.hospitalName || "—"}</dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div className="superadmin-divider mt-4 flex items-center justify-between gap-2 border-t pt-3">
                  <span className="superadmin-text-muted inline-flex min-w-0 items-center gap-1.5 truncate text-[11px] font-semibold">
                    <CalendarDays size={13} className="shrink-0" aria-hidden="true" />
                    {row.purchaseDate ? formatDate(row.purchaseDate) : "No purchase date"}
                  </span>
                  <div className="superadmin-shop-view-shell inline-flex shrink-0 items-center gap-0.5 rounded-xl border p-1">
                    <Link
                      to={`${basePath}/${row.id}`}
                      title="View equipment details"
                      aria-label={`View details for ${row.name}`}
                      className="superadmin-table-action rounded-lg border-0 p-2 transition"
                    >
                      <Eye size={15} aria-hidden="true" />
                    </Link>
                    <Link
                      to={`${basePath}/${row.id}/edit`}
                      title="Edit equipment"
                      aria-label={`Edit ${row.name}`}
                      className="superadmin-shop-icon-btn-blue rounded-lg p-2 transition"
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      disabled={deleting === row.id}
                      onClick={() => removeEquipment(row)}
                      title="Remove equipment"
                      aria-label={`Remove ${row.name}`}
                      className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-2 transition disabled:cursor-wait disabled:opacity-50"
                    >
                      {deleting === row.id ? (
                        <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 size={15} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[1040px] table-auto border-separate border-spacing-0 text-left text-sm">
              <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th className="whitespace-nowrap px-4 py-4">{sortButton("Equipment ID", "equipmentCode")}</th>
                  <th className="px-4 py-4">{sortButton("Equipment", "name")}</th>
                  <th className="px-4 py-4">{sortButton("Category", "category")}</th>
                  <th className="whitespace-nowrap px-4 py-4">{sortButton("Manufacturer", "manufacturer")}</th>
                  <th className="px-4 py-4">Location</th>
                  <th className="whitespace-nowrap px-4 py-4">{sortButton("Purchase", "purchaseDate")}</th>
                  <th className="whitespace-nowrap px-4 py-4">{sortButton("Status", "status")}</th>
                  <th className="whitespace-nowrap px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="superadmin-table-row group/row transition-colors">
                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                      <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-1 font-mono text-[11px] font-black">
                        {row.equipmentCode || "—"}
                      </span>
                    </td>

                    <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                      <div className="flex min-w-0 items-center gap-3">
                        <EquipmentAvatar row={row} />
                        <div className="min-w-0">
                          <p className="superadmin-heading truncate font-extrabold uppercase tracking-tight">
                            {row.name}
                          </p>
                          <p className="superadmin-text-muted mt-0.5 truncate font-mono text-xs">
                            SN: {row.serialNumber || "—"}
                          </p>
                          <div className="mt-1">
                            <WarrantyPill value={row.warrantyStatus} compact />
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                      <p className="superadmin-heading whitespace-nowrap font-semibold">
                        {row.category || "—"}
                      </p>
                      {hospitals.length > 1 && (
                        <p className="superadmin-text-muted mt-0.5 whitespace-nowrap text-xs">
                          {row.hospitalName || "—"}
                        </p>
                      )}
                    </td>

                    <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                      <span className="superadmin-table-pill inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold">
                        {row.manufacturer && row.manufacturer !== "—" ? row.manufacturer : "Unspecified"}
                      </span>
                    </td>

                    <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                      <p className="superadmin-heading whitespace-nowrap font-semibold">
                        {row.department || "—"}
                      </p>
                      <p className="superadmin-text-muted mt-0.5 whitespace-nowrap text-xs">
                        {row.location && row.location !== "—" ? row.location : "No room assigned"}
                      </p>
                    </td>

                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                      <div className="flex items-center gap-2">
                        <span className="superadmin-table-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-full border">
                          <CalendarDays size={13} aria-hidden="true" />
                        </span>
                        <span className="superadmin-text-body text-xs font-semibold">
                          {row.purchaseDate ? formatDate(row.purchaseDate) : "—"}
                        </span>
                      </div>
                    </td>

                    <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                      <StatusBadge value={row.status} />
                    </td>

                    <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                      <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                        <Link
                          to={`${basePath}/${row.id}`}
                          title="View equipment details"
                          aria-label={`View equipment details for ${row.name}`}
                          className="superadmin-table-action rounded-lg border-0 p-2 transition"
                        >
                          <Eye size={16} aria-hidden="true" />
                        </Link>
                        <Link
                          to={`${basePath}/${row.id}/edit`}
                          title="Edit equipment"
                          aria-label={`Edit ${row.name}`}
                          className="superadmin-shop-icon-btn-blue rounded-lg p-2 transition"
                        >
                          <Pencil size={16} aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          disabled={deleting === row.id}
                          onClick={() => removeEquipment(row)}
                          title="Remove equipment"
                          aria-label={`Remove ${row.name}`}
                          className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-2 transition disabled:cursor-wait disabled:opacity-50"
                        >
                          {deleting === row.id ? (
                            <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                          ) : (
                            <Trash2 size={16} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <footer className="superadmin-table-toolbar flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="superadmin-text-muted text-xs">
            Showing <span className="superadmin-heading font-bold">{firstVisible}–{lastVisible}</span> of{" "}
            <span className="superadmin-heading font-bold">{Number(pagination.total || 0).toLocaleString("en-IN")}</span>{" "}
            equipment records
          </p>
          <div className="flex items-center gap-2">
            <span className="superadmin-text-muted mr-1 text-xs font-semibold">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              aria-label="Previous page"
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((value) => Math.min(pagination.totalPages, value + 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
        </footer>
      </section>
    </main>
  );
}
