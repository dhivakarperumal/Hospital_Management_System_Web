import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../PrivateRouter/AuthContext";
import api from "../../api";
import { toast } from "react-hot-toast";
import { CalendarDays, Send } from "lucide-react";

const formatDate = (value) => value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN") : "—";

export default function EmployeeLeaveApply({ basePath }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [settings, setSettings] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ leave_type: "", from_date: "", to_date: "", day_type: "Full Day", half_day_type: "Morning", reason: "" });

  useEffect(() => {
    Promise.all([api.get("/leave-management/my-settings"), api.get("/leave-management/my-leaves")])
      .then(([settingsResult, leavesResult]) => {
        setSettings(settingsResult.data.settings || []);
        setEmployee(settingsResult.data.employee || null);
        setLeaves(leavesResult.data.leaves || []);
        setForm((current) => ({ ...current, leave_type: settingsResult.data.settings?.[0]?.leave_type || "" }));
      })
      .catch((error) => toast.error(error.response?.data?.message || "Failed to load leave data."))
      .finally(() => setLoading(false));
  }, []);

  const takenByType = useMemo(() => {
    const result = {};
    leaves.filter((leave) => ["Pending", "Approved"].includes(leave.status)).forEach((leave) => {
      result[leave.leave_type] = (result[leave.leave_type] || 0) + Number(leave.no_of_days || 0);
    });
    return result;
  }, [leaves]);

  const selectedSetting = settings.find((item) => item.leave_type === form.leave_type);
  const remaining = selectedSetting ? Math.max(Number(selectedSetting.max_days || 0) - (takenByType[selectedSetting.leave_type] || 0), 0) : 0;
  const pending = leaves.some((leave) => leave.status === "Pending");

  const change = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (pending) return toast.error("You already have a pending leave request.");
    if (!form.leave_type || !form.from_date || !form.to_date || !form.reason.trim()) return toast.error("Complete all required fields.");
    setSubmitting(true);
    try {
      await api.post("/leave-management/apply", form);
      toast.success("Leave request submitted.");
      setForm({ leave_type: settings[0]?.leave_type || "", from_date: "", to_date: "", day_type: "Full Day", half_day_type: "Morning", reason: "" });
      const { data } = await api.get("/leave-management/my-leaves");
      setLeaves(data.leaves || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to apply leave.");
    } finally {
      setSubmitting(false);
    }
  };

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDate = tomorrow.toISOString().slice(0, 10);

  return (
    <div className="min-h-screen space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-[#082B59]">Apply Leave</h1>
        <p className="mt-1 text-sm text-slate-500">Submit a leave request using your assigned leave settings.</p>
      </div>

      {loading ? <p className="text-sm text-slate-500">Loading leave settings...</p> : (
        <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
          <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-5">
            {!settings.length && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">No leave settings are assigned to you. Contact your hospital admin.</div>}
            {pending && <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">A pending request already exists. Wait for review before applying again.</div>}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><label className="text-xs font-bold uppercase text-slate-500">Employee</label><input disabled value={employee?.name || user?.username || ""} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" /></div>
              <div><label className="text-xs font-bold uppercase text-slate-500">Employee Code</label><input disabled value={employee?.employeeCode || ""} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" /></div>
              <div><label className="text-xs font-bold uppercase text-slate-500">Leave Type</label><select name="leave_type" value={form.leave_type} onChange={change} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">{settings.map((item) => <option key={item.leave_type} value={item.leave_type}>{item.leave_type}</option>)}</select></div>
              <div><label className="text-xs font-bold uppercase text-slate-500">Day Type</label><select name="day_type" value={form.day_type} onChange={change} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"><option>Full Day</option><option>Half Day</option></select></div>
              {form.day_type === "Half Day" && <div><label className="text-xs font-bold uppercase text-slate-500">Session</label><select name="half_day_type" value={form.half_day_type} onChange={change} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"><option>Morning</option><option>Afternoon</option></select></div>}
              <div><label className="text-xs font-bold uppercase text-slate-500">From Date</label><input type="date" name="from_date" min={minDate} value={form.from_date} onChange={change} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
              <div><label className="text-xs font-bold uppercase text-slate-500">To Date</label><input type="date" name="to_date" min={form.from_date || minDate} value={form.day_type === "Half Day" ? form.from_date : form.to_date} disabled={form.day_type === "Half Day"} onChange={change} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50" /></div>
            </div>
            <div className="mt-4"><label className="text-xs font-bold uppercase text-slate-500">Reason</label><textarea name="reason" rows="4" value={form.reason} onChange={change} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
            <div className="mt-5 flex justify-end"><button disabled={submitting || pending || !settings.length} className="inline-flex items-center gap-2 rounded-xl bg-[#00877F] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Send size={16} /> {submitting ? "Submitting..." : "Submit Request"}</button></div>
          </form>

          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-bold text-[#082B59]">My Leave Balance</h2>
              {selectedSetting ? <div className="mt-4 grid grid-cols-3 gap-3 text-center"><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Allowed</p><p className="text-xl font-bold">{selectedSetting.max_days}</p></div><div className="rounded-xl bg-amber-50 p-3"><p className="text-xs text-slate-500">Taken</p><p className="text-xl font-bold text-amber-700">{takenByType[selectedSetting.leave_type] || 0}</p></div><div className="rounded-xl bg-teal-50 p-3"><p className="text-xs text-slate-500">Remaining</p><p className="text-xl font-bold text-[#00877F]">{remaining}</p></div></div> : <p className="mt-3 text-sm text-slate-400">Select an assigned leave type.</p>}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-[#082B59]"><CalendarDays size={18} /><h2 className="font-bold">My Leave History</h2></div>
              <div className="mt-3 max-h-[390px] space-y-2 overflow-y-auto">
                {leaves.map((leave) => <div key={leave.id} className="rounded-xl border border-slate-100 p-3"><div className="flex justify-between gap-3"><p className="font-semibold text-[#082B59]">{leave.leave_type}</p><span className={`text-xs font-bold ${leave.status === "Approved" ? "text-emerald-600" : leave.status === "Rejected" ? "text-rose-600" : "text-amber-600"}`}>{leave.status}</span></div><p className="mt-1 text-xs text-slate-500">{formatDate(leave.from_date)}{leave.from_date !== leave.to_date ? ` – ${formatDate(leave.to_date)}` : ""} · {leave.no_of_days} days</p>{leave.admin_reason && <p className="mt-1 text-xs text-slate-400">Reason: {leave.admin_reason}</p>}</div>)}
                {!leaves.length && <p className="py-5 text-center text-sm text-slate-400">No leave requests.</p>}
              </div>
            </div>
          </div>
        </div>
      )}
      <button onClick={() => navigate(basePath)} className="text-sm font-semibold text-[#00877F]">Back to workspace</button>
    </div>
  );
}
