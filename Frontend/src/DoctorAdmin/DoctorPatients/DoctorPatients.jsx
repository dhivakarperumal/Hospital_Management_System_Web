import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Phone, RefreshCw, Search, Users } from "lucide-react";
import api from "../../api";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value,
  );
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

async function getAssignedPatients(signal) {
  const { data } = await api.get("/doctor/dashboard", { signal });
  if (!Array.isArray(data?.data?.assignedPatients)) {
    throw new TypeError("Assigned patient data was not returned.");
  }
  return data.data.assignedPatients;
}

export default function DoctorPatients() {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const refreshPatients = useCallback(async () => {
    setRefreshing(true);
    try {
      setPatients(await getAssignedPatients());
      setError("");
    } catch (requestError) {
      console.error("Could not load assigned patients:", requestError);
      setError(requestError.response?.data?.message || "Could not load your assigned patients.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    getAssignedPatients(controller.signal)
      .then((loadedPatients) => {
        setPatients(loadedPatients);
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load assigned patients:", requestError);
        setError(requestError.response?.data?.message || "Could not load your assigned patients.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const filteredPatients = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return patients;
    return patients.filter((patient) => [
      patient.firstName,
      patient.lastName,
      patient.patientCode,
      patient.mobileNumber,
      patient.department,
    ].some((value) => String(value || "").toLowerCase().includes(query)));
  }, [patients, search]);

  return (
    <div className="space-y-5 pb-8">
      <section className="superadmin-dashboard-hero flex flex-wrap items-center justify-between gap-5 rounded-3xl border px-6 py-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">Doctor portal</p>
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">My Assigned Patients</h1>
          <p className="mt-2 text-sm text-white/75">Only patients assigned to your doctor account are listed.</p>
        </div>
        <button
          type="button"
          onClick={() => void refreshPatients()}
          disabled={refreshing || loading}
          className="superadmin-hero-secondary-button inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition disabled:cursor-wait disabled:opacity-60"
        >
          <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
          {refreshing ? "Refreshing" : "Refresh"}
        </button>
      </section>

      {error && (
        <div role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border">
        <div className="flex flex-col gap-3 border-b border-[var(--color-border)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="superadmin-metric-forest flex h-10 w-10 items-center justify-center rounded-xl">
              <Users size={18} />
            </span>
            <div>
              <h2 className="superadmin-heading text-base font-black">Assigned patient list</h2>
              <p className="superadmin-text-muted mt-1 text-xs">
                {filteredPatients.length} of {patients.length} patients
              </p>
            </div>
          </div>
          <label className="relative block w-full sm:max-w-xs">
            <Search size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search assigned patients"
              aria-label="Search assigned patients"
              className="superadmin-profile-input w-full rounded-xl border py-2.5 pl-9 pr-3 text-xs"
            />
          </label>
        </div>

        {loading ? (
          <div className="space-y-3 p-5" role="status" aria-label="Loading assigned patients">
            <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
            <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
            <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
          </div>
        ) : filteredPatients.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="superadmin-text-subtle bg-[var(--color-background)] text-[10px] font-bold uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-5 py-3">Patient</th>
                  <th scope="col" className="px-4 py-3">Patient ID</th>
                  <th scope="col" className="px-4 py-3">Department</th>
                  <th scope="col" className="px-4 py-3">Mobile</th>
                  <th scope="col" className="px-4 py-3">Visit date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {filteredPatients.map((patient) => (
                  <tr key={patient.id} className="superadmin-table-row">
                    <td className="px-5 py-3">
                      <span className="superadmin-heading font-bold">
                        {[patient.firstName, patient.lastName].filter(Boolean).join(" ") || "Patient"}
                      </span>
                    </td>
                    <td className="superadmin-text-muted px-4 py-3">{patient.patientCode || "—"}</td>
                    <td className="superadmin-text-muted px-4 py-3">{patient.department || "—"}</td>
                    <td className="px-4 py-3">
                      {patient.mobileNumber ? (
                        <a className="superadmin-text-muted inline-flex items-center gap-1.5 hover:text-[var(--color-primary)]" href={`tel:${patient.mobileNumber}`}>
                          <Phone size={12} aria-hidden="true" />
                          {patient.mobileNumber}
                        </a>
                      ) : "—"}
                    </td>
                    <td className="superadmin-text-muted px-4 py-3">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays size={12} aria-hidden="true" />
                        {formatDate(patient.appointmentDate || patient.assignedAt)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="superadmin-text-muted px-5 py-10 text-center text-sm">
            {search.trim() ? "No assigned patients match your search." : "No patients are currently assigned to you."}
          </p>
        )}
      </section>
    </div>
  );
}
