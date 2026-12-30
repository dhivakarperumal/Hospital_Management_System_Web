import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../PrivateRouter/AuthContext";
import api from "../../api";
import { toast } from "react-hot-toast";
import {
  Briefcase,
  CheckCircle2,
  Clock3,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";

const DEFAULT_TYPES = [
  "Casual Leave",
  "Sick Leave",
  "Earned Leave",
  "Maternity Leave",
  "Paternity Leave",
  "Comp Off",
];

const roleLabel = (value) =>
  String(value || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const normalizeRole = (value) =>
  String(value || "").trim().toLowerCase().replace(/[\s_-]+/g, " ");

const formatDate = (value) =>
  value
    ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN")
    : "—";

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
    <article className={`group relative isolate flex min-h-36 flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl ${colors.card}`}>
      <span aria-hidden="true" className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`} />
      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="superadmin-text-subtle truncate text-[11px] font-extrabold uppercase tracking-[0.12em]">{label}</p>
          <p className="superadmin-heading mt-2 text-3xl font-black leading-none tracking-tight tabular-nums">{Number(value || 0).toLocaleString("en-IN")}</p>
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

export default function AdminLeaveManagement() {
  const { user } = useAuth();
  const [data, setData] = useState({
    hospitals: [],
    employees: [],
    settings: [],
    leaves: [],
    readOnly: false,
  });
  const [loading, setLoading] = useState(true);
  const [hospitalId, setHospitalId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [requestSearch, setRequestSearch] = useState("");
  const [requestStatusFilter, setRequestStatusFilter] = useState("All");
  const [requestTypeFilter, setRequestTypeFilter] = useState("All");
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [assignmentMode, setAssignmentMode] = useState("common");
  const [popupEmployeeSearch, setPopupEmployeeSearch] = useState("");
  const [assignmentRows, setAssignmentRows] = useState([]);
  const [customType, setCustomType] = useState("");
  const [saving, setSaving] = useState(false);

  const isSuperAdmin = String(user?.role || "").toLowerCase() === "superadmin";

  const loadData = async (targetHospitalId = hospitalId) => {
    setLoading(true);
    try {
      const params =
        isSuperAdmin && targetHospitalId ? { hospitalId: targetHospitalId } : {};
      const { data: response } = await api.get("/leave-management/admin-data", {
        params,
      });
      setData(response);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to load leave management.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData("");
  }, []);

  const selectedEmployee = (data.employees || []).find(
    (employee) => String(employee.id) === String(employeeId),
  );

  const popupEmployees = useMemo(() => {
    const query = popupEmployeeSearch.trim().toLowerCase();
    return (data.employees || []).filter((employee) =>
      !query ||
      [
        employee.first_name,
        employee.last_name,
        employee.employee_code,
        employee.effective_role,
        employee.hospital_name,
      ].some((value) => String(value || "").toLowerCase().includes(query)),
    );
  }, [data.employees, popupEmployeeSearch]);

  useEffect(() => {
    if (!selectedEmployee) {
      setAssignmentRows([]);
      return;
    }
    const existing = (data.settings || []).filter(
      (item) => Number(item.employee_id) === Number(selectedEmployee.id),
    );
    const types = [
      ...new Set([...DEFAULT_TYPES, ...existing.map((item) => item.leave_type)]),
    ];
    setAssignmentRows(
      types.map((leaveType) => {
        const setting = existing.find((item) => item.leave_type === leaveType);
        return {
          leave_type: leaveType,
          max_days: setting ? Number(setting.max_days) : 0,
          is_active: setting ? Number(setting.is_active) === 1 : false,
        };
      }),
    );
  }, [employeeId, selectedEmployee?.id, data.settings]);

  const employees = useMemo(() => {
    const query = employeeSearch.trim().toLowerCase();
    return (data.employees || []).filter((employee) => {
      const matchesSearch =
        !query ||
        [
          employee.first_name,
          employee.last_name,
          employee.employee_code,
          employee.effective_role,
          employee.hospital_name,
        ].some((value) => String(value || "").toLowerCase().includes(query));
      const matchesRole =
        roleFilter === "All" ||
        normalizeRole(employee.effective_role) === normalizeRole(roleFilter);
      return matchesSearch && matchesRole;
    });
  }, [data.employees, employeeSearch, roleFilter]);

  const requests = useMemo(() => {
    const query = requestSearch.trim().toLowerCase();
    return (data.leaves || []).filter((leave) => {
      const hospitalMatches =
        !hospitalId || String(leave.hospital_id) === String(hospitalId);
      const statusMatches =
        requestStatusFilter === "All" ||
        leave.status === requestStatusFilter;
      const typeMatches =
        requestTypeFilter === "All" ||
        leave.leave_type === requestTypeFilter;
      const searchMatches =
        !query ||
        [
          leave.first_name,
          leave.last_name,
          leave.employee_code,
          leave.leave_type,
          leave.reason,
          leave.hospital_name,
        ].some((value) => String(value || "").toLowerCase().includes(query));
      return hospitalMatches && statusMatches && typeMatches && searchMatches;
    });
  }, [
    data.leaves,
    hospitalId,
    requestSearch,
    requestStatusFilter,
    requestTypeFilter,
  ]);

  const leaveTypes = useMemo(
    () =>
      [
        "All",
        ...new Set((data.leaves || []).map((leave) => leave.leave_type).filter(Boolean)),
      ],
    [data.leaves],
  );

  const stats = useMemo(() => {
    const leaves = data.leaves || [];
    return {
      employees: (data.employees || []).length,
      requests: leaves.length,
      pending: leaves.filter((leave) => leave.status === "Pending").length,
      approved: leaves.filter((leave) => leave.status === "Approved").length,
      rejected: leaves.filter((leave) => leave.status === "Rejected").length,
    };
  }, [data.employees, data.leaves]);

  const openAssignment = (employee) => {
    setEmployeeId(String(employee.id));
    setAssignmentMode("single");
    setPopupEmployeeSearch("");
    setAssignmentOpen(true);
    setCustomType("");
  };

  const openCommonAssignment = () => {
    const firstEmployee = employees[0] || data.employees?.[0];
    if (!firstEmployee) {
      toast.error("No eligible employees found.");
      return;
    }
    setEmployeeId(String(firstEmployee.id));
    setAssignmentMode("common");
    setPopupEmployeeSearch("");
    setAssignmentOpen(true);
    setCustomType("");
  };

  const changeAssignment = (leaveType, field, value) => {
    setAssignmentRows((rows) =>
      rows.map((row) =>
        row.leave_type === leaveType ? { ...row, [field]: value } : row,
      ),
    );
  };

  const addCustomType = () => {
    const leaveType = customType.trim();
    if (!leaveType) return;
    if (
      assignmentRows.some(
        (row) => row.leave_type.toLowerCase() === leaveType.toLowerCase(),
      )
    ) {
      toast.error("This leave type already exists.");
      return;
    }
    setAssignmentRows((rows) => [
      ...rows,
      { leave_type: leaveType, max_days: 0, is_active: true },
    ]);
    setCustomType("");
  };

  const saveAssignments = async () => {
    if (!selectedEmployee || data.readOnly) return;
    setSaving(true);
    try {
      await api.post("/leave-management/assignments", {
        employeeId: selectedEmployee.id,
        settings: assignmentRows.filter((row) => row.is_active),
      });
      toast.success("Leave settings assigned.");
      setAssignmentOpen(false);
      await loadData(hospitalId);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to save leave settings.",
      );
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (leave, status) => {
    if (data.readOnly) return;
    const reason = status === "Rejected" ? window.prompt("Rejection reason") : "";
    if (status === "Rejected" && !reason?.trim()) {
      toast.error("A rejection reason is required.");
      return;
    }
    try {
      await api.put(`/leave-management/${leave.id}/status`, {
        status,
        admin_reason: reason || "",
      });
      toast.success(`Leave ${status.toLowerCase()}.`);
      await loadData(hospitalId);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update leave.");
    }
  };

  return (
    <div className="min-h-screen space-y-6 pb-10">
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-3xl border p-5 sm:p-6">
        <div aria-hidden="true" className="superadmin-profile-hero-ring pointer-events-none absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[28px]" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-gold pointer-events-none absolute -right-2 -top-14 -z-10 h-44 w-44 rounded-full blur-2xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="superadmin-profile-code-icon mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner">
              <Briefcase size={23} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">Admin · Leave Operations</p>
              <h1 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">Leave Management</h1>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">Assign employee-specific leave balances and review leave requests.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <button
              onClick={openCommonAssignment}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#00877F]/30 bg-teal-50 px-4 py-2.5 text-sm font-extrabold text-[#00877F] transition hover:bg-teal-100"
            >
              <Briefcase size={16} />
              {data.readOnly ? "View assignments" : "Assign leave"}
            </button>
            <button
              onClick={() => loadData(hospitalId)}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {data.readOnly && (
        <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          <ShieldCheck size={18} />
          Superadmin read-only access across hospitals. Assignment and status
          actions are disabled.
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Eligible Employees" value={stats.employees} note="Doctor, pharmacist, receptionist, lab technician" icon={Users} theme="teal" />
        <StatCard label="Leave Requests" value={stats.requests} note="All submitted requests" icon={Briefcase} theme="amber" />
        <StatCard label="Pending" value={stats.pending} note="Awaiting review" icon={Clock3} theme="amber" />
        <StatCard label="Approved" value={stats.approved} note="Approved requests" icon={CheckCircle2} theme="emerald" />
        <StatCard label="Rejected" value={stats.rejected} note="Rejected requests" icon={XCircle} theme="rose" />
      </section>

      <section aria-label="Employee search and filters" className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <div className="grid gap-3 lg:grid-cols-[1fr_180px_180px]">
          <div className="relative">
            <Search size={16} className="superadmin-icon-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={employeeSearch}
              onChange={(event) => setEmployeeSearch(event.target.value)}
              placeholder="Search employee name, code or hospital..."
              className="superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none transition"
            />
          </div>
          <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className="superadmin-profile-input min-h-10 rounded-xl border px-3 text-xs font-semibold outline-none transition">
            <option value="All">All roles</option>
            <option value="doctor">Doctor</option>
            <option value="pharmacist">Pharmacist</option>
            <option value="receptionist">Receptionist</option>
            <option value="lab technician">Lab Technician</option>
          </select>
          {isSuperAdmin ? (
            <select value={hospitalId} onChange={(event) => { setHospitalId(event.target.value); setEmployeeId(""); loadData(event.target.value); }} className="superadmin-profile-input min-h-10 rounded-xl border px-3 text-xs font-semibold outline-none transition">
              <option value="">All hospitals</option>
              {(data.hospitals || []).map((hospital) => (
                <option key={hospital.id} value={hospital.id}>{hospital.hospital_name}</option>
              ))}
            </select>
          ) : (
            <div className="superadmin-profile-input flex min-h-10 items-center rounded-xl border px-3 text-xs font-semibold text-slate-500">
              Current hospital
            </div>
          )}
        </div>
      </section>

      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-black text-[#082B59]">Eligible Employees</h2>
            <p className="mt-1 text-xs text-slate-500">Open an employee to assign or view their leave settings.</p>
          </div>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">{employees.length} employees</span>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
              <tr className="text-left">
                <th className="py-3">Employee</th>
                <th>Role</th>
                {isSuperAdmin && <th>Hospital</th>}
                <th>Assigned Types</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => {
                const assigned = (data.settings || []).filter((item) => Number(item.employee_id) === Number(employee.id));
                return (
                  <tr key={employee.id} className="superadmin-table-row group/row transition-colors">
                    <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                      <p className="superadmin-heading font-extrabold">{employee.first_name} {employee.last_name}</p>
                      <span className="superadmin-table-cell-accent mt-1 inline-flex rounded-md border px-2 py-1 font-mono text-[10px] font-black">{employee.employee_code}</span>
                    </td>
                    <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0"><span className="superadmin-table-pill inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold">{roleLabel(employee.effective_role)}</span></td>
                    {isSuperAdmin && <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0 superadmin-text-body">{employee.hospital_name || "—"}</td>}
                    <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0 superadmin-text-body">{assigned.length ? `${assigned.length} assigned` : "No settings"}</td>
                    <td className="border-b border-[var(--color-border)] px-4 py-4 text-right group-last/row:border-b-0">
                      <button onClick={() => openAssignment(employee)} className="superadmin-action-pill inline-flex rounded-xl border px-3 py-2 text-xs font-bold transition">
                        {data.readOnly ? "View assignments" : "Assign leave"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!employees.length && <p className="py-8 text-center text-sm text-slate-400">No eligible employees found.</p>}
        </div>
        </div>
      </section>

      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        <div className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-black text-[#082B59]">Leave Requests</h2>
            <p className="mt-1 text-xs text-slate-500">Review submitted requests and update pending status.</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={requestSearch} onChange={(event) => setRequestSearch(event.target.value)} placeholder="Search requests..." className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm" />
            </div>
            <select value={requestStatusFilter} onChange={(event) => setRequestStatusFilter(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
              <option value="All">All statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
            <select value={requestTypeFilter} onChange={(event) => setRequestTypeFilter(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
              {leaveTypes.map((type) => <option key={type} value={type}>{type === "All" ? "All leave types" : type}</option>)}
            </select>
          </div>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
              <tr className="text-left">
                <th className="py-3">Employee</th>
                <th>Leave Type</th>
                <th>Dates</th>
                <th>Days</th>
                <th>Status</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((leave) => (
                <tr key={leave.id} className="superadmin-table-row group/row transition-colors">
                  <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                    <p className="superadmin-heading font-extrabold">{leave.first_name} {leave.last_name}</p>
                    <p className="superadmin-text-muted mt-1 text-xs">{leave.employee_code} · {leave.hospital_name}</p>
                  </td>
                  <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0 superadmin-text-body">{leave.leave_type}</td>
                  <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0 superadmin-text-body">{formatDate(leave.from_date)}{leave.from_date !== leave.to_date ? ` – ${formatDate(leave.to_date)}` : ""}</td>
                  <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0 superadmin-heading font-bold">{leave.no_of_days}</td>
                  <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                    <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold ${leave.status === "Approved" ? "superadmin-status-approved" : leave.status === "Rejected" ? "superadmin-status-rejected" : "superadmin-status-pending"}`}>{leave.status}</span>
                  </td>
                  <td className="border-b border-[var(--color-border)] px-4 py-4 text-right group-last/row:border-b-0">
                    {leave.status === "Pending" && !data.readOnly ? (
                      <div className="flex justify-end gap-2">
                        <button onClick={() => updateStatus(leave, "Approved")} title="Approve" className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"><CheckCircle2 size={18} /></button>
                        <button onClick={() => updateStatus(leave, "Rejected")} title="Reject" className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><XCircle size={18} /></button>
                      </div>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!requests.length && <p className="py-8 text-center text-sm text-slate-400">No leave requests match the filters.</p>}
        </div>
        </div>
      </section>

      {assignmentOpen && selectedEmployee && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && setAssignmentOpen(false)}>
          <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="z-20 flex shrink-0 items-center justify-between px-5 py-5 text-white sm:px-6" style={{ background: "linear-gradient(135deg,#082B59 0%,#123B70 55%,#00877F 100%)" }}>
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 shadow-lg" style={{ background: "linear-gradient(135deg,#5FE3D4,#00877F)" }}>
                  <Briefcase size={22} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.16em] text-teal-100">{data.readOnly ? "Read-only assignment" : "Employee leave assignment"}</p>
                  <h2 className="mt-1 text-xl font-black">{selectedEmployee.first_name} {selectedEmployee.last_name}</h2>
                  <p className="mt-1 text-xs text-white/75">{selectedEmployee.employee_code} · {roleLabel(selectedEmployee.effective_role)} · {selectedEmployee.hospital_name || "Current hospital"}</p>
                </div>
              </div>
              <button onClick={() => setAssignmentOpen(false)} className="rounded-xl border border-white/25 bg-white/10 p-2 text-white hover:bg-white/20"><X size={18} /></button>
            </div>

            <div className={`grid min-h-0 flex-1 grid-cols-1 overflow-hidden ${assignmentMode === "common" ? "md:grid-cols-[280px_1fr]" : ""}`}>
              {assignmentMode === "common" && <aside className="border-b border-slate-200 bg-slate-50 p-4 md:border-b-0 md:border-r">
                <div className="relative">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input value={popupEmployeeSearch} onChange={(event) => setPopupEmployeeSearch(event.target.value)} placeholder="Search employee..." className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#00877F]" />
                </div>
                <div className="mt-3 max-h-[405px] space-y-2 overflow-y-auto">
                  {popupEmployees.map((employee) => (
                    <button key={employee.id} onClick={() => setEmployeeId(String(employee.id))} className={`w-full rounded-xl border px-3 py-3 text-left transition ${String(employeeId) === String(employee.id) ? "border-[#00877F] bg-teal-50 shadow-sm" : "border-slate-200 bg-white hover:border-teal-200 hover:bg-teal-50/40"}`}>
                      <p className="font-bold text-[#082B59]">{employee.first_name} {employee.last_name}</p>
                      <p className="mt-1 text-xs text-slate-500">{employee.employee_code} · {roleLabel(employee.effective_role)}</p>
                      {isSuperAdmin && <p className="mt-1 text-[10px] text-slate-400">{employee.hospital_name}</p>}
                    </button>
                  ))}
                  {!popupEmployees.length && <p className="py-8 text-center text-xs text-slate-400">No employees found.</p>}
                </div>
              </aside>}

              <div className="overflow-y-auto p-5 sm:p-6">
                {!data.readOnly && (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input value={customType} onChange={(event) => setCustomType(event.target.value)} onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addCustomType();
                      }
                    }} placeholder="Custom leave type" className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-[#00877F]" />
                    <button onClick={addCustomType} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"><Plus size={16} /> Add type</button>
                  </div>
                )}

                <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-black uppercase tracking-wide text-slate-500">
                        <th className="px-4 py-3">Assigned</th>
                        <th className="px-4 py-3">Leave Type</th>
                        <th className="px-4 py-3">Maximum Days</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assignmentRows.map((row) => (
                        <tr key={row.leave_type} className="border-b border-slate-100 last:border-b-0">
                          <td className="px-4 py-3">
                            <input disabled={data.readOnly} type="checkbox" checked={row.is_active} onChange={(event) => changeAssignment(row.leave_type, "is_active", event.target.checked)} className="h-4 w-4 accent-[#00877F]" />
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-700">{row.leave_type}</td>
                          <td className="px-4 py-3">
                            <input disabled={data.readOnly || !row.is_active} type="number" min="0" step="0.5" value={row.max_days} onChange={(event) => changeAssignment(row.leave_type, "max_days", event.target.value)} className="w-28 rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-[#00877F] disabled:bg-slate-100" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="z-20 flex shrink-0 justify-end gap-3 border-t border-slate-100 bg-white px-5 py-4 sm:px-6">
              <button onClick={() => setAssignmentOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600">Close</button>
              {!data.readOnly && <button disabled={saving} onClick={saveAssignments} className="rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50" style={{ background: "linear-gradient(135deg,#00877F,#5FE3D4)" }}>{saving ? "Saving..." : "Save assignments"}</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
