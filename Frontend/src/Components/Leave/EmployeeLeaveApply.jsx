import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../PrivateRouter/AuthContext";
import api from "../../api";
import { toast } from "react-hot-toast";
import {
  Briefcase,
  ArrowDownRight,
  CalendarDays,
  CheckCircle2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  FileText,
  Plus,
  Search,
  Send,
  TrendingUp,
  X,
  XCircle,
} from "lucide-react";

const formatDate = (value) => value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN") : "—";

function LeaveMetric({ label, value, trend, icon: Icon, tone, direction = "up" }) {
  const tones = {
    teal: {
      cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(204,244,237,0.52) 100%)",
      cardShadow: "0 14px 32px -18px rgba(0,135,127,.28),0 4px 14px -6px rgba(8,43,89,.08)",
      ring: "ring-[#00A99D]/20",
      iconWrap: "bg-gradient-to-br from-[#e2faf5] to-[#b8ece3] text-[#00877F]",
      footer: "text-[#00877F]",
      waveOuter: "rgba(153,230,219,.42)",
      waveInner: "rgba(193,240,232,.58)",
    },
    blue: {
      cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(212,231,255,.56) 100%)",
      cardShadow: "0 14px 32px -18px rgba(8,43,89,.26),0 4px 14px -6px rgba(8,43,89,.08)",
      ring: "ring-[#082B59]/15",
      iconWrap: "bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59]",
      footer: "text-[#082B59]",
      waveOuter: "rgba(166,203,255,.42)",
      waveInner: "rgba(202,224,255,.58)",
    },
    cyan: {
      cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(209,240,247,.56) 100%)",
      cardShadow: "0 14px 32px -18px rgba(8,126,189,.24),0 4px 14px -6px rgba(8,43,89,.08)",
      ring: "ring-[#087EBD]/20",
      iconWrap: "bg-gradient-to-br from-[#e3f5fc] to-[#bce4f5] text-[#087EBD]",
      footer: "text-[#087EBD]",
      waveOuter: "rgba(165,218,240,.44)",
      waveInner: "rgba(200,234,247,.58)",
    },
    navyTeal: {
      cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(214,234,244,.56) 100%)",
      cardShadow: "0 14px 32px -18px rgba(8,43,89,.24),0 4px 14px -6px rgba(0,135,127,.14)",
      ring: "ring-[#082B59]/15",
      iconWrap: "bg-gradient-to-br from-[#e0f2f2] to-[#c5dfef] text-[#082B59]",
      footer: "text-[#00877F]",
      waveOuter: "rgba(154,206,224,.42)",
      waveInner: "rgba(192,227,236,.58)",
    },
  };
  const style = tones[tone] || tones.teal;
  const TrendIcon = direction === "down" ? ArrowDownRight : TrendingUp;
  return (
    <div className={`group relative overflow-hidden rounded-[20px] border border-white/90 ring-1 ${style.ring} backdrop-blur-md transition duration-200 hover:-translate-y-0.5`} style={{ background: style.cardBg, boxShadow: style.cardShadow }}>
      <svg aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 320 156">
        <path d="M198 156 C206 106,252 68,320 62 L320 156 Z" fill={style.waveOuter} />
        <path d="M226 156 C236 112,272 84,320 80 L320 156 Z" fill={style.waveInner} />
        <path d="M192 156 C220 112,266 96,320 100 L320 156 Z" fill="rgba(255,255,255,.22)" />
      </svg>
      <div className="relative px-5 pb-3.5 pt-5">
        <div className="flex items-center gap-4">
          <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] border border-white/90 ${style.iconWrap}`}>
            <Icon className="h-7 w-7" strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-slate-600">{label}</p>
            <p className="mt-1.5 text-3xl font-extrabold leading-none tracking-tight text-[#082B59]">{value}</p>
          </div>
        </div>
        <div className="mt-4 border-t border-slate-200/60 pt-2.5">
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${style.footer}`}>
            <TrendIcon className="h-3.5 w-3.5" strokeWidth={2.25} />
            <span>{trend}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

function PageSizePicker({ value, onChange }) {
  const presets = [10, 20, 30];
  const [isOpen, setIsOpen] = useState(false);
  const [customValue, setCustomValue] = useState("");
  const [customError, setCustomError] = useState("");
  const containerRef = useRef(null);
  useEffect(() => {
    if (!isOpen) return undefined;
    const close = (event) => {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [isOpen]);
  const applyCustom = (event) => {
    event.preventDefault();
    const parsed = Number(customValue.trim());
    if (!Number.isInteger(parsed) || parsed < 1) {
      setCustomError("Enter a whole number ≥ 1");
      return;
    }
    onChange(parsed);
    setCustomValue("");
    setCustomError("");
    setIsOpen(false);
  };
  return (
    <div className="relative ml-2 flex items-center gap-2 font-medium" ref={containerRef}>
      <span>Items per page</span>
      <button type="button" onClick={() => setIsOpen((open) => !open)} className={`inline-flex h-8 min-w-[64px] cursor-pointer items-center justify-between gap-2 rounded-lg border bg-white px-2.5 text-xs font-semibold text-[#082B59] ${isOpen ? "border-[#00877F] ring-4 ring-[#00A99D]/15" : "border-slate-200/90"}`}>
        <span>{value}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-[#00877F] transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && (
        <div className="absolute bottom-full right-0 z-40 mb-2 w-44 rounded-2xl border border-[#00877F]/20 bg-white p-1.5 shadow-xl">
          {presets.map((preset) => (
            <button key={preset} type="button" onClick={() => { onChange(preset); setIsOpen(false); }} className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs ${value === preset ? "bg-[#e5f6f3] font-semibold text-[#007a73]" : "font-medium text-slate-700 hover:bg-[#eef4fb]"}`}>
              <span>{preset}</span>
              {value === preset && <Check className="h-3.5 w-3.5 text-[#00877F]" />}
            </button>
          ))}
          <form className="mt-1 border-t border-slate-100 px-1.5 pb-1 pt-2" onSubmit={applyCustom}>
            <p className="mb-1.5 text-[10px] font-semibold uppercase text-slate-400">Custom</p>
            <div className="flex items-center gap-1.5">
              <input value={customValue} onChange={(event) => setCustomValue(event.target.value)} type="number" min="1" step="1" className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-[#082B59]" />
              <button type="submit" className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#082B59] text-white"><Check className="h-3.5 w-3.5" /></button>
            </div>
            {customError && <p className="mt-1 text-[10px] text-rose-600">{customError}</p>}
          </form>
        </div>
      )}
    </div>
  );
}

export default function EmployeeLeaveApply({ basePath, variant = "default", roleLabel = "Pharmacist" }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [settings, setSettings] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [availableOpen, setAvailableOpen] = useState(false);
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
          <LeaveMetric label="Total Requests" value={leaves.length} trend="all submitted requests" icon={Briefcase} tone="teal" />
          <LeaveMetric label="Pending" value={pendingCount} trend="awaiting review" icon={Clock3} tone="blue" />
          <LeaveMetric label="Approved" value={approvedCount} trend="approved requests" icon={CheckCircle2} tone="cyan" />
          <LeaveMetric label="Rejected" value={rejectedCount} trend="rejected requests" icon={XCircle} tone="navyTeal" direction="down" />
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
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => setAvailableOpen(true)}
                disabled={!settings.length}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#00877F]/30 bg-white px-5 text-xs font-semibold text-[#007a73] shadow-sm transition hover:bg-[#e7f7f4] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Eye className="h-4 w-4" strokeWidth={2.25} />
                View Available Leave
              </button>
              <button
                onClick={() => {
                  if (pending) {
                    toast.error("You cannot apply for leave while another leave request is pending.");
                    return;
                  }
                  setFormOpen(true);
                }}
                disabled={!settings.length}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,.6)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="h-4 w-4" strokeWidth={2.25} />
                Apply Leave
              </button>
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="flex flex-wrap gap-3">
              <label className="flex w-[180px] flex-col gap-1 text-[10px] font-black uppercase tracking-[0.1em] text-slate-400">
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
              <label className="flex w-[220px] flex-col gap-1 text-[10px] font-black uppercase tracking-[0.1em] text-slate-400">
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
              <PageSizePicker
                value={pageSize}
                onChange={(nextSize) => {
                  setPageSize(nextSize);
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>
        </section>

        {formOpen && createPortal(
          <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && setFormOpen(false)}>
            <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex shrink-0 items-center justify-between px-5 py-5 text-white sm:px-6" style={{ background: "linear-gradient(135deg,#082B59 0%,#123B70 55%,#00877F 100%)" }}>
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20" style={{ background: "linear-gradient(135deg,#5FE3D4,#00877F)" }}>
                    <FileText size={22} />
                  </span>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.16em] text-teal-100">{roleLabel} Leave</p>
                    <h2 className="mt-1 text-xl font-black">Apply for Leave</h2>
                  </div>
                </div>
                <button onClick={() => setFormOpen(false)} className="rounded-xl border border-white/25 bg-white/10 p-2 text-white hover:bg-white/20"><X size={18} /></button>
              </div>
              <form onSubmit={submit} className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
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
                {selectedSetting && (
                  <div className="mt-5 rounded-2xl border border-[#00877F]/20 bg-gradient-to-r from-[#eef9f7] to-[#f7fbff] p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[#00877F]">Selected Leave Balance</p>
                        <h3 className="mt-1 text-sm font-black text-[#082B59]">{selectedSetting.leave_type}</h3>
                      </div>
                      <span className="rounded-full bg-white px-3 py-1 text-[10px] font-bold text-slate-500 shadow-sm">Pending + Approved count as taken</span>
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="rounded-xl border border-slate-100 bg-white p-3">
                        <p className="text-[10px] font-bold uppercase text-slate-400">Total Given</p>
                        <p className="mt-1 text-xl font-black text-[#082B59]">{Number(selectedSetting.max_days || 0)} days</p>
                      </div>
                      <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                        <p className="text-[10px] font-bold uppercase text-amber-600">Taken</p>
                        <p className="mt-1 text-xl font-black text-amber-700">{takenByType[selectedSetting.leave_type] || 0} days</p>
                      </div>
                      <div className="rounded-xl border border-teal-100 bg-teal-50 p-3">
                        <p className="text-[10px] font-bold uppercase text-[#00877F]">Available</p>
                        <p className="mt-1 text-xl font-black text-[#00877F]">{remaining} days</p>
                      </div>
                    </div>
                  </div>
                )}
                <div className="mt-4"><label className="text-xs font-bold uppercase text-slate-500">Reason</label><textarea name="reason" rows="4" value={form.reason} onChange={change} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
                <div className="sticky bottom-0 mt-5 flex justify-end gap-3 border-t border-slate-100 bg-white px-0 py-4">
                  <button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600">Close</button>
                  <button disabled={submitting || pending || !settings.length} className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50" style={{ background: "linear-gradient(135deg,#00877F,#5FE3D4)" }}><Send size={16} /> {submitting ? "Submitting..." : "Submit Request"}</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
        {availableOpen && createPortal(
          <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && setAvailableOpen(false)}>
            <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex shrink-0 items-center justify-between px-5 py-5 text-white sm:px-6" style={{ background: "linear-gradient(135deg,#082B59 0%,#123B70 55%,#00877F 100%)" }}>
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20" style={{ background: "linear-gradient(135deg,#5FE3D4,#00877F)" }}>
                    <Eye size={22} />
                  </span>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.16em] text-teal-100">{roleLabel} Leave</p>
                    <h2 className="mt-1 text-xl font-black">Available Leave Details</h2>
                  </div>
                </div>
                <button type="button" onClick={() => setAvailableOpen(false)} className="rounded-xl border border-white/25 bg-white/10 p-2 text-white hover:bg-white/20"><X size={18} /></button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
                <p className="mb-4 text-sm text-slate-500">Admin-assigned leave types and your current balance. Pending and approved requests are counted as taken.</p>
                {!settings.length && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">No leave settings are assigned to you.</div>}
                <div className="space-y-3">
                  {settings.map((setting) => {
                    const total = Number(setting.max_days || 0);
                    const taken = takenByType[setting.leave_type] || 0;
                    const available = Math.max(total - taken, 0);
                    return (
                      <div key={setting.leave_type} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <h3 className="text-sm font-black text-[#082B59]">{setting.leave_type}</h3>
                          <span className="rounded-full bg-[#e7f7f4] px-3 py-1 text-[10px] font-bold text-[#007a73]">Admin Assigned</span>
                        </div>
                        <div className="grid grid-cols-3 gap-3 text-center">
                          <div className="rounded-xl bg-slate-50 p-3">
                            <p className="text-[10px] font-bold uppercase text-slate-400">Total Given</p>
                            <p className="mt-1 text-xl font-black text-[#082B59]">{total}</p>
                            <p className="text-[10px] text-slate-400">days</p>
                          </div>
                          <div className="rounded-xl bg-amber-50 p-3">
                            <p className="text-[10px] font-bold uppercase text-amber-600">Taken</p>
                            <p className="mt-1 text-xl font-black text-amber-700">{taken}</p>
                            <p className="text-[10px] text-amber-500">days</p>
                          </div>
                          <div className="rounded-xl bg-teal-50 p-3">
                            <p className="text-[10px] font-bold uppercase text-[#00877F]">Available</p>
                            <p className="mt-1 text-xl font-black text-[#00877F]">{available}</p>
                            <p className="text-[10px] text-teal-600">days</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-5 flex justify-end">
                  <button type="button" onClick={() => setAvailableOpen(false)} className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-600">Close</button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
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
