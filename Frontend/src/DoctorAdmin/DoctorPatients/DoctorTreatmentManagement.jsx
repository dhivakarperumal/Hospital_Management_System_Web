import { useEffect, useState } from "react";
import { CalendarDays, Search, Stethoscope, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../../api";

const PAGE_SIZE = 12;

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function DoctorTreatmentManagement() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [requestState, setRequestState] = useState({
    key: "",
    patients: [],
    pagination: { total: 0, totalPages: 1 },
    loading: true,
    error: "",
  });
  const requestKey = `${page}:${search.trim()}`;

  useEffect(() => {
    const controller = new AbortController();
    const params = { page, pageSize: PAGE_SIZE };
    if (search.trim()) params.q = search.trim();
    api.get("/doctor/patients", { params, signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.patients) || !data?.pagination) {
          throw new TypeError("Assigned patient response is invalid.");
        }
        setRequestState({
          key: requestKey,
          patients: data.patients,
          pagination: data.pagination,
          loading: false,
          error: "",
        });
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setRequestState({
          key: requestKey,
          patients: [],
          pagination: { total: 0, totalPages: 1 },
          loading: false,
          error: requestError.response?.data?.message || "Could not load assigned patients.",
        });
      });
    return () => controller.abort();
  }, [page, requestKey, search]);

  const isCurrentRequest = requestState.key === requestKey;
  const loading = !isCurrentRequest || requestState.loading;
  const error = isCurrentRequest ? requestState.error : "";
  const patients = isCurrentRequest ? requestState.patients : [];
  const pagination = isCurrentRequest ? requestState.pagination : { total: 0, totalPages: 1 };

  return (
    <main className="mx-auto max-w-7xl space-y-5 pb-8">
      <header className="superadmin-dashboard-hero flex flex-wrap items-center justify-between gap-5 rounded-3xl border px-6 py-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">Doctor consultation</p>
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">Treatment Management</h1>
          <p className="mt-2 text-sm text-white/75">Choose an assigned patient to open their treatment workspace.</p>
        </div>
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white">
          <Stethoscope size={25} aria-hidden="true" />
        </span>
      </header>

      <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] p-5">
          <div>
            <h2 className="superadmin-heading text-sm font-black">My assigned patients</h2>
            <p className="superadmin-text-muted mt-1 text-xs">Only patients assigned to your doctor account are listed.</p>
          </div>
          <label className="relative block w-full sm:max-w-sm">
            <Search size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search patient name, ID, or mobile"
              aria-label="Search assigned patients for treatment"
              className="superadmin-profile-input w-full rounded-xl border py-2.5 pl-9 pr-3 text-xs"
            />
          </label>
        </div>

        {error && <p role="alert" className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">{error}</p>}

        {loading ? (
          <div role="status" aria-label="Loading assigned patients" className="grid gap-3 p-5 md:grid-cols-2">
            {[1, 2, 3, 4].map((item) => <div key={item} className="superadmin-skeleton h-32 animate-pulse rounded-2xl" />)}
          </div>
        ) : !error && patients.length ? (
          <div className="grid gap-3 p-5 md:grid-cols-2">
            {patients.map((patient) => (
              <article key={patient.id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                      <UserRound size={17} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="superadmin-heading truncate text-sm font-bold">
                        {[patient.firstName, patient.lastName].filter(Boolean).join(" ") || "Patient"}
                      </h3>
                      <p className="superadmin-text-muted mt-1 truncate text-[10px]">
                        {patient.patientCode || patient.id}{patient.department ? ` · ${patient.department}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[9px] font-bold text-blue-800">
                    {patient.status || "Registered"}
                  </span>
                </div>
                <div className="superadmin-text-muted mt-4 flex flex-wrap items-center justify-between gap-3 text-[10px]">
                  <span>{patient.mobileNumber || "No phone number"}</span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays size={12} aria-hidden="true" /> {formatDate(patient.statusUpdatedAt)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/doctor/patients/${encodeURIComponent(patient.id)}/treatment`)}
                  className="superadmin-profile-primary-btn mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold"
                >
                  <Stethoscope size={14} aria-hidden="true" /> Open treatment
                </button>
              </article>
            ))}
          </div>
        ) : !error ? (
          <p className="superadmin-text-muted px-5 py-12 text-center text-sm">
            {search ? "No assigned patients match your search." : "No patients are currently assigned to you."}
          </p>
        ) : null}

        {!loading && !error && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[var(--color-border)] px-5 py-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="superadmin-action-pill rounded-lg border px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <span className="superadmin-text-muted text-xs">Page {page} of {pagination.totalPages} · {pagination.total} patients</span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
              className="superadmin-action-pill rounded-lg border px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
