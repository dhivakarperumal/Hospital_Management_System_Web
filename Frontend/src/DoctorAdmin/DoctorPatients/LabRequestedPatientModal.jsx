import { useEffect, useState } from "react";
import { Search, UserRound, X } from "lucide-react";
import api from "../../api";

const PAGE_SIZE = 25;

export default function LabRequestedPatientModal({ onClose, onSelect }) {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get("/doctor/patients", {
      params: {
        status: "Lab Test Requested",
        page,
        pageSize: PAGE_SIZE,
        ...(search.trim() ? { q: search.trim() } : {}),
      },
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!Array.isArray(data?.patients) || !data?.pagination) {
          throw new TypeError("Lab-requested patient response is invalid.");
        }
        setPatients(data.patients);
        setPagination(data.pagination);
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.response?.data?.message || "Could not load patients awaiting lab tests.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, search]);

  const inputClass = "superadmin-profile-input w-full rounded-xl border py-2.5 pl-9 pr-3 text-xs";

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[#031326]/70 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="lab-requested-patients-title"
        className="superadmin-dashboard-panel my-auto max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-3xl border shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] p-5">
          <div className="flex items-center gap-3">
            <span className="superadmin-metric-forest flex h-10 w-10 items-center justify-center rounded-xl">
              <UserRound size={18} />
            </span>
            <div>
              <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Lab assignment</p>
              <h2 id="lab-requested-patients-title" className="superadmin-heading mt-1 text-lg font-black">
                Select a patient
              </h2>
              <p className="superadmin-text-muted mt-1 text-xs">Only patients with status Lab Test Requested are listed.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close patient selection" className="superadmin-action-pill rounded-lg border p-2">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          <label className="relative block">
            <Search size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search patient name, ID, or mobile"
              aria-label="Search lab-requested patients"
              className={inputClass}
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </p>
          )}

          {loading ? (
            <div role="status" aria-label="Loading lab-requested patients" className="space-y-2">
              <div className="superadmin-skeleton h-16 animate-pulse rounded-xl" />
              <div className="superadmin-skeleton h-16 animate-pulse rounded-xl" />
            </div>
          ) : patients.length ? (
            <div className="space-y-2">
              {patients.map((patient) => (
                <button
                  key={patient.id}
                  type="button"
                  onClick={() => onSelect(patient)}
                  className="superadmin-action-pill flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left"
                >
                  <span>
                    <span className="superadmin-heading block text-xs font-bold">
                      {[patient.firstName, patient.lastName].filter(Boolean).join(" ") || "Patient"}
                    </span>
                    <span className="superadmin-text-muted mt-1 block text-[10px]">
                      {patient.patientCode || "Patient"}{patient.mobileNumber ? ` · ${patient.mobileNumber}` : ""}
                    </span>
                  </span>
                  <span className="whitespace-nowrap rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[9px] font-bold text-violet-800">
                    Lab Test Requested
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="superadmin-text-muted rounded-xl bg-[var(--color-background)] px-4 py-8 text-center text-xs">
              {search ? "No lab-requested patients match your search." : "No patients are currently waiting for lab tests."}
            </p>
          )}

          {!loading && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="superadmin-action-pill rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-50"
              >
                Previous
              </button>
              <span className="superadmin-text-muted text-xs">Page {page} of {pagination.totalPages}</span>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
                className="superadmin-action-pill rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
