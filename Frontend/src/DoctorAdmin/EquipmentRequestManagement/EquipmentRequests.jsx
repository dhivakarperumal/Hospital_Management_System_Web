import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api.js";
import { useAuth } from "../../PrivateRouter/AuthContext.jsx";

const STATUSES = [
  ["pending", "Pending review"],
  ["info_requested", "Information requested"],
  ["approved", "Approved"],
  ["partially_approved", "Partially approved"],
  ["ready_to_issue", "Ready to issue"],
  ["partially_issued", "Partially issued"],
  ["issued", "Issued"],
  ["confirmed", "Confirmed"],
  ["rejected", "Rejected"],
  ["cancelled", "Cancelled"],
];

const STATUS_STYLES = {
  pending: "bg-amber-100 text-amber-800",
  info_requested: "bg-violet-100 text-violet-800",
  approved: "bg-sky-100 text-sky-800",
  partially_approved: "bg-sky-100 text-sky-800",
  ready_to_issue: "bg-indigo-100 text-indigo-800",
  partially_issued: "bg-indigo-100 text-indigo-800",
  issued: "bg-emerald-100 text-emerald-800",
  confirmed: "bg-teal-100 text-teal-800",
  rejected: "bg-rose-100 text-rose-800",
  cancelled: "bg-slate-100 text-slate-700",
};

const STATUS_LABELS = Object.fromEntries(STATUSES);
const EMPTY_FILTERS = {
  search: "",
  hospitalId: "",
  department: "",
  status: "",
  priority: "",
  dateFrom: "",
  dateTo: "",
  page: 1,
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value).slice(0, 10) : date.toLocaleDateString();
}

export default function EquipmentRequests() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const basePath = role === "doctor"
    ? "/doctor/equipment-requests"
    : role === "superadmin"
      ? "/superadmin/equipment-requests"
      : "/admin/equipment-requests";
  const isAdmin = role === "admin" || role === "superadmin";
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [requests, setRequests] = useState([]);
  const [summary, setSummary] = useState({ total: 0, pending: 0, inProgress: 0, issued: 0, rejected: 0 });
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [hospitals, setHospitals] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);
  const [actingRequestId, setActingRequestId] = useState("");

  useEffect(() => {
    if (!isAdmin) return undefined;
    const controller = new AbortController();
    api.get("/equipment/hospitals", { signal: controller.signal })
      .then(({ data }) => setHospitals(data.data || []))
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          console.error("Could not load authorized hospitals:", requestError);
          setError(requestError.response?.data?.message || "Could not load authorized hospitals.");
        }
      });
    return () => controller.abort();
  }, [isAdmin]);

  const selectedHospitalId = role === "superadmin"
    ? filters.hospitalId
    : role === "admin"
      ? hospitals[0]?.id || ""
      : "";

  useEffect(() => {
    const controller = new AbortController();
    api.get("/equipment-requests/departments", {
      params: selectedHospitalId ? { hospitalId: selectedHospitalId } : {},
      signal: controller.signal,
    })
      .then(({ data }) => setDepartments(data.data || []))
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          console.error("Could not load request departments:", requestError);
          toast.error(requestError.response?.data?.message || "Could not load departments.");
        }
      });
    return () => controller.abort();
  }, [selectedHospitalId]);

  useEffect(() => {
    const controller = new AbortController();
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, value]) => value !== ""),
    );
    if (isAdmin && selectedHospitalId) params.hospitalId = selectedHospitalId;
    api.get("/equipment-requests", { params, signal: controller.signal })
      .then(({ data }) => {
        setError("");
        setRequests(data.requests || []);
        setSummary(data.summary || { total: 0, pending: 0, inProgress: 0, issued: 0, rejected: 0 });
        setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load equipment requests:", requestError);
        setError(requestError.response?.data?.message || "Could not load equipment requests.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filters, isAdmin, selectedHospitalId, refreshCount]);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/equipment-requests/notifications", { params: { limit: 6 }, signal: controller.signal })
      .then(({ data }) => setNotifications(data.data || []))
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          console.error("Could not load equipment request notifications:", requestError);
          toast.error(requestError.response?.data?.message || "Could not load request notifications.");
        }
      });
    return () => controller.abort();
  }, []);

  const departmentOptions = useMemo(() => {
    const values = [...departments];
    requests.forEach((request) => {
      if (request.department && !values.includes(request.department)) values.push(request.department);
    });
    return values;
  }, [departments, requests]);

  const setFilter = (name, value) => {
    if (name === "hospitalId") setDepartments([]);
    setLoading(true);
    setFilters((current) => ({ ...current, [name]: value, page: 1 }));
  };

  const clearFilters = () => {
    setLoading(true);
    setFilters(EMPTY_FILTERS);
  };

  const changePage = (page) => {
    setLoading(true);
    setFilters((current) => ({ ...current, page }));
  };

  const openNotification = async (notification) => {
    if (!notification.readAt) {
      try {
        await api.patch(`/equipment-requests/notifications/${notification.id}/read`);
        setNotifications((current) => current.map((item) => (
          item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item
        )));
      } catch (requestError) {
        console.error("Could not mark notification as read:", requestError);
        toast.error(requestError.response?.data?.message || "Could not update notification.");
        return;
      }
    }
    navigate(`${basePath}/${notification.requestId}`);
  };

  const reviewRequest = async (request, action) => {
    let remarks = "";
    if (action === "approve") {
      if (!window.confirm("Approve all requested quantities? Linked stock will be reserved; unlinked items must be matched before issue.")) return;
    } else {
      const rejectionReason = window.prompt("Enter a reason for rejecting this request:");
      if (rejectionReason === null) return;
      remarks = rejectionReason.trim();
      if (!remarks.trim()) {
        toast.error("A rejection reason is required.");
        return;
      }
      if (!window.confirm("Reject this equipment request?")) return;
    }

    setActingRequestId(request.id);
    try {
      const { data } = await api.post(`/equipment-requests/${request.id}/review`, {
        action,
        remarks,
      });
      toast.success(data.message || `Request ${action === "approve" ? "approved" : "rejected"}.`);
      setLoading(true);
      setRefreshCount((current) => current + 1);
    } catch (requestError) {
      console.error(`Could not ${action} equipment request:`, requestError);
      toast.error(requestError.response?.data?.message || `Could not ${action} this request.`);
    } finally {
      setActingRequestId("");
    }
  };

  const summaryCards = [
    { title: "Total requests", value: summary.total, tint: "border-slate-200 bg-white" },
    { title: "Awaiting review", value: summary.pending, tint: "border-amber-200 bg-amber-50" },
    { title: "In progress", value: summary.inProgress, tint: "border-indigo-200 bg-indigo-50" },
    { title: "Issued", value: summary.issued, tint: "border-emerald-200 bg-emerald-50" },
    { title: "Rejected", value: summary.rejected, tint: "border-rose-200 bg-rose-50" },
  ];

  return (
    <main className="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-teal-700">Equipment Management</p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">Equipment Requests</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin ? "Review and fulfill requests for your authorized hospitals." : "Submit requests and track their approval and issue status."}
          </p>
        </div>
        {!isAdmin && (
          <Link to={`${basePath}/new`} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-black text-white shadow-sm hover:bg-teal-800">
            <Plus size={17} /> Request equipment
          </Link>
        )}
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {summaryCards.map((card) => (
          <div key={card.title} className={`rounded-2xl border p-4 shadow-sm ${card.tint}`}>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{card.title}</p>
            <p className="mt-2 text-2xl font-black text-slate-900">{card.value}</p>
          </div>
        ))}
      </section>

      {notifications.length > 0 && (
        <section className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-black text-sky-900">
            <Bell size={17} /> Recent request notifications
          </div>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {notifications.slice(0, 6).map((notification) => (
              <button
                type="button"
                key={notification.id}
                onClick={() => openNotification(notification)}
                className={`rounded-xl border p-3 text-left text-sm hover:bg-white ${notification.readAt ? "border-sky-100 bg-white/70 text-slate-600" : "border-sky-300 bg-white font-semibold text-slate-900"}`}
              >
                <span className="block">{notification.message}</span>
                <span className="mt-1 block text-xs text-slate-500">{formatDate(notification.createdAt)} · {STATUS_LABELS[notification.status] || notification.status}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 text-sm font-black text-slate-800">
          <SlidersHorizontal size={17} className="text-teal-700" /> Search and filters
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <label className="relative text-xs font-bold text-slate-600 xl:col-span-2">
            Search request or equipment
            <Search size={16} className="absolute left-3 top-9 text-slate-400" />
            <input value={filters.search} onChange={(event) => setFilter("search", event.target.value)} placeholder="Request, employee, equipment..." className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-300 pl-9 pr-3 text-sm font-medium" />
          </label>
          {role === "superadmin" && (
            <label className="text-xs font-bold text-slate-600">
              Hospital
              <select value={filters.hospitalId} onChange={(event) => setFilter("hospitalId", event.target.value)} className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium">
                <option value="">All authorized hospitals</option>
                {hospitals.map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}
              </select>
            </label>
          )}
          <label className="text-xs font-bold text-slate-600">
            Department
            <select value={filters.department} onChange={(event) => setFilter("department", event.target.value)} className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium">
              <option value="">All departments</option>
              {departmentOptions.map((department) => <option key={department} value={department}>{department}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-slate-600">
            Status
            <select value={filters.status} onChange={(event) => setFilter("status", event.target.value)} className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium">
              <option value="">All statuses</option>
              {STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-slate-600">
            Priority
            <select value={filters.priority} onChange={(event) => setFilter("priority", event.target.value)} className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium">
              <option value="">All priorities</option>
              {["low", "normal", "high", "urgent"].map((priority) => <option key={priority} value={priority}>{priority[0].toUpperCase() + priority.slice(1)}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-slate-600">
            From date
            <input type="date" value={filters.dateFrom} onChange={(event) => setFilter("dateFrom", event.target.value)} className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-300 px-2 text-sm font-medium" />
          </label>
          <label className="text-xs font-bold text-slate-600">
            To date
            <input type="date" value={filters.dateTo} onChange={(event) => setFilter("dateTo", event.target.value)} className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-300 px-2 text-sm font-medium" />
          </label>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <p className="text-sm font-semibold text-slate-500">{pagination.total} request(s)</p>
          <button type="button" onClick={clearFilters} className="text-sm font-bold text-teal-700 hover:text-teal-900">Clear filters</button>
        </div>
      </section>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800">{error}</p>}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="inline-flex items-center gap-2 text-lg font-black text-slate-900"><ClipboardList size={19} className="text-teal-700" /> Request history</h2>
        </div>
        {loading ? (
          <p className="p-8 text-center text-sm font-semibold text-slate-500">Loading requests...</p>
        ) : requests.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-bold text-slate-800">No equipment requests found.</p>
            <p className="mt-1 text-sm text-slate-500">Try changing the filters or submit a new request.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  {isAdmin && <th className="px-4 py-3 font-black">Hospital</th>}
                  <th className="px-4 py-3 font-black">Request</th>
                  <th className="px-4 py-3 font-black">Department / Employee</th>
                  <th className="px-4 py-3 font-black">Priority</th>
                  <th className="px-4 py-3 font-black">Required</th>
                  <th className="px-4 py-3 font-black">Items</th>
                  <th className="px-4 py-3 font-black">Status</th>
                  {isAdmin && <th className="px-4 py-3 font-black">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((request) => (
                  <tr key={request.id} className="hover:bg-slate-50">
                    {isAdmin && <td className="px-4 py-4 font-semibold text-slate-700">{request.hospitalName}</td>}
                    <td className="px-4 py-4">
                      <Link to={`${basePath}/${request.id}`} className="font-black text-teal-800 hover:underline">{request.id.slice(0, 8).toUpperCase()}</Link>
                      <p className="mt-1 text-xs text-slate-500">{request.reason} · {formatDate(request.createdAt)}</p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-bold text-slate-800">{request.department}</p>
                      {isAdmin && <p className="mt-1 text-xs text-slate-500">{request.employeeName} · {request.employeeCode}</p>}
                    </td>
                    <td className="px-4 py-4"><span className="font-bold capitalize text-slate-700">{request.priority}</span></td>
                    <td className="px-4 py-4 text-slate-700">{formatDate(request.requiredDate)}</td>
                    <td className="px-4 py-4 font-semibold text-slate-700">{request.itemCount} item(s) · {request.totalQuantity} unit(s)</td>
                    <td className="px-4 py-4"><span className={`inline-flex rounded-full px-3 py-1 text-xs font-black ${STATUS_STYLES[request.status] || "bg-slate-100 text-slate-700"}`}>{STATUS_LABELS[request.status] || request.status}</span></td>
                    {isAdmin && (
                      <td className="px-4 py-4">
                        {request.status === "pending" ? (
                          <div className="flex flex-wrap gap-2">
                            <button type="button" disabled={Boolean(actingRequestId)} onClick={() => reviewRequest(request, "approve")} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-50">
                              <Check size={14} /> {actingRequestId === request.id ? "Saving..." : "Approve"}
                            </button>
                            <button type="button" disabled={Boolean(actingRequestId)} onClick={() => reviewRequest(request, "reject")} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-rose-700 px-3 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-50">
                              <X size={14} /> Reject
                            </button>
                          </div>
                        ) : (
                          <Link to={`${basePath}/${request.id}`} className="text-xs font-bold text-teal-700 hover:underline">View</Link>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <footer className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
          <span className="text-sm text-slate-500">Page {pagination.page} of {pagination.totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={pagination.page <= 1} onClick={() => changePage(pagination.page - 1)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 disabled:opacity-40"><ChevronLeft size={17} /></button>
            <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => changePage(pagination.page + 1)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 disabled:opacity-40"><ChevronRight size={17} /></button>
          </div>
        </footer>
      </section>
    </main>
  );
}
