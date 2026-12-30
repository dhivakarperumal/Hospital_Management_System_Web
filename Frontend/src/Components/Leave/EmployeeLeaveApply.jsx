import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../PrivateRouter/AuthContext";
import api from "../../api";
import { toast } from "react-hot-toast";
import {
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  Plus,
  Search,
  Send,
  X,
  XCircle,
} from "lucide-react";

const formatDate = (value) => value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN") : "—";

export default function EmployeeLeaveApply({ basePath, variant = "default" }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [settings, setSettings] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [requestSearch, setRequestSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [leaveTypeFilter, setLeaveTypeFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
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

  const filteredPharmacistLeaves = useMemo(() => {
    const query = requestSearch.trim().toLowerCase();
    return leaves.filter((leave) => {
      const matchesSearch =
        !query ||
        [
          leave.leave_type,
          leave.reason,
          leave.admin_reason,
          leave.status,
        ].some((value) => String(value || "").toLowerCase().includes(query));
      const matchesStatus =
        statusFilter === "All" || leave.status === statusFilter;
      const matchesType =
        leaveTypeFilter === "All" || leave.leave_type === leaveTypeFilter;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [leaves, requestSearch, statusFilter, leaveTypeFilter]);

  const pharmacistPageCount = Math.max(
    1,
    Math.ceil(filteredPharmacistLeaves.length / pageSize),
  );
  const pharmacistPageLeaves = filteredPharmacistLeaves.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const pharmacistLeaveTypes = [
    "All",
    ...new Set(leaves.map((leave) => leave.leave_type).filter(Boolean)),
  ];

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

  if (variant === "pharmacist") {
    const approvedCount = leaves.filter((leave) => leave.status === "Approved").length;
    const rejectedCount = leaves.filter((leave) => leave.status === "Rejected").length;
    const pendingCount = leaves.filter((leave) => leave.status === "Pending").length;
    const firstRecord = filteredPharmacistLeaves.length
      ? (currentPage - 1) * pageSize + 1
      : 0;
    const lastRecord = Math.min(
      currentPage * pageSize,
      filteredPharmacistLeaves.length,
    );

    return (
      <div className="animate-in fade-in space-y-5 pb-10">
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Total Requests", value: leaves.length, icon: Briefcase, tone: "teal" },
            { label: "Pending", value: pendingCount, icon: Clock3, tone: "blue" },
            { label: "Approved", value: approvedCount, icon: CheckCircle2, tone: "cyan" },
            { label: "Rejected", value: rejectedCount, icon: XCircle, tone: "navyTeal" },
          ].map((card) => {
            const Icon = card.icon;
            const toneClass =
              card.tone === "teal"
                ? "from-[#e4f7f4] to-[#ccefeb] text-[#007a73]"
                : card.tone === "blue"
                  ? "from-[#e7efff] to-[#d7e5ff] text-[#1d4ed8]"
                  : card.tone === "cyan"
                    ? "from-[#e4f8fb] to-[#cceff4] text-[#087f92]"
                    : "from-[#e5eef8] to-[#cbdced] text-[#082B59]";
            return (
              <article key={card.label} className="relative overflow-hidden rounded-[20px] border border-white/90 bg-white/95 p-5 ring-1 ring-[#00877F]/15 shadow-[0_14px_32px_-20px_rgba(8,43,89,0.18)]">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">{card.label}</p>
                    <p className="mt-2 text-3xl font-black text-[#082B59]">{card.value}</p>
                  </div>
                  <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${toneClass}`}>
                    <Icon size={22} strokeWidth={2} />
                  </span>
                </div>
              </article>
            );
          })}
        </section>

        <section
          className="relative z-20 rounded-[20px] border border-white/90 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-5"
          style={{
            background: "linear-gradient(135deg, rgba(232,241,252,0.48) 0%, rgba(255,255,255,0.97) 50%, rgba(215,245,240,0.58) 100%)",
            boxShadow: "0 14px 32px -20px rgba(8,43,89,.18), 0 6px 18px -10px rgba(0,135,127,.18)",
          }}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex h-10 w-full min-w-0 items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/95 px-4 shadow-sm focus-within:border-[#00877F] sm:max-w-sm">
              <Search className="h-4 w-4 shrink-0 text-[#00877F]" />
              <input
                value={requestSearch}
                onChange={(event) => {
                  setRequestSearch(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search leave type, reason, status..."
                className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
              />
              {requestSearch && (
                <button onClick={() => setRequestSearch("")} className="cursor-pointer text-slate-400 hover:text-[#082B59]" type="button">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
            <button
              onClick={() => setFormOpen(true)}
              disabled={pending || !settings.length}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,.6)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" strokeWidth={2.25} />
              Apply Leave
            </button>
          </div>
          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="flex flex-1 flex-wrap gap-3">
              <label className="flex min-w-[150px] flex-1 flex-col gap-1 text-[10px] font-black uppercase tracking-[0.1em] text-slate-400">
                Status
                <select
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-[#00877F]"
                >
                  <option value="All">All Status</option>
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </label>
              <label className="flex min-w-[170px] flex-1 flex-col gap-1 text-[10px] font-black uppercase tracking-[0.1em] text-slate-400">
                Leave Type
                <select
                  value={leaveTypeFilter}
                  onChange={(event) => {
                    setLeaveTypeFilter(event.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-[#00877F]"
                >
                  {pharmacistLeaveTypes.map((type) => (
                    <option key={type} value={type}>{type === "All" ? "All Leave Types" : type}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </section>

        <section className="relative z-10 overflow-hidden rounded-[20px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 shadow-[0_14px_32px_-20px_rgba(8,43,89,.18)]">
          <div className="flex items-center gap-3 px-4 py-4 sm:px-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73]">
              <CalendarDays className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[15px] font-bold text-[#082B59]">My Leave Requests</h2>
              <p className="text-xs text-slate-500">{filteredPharmacistLeaves.length} records</p>
            </div>
          </div>
          <div className="px-4 pb-4 sm:px-5">
            <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] border-separate border-spacing-0 text-left">
                  <thead className="bg-[#082B59]">
                    <tr>
                      {["Leave Type", "Dates", "Days", "Reason", "Status", "Admin Reason"].map((label) => (
                        <th key={label} className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.07em] text-white">{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pharmacistPageLeaves.map((leave) => (
                      <tr key={leave.id} className="transition hover:bg-[#f2f6fb]">
                        <td className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-[#082B59]">{leave.leave_type}</td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 text-xs text-slate-600">{formatDate(leave.from_date)}{leave.from_date !== leave.to_date ? ` – ${formatDate(leave.to_date)}` : ""}</td>
                        <td className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-[#082B59]">{leave.no_of_days}</td>
                        <td className="max-w-[260px] border-b border-slate-100 px-4 py-3 text-xs text-slate-600">{leave.reason || "—"}</td>
                        <td className="border-b border-slate-100 px-4 py-3">
                          <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold ${leave.status === "Approved" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : leave.status === "Rejected" ? "border-rose-200 bg-rose-50 text-rose-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>{leave.status}</span>
                        </td>
                        <td className="max-w-[220px] border-b border-slate-100 px-4 py-3 text-xs text-slate-500">{leave.admin_reason || "—"}</td>
                      </tr>
                    ))}
                    {!pharmacistPageLeaves.length && (
                      <tr>
                        <td colSpan={6} className="px-5 py-14 text-center text-sm text-slate-500">No leave requests match these filters.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <span className="text-xs font-medium text-slate-500">Showing {firstRecord}–{lastRecord} of {filteredPharmacistLeaves.length} records</span>
            <div className="flex items-center gap-2">
              <button disabled={currentPage === 1} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 disabled:cursor-not-allowed disabled:opacity-40">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#00877F] to-[#00A99D] px-2.5 text-xs font-bold text-white">{currentPage}</span>
              <span className="text-xs text-slate-500">of {pharmacistPageCount}</span>
              <button disabled={currentPage >= pharmacistPageCount} onClick={() => setCurrentPage((page) => Math.min(pharmacistPageCount, page + 1))} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 disabled:cursor-not-allowed disabled:opacity-40">
                <ChevronRight className="h-4 w-4" />
              </button>
              <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setCurrentPage(1); }} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-600">
                {[10, 20, 50].map((size) => <option key={size} value={size}>{size} / page</option>)}
              </select>
            </div>
          </div>
        </section>

        <button onClick={() => navigate(basePath)} className="cursor-pointer text-sm font-semibold text-[#00877F]">Back to workspace</button>

        {formOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && setFormOpen(false)}>
            <div className="max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between px-5 py-5 text-white sm:px-6" style={{ background: "linear-gradient(135deg,#082B59 0%,#123B70 55%,#00877F 100%)" }}>
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20" style={{ background: "linear-gradient(135deg,#5FE3D4,#00877F)" }}>
                    <FileText size={22} />
                  </span>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.16em] text-teal-100">Pharmacist Leave</p>
                    <h2 className="mt-1 text-xl font-black">Apply for Leave</h2>
                  </div>
                </div>
                <button onClick={() => setFormOpen(false)} className="rounded-xl border border-white/25 bg-white/10 p-2 text-white hover:bg-white/20"><X size={18} /></button>
              </div>
              <form onSubmit={submit} className="max-h-[calc(92vh-170px)] overflow-y-auto p-5 sm:p-6">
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
                <div className="mt-5 flex justify-end gap-3">
                  <button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600">Close</button>
                  <button disabled={submitting || pending || !settings.length} className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50" style={{ background: "linear-gradient(135deg,#00877F,#5FE3D4)" }}><Send size={16} /> {submitting ? "Submitting..." : "Submit Request"}</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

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
