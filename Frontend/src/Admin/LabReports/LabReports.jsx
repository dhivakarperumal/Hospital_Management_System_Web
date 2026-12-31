import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Eye, FlaskConical, LayoutGrid, List, Phone, RefreshCw, RotateCcw, Search, SlidersHorizontal, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import CustomSelect from "../../Components/CustomSelect.jsx";
import api from "../../api";

const patientName = (patient) => [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim() || "Unnamed Patient";
const initials = (value) => String(value || "PT").trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "PT";
const distinct = (values) => [...new Set(values.filter(Boolean).map(String))].join(", ") || "—";
const combinedText = (names, ids) => {
  const name = distinct(names);
  const id = distinct(ids);
  if (name === "—" && id === "—") return "—";
  return `${name === "—" ? "" : name}${name !== "—" && id !== "—" ? " · " : ""}${id === "—" ? "" : id}`;
};
const CombinedCell = ({ names, ids }) => {
  const name = distinct(names);
  const id = distinct(ids);
  return (
    <div className="min-w-0">
      <p className="superadmin-heading truncate text-sm font-black">{name}</p>
      <p className="superadmin-text-muted mt-0.5 truncate font-mono text-[10px] font-semibold">{id}</p>
    </div>
  );
};

function StatCard({ label, value, note, icon: Icon, theme }) {
  const themes = {
    teal: ["superadmin-stat-card-purple", "superadmin-metric-forest", "superadmin-stat-note-purple", "superadmin-metric-dot-forest", "superadmin-metric-glow-forest", "superadmin-stat-bar-purple"],
    amber: ["superadmin-stat-card-amber", "superadmin-metric-blue", "superadmin-stat-note-amber", "superadmin-metric-dot-blue", "superadmin-metric-glow-blue", "superadmin-stat-bar-amber"],
    emerald: ["superadmin-stat-card-emerald", "superadmin-metric-gold", "superadmin-stat-note-emerald", "superadmin-metric-dot-gold", "superadmin-metric-glow-gold", "superadmin-stat-bar-emerald"],
    rose: ["superadmin-stat-card-rose", "superadmin-metric-rust", "superadmin-stat-note-rose", "superadmin-metric-dot-rust", "superadmin-metric-glow-rust", "superadmin-stat-bar-rose"],
  };
  const [card, icon, noteClass, dot, glow, bar] = themes[theme];
  return <article className={`${card} relative overflow-hidden rounded-2xl border p-4 shadow-[0_14px_34px_-25px_rgba(8,43,89,0.35)]`}><span aria-hidden="true" className={`${glow} absolute -right-8 -top-8 h-24 w-24 rounded-full blur-xl`} /><div className="relative flex items-start justify-between gap-3"><div><p className="superadmin-text-subtle text-[10px] font-black uppercase tracking-[0.12em]">{label}</p><p className="superadmin-heading mt-2 text-2xl font-black tabular-nums">{value}</p><p className={`${noteClass} mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold`}><span className={`${dot} h-1.5 w-1.5 rounded-full`} />{note}</p></div><span className={`${icon} flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl`}><Icon size={20} /></span></div><div className={`${bar} mt-4 h-1 w-full rounded-full`} /></article>;
}

function PatientAvatar({ patient }) {
  const name = patientName(patient);
  return <span aria-hidden="true" className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-black tracking-wide">{initials(name)}</span>;
}

function PatientCard({ patient, count, navigate }) {
  const name = patientName(patient);
  return <article className="superadmin-shop-grid-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5">
    <div><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><PatientAvatar patient={patient} /><div className="min-w-0"><span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black">{patient.patientId || "—"}</span><h3 className="superadmin-heading mt-1 truncate font-bold uppercase">{name}</h3><p className="superadmin-text-muted truncate text-xs">{patient.email || "No email"}</p></div></div><div className="shrink-0 text-right"><span className="superadmin-badge-warning inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold">{count} assignment{count === 1 ? "" : "s"}</span><p className="superadmin-heading mt-1 text-[10px] font-bold">{patient.clinicalStatus || "Registered"}</p></div></div>
    <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs"><div className="superadmin-shop-info-card rounded-xl border p-3"><dt className="superadmin-text-subtle text-[10px] font-bold uppercase">Mobile</dt><dd className="superadmin-heading mt-1 truncate font-semibold">{patient.mobileNumber || "—"}</dd></div><div className="superadmin-shop-info-card rounded-xl border p-3"><dt className="superadmin-text-subtle text-[10px] font-bold uppercase">Department</dt><dd className="superadmin-heading mt-1 truncate font-semibold">{patient.department || "—"}</dd></div><div className="superadmin-shop-info-card rounded-xl border p-3"><dt className="superadmin-text-subtle text-[10px] font-bold uppercase">Doctor</dt><dd className="superadmin-heading mt-1 truncate font-semibold">{patient.doctorName || "—"}</dd></div><div className="superadmin-shop-info-card rounded-xl border p-3"><dt className="superadmin-text-subtle text-[10px] font-bold uppercase">Type</dt><dd className="superadmin-heading mt-1 truncate font-semibold">{patient.patientType || "—"}</dd></div></dl></div>
    <div className="superadmin-divider mt-4 flex items-center justify-between gap-2 border-t pt-3"><span className="superadmin-heading truncate text-xs font-extrabold">{count ? "Lab history available" : "No lab history"}</span><button type="button" onClick={() => navigate(`/admin/lab-reports/${patient.id}`)} title="View lab history" aria-label={`View lab history for ${name}`} className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"><Eye size={15} /></button></div>
  </article>;
}

export default function AdminLabReports() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [counts, setCounts] = useState({});
  const [details, setDetails] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [historyFilter, setHistoryFilter] = useState("");
  const [viewMode, setViewMode] = useState("table");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const first = await api.get("/admin/patients", { params: { page: 1, pageSize: 100 }, signal: controller.signal });
        const pages = Number(first.data?.pagination?.totalPages || 1);
        const responses = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, index) => api.get("/admin/patients", { params: { page: index + 2, pageSize: 100 }, signal: controller.signal })));
        setPatients([...(first.data?.patients || []), ...responses.flatMap(({ data }) => data?.patients || [])]);
        const a = await api.get("/lab-tests/admin/assigned", { params: { page: 1, pageSize: 100 }, signal: controller.signal });
        const ap = Number(a.data?.pagination?.totalPages || 1);
        const ar = await Promise.all(Array.from({ length: Math.max(0, ap - 1) }, (_, index) => api.get("/lab-tests/admin/assigned", { params: { page: index + 2, pageSize: 100 }, signal: controller.signal })));
        const next = {};
        const detailMap = {};
        [...(a.data?.assignments || []), ...ar.flatMap(({ data }) => data?.assignments || [])].forEach((item) => {
          const key = String(item.patientId || "");
          if (!key) return;
          next[key] = (next[key] || 0) + 1;
          detailMap[key] ||= { doctorIds: [], doctorNames: [], techNames: [], techIds: [] };
          detailMap[key].doctorIds.push(item.doctorId);
          detailMap[key].doctorNames.push(item.doctorName);
          detailMap[key].techNames.push(item.labTechnicianName);
          detailMap[key].techIds.push(item.labTechnicianId);
        });
        setCounts(next);
        setDetails(detailMap);
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError.response?.data?.message || "Could not load lab report details.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [refreshKey]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return [...patients].filter((patient) => {
      const count = counts[String(patient.patientId || "")] || 0;
      return (!term || [patientName(patient), patient.patientId, patient.mobileNumber, patient.email].some((value) => String(value || "").toLowerCase().includes(term))) && (!historyFilter || (historyFilter === "with" ? count > 0 : count === 0));
    }).sort((a, b) => patientName(a).localeCompare(patientName(b)));
  }, [counts, historyFilter, patients, query]);
  const withHistory = patients.filter((patient) => (counts[String(patient.patientId || "")] || 0) > 0).length;
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const hasFilters = Boolean(query || historyFilter);

  return <main className="space-y-5 pb-6">
    <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-3xl border p-5 sm:p-6"><div aria-hidden="true" className="superadmin-profile-hero-ring absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[28px]" /><div aria-hidden="true" className="superadmin-profile-hero-glow-gold absolute -right-2 -top-14 -z-10 h-44 w-44 rounded-full blur-2xl" /><div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-4"><span className="superadmin-profile-code-icon mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner"><FlaskConical size={23} /></span><div><p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">Admin · Hospital laboratory</p><h1 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">Lab Reports</h1><p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">View all hospital patients and open their complete laboratory history.</p></div></div><span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur"><span className="superadmin-dashboard-accent-bg h-2 w-2 animate-pulse rounded-full" />Patient laboratory directory</span></div></section>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <section aria-label="Lab summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Total Patients" value={patients.length} note="All registered patients" icon={UserRound} theme="teal" /><StatCard label="With Lab History" value={withHistory} note="Patients with assignments" icon={FlaskConical} theme="amber" /><StatCard label="Without Lab History" value={Math.max(0, patients.length - withHistory)} note="No assignment recorded" icon={UserRound} theme="emerald" /><StatCard label="Lab Assignments" value={total} note="All laboratory tests" icon={FlaskConical} theme="rose" /></section>
    <section aria-label="Lab patient search and filters" className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4"><div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><label className="relative w-full min-w-0 lg:max-w-sm"><Search className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" /><input className="superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none" onChange={(event) => setQuery(event.target.value)} placeholder="Search ID, name, mobile, or email..." type="search" value={query} /></label><div className="flex flex-wrap items-center gap-2 lg:ml-auto lg:justify-end"><span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-1 text-[11px] font-bold uppercase"><SlidersHorizontal size={14} /> Filters</span><div className="relative"><CustomSelect aria-label="Filter by lab history" className="superadmin-profile-input min-h-10 min-w-[165px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none" onChange={(event) => setHistoryFilter(event.target.value)} value={historyFilter}><option value="">All patients</option><option value="with">With lab history</option><option value="without">Without lab history</option></CustomSelect><ChevronDown size={14} className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" /></div>{hasFilters && <button type="button" onClick={() => { setQuery(""); setHistoryFilter(""); }} className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold"><RotateCcw size={14} /> Reset</button>}<button type="button" onClick={() => setRefreshKey((key) => key + 1)} aria-label="Refresh lab patients" className="superadmin-table-action inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border"><RefreshCw size={15} className={loading ? "animate-spin" : ""} /></button><div className="superadmin-shop-view-shell ml-auto inline-flex rounded-xl border p-1 lg:ml-0"><button type="button" title="Table view" aria-label="Table view" onClick={() => setViewMode("table")} className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg ${viewMode === "table" ? "superadmin-shop-view-active" : "superadmin-text-subtle"}`}><List size={16} /></button><button type="button" title="Grid view" aria-label="Grid view" onClick={() => setViewMode("grid")} className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg ${viewMode === "grid" ? "superadmin-shop-view-active" : "superadmin-text-subtle"}`}><LayoutGrid size={16} /></button></div></div></div></section>
    <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">{loading ? <div className="space-y-3 p-5">{[1,2,3,4].map((row) => <div key={row} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />)}</div> : viewMode === "grid" ? <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((patient) => <PatientCard count={counts[String(patient.patientId || "")] || 0} key={patient.id} navigate={navigate} patient={patient} />)}</div> : <div className="overflow-x-auto overscroll-x-contain"><table className="w-full min-w-[1420px] table-auto border-separate border-spacing-0 text-left text-sm"><thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]"><tr><th scope="col" className="whitespace-nowrap px-4 py-4">Patient ID</th><th scope="col" className="px-4 py-4">Patient</th><th scope="col" className="px-4 py-4">Contact</th><th scope="col" className="whitespace-nowrap px-4 py-4">Doctor Name / ID</th><th scope="col" className="whitespace-nowrap px-4 py-4">Lab Technician Name / ID</th><th scope="col" className="px-4 py-4">Department</th><th scope="col" className="whitespace-nowrap px-4 py-4">Lab Assignments</th><th scope="col" className="whitespace-nowrap px-4 py-4">Actions</th></tr></thead><tbody>{filtered.map((patient)=>{ const name=patientName(patient); const key=String(patient.patientId||""); const count=counts[key]||0; const detail=details[key]||{}; return <tr key={patient.id} className="superadmin-table-row group/row transition-colors"><td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0"><span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-1 font-mono text-[11px] font-black">{patient.patientId||"—"}</span></td><td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0"><div className="flex min-w-0 items-center gap-3"><PatientAvatar patient={patient}/><div className="min-w-0"><p className="superadmin-heading truncate font-extrabold uppercase tracking-tight">{name}</p><p className="superadmin-text-muted mt-0.5 truncate text-xs">{patient.email||"No email"}</p></div></div></td><td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0"><div className="flex items-center gap-2.5"><span className="superadmin-table-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-full border"><Phone size={13} aria-hidden="true"/></span><div><p className="superadmin-text-body whitespace-nowrap font-semibold">{patient.mobileNumber||"—"}</p><p className="superadmin-text-muted mt-0.5 whitespace-nowrap text-xs">{patient.registeredAt?`Reg. ${new Date(patient.registeredAt).toLocaleDateString("en-IN")}`:"—"}</p></div></div></td><td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0"><CombinedCell ids={detail.doctorIds} names={detail.doctorNames}/></td><td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0"><CombinedCell ids={detail.techIds} names={detail.techNames}/></td><td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0"><p className="superadmin-heading whitespace-nowrap font-semibold">{patient.department||"—"}</p><p className="superadmin-text-muted mt-0.5 whitespace-nowrap text-xs">{patient.doctorName||"No doctor assigned"}</p></td><td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0"><span className="superadmin-badge-warning inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold">{count} assignment{count===1?"":"s"}</span></td><td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0"><div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1"><button type="button" title="View lab history" aria-label={`View lab history for ${name}`} onClick={()=>navigate(`/admin/lab-reports/${patient.id}`)} className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"><Eye size={16}/></button></div></td></tr>;})}</tbody></table></div>}
    {!loading && !filtered.length && <p className="py-10 text-center text-sm text-slate-500">No patients match your search or filter.</p>}</section>
  </main>;
}
