import { useEffect, useMemo, useState } from "react";
import { Eye, FlaskConical, LayoutGrid, List, Search, SlidersHorizontal, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../../api";

const patientName = (patient) => [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim() || "Unnamed patient";

function StatCard({ label, value, note, tone }) {
  return <article className="superadmin-dashboard-section rounded-2xl border p-4 shadow-sm"><div className="flex items-start justify-between gap-3"><div><p className="superadmin-text-muted text-[10px] font-bold uppercase tracking-wide">{label}</p><p className="superadmin-heading mt-2 text-2xl font-black">{value}</p><p className="superadmin-text-muted mt-1 text-[11px]">{note}</p></div><span className={`superadmin-metric-${tone} flex h-10 w-10 items-center justify-center rounded-xl`}><FlaskConical size={18} /></span></div></article>;
}

function PatientCard({ patient, count, navigate }) {
  return <article className="superadmin-shop-grid-card group relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border p-4 transition hover:-translate-y-0.5">
    <div className="flex min-w-0 items-center gap-3"><span className="superadmin-profile-code-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"><UserRound size={18} /></span><div className="min-w-0"><span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black">{patient.patientId || "—"}</span><h3 className="superadmin-heading mt-1 truncate text-xs font-black uppercase">{patientName(patient)}</h3><p className="superadmin-text-muted truncate text-[11px]">{patient.mobileNumber || "No mobile"} · {count} lab assignment{count === 1 ? "" : "s"}</p></div></div>
    <button aria-label={`View lab history for ${patientName(patient)}`} className="superadmin-dashboard-accent-button inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl" onClick={() => navigate(`/admin/lab-reports/${patient.id}`)} type="button"><Eye size={16} /></button>
  </article>;
}

export default function AdminLabReports() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [assignmentCounts, setAssignmentCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [historyFilter, setHistoryFilter] = useState("all");
  const [viewMode, setViewMode] = useState("table");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const patientFirst = await api.get("/admin/patients", { params: { page: 1, pageSize: 100 }, signal: controller.signal });
        const patientPages = Number(patientFirst.data?.pagination?.totalPages || 1);
        const patientResponses = await Promise.all(Array.from({ length: Math.max(0, patientPages - 1) }, (_, index) =>
          api.get("/admin/patients", { params: { page: index + 2, pageSize: 100 }, signal: controller.signal })));
        setPatients([...(patientFirst.data?.patients || []), ...patientResponses.flatMap(({ data }) => data?.patients || [])]);

        const assignmentFirst = await api.get("/lab-tests/admin/assigned", { params: { page: 1, pageSize: 100 }, signal: controller.signal });
        const assignmentPages = Number(assignmentFirst.data?.pagination?.totalPages || 1);
        const assignmentResponses = await Promise.all(Array.from({ length: Math.max(0, assignmentPages - 1) }, (_, index) =>
          api.get("/lab-tests/admin/assigned", { params: { page: index + 2, pageSize: 100 }, signal: controller.signal })));
        const rows = [...(assignmentFirst.data?.assignments || []), ...assignmentResponses.flatMap(({ data }) => data?.assignments || [])];
        const counts = {};
        rows.forEach((item) => {
          const key = String(item.patientId || "");
          if (key) counts[key] = (counts[key] || 0) + 1;
        });
        setAssignmentCounts(counts);
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError.response?.data?.message || "Could not load lab report details.");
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
      .filter((patient) => {
        const count = assignmentCounts[String(patient.patientId || "")] || 0;
        const matchesHistory = historyFilter === "all" || (historyFilter === "with" ? count > 0 : count === 0);
        const matchesQuery = !term || [patientName(patient), patient.patientId, patient.mobileNumber, patient.email]
          .some((value) => String(value || "").toLowerCase().includes(term));
        return matchesHistory && matchesQuery;
      })
      .sort((a, b) => patientName(a).localeCompare(patientName(b)));
  }, [assignmentCounts, historyFilter, patients, query]);

  const withHistory = patients.filter((patient) => (assignmentCounts[String(patient.patientId || "")] || 0) > 0).length;
  const totalAssignments = Object.values(assignmentCounts).reduce((sum, count) => sum + count, 0);

  return (
    <main className="space-y-5 pb-8">
      <section className="superadmin-profile-hero relative overflow-hidden rounded-3xl border p-5 shadow-xl sm:p-6">
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-4"><span className="superadmin-profile-code-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"><FlaskConical size={23} /></span><div><p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">Admin · Hospital laboratory</p><h1 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">Lab Reports</h1><p className="superadmin-profile-hero-email mt-1 text-xs leading-5 sm:text-sm">View all hospital patients and open their complete laboratory history.</p></div></div><span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold"><span className="superadmin-dashboard-accent-bg h-2 w-2 rounded-full" />Patient laboratory directory</span></div>
      </section>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Patients" value={patients.length} note="Hospital patient directory" tone="teal" />
        <StatCard label="With Lab History" value={withHistory} note="Patients with lab assignments" tone="indigo" />
        <StatCard label="Without Lab History" value={Math.max(0, patients.length - withHistory)} note="No lab assignment recorded" tone="gold" />
        <StatCard label="Lab Assignments" value={totalAssignments} note="All assigned laboratory tests" tone="burgundy" />
      </section>
      <section className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative block w-full lg:max-w-sm"><Search className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" /><input className="superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none" onChange={(event) => setQuery(event.target.value)} placeholder="Search patient ID, name, mobile, or email..." type="search" value={query} /></label>
          <div className="flex flex-wrap items-center gap-2 lg:justify-end"><span className="superadmin-text-subtle inline-flex items-center gap-1.5 text-[11px] font-bold uppercase"><SlidersHorizontal size={14} /> Filter</span><select className="superadmin-profile-input min-h-10 rounded-xl border px-3 text-xs font-semibold outline-none" onChange={(event) => setHistoryFilter(event.target.value)} value={historyFilter}><option value="all">All patients</option><option value="with">With lab history</option><option value="without">Without lab history</option></select>
            <div className="flex items-center rounded-lg border p-1"><button aria-label="Table view" className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md ${viewMode === "table" ? "superadmin-shop-view-active" : "superadmin-text-subtle"}`} onClick={() => setViewMode("table")} type="button"><List size={15} /></button><button aria-label="Grid view" className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md ${viewMode === "grid" ? "superadmin-shop-view-active" : "superadmin-text-subtle"}`} onClick={() => setViewMode("grid")} type="button"><LayoutGrid size={15} /></button></div>
          </div>
        </div>
      </section>
      <section className="superadmin-dashboard-section rounded-2xl border p-4">
        <div className="mb-4"><h2 className="superadmin-heading text-sm font-black">Hospital patients</h2><p className="superadmin-text-muted mt-1 text-[11px]">Select a patient to open a separate complete lab history page.</p></div>
        {loading ? <p className="py-8 text-center text-sm text-slate-500">Loading patients...</p> : viewMode === "grid" ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((patient) => <PatientCard count={assignmentCounts[String(patient.patientId || "")] || 0} key={patient.id} navigate={navigate} patient={patient} />)}</div> : <div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[850px] table-auto border-separate border-spacing-0 text-left text-sm"><thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase"><tr><th className="px-4 py-4">Patient ID</th><th className="px-4 py-4">Patient</th><th className="px-4 py-4">Contact</th><th className="px-4 py-4">Lab Assignments</th><th className="px-4 py-4">Actions</th></tr></thead><tbody>{filtered.map((patient) => { const count = assignmentCounts[String(patient.patientId || "")] || 0; return <tr className="superadmin-table-row" key={patient.id}><td className="border-b px-4 py-4"><span className="superadmin-table-cell-accent rounded-md border px-2 py-1 font-mono text-[11px] font-black">{patient.patientId || "—"}</span></td><td className="border-b px-4 py-4"><p className="superadmin-heading font-extrabold uppercase">{patientName(patient)}</p><p className="superadmin-text-muted text-xs">{patient.email || "No email"}</p></td><td className="border-b px-4 py-4"><p className="superadmin-heading text-xs font-semibold">{patient.mobileNumber || "—"}</p></td><td className="border-b px-4 py-4"><span className="superadmin-badge-warning rounded-full px-2.5 py-1 text-[10px] font-bold">{count} assignment{count === 1 ? "" : "s"}</span></td><td className="border-b px-4 py-4"><button aria-label={`View lab history for ${patientName(patient)}`} className="superadmin-dashboard-accent-button inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl" onClick={() => navigate(`/admin/lab-reports/${patient.id}`)} type="button"><Eye size={16} /></button></td></tr>; })}</tbody></table></div>}
        {!loading && !filtered.length && <p className="py-8 text-center text-sm text-slate-500">No patients match your search or filter.</p>}
      </section>
    </main>
  );
}
