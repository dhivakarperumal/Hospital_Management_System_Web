import { useEffect, useMemo, useState } from "react";
import { Building2, RefreshCw, Search, Stethoscope } from "lucide-react";
import api from "../api";

export default function ReceptionistDoctorManagement() {
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState("");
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

  const visibleDoctors = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return doctors;
    return doctors.filter((doctor) => [
      doctor.name,
      doctor.department,
      doctor.specialization,
      doctor.designation,
    ].some((value) => String(value || "").toLowerCase().includes(query)));
  }, [doctors, search]);

  return (
    <main className="mx-auto max-w-7xl space-y-5 pb-8">
      <header className="superadmin-dashboard-hero flex flex-wrap items-center justify-between gap-5 rounded-3xl border px-6 py-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">Hospital directory</p>
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">Doctor Management</h1>
          <p className="mt-2 text-sm text-white/75">View active doctors registered at your hospital.</p>
        </div>
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white">
          <Stethoscope size={25} aria-hidden="true" />
        </span>
      </header>

      <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] p-5">
          <div>
            <h2 className="superadmin-heading text-sm font-black">Doctors at your hospital</h2>
            <p className="superadmin-text-muted mt-1 text-xs">
              {doctors.length} {doctors.length === 1 ? "doctor" : "doctors"} · Hospital-scoped directory
            </p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <label className="relative block min-w-0 flex-1 sm:w-80">
              <Search size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search doctors or departments"
                aria-label="Search hospital doctors"
                className="superadmin-profile-input w-full rounded-xl border py-2.5 pl-9 pr-3 text-xs"
              />
            </label>
            <button
              type="button"
              onClick={refreshDoctors}
              disabled={loading}
              aria-label="Refresh doctor list"
              className="superadmin-action-pill inline-flex shrink-0 items-center justify-center rounded-xl border px-3 text-xs font-bold disabled:opacity-50"
            >
              <RefreshCw size={15} aria-hidden="true" className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {error && (
          <div className="m-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
            <p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>
            <button
              type="button"
              onClick={refreshDoctors}
              className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-bold text-rose-800"
            >
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <div role="status" aria-label="Loading hospital doctors" className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => <div key={item} className="superadmin-skeleton h-32 animate-pulse rounded-2xl" />)}
          </div>
        ) : !error && visibleDoctors.length ? (
          <div className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleDoctors.map((doctor) => (
              <article key={doctor.id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
                <div className="flex items-start gap-3">
                  <span className="superadmin-metric-forest flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                    <Stethoscope size={18} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="superadmin-heading truncate text-sm font-bold">{doctor.name || "Doctor"}</h3>
                    <p className="superadmin-text-muted mt-1 text-[10px]">{doctor.designation || "Doctor"}</p>
                  </div>
                </div>
                <div className="mt-4 space-y-2 border-t border-[var(--color-border)] pt-3 text-xs">
                  <p className="superadmin-text-muted flex items-center gap-2">
                    <Building2 size={13} aria-hidden="true" />
                    <span>{doctor.department || "Department not specified"}</span>
                  </p>
                  <p className="superadmin-text-muted pl-5">
                    {doctor.specialization || "Specialization not specified"}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : !error ? (
          <p className="superadmin-text-muted px-5 py-12 text-center text-sm">
            {search ? "No doctors match your search." : "No active doctors are registered at your hospital."}
          </p>
        ) : null}
      </section>
    </main>
  );
}
