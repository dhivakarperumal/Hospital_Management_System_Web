import { useEffect, useState } from "react";
import { ArrowLeft, Eye, FlaskConical } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";

const dateLabel = (value) => value ? new Date(value).toLocaleString("en-IN") : "—";
const valueLabel = (value) => value === null || value === undefined || value === "" ? "—" : String(value);
const patientName = (patient) => [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim() || "Unnamed patient";

function parseJson(value, fallback) {
  if (Array.isArray(value) || typeof value === "object") return value;
  try { return JSON.parse(value); } catch { return fallback; }
}

function Detail({ label, value }) {
  return <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"><dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-words text-xs font-semibold text-[#082B59]">{valueLabel(value)}</dd></div>;
}

function AssignmentCard({ item, onReport }) {
  const resultValues = parseJson(item.resultValues, []);
  const resultText = Array.isArray(resultValues)
    ? resultValues.map((row) => `${row.parameter || row.name || "Value"}: ${row.value ?? row.result ?? "—"}`).join(" · ")
    : valueLabel(resultValues);
  return (
    <article className="superadmin-dashboard-section rounded-2xl border p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="superadmin-heading text-sm font-black">{item.testName || "Lab test"}</p><p className="superadmin-text-muted mt-1 text-[11px]">{item.sampleType || "—"} · {item.department || "—"} · {item.status || "—"}</p></div>
        {item.reportId && <button className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold" onClick={() => onReport(item.reportId)} type="button"><Eye size={14} /> View report</button>}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Doctor" value={`${item.doctorName || "—"}${item.doctorId ? ` (${item.doctorId})` : ""}`} />
        <Detail label="Assigned at" value={dateLabel(item.assignedAt)} /><Detail label="Required date" value={item.dueDate} /><Detail label="Priority" value={item.priority} />
        <Detail label="Assignment instructions" value={item.instructions} /><Detail label="Additional notes" value={item.additionalNotes} /><Detail label="Test fee" value={item.testFee !== null && item.testFee !== undefined ? `₹${item.testFee}` : "—"} />
        <Detail label="Current status" value={item.status} /><Detail label="Lab technician" value={item.labTechnicianName} /><Detail label="Container ID" value={item.containerId} />
        <Detail label="Container type" value={item.containerType} /><Detail label="Sample volume" value={item.sampleVolumeMl !== null && item.sampleVolumeMl !== undefined ? `${item.sampleVolumeMl} ml` : "—"} />
        <Detail label="Fasting status" value={item.fastingStatus} /><Detail label="Storage location" value={item.storageLocation} /><Detail label="Collection site" value={item.collectionSite} />
        <Detail label="Collected at" value={dateLabel(item.collectedAt)} /><Detail label="Result date" value={dateLabel(item.resultDate)} /><Detail label="Critical value" value={item.isCriticalValue ? "Yes" : "No"} />
        <Detail label="Result summary" value={item.sampleResultSummary || item.reportSummary} /><Detail label="Result values" value={resultText} /><Detail label="Report uploaded" value={dateLabel(item.reportUploadedAt)} />
        <Detail label="Doctor review" value={item.doctorReviewStatus} /><Detail label="Doctor comments" value={item.doctorComments} /><Detail label="Payment status" value={item.paymentStatus} />
        <Detail label="Report amount" value={item.reportAmount !== null && item.reportAmount !== undefined ? `₹${item.reportAmount}` : "—"} /><Detail label="Amount paid" value={item.amountPaid !== null && item.amountPaid !== undefined ? `₹${item.amountPaid}` : "—"} />
        <Detail label="Payment method" value={item.paymentMethod} /><Detail label="Payment reference" value={item.paymentReference} /><Detail label="Payment date" value={dateLabel(item.paymentDate)} />
        <Detail label="Handover status" value={item.handoverStatus} /><Detail label="Handed over at" value={dateLabel(item.handedOverAt)} /><Detail label="Handover mode" value={item.handoverMode} />
        <Detail label="Received by" value={item.receivedByName} /><Detail label="Receiver relation" value={item.receivedByRelation} /><Detail label="Receiver mobile" value={item.receivedByMobile} />
      </div>
    </article>
  );
}

export default function AdminLabPatientDetails() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [patient, setPatient] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const patientResponse = await api.get(`/admin/patients/${patientId}`, { signal: controller.signal });
        const selectedPatient = patientResponse.data?.patient;
        if (!selectedPatient) throw new Error("Patient not found.");
        setPatient(selectedPatient);
        const first = await api.get("/lab-tests/admin/assigned", { params: { page: 1, pageSize: 100, q: selectedPatient.patientId || "" }, signal: controller.signal });
        const totalPages = Number(first.data?.pagination?.totalPages || 1);
        const responses = await Promise.all(Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) =>
          api.get("/lab-tests/admin/assigned", { params: { page: index + 2, pageSize: 100, q: selectedPatient.patientId || "" }, signal: controller.signal })));
        const rows = [...(first.data?.assignments || []), ...responses.flatMap(({ data }) => data?.assignments || [])];
        setAssignments(rows.filter((item) => String(item.patientId || "") === String(selectedPatient.patientId || "")));
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError.response?.data?.message || requestError.message || "Could not load this patient's lab history.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [patientId]);

  const openReport = async (reportId) => {
    try {
      const { data } = await api.get(`/lab-tests/${reportId}/report`, { responseType: "blob" });
      const url = URL.createObjectURL(data);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setError("Could not open the lab report.");
    }
  };

  return (
    <main className="space-y-5 pb-8">
      <button className="superadmin-action-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold" onClick={() => navigate("/admin/lab-reports")} type="button"><ArrowLeft size={15} /> Back to Lab Reports</button>
      <section className="superadmin-profile-hero relative overflow-hidden rounded-3xl border p-5 shadow-xl sm:p-6">
        <div className="relative flex items-start gap-4"><span className="superadmin-profile-code-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"><FlaskConical size={23} /></span><div><p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">Complete lab history</p><h1 className="superadmin-profile-hero-name mt-1 text-xl font-black sm:text-2xl">{patient ? patientName(patient) : "Patient lab details"}</h1><p className="superadmin-profile-hero-email mt-1 text-xs">{patient?.patientId || "—"} · {patient?.mobileNumber || "No mobile"}</p></div></div>
      </section>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {loading ? <p className="py-10 text-center text-sm text-slate-500">Loading complete lab history...</p> : assignments.length ? <div className="space-y-4">{assignments.map((item) => <AssignmentCard item={item} key={item.id} onReport={openReport} />)}</div> : <p className="superadmin-dashboard-section rounded-2xl border py-10 text-center text-sm text-slate-500">No lab assignments found for this patient.</p>}
    </main>
  );
}
