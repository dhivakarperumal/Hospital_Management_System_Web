import { useEffect, useMemo, useState } from "react";
import { Eye, FlaskConical, Search, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../../api";

const patientName = (patient) => [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim() || "Unnamed patient";

export default function AdminLabReports() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const first = await api.get("/admin/patients", { params: { page: 1, pageSize: 100 }, signal: controller.signal });
        const totalPages = Number(first.data?.pagination?.totalPages || 1);
        const responses = await Promise.all(Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) =>
          api.get("/admin/patients", { params: { page: index + 2, pageSize: 100 }, signal: controller.signal })));
        setPatients([...(first.data?.patients || []), ...responses.flatMap(({ data }) => data?.patients || [])]);
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError.response?.data?.message || "Could not load hospital patients.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return [...patients]
      .filter((patient) => !term || [patientName(patient), patient.patientId, patient.mobileNumber, patient.email]
        .some((value) => String(value || "").toLowerCase().includes(term)))
      .sort((a, b) => patientName(a).localeCompare(patientName(b)));
  }, [patients, query]);

  return (
    <main className="space-y-5 pb-8">
      <section className="superadmin-profile-hero relative overflow-hidden rounded-3xl border p-5 shadow-xl sm:p-6">
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="superadmin-profile-code-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"><FlaskConical size={23} /></span>
            <div><p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">Admin · Hospital laboratory</p><h1 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">Lab Reports</h1><p className="superadmin-profile-hero-email mt-1 text-xs leading-5 sm:text-sm">View all hospital patients and open their complete laboratory history.</p></div>
          </div>
          <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold"><span className="superadmin-dashboard-accent-bg h-2 w-2 rounded-full" />Patient laboratory directory</span>
        </div>
      </section>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <section className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <label className="relative block w-full lg:max-w-sm"><Search className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" /><input className="superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none" onChange={(event) => setQuery(event.target.value)} placeholder="Search patient ID, name, mobile, or email..." type="search" value={query} /></label>
      </section>
      <section className="superadmin-dashboard-section rounded-2xl border p-4">
        <div className="mb-4"><h2 className="superadmin-heading text-sm font-black">Hospital patients</h2><p className="superadmin-text-muted mt-1 text-[11px]">Select a patient to open a separate complete lab history page.</p></div>
        {loading ? <p className="py-8 text-center text-sm text-slate-500">Loading patients...</p> : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((patient) => (
              <article className="superadmin-shop-grid-card group relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border p-4 transition hover:-translate-y-0.5" key={patient.id}>
                <div className="flex min-w-0 items-center gap-3">
                  <span className="superadmin-profile-code-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"><UserRound size={18} /></span>
                  <div className="min-w-0"><span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black">{patient.patientId || "—"}</span><h3 className="superadmin-heading mt-1 truncate text-xs font-black uppercase">{patientName(patient)}</h3><p className="superadmin-text-muted truncate text-[11px]">{patient.mobileNumber || "No mobile"} · {patient.email || "No email"}</p></div>
                </div>
                <button aria-label={`View lab history for ${patientName(patient)}`} className="superadmin-dashboard-accent-button inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl" onClick={() => navigate(`/admin/lab-reports/${patient.id}`)} type="button"><Eye size={16} /></button>
              </article>
            ))}
          </div>
        )}
        {!loading && !filtered.length && <p className="py-8 text-center text-sm text-slate-500">No patients match your search.</p>}
      </section>
    </main>
  );
}
