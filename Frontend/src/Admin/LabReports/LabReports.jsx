import { useEffect, useMemo, useState } from "react";
import { Eye, FlaskConical, UserRound, X } from "lucide-react";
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
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-sm font-black text-[#082B59]">{item.testName || "Lab test"}</p><p className="mt-1 text-[11px] text-slate-500">{item.sampleType || "—"} · {item.department || "—"} · {item.status || "—"}</p></div>
        {item.reportId && <button className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#00877F] px-3 py-1.5 text-[11px] font-bold text-white" onClick={() => onReport(item.reportId)} type="button"><Eye className="h-3.5 w-3.5" /> View report</button>}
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

export default function AdminLabReports() {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const first = await api.get("/admin/patients", { params: { page: 1, pageSize: 100 }, signal: controller.signal });
        const totalPages = Number(first.data?.pagination?.totalPages || 1);
        const responses = await Promise.all(Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) =>
          api.get("/admin/patients", { params: { page: index + 2, pageSize: 100 }, signal: controller.signal })));
        setPatients([...(first.data?.patients || []), ...responses.flatMap(({ data }) => data?.patients || [])]);
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError.response?.data?.message || "Could not load hospital patients.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, []);

  const openPatient = async (patient) => {
    setSelectedPatient(patient);
    setDetailLoading(true);
    setDetailError("");
    setAssignments([]);
    try {
      const first = await api.get("/lab-tests/admin/assigned", { params: { page: 1, pageSize: 100, q: patient.patientId || "" } });
      const totalPages = Number(first.data?.pagination?.totalPages || 1);
      const responses = await Promise.all(Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) =>
        api.get("/lab-tests/admin/assigned", { params: { page: index + 2, pageSize: 100, q: patient.patientId || "" } })));
      const rows = [...(first.data?.assignments || []), ...responses.flatMap(({ data }) => data?.assignments || [])];
      setAssignments(rows.filter((item) => String(item.patientId || "") === String(patient.patientId || "")));
    } catch (requestError) {
      setDetailError(requestError.response?.data?.message || "Could not load this patient's lab details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const openReport = async (reportId) => {
    try {
      const { data } = await api.get(`/lab-tests/${reportId}/report`, { responseType: "blob" });
      const url = URL.createObjectURL(data);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setDetailError("Could not open the lab report.");
    }
  };

  const sortedPatients = useMemo(() => [...patients].sort((a, b) => patientName(a).localeCompare(patientName(b))), [patients]);
  return (
    <main className="space-y-5 pb-8">
      <header className="rounded-3xl bg-gradient-to-r from-[#082B59] to-[#00877F] p-5 text-white shadow-xl"><div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15"><FlaskConical className="h-5 w-5" /></span><div><p className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/70">Admin · Hospital laboratory</p><h1 className="mt-1 text-xl font-black">Lab Reports</h1></div></div></header>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-black text-[#082B59]">Hospital patients</h2><p className="mt-1 text-[11px] text-slate-500">Select a patient to view every lab assignment, sample, result, report, payment, and handover detail.</p>
        {loading ? <p className="mt-4 text-sm text-slate-500">Loading patients...</p> : <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{sortedPatients.map((patient) => (
          <button className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-[#00877F] hover:bg-[#effaf8]" key={patient.id} onClick={() => openPatient(patient)} type="button">
            <span className="flex min-w-0 items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e5f6f3] text-[#00877F]"><UserRound className="h-4 w-4" /></span><span className="min-w-0"><span className="block truncate text-xs font-bold text-[#082B59]">{patientName(patient)}</span><span className="block truncate text-[10px] text-slate-500">{patient.patientId || "No patient ID"} · {patient.mobileNumber || "No mobile"}</span></span></span><Eye className="h-4 w-4 shrink-0 text-[#00877F]" />
          </button>
        ))}</div>}
      </section>
      {selectedPatient && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#082B59]/55 p-3 backdrop-blur-sm"><section className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-3xl bg-[#f7fafc] shadow-2xl">
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 rounded-t-3xl bg-gradient-to-r from-[#082B59] to-[#00877F] p-5 text-white"><div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">Complete lab history</p><h2 className="mt-1 text-lg font-black">{patientName(selectedPatient)}</h2><p className="text-xs text-white/75">{selectedPatient.patientId || "No patient ID"} · {selectedPatient.mobileNumber || "No mobile"}</p></div><button aria-label="Close" className="cursor-pointer rounded-full p-2 hover:bg-white/15" onClick={() => setSelectedPatient(null)} type="button"><X className="h-5 w-5" /></button></header>
        <div className="space-y-4 p-4 sm:p-5">{detailError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{detailError}</p>} {detailLoading ? <p className="py-8 text-center text-sm text-slate-500">Loading complete lab history...</p> : assignments.length ? assignments.map((item) => <AssignmentCard item={item} key={item.id} onReport={openReport} />) : <p className="py-8 text-center text-sm text-slate-500">No lab assignments found for this patient.</p>}</div>
      </section></div>}
    </main>
  );
}
