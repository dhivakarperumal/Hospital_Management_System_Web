import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../PrivateRouter/AuthContext";
import api from "../../api";
import { toast } from "react-hot-toast";
import { Briefcase, CheckCircle2, Plus, RefreshCw, ShieldCheck, Users, XCircle } from "lucide-react";

const DEFAULT_TYPES = ["Casual Leave", "Sick Leave", "Earned Leave", "Maternity Leave", "Paternity Leave", "Comp Off"];

const roleLabel = (value) => String(value || "").replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const formatDate = (value) => value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN") : "—";

export default function AdminLeaveManagement() {
  const { user } = useAuth();
  const [data, setData] = useState({ hospitals: [], employees: [], settings: [], leaves: [], readOnly: false });
  const [loading, setLoading] = useState(true);
  const [hospitalId, setHospitalId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [assignmentRows, setAssignmentRows] = useState([]);
  const [customType, setCustomType] = useState("");
  const [saving, setSaving] = useState(false);
  const isSuperAdmin = String(user?.role || "").toLowerCase() === "superadmin";

  const loadData = async (targetHospitalId = hospitalId) => {
    setLoading(true);
    try {
      const params = isSuperAdmin && targetHospitalId ? { hospitalId: targetHospitalId } : {};
      const { data: response } = await api.get("/leave-management/admin-data", { params });
      setData(response);
      if (!employeeId && response.employees?.length) setEmployeeId(String(response.employees[0].id));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load leave management.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData("");
  }, []);

  const filteredEmployees = useMemo(() => {
    const query = employeeSearch.trim().toLowerCase();
    return (data.employees || []).filter((employee) => {
      if (!query) return true;
      return [employee.first_name, employee.last_name, employee.employee_code, employee.effective_role, employee.hospital_name]
        .some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [data.employees, employeeSearch]);

  const selectedEmployee = (data.employees || []).find((employee) => String(employee.id) === String(employeeId));

  useEffect(() => {
    if (!selectedEmployee) {
      setAssignmentRows([]);
      return;
    }
    const existing = (data.settings || []).filter((item) => Number(item.employee_id) === Number(selectedEmployee.id));
    const types = [...new Set([...DEFAULT_TYPES, ...existing.map((item) => item.leave_type)])];
    setAssignmentRows(types.map((leaveType) => {
      const setting = existing.find((item) => item.leave_type === leaveType);
      return {
        leave_type: leaveType,
        max_days: setting ? Number(setting.max_days) : 0,
        is_active: setting ? Number(setting.is_active) === 1 : false,
      };
    }));
  }, [employeeId, selectedEmployee?.id, data.settings]);

  const changeAssignment = (leaveType, field, value) => {
    setAssignmentRows((rows) => rows.map((row) => row.leave_type === leaveType ? { ...row, [field]: value } : row));
  };

  const addCustomType = () => {
    const leaveType = customType.trim();
    if (!leaveType) return;
    if (assignmentRows.some((row) => row.leave_type.toLowerCase() === leaveType.toLowerCase())) {
      toast.error("This leave type already exists.");
      return;
    }
    setAssignmentRows((rows) => [...rows, { leave_type: leaveType, max_days: 0, is_active: true }]);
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
      await loadData(hospitalId);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save leave settings.");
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
      await api.put(`/leave-management/${leave.id}/status`, { status, admin_reason: reason || "" });
      toast.success(`Leave ${status.toLowerCase()}.`);
      await loadData(hospitalId);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update leave.");
    }
  };

  const requests = (data.leaves || []).filter((leave) => !hospitalId || String(leave.hospital_id) === String(hospitalId));

  return (
    <div className="min-h-screen space-y-6 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#082B59]">Leave Management</h1>
          <p className="mt-1 text-sm text-slate-500">Assign leave settings to individual employees and review requests.</p>
        </div>
        <button onClick={() => loadData(hospitalId)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700">
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {data.readOnly && (
        <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          <ShieldCheck size={18} /> Superadmin read-only access across hospitals. You cannot assign settings or update leave requests.
        </div>
      )}

      {isSuperAdmin && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Hospital</label>
          <select value={hospitalId} onChange={(event) => { setHospitalId(event.target.value); setEmployeeId(""); loadData(event.target.value); }} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
            <option value="">All hospitals</option>
            {(data.hospitals || []).map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.hospital_name}</option>)}
          </select>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-[#082B59]"><Users size={18} /><h2 className="font-bold">Eligible Employees</h2></div>
          <input value={employeeSearch} onChange={(event) => setEmployeeSearch(event.target.value)} placeholder="Search employee..." className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <div className="mt-3 max-h-[520px] space-y-2 overflow-y-auto">
            {filteredEmployees.map((employee) => (
              <button key={employee.id} onClick={() => setEmployeeId(String(employee.id))} className={`w-full rounded-xl border px-3 py-3 text-left ${String(employeeId) === String(employee.id) ? "border-[#00877F] bg-teal-50" : "border-slate-100 hover:bg-slate-50"}`}>
                <p className="font-semibold text-[#082B59]">{employee.first_name} {employee.last_name}</p>
                <p className="text-xs text-slate-500">{employee.employee_code} · {roleLabel(employee.effective_role)}</p>
                {isSuperAdmin && <p className="mt-1 text-[11px] text-slate-400">{employee.hospital_name}</p>}
              </button>
            ))}
            {!filteredEmployees.length && <p className="py-6 text-center text-sm text-slate-400">No eligible employees.</p>}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-bold text-[#082B59]">{selectedEmployee ? `${selectedEmployee.first_name} ${selectedEmployee.last_name}` : "Select an employee"}</h2>
                <p className="text-xs text-slate-500">{selectedEmployee ? `${selectedEmployee.employee_code} · ${roleLabel(selectedEmployee.effective_role)} · ${selectedEmployee.hospital_name || ""}` : "Choose an employee to assign leave settings."}</p>
              </div>
              {!data.readOnly && selectedEmployee && <button disabled={saving} onClick={saveAssignments} className="rounded-xl bg-[#00877F] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving..." : "Save assignments"}</button>}
            </div>

            {selectedEmployee && (
              <>
                {!data.readOnly && <div className="mt-4 flex gap-2">
                  <input value={customType} onChange={(event) => setCustomType(event.target.value)} placeholder="Custom leave type" className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                  <button onClick={addCustomType} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"><Plus size={15} /> Add type</button>
                </div>}
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="border-b text-left text-xs uppercase text-slate-400"><th className="py-2">Assigned</th><th>Leave Type</th><th>Maximum Days</th></tr></thead>
                    <tbody>
                      {assignmentRows.map((row) => (
                        <tr key={row.leave_type} className="border-b border-slate-100">
                          <td className="py-3"><input disabled={data.readOnly} type="checkbox" checked={row.is_active} onChange={(event) => changeAssignment(row.leave_type, "is_active", event.target.checked)} /></td>
                          <td className="font-semibold text-slate-700">{row.leave_type}</td>
                          <td><input disabled={data.readOnly || !row.is_active} type="number" min="0" step="0.5" value={row.max_days} onChange={(event) => changeAssignment(row.leave_type, "max_days", event.target.value)} className="w-28 rounded-lg border border-slate-200 px-2 py-1.5" /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 text-[#082B59]"><Briefcase size={18} /><h2 className="font-bold">Leave Requests</h2></div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b text-left text-xs uppercase text-slate-400"><th className="py-2">Employee</th><th>Type</th><th>Dates</th><th>Days</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {requests.map((leave) => (
                    <tr key={leave.id} className="border-b border-slate-100">
                      <td className="py-3"><p className="font-semibold text-[#082B59]">{leave.first_name} {leave.last_name}</p><p className="text-xs text-slate-400">{leave.employee_code} · {leave.hospital_name}</p></td>
                      <td>{leave.leave_type}</td>
                      <td>{formatDate(leave.from_date)}{leave.from_date !== leave.to_date ? ` – ${formatDate(leave.to_date)}` : ""}</td>
                      <td>{leave.no_of_days}</td>
                      <td><span className={`rounded-full px-2 py-1 text-xs font-bold ${leave.status === "Approved" ? "bg-emerald-100 text-emerald-700" : leave.status === "Rejected" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"}`}>{leave.status}</span></td>
                      <td>{leave.status === "Pending" && !data.readOnly ? <div className="flex gap-2"><button onClick={() => updateStatus(leave, "Approved")} title="Approve" className="text-emerald-600"><CheckCircle2 size={18} /></button><button onClick={() => updateStatus(leave, "Rejected")} title="Reject" className="text-rose-600"><XCircle size={18} /></button></div> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!requests.length && <p className="py-8 text-center text-sm text-slate-400">No leave requests.</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
