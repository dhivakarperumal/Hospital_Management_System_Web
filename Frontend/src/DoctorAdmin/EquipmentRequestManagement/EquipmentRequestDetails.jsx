import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  PackageCheck,
  Pencil,
  RotateCcw,
  X,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api.js";
import { useAuth } from "../../PrivateRouter/AuthContext.jsx";
import { resolveMediaUrl } from "../../utils/media.js";

const STATUS_LABELS = {
  pending: "Pending review",
  info_requested: "Information requested",
  approved: "Approved",
  partially_approved: "Partially approved",
  ready_to_issue: "Ready to issue",
  partially_issued: "Partially issued",
  issued: "Issued",
  confirmed: "Receipt confirmed",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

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

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value).slice(0, 10) : date.toLocaleString();
}

export default function EquipmentRequestDetails() {
  const { id } = useParams();
  const { role } = useAuth();
  const navigate = useNavigate();
  const basePath = role === "doctor"
    ? "/doctor/equipment-requests"
    : role === "superadmin"
      ? "/superadmin/equipment-requests"
      : "/admin/equipment-requests";
  const isAdmin = role === "admin" || role === "superadmin";
  const [request, setRequest] = useState(null);
  const [approvalQuantities, setApprovalQuantities] = useState({});
  const [linkNames, setLinkNames] = useState({});
  const [issueQuantities, setIssueQuantities] = useState({});
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState({ id: "", message: "" });

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/equipment-requests/${id}`, { signal: controller.signal })
      .then(({ data }) => {
        const nextRequest = data.data;
        if (!nextRequest) throw new Error("Equipment request was not returned.");
        setRequest(nextRequest);
        setRemarks(nextRequest.adminRemarks || "");
        setApprovalQuantities(Object.fromEntries(nextRequest.items.map((item) => [
          item.id,
          item.requestedQuantity,
        ])));
        setLinkNames(Object.fromEntries(nextRequest.items.map((item) => [item.id, item.equipmentName])));
        setIssueQuantities(Object.fromEntries(nextRequest.items.map((item) => [
          item.id,
          Math.max(0, item.approvedQuantity - item.issuedQuantity),
        ])));
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load equipment request details:", requestError);
        setLoadError({
          id,
          message: requestError.response?.data?.message || requestError.message || "Could not load request details.",
        });
      });
    return () => controller.abort();
  }, [id]);

  const saveReview = async (action) => {
    if (action !== "approve" && !remarks.trim()) {
      toast.error("Add an admin remark for this decision.");
      return;
    }
    const prompts = {
      approve: "Approve these quantities? Linked stock will be reserved; unlinked items must be matched before issue.",
      reject: "Reject this equipment request?",
      request_info: "Request additional information from the employee?",
    };
    if (!window.confirm(prompts[action])) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/equipment-requests/${id}/review`, {
        action,
        remarks,
        items: request.items.map((item) => ({
          itemId: item.id,
          approvedQuantity: Number(approvalQuantities[item.id] ?? item.requestedQuantity),
        })),
      });
      setRequest(data.data);
      setRemarks(data.data.adminRemarks || "");
      toast.success(data.message || "Review saved.");
    } catch (requestError) {
      console.error("Could not review equipment request:", requestError);
      toast.error(requestError.response?.data?.message || "Could not save this decision.");
    } finally {
      setBusy(false);
    }
  };

  const linkEquipment = async (item) => {
    const equipmentName = String(linkNames[item.id] || "").trim();
    if (!equipmentName) {
      toast.error("Enter the exact name of an active Equipment Master item.");
      return;
    }
    if (!window.confirm(`Match "${item.equipmentName}" to "${equipmentName}" in Equipment Master?`)) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/equipment-requests/${id}/items/${item.id}/link`, { equipmentName });
      setRequest(data.data);
      setLinkNames(Object.fromEntries(data.data.items.map((requestItem) => [
        requestItem.id,
        requestItem.equipmentName,
      ])));
      toast.success(data.message || "Equipment item matched.");
    } catch (requestError) {
      console.error("Could not match request item to Equipment Master:", requestError);
      toast.error(requestError.response?.data?.message || "Could not match this item.");
    } finally {
      setBusy(false);
    }
  };

  const markReady = async () => {
    if (!window.confirm("Mark this approved request ready for equipment issuance?")) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/equipment-requests/${id}/ready`);
      setRequest(data.data);
      toast.success(data.message || "Request is ready to issue.");
    } catch (requestError) {
      console.error("Could not mark request ready:", requestError);
      toast.error(requestError.response?.data?.message || "Could not prepare this request for issuance.");
    } finally {
      setBusy(false);
    }
  };

  const issueEquipment = async () => {
    const items = request.items
      .map((item) => ({ itemId: item.id, quantity: Number(issueQuantities[item.id] || 0) }))
      .filter((item) => item.quantity > 0);
    if (!items.length) {
      toast.error("Enter at least one quantity to issue.");
      return;
    }
    if (!window.confirm("Record the selected quantities as issued and deduct them from stock?")) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/equipment-requests/${id}/issues`, { items, remarks });
      setRequest(data.data);
      setIssueQuantities(Object.fromEntries(data.data.items.map((item) => [
        item.id,
        Math.max(0, item.approvedQuantity - item.issuedQuantity),
      ])));
      toast.success(data.message || "Equipment issuance recorded.");
    } catch (requestError) {
      console.error("Could not record equipment issuance:", requestError);
      toast.error(requestError.response?.data?.message || "Could not issue equipment.");
    } finally {
      setBusy(false);
    }
  };

  const cancelRequest = async () => {
    if (!window.confirm("Cancel this request? This cannot be undone.")) return;
    setBusy(true);
    try {
      const { data } = await api.patch(`/equipment-requests/${id}/cancel`);
      setRequest(data.data);
      toast.success(data.message || "Request cancelled.");
    } catch (requestError) {
      console.error("Could not cancel equipment request:", requestError);
      toast.error(requestError.response?.data?.message || "Could not cancel this request.");
    } finally {
      setBusy(false);
    }
  };

  const confirmReceipt = async () => {
    if (!window.confirm("Confirm that all issued equipment has been received?")) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/equipment-requests/${id}/confirm`);
      setRequest(data.data);
      toast.success(data.message || "Receipt confirmed.");
    } catch (requestError) {
      console.error("Could not confirm equipment receipt:", requestError);
      toast.error(requestError.response?.data?.message || "Could not confirm receipt.");
    } finally {
      setBusy(false);
    }
  };

  if (request?.id !== id && loadError.id !== id) {
    return <main className="p-6 text-sm font-semibold text-slate-500">Loading request details...</main>;
  }
  if (loadError.id === id || !request) {
    return (
      <main className="space-y-4 p-6">
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800">{loadError.message || "Equipment request was not found."}</p>
        <Link to={basePath} className="inline-flex items-center gap-2 text-sm font-bold text-teal-700"><ArrowLeft size={16} /> Back to requests</Link>
      </main>
    );
  }

  const canEdit = !isAdmin && ["pending", "info_requested"].includes(request.status);
  const canReview = isAdmin && request.status === "pending";
  const canPrepare = isAdmin && ["approved", "partially_approved"].includes(request.status);
  const canIssue = isAdmin && ["ready_to_issue", "partially_issued"].includes(request.status);
  const canConfirm = !isAdmin && request.status === "issued";
  const canLinkItems = isAdmin && ["pending", "info_requested", "approved", "partially_approved"].includes(request.status);
  const hasUnlinkedApprovedItems = request.items.some(
    (item) => !item.isMasterItem && item.approvedQuantity > item.issuedQuantity,
  );

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to={basePath} className="inline-flex items-center gap-2 text-sm font-bold text-teal-700 hover:text-teal-900"><ArrowLeft size={16} /> All equipment requests</Link>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900">Request {request.id.slice(0, 8).toUpperCase()}</h1>
            <span className={`inline-flex rounded-full px-3 py-1 text-xs font-black ${STATUS_STYLES[request.status] || "bg-slate-100 text-slate-700"}`}>{STATUS_LABELS[request.status] || request.status}</span>
          </div>
          <p className="mt-1 text-sm text-slate-500">{request.hospitalName} · Submitted {formatDate(request.createdAt)}</p>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={cancelRequest} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-rose-200 px-4 text-sm font-bold text-rose-700 disabled:opacity-50"><X size={16} /> Cancel request</button>
            <button type="button" onClick={() => navigate(`${basePath}/${id}/edit`)} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white"><Pencil size={16} /> Edit request</button>
          </div>
        )}
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-black uppercase tracking-wide text-slate-500">Requested by</p>
          <p className="mt-2 text-lg font-black text-slate-900">{request.employeeName}</p>
          <p className="mt-1 text-sm text-slate-500">{request.employeeCode} · {request.department}</p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-black uppercase tracking-wide text-slate-500">Need and priority</p>
          <p className="mt-2 font-black capitalize text-slate-900">{request.priority} priority · {request.reason}</p>
          <p className="mt-1 text-sm text-slate-500">Required by {formatDate(request.requiredDate)}</p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-black uppercase tracking-wide text-slate-500">Admin remarks</p>
          <p className="mt-2 whitespace-pre-wrap text-sm font-medium text-slate-700">{request.adminRemarks || "No review remarks yet."}</p>
        </article>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-black text-slate-900">Request description</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{request.description}</p>
        {request.supportingDocuments?.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {request.supportingDocuments.map((document) => (
              <a key={document} href={resolveMediaUrl(document)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-teal-700 hover:bg-teal-50">
                <FileText size={15} /> {document.split("/").pop()}
              </a>
            ))}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-black text-slate-900">Requested equipment</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-black">Equipment</th>
                <th className="px-4 py-3 font-black">Category</th>
                <th className="px-4 py-3 font-black">Available stock</th>
                <th className="px-4 py-3 font-black">Requested</th>
                <th className="px-4 py-3 font-black">Approved</th>
                <th className="px-4 py-3 font-black">Issued</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {request.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-4">
                      <p className="font-black text-slate-900">{item.equipmentName}</p>
                      <p className="mt-1 text-xs text-slate-500">{item.equipmentCode || (item.isMasterItem ? "Equipment Master item" : "Unlinked request item")}</p>
                      {canLinkItems && !item.isMasterItem && (
                        <div className="mt-2 flex min-w-[260px] gap-2">
                          <input value={linkNames[item.id] ?? item.equipmentName} onChange={(event) => setLinkNames((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Exact Equipment Master name" aria-label={`Match ${item.equipmentName} to master equipment`} className="min-h-9 min-w-0 flex-1 rounded-lg border border-slate-300 px-2 text-xs" />
                          <button type="button" disabled={busy} onClick={() => linkEquipment(item)} className="min-h-9 rounded-lg bg-teal-700 px-3 text-xs font-black text-white disabled:opacity-50">Match</button>
                        </div>
                      )}
                    </td>
                  <td className="px-4 py-4 text-slate-700">{item.categoryName}</td>
                  <td className="px-4 py-4 font-semibold text-slate-700">{item.isMasterItem ? `${item.availableStock} / ${item.stockQuantity}` : "Not linked to master"}</td>
                  <td className="px-4 py-4 font-black text-slate-800">{item.requestedQuantity}</td>
                  <td className="px-4 py-4 font-semibold text-slate-700">{item.approvedQuantity}</td>
                  <td className="px-4 py-4 font-semibold text-slate-700">{item.issuedQuantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {(canReview || canPrepare || canIssue || canConfirm) && (
        <section className="space-y-4 rounded-2xl border border-teal-200 bg-teal-50 p-5">
          <div>
            <h2 className="text-lg font-black text-slate-900">{isAdmin ? "Workflow actions" : "Employee confirmation"}</h2>
            <p className="mt-1 text-sm text-slate-600">All decisions and quantities are recorded in the request audit history.</p>
          </div>
          {canReview && (
            <>
              <div className="overflow-x-auto rounded-xl border border-teal-100 bg-white">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Equipment</th><th className="px-4 py-3">Requested</th><th className="px-4 py-3">Available</th><th className="px-4 py-3">Approve qty</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {request.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3 font-bold">{item.equipmentName}</td>
                        <td className="px-4 py-3">{item.requestedQuantity}</td>
                        <td className="px-4 py-3">{item.isMasterItem ? item.availableStock : "No stock reserved until matched"}</td>
                        <td className="px-4 py-3"><input type="number" min="0" max={item.requestedQuantity} value={approvalQuantities[item.id] ?? item.requestedQuantity} onChange={(event) => setApprovalQuantities((current) => ({ ...current, [item.id]: event.target.value }))} className="min-h-9 w-28 rounded-lg border border-slate-300 px-2 font-semibold" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <label className="block text-sm font-bold text-slate-700">Admin remarks
                <textarea rows={3} value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder="Add a review note or explain any partial approval." className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium" />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy || request.items.every((item) => !item.isMasterItem)} onClick={() => saveReview("approve")} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-black text-white disabled:opacity-50"><Check size={16} /> Approve quantities</button>
                <button type="button" disabled={busy} onClick={() => saveReview("request_info")} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-black text-white disabled:opacity-50"><RotateCcw size={16} /> Request information</button>
                <button type="button" disabled={busy} onClick={() => saveReview("reject")} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-rose-700 px-4 text-sm font-black text-white disabled:opacity-50"><X size={16} /> Reject</button>
              </div>
            </>
          )}
          {canPrepare && (
            <>
              {hasUnlinkedApprovedItems && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-800">Match every approved item to an active Equipment Master item before issuing.</p>}
              <button type="button" disabled={busy || hasUnlinkedApprovedItems} onClick={markReady} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-indigo-700 px-4 text-sm font-black text-white disabled:opacity-50"><PackageCheck size={17} /> Mark ready to issue</button>
            </>
          )}
          {canIssue && (
            <>
              <div className="space-y-2">
                {request.items.filter((item) => item.approvedQuantity > item.issuedQuantity).map((item) => (
                  <label key={item.id} className="grid items-center gap-2 rounded-xl border border-teal-100 bg-white p-3 text-sm font-bold sm:grid-cols-[1fr_auto_auto]">
                    <span>{item.equipmentName} · {item.approvedQuantity - item.issuedQuantity} remaining</span>
                    <span className="text-xs text-slate-500">Available now: {item.availableStock}</span>
                    <input type="number" min="0" max={Math.min(item.approvedQuantity - item.issuedQuantity, item.availableStock)} value={issueQuantities[item.id] ?? 0} onChange={(event) => setIssueQuantities((current) => ({ ...current, [item.id]: event.target.value }))} className="min-h-9 w-28 rounded-lg border border-slate-300 px-2" />
                  </label>
                ))}
              </div>
              <label className="block text-sm font-bold text-slate-700">Issuance remarks
                <textarea rows={2} value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder="Optional issue notes." className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium" />
              </label>
              <button type="button" disabled={busy} onClick={issueEquipment} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-black text-white disabled:opacity-50"><PackageCheck size={17} /> Record issuance</button>
            </>
          )}
          {canConfirm && (
            <button type="button" disabled={busy} onClick={confirmReceipt} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-black text-white disabled:opacity-50"><CheckCircle2 size={17} /> Confirm equipment received</button>
          )}
        </section>
      )}

      {request.issues.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-black text-slate-900">Issuance records</h2>
          <div className="mt-3 divide-y divide-slate-100">
            {request.issues.map((issue) => (
              <div key={issue.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div><p className="font-bold text-slate-800">{issue.equipmentName} · {issue.quantity} unit(s)</p><p className="mt-1 text-xs text-slate-500">Issued by {issue.issuedByName} · {formatDate(issue.issuedAt)}</p></div>
                <p className="text-xs font-semibold text-slate-600">{issue.confirmedAt ? `Received confirmed by ${issue.confirmedByName} · ${formatDate(issue.confirmedAt)}` : "Awaiting employee confirmation"}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="inline-flex items-center gap-2 text-lg font-black text-slate-900"><Clock3 size={18} className="text-teal-700" /> Audit history</h2>
        <ol className="mt-4 space-y-4">
          {request.history.map((entry) => (
            <li key={entry.id} className="relative border-l-2 border-teal-200 pl-5">
              <span className="absolute -left-[7px] top-1 h-3 w-3 rounded-full bg-teal-600 ring-4 ring-white" />
              <p className="font-bold capitalize text-slate-900">{entry.action.replaceAll("_", " ")} · {entry.actorName}</p>
              <p className="mt-1 text-xs text-slate-500">{entry.oldStatus ? `${STATUS_LABELS[entry.oldStatus] || entry.oldStatus} → ` : ""}{STATUS_LABELS[entry.newStatus] || entry.newStatus} · {formatDate(entry.createdAt)}</p>
              {entry.remarks && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{entry.remarks}</p>}
            </li>
          ))}
          {request.history.length === 0 && <p className="text-sm text-slate-500">No audit entries available.</p>}
        </ol>
      </section>
    </main>
  );
}
