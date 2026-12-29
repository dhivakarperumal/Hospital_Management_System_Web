import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  LayoutGrid,
  List,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import CustomSelect from "../Components/CustomSelect.jsx";
import api from "../api.js";

function getInitials(value) {
  return String(value || "DR")
    .trim()
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "DR";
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

export default function ReceptionistDoctorManagement() {
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [viewMode, setViewMode] = useState("table");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const refreshDoctors = () => {
    setLoading(true);
    setError("");
    setRefreshKey((current) => current + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    api.get("/doctors/by-department", { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.doctors)) {
          throw new TypeError("Hospital doctors response is invalid.");
        }
        setDoctors(data.doctors);
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setDoctors([]);
        setError(requestError.response?.data?.message || "Could not load doctors for your hospital.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [refreshKey]);

  const departments = useMemo(() => {
    const unique = new Set();
    doctors.forEach((doctor) => {
      const value = String(doctor.department || "").trim();
      if (value) unique.add(value);
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [doctors]);

  const specializationCount = useMemo(() => {
    const unique = new Set();
    doctors.forEach((doctor) => {
      const value = String(doctor.specialization || "").trim().toLowerCase();
      if (value) unique.add(value);
    });
    return unique.size;
  }, [doctors]);

  const visibleDoctors = useMemo(() => {
    const query = search.trim().toLowerCase();
    return doctors.filter((doctor) => {
      const matchesDept = departmentFilter === "all"
        || String(doctor.department || "").trim().toLowerCase() === departmentFilter.toLowerCase();
      const matchesQuery = !query || [
        doctor.name,
        doctor.department,
        doctor.specialization,
        doctor.designation,
      ].some((value) => String(value || "").toLowerCase().includes(query));
      return matchesDept && matchesQuery;
    });
  }, [departmentFilter, doctors, search]);

  const hasFilters = Boolean(search.trim()) || departmentFilter !== "all";
  const clearFilters = () => {
    setSearch("");
    setDepartmentFilter("all");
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
              <Stethoscope size={23} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Receptionist · Q Techx Hospital
              </p>
              <h1 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                Doctor Management
              </h1>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                View active doctors, departments, and specializations registered at your hospital.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur">
              <span aria-hidden="true" className="superadmin-dashboard-accent-bg h-2 w-2 animate-pulse rounded-full" />
              Active directory
            </span>
            <button
              type="button"
              onClick={refreshDoctors}
              disabled={loading}
              aria-label="Refresh doctor list"
              className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold backdrop-blur transition disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />
              {loading ? "Refreshing" : "Refresh"}
            </button>
          </div>
        </div>
      </section>

      {/* Summary Stat Cards */}
      <section aria-label="Doctor directory summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Doctors"
          value={doctors.length}
          note="Active hospital doctors"
          icon={Stethoscope}
          theme="teal"
        />
        <StatCard
          label="Departments"
          value={departments.length}
          note="Across this hospital"
          icon={Building2}
          theme="amber"
        />
        <StatCard
          label="Specializations"
          value={specializationCount}
          note="Listed specialties"
          icon={CheckCircle2}
          theme="emerald"
        />
        <StatCard
          label="Showing"
          value={visibleDoctors.length}
          note="Matching current filter"
          icon={Users}
          theme="rose"
        />
      </section>

      {/* Search & Filters Bar */}
      <section aria-label="Doctor search and filters" className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search hospital doctors</span>
            <Search className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by doctor name, department, specialization, or designation..."
              className={`superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 text-sm outline-none transition ${search ? "pr-9" : "pr-3.5"}`}
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
                className="superadmin-icon-muted hover:text-[var(--color-heading)] absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </label>

          <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
            <span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-1 text-[11px] font-bold uppercase tracking-wide">
              <SlidersHorizontal size={14} aria-hidden="true" /> Filters
            </span>

            {departments.length > 0 && (
              <div className="relative">
                <CustomSelect
                  value={departmentFilter}
                  onChange={(event) => setDepartmentFilter(event.target.value)}
                  aria-label="Filter by department"
                  className="superadmin-profile-input min-h-10 min-w-[160px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                >
                  <option value="all">All departments</option>
                  {departments.map((department) => (
                    <option key={department} value={department}>{department}</option>
                  ))}
                </CustomSelect>
                <ChevronDown size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            )}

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
      </section>

      {/* Doctors Table / Grid Container */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        {loading ? (
          <div role="status" aria-label="Loading hospital doctors" className="space-y-3 p-5">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />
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
              onClick={refreshDoctors}
              className="superadmin-profile-primary-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition"
            >
              Try again
            </button>
          </div>
        ) : !visibleDoctors.length ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
              <Stethoscope size={25} aria-hidden="true" />
            </span>
            <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
              {hasFilters ? "No doctors match these filters" : "No active doctors yet"}
            </h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
              {hasFilters
                ? "Try changing your search term or department filter."
                : "No active doctors are registered at your hospital."}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="superadmin-action-pill mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Clear filters
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleDoctors.map((doctor) => (
              <article
                key={doctor.id}
                className="superadmin-shop-grid-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="superadmin-metric-forest flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-black tracking-wide">
                        {getInitials(doctor.name)}
                      </span>
                      <div className="min-w-0">
                        <h3 className="superadmin-heading truncate font-bold">{doctor.name || "Doctor"}</h3>
                        <p className="superadmin-text-muted mt-0.5 truncate text-xs">{doctor.designation || "Doctor"}</p>
                      </div>
                    </div>
                    <span className="superadmin-badge-success inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold">
                      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                      Active
                    </span>
                  </div>

                  <dl className="mt-4 grid gap-2.5 text-xs">
                    <div className="superadmin-shop-info-card rounded-xl border p-3">
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Department</dt>
                      <dd className="superadmin-heading mt-1 flex items-center gap-1.5 font-semibold">
                        <Building2 size={13} className="superadmin-icon-muted shrink-0" aria-hidden="true" />
                        <span className="truncate">{doctor.department || "Not specified"}</span>
                      </dd>
                    </div>
                    <div className="superadmin-shop-info-card rounded-xl border p-3">
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Specialization</dt>
                      <dd className="superadmin-heading mt-1 truncate font-semibold">
                        {doctor.specialization || "Not specified"}
                      </dd>
                    </div>
                  </dl>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[760px] table-auto border-separate border-spacing-0 text-left text-sm">
              <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th scope="col" className="px-4 py-4">Doctor</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Designation</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Department</th>
                  <th scope="col" className="px-4 py-4">Specialization</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleDoctors.map((doctor) => (
                  <tr key={doctor.id} className="superadmin-table-row group/row transition-colors">
                    <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-black tracking-wide">
                          {getInitials(doctor.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="superadmin-heading truncate font-extrabold tracking-tight">{doctor.name || "Doctor"}</p>
                          <p className="superadmin-text-muted mt-0.5 text-xs">Hospital physician</p>
                        </div>
                      </div>
                    </td>
                    <td className="superadmin-text-body whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 text-xs font-semibold group-last/row:border-b-0">
                      {doctor.designation || "Doctor"}
                    </td>
                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                      <span className="superadmin-table-pill inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold">
                        <Building2 size={12} className="superadmin-icon-muted" aria-hidden="true" />
                        {doctor.department || "Not specified"}
                      </span>
                    </td>
                    <td className="superadmin-text-body border-b border-[var(--color-border)] px-4 py-4 text-xs font-medium group-last/row:border-b-0">
                      {doctor.specialization || "Not specified"}
                    </td>
                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                      <span className="superadmin-badge-success inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold">
                        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                        Active
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <footer className="superadmin-table-toolbar flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="superadmin-text-muted text-xs">
            Showing <span className="superadmin-heading font-bold">{visibleDoctors.length.toLocaleString("en-IN")}</span> of{" "}
            <span className="superadmin-heading font-bold">{doctors.length.toLocaleString("en-IN")}</span>{" "}
            {doctors.length === 1 ? "active doctor" : "active doctors"}
          </p>
          <span className="superadmin-text-muted text-xs font-semibold">Hospital-scoped directory</span>
        </footer>
      </section>
    </main>
  );
}
