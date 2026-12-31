import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Droplets,
  Eye,
  FileText,
  FlaskConical,
  HeartPulse,
  Scan,
  ScanLine,
  TestTube2,
  UserRound,
  X,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";

const dateLabel = (value) => value ? new Date(value).toLocaleString("en-IN") : "—";
const tableDateLabel = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const period = hours >= 12 ? "PM" : "AM";
  hours %= 12;
  if (hours === 0) hours = 12;
  return `${day}/${month}/${year}, ${hours}:${minutes} ${period}`;
};
const dateOnlyLabel = (value) => value ? new Date(value).toLocaleDateString("en-IN") : "—";
const valueLabel = (value) => value === null || value === undefined || value === "" ? "—" : String(value);
const patientName = (patient) => [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim() || "Unnamed patient";

const TABS = [
  { key: "patient", label: "Patient Details", icon: UserRound },
  { key: "reports", label: "Reports", icon: FileText },
  { key: "blood", label: "Blood Test", icon: Droplets },
  { key: "urine", label: "Urine Test", icon: TestTube2 },
  { key: "scan", label: "Scan", icon: Scan },
  { key: "ecg", label: "ECG", icon: HeartPulse },
  { key: "xray", label: "X-Ray", icon: ScanLine },
];

function parseJson(value, fallback) {
  if (Array.isArray(value) || typeof value === "object") return value;
  try { return JSON.parse(value); } catch { return fallback; }
}

function categoryKey(sampleType) {
  const normalized = String(sampleType || "").toLowerCase().replace(/[^a-z]/g, "");
  if (normalized.includes("blood")) return "blood";
  if (normalized.includes("urine")) return "urine";
  if (normalized.includes("scan")) return "scan";
  if (normalized.includes("ecg")) return "ecg";
  if (normalized.includes("xray")) return "xray";
  return "other";
}

function Detail({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-xs font-semibold text-[#082B59]">{valueLabel(value)}</dd>
    </div>
  );
}

function PatientDetails({ patient }) {
  return (
    <section className="superadmin-dashboard-section rounded-2xl border p-4 sm:p-5">
      <h2 className="superadmin-heading text-lg font-black">Patient Details</h2>
      <p className="superadmin-text-muted mt-1 text-xs">Complete registered patient information.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Patient Name" value={patientName(patient)} />
        <Detail label="Patient ID" value={patient.patientId} />
        <Detail label="Patient Type" value={patient.patientType} />
        <Detail label="Gender" value={patient.gender} />
        <Detail label="Date of Birth" value={dateOnlyLabel(patient.dateOfBirth)} />
        <Detail label="Age" value={patient.age !== null && patient.age !== undefined ? `${patient.age} years` : "—"} />
        <Detail label="Blood Group" value={patient.bloodGroup} />
        <Detail label="Mobile Number" value={patient.mobileNumber} />
        <Detail label="Alternative Mobile" value={patient.alternateMobileNumber} />
        <Detail label="Email" value={patient.email} />
        <Detail label="Department" value={patient.department} />
        <Detail label="Doctor" value={patient.doctorName} />
        <Detail label="Visit Type" value={patient.visitType} />
        <Detail label="Appointment Date" value={dateOnlyLabel(patient.appointmentDate)} />
        <Detail label="Registration Date" value={dateLabel(patient.registeredAt)} />
        <Detail label="Clinical Status" value={patient.clinicalStatus} />
        <Detail label="Full Address" value={patient.fullAddress} />
        <Detail label="Emergency Contact" value={patient.emergencyContactPerson} />
        <Detail label="Emergency Relation" value={patient.emergencyRelationship} />
        <Detail label="Emergency Mobile" value={patient.emergencyMobileNumber} />
      </div>
    </section>
  );
}

function TestCard({ item, onView, onReport }) {
  return (
    <article className="superadmin-shop-grid-card rounded-2xl border p-4 transition hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="superadmin-heading truncate text-sm font-black">{item.testName || "Lab test"}</p>
          <p className="superadmin-text-muted mt-1 text-[11px]">{item.sampleType || "—"} · {item.status || "—"}</p>
        </div>
        <span className="superadmin-badge-warning shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold">{item.priority || "Normal"}</span>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
        <div className="superadmin-shop-info-card rounded-xl border p-3"><dt className="superadmin-text-subtle text-[10px] font-bold uppercase">Doctor</dt><dd className="superadmin-heading mt-1 truncate font-semibold">{item.doctorName || "—"}</dd></div>
        <div className="superadmin-shop-info-card rounded-xl border p-3"><dt className="superadmin-text-subtle text-[10px] font-bold uppercase">Assigned</dt><dd className="superadmin-heading mt-1 truncate font-semibold">{dateLabel(item.assignedAt)}</dd></div>
        <div className="superadmin-shop-info-card rounded-xl border p-3"><dt className="superadmin-text-subtle text-[10px] font-bold uppercase">Technician</dt><dd className="superadmin-heading mt-1 truncate font-semibold">{item.labTechnicianName || "—"}</dd></div>
        <div className="superadmin-shop-info-card rounded-xl border p-3"><dt className="superadmin-text-subtle text-[10px] font-bold uppercase">Required</dt><dd className="superadmin-heading mt-1 truncate font-semibold">{item.dueDate || "—"}</dd></div>
      </dl>
      <div className="superadmin-divider mt-4 flex items-center justify-between gap-2 border-t pt-3">
        <span className="superadmin-text-muted text-[10px] font-semibold">{item.containerId ? `Container ${item.containerId}` : "Sample not collected"}</span>
        <div className="flex items-center gap-2">
          {item.reportId && <button className="superadmin-action-pill inline-flex cursor-pointer items-center gap-1 rounded-xl border px-3 py-1.5 text-[10px] font-bold" onClick={() => onReport(item.id)} type="button"><FileText size={13} /> Report</button>}
          <button className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-[10px] font-bold" onClick={() => onView(item)} type="button"><Eye size={13} /> View</button>
        </div>
      </div>
    </article>
  );
}

function TestTable({ items, onView, onReport }) {
  return (
    <div className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
      <div className="overflow-x-auto overscroll-x-contain">
        <table className="w-full min-w-[980px] table-auto border-separate border-spacing-0 text-left text-sm">
          <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
            <tr>
              <th scope="col" className="px-4 py-4">Test</th>
              <th scope="col" className="px-4 py-4">Status</th>
              <th scope="col" className="px-4 py-4">Doctor</th>
              <th scope="col" className="px-4 py-4">Lab Technician</th>
              <th scope="col" className="whitespace-nowrap px-4 py-4">Assigned / Result Date</th>
              <th scope="col" className="whitespace-nowrap px-4 py-4">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr className="superadmin-table-row group/row transition-colors" key={item.id}>
                <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                  <p className="superadmin-heading font-extrabold">{item.testName || "Lab test"}</p>
                  <p className="superadmin-text-muted mt-0.5 text-xs">{item.sampleType || "—"} · {item.department || "—"}</p>
                </td>
                <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                  <span className="superadmin-badge-warning inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold">{item.status || "—"}</span>
                  <p className="superadmin-text-muted mt-1 text-[10px]">{item.priority || "Normal"} priority</p>
                </td>
                <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                  <p className="superadmin-heading text-xs font-semibold">{item.doctorName || "—"}</p>
                  <p className="superadmin-text-muted mt-0.5 font-mono text-[10px]">{item.doctorId || "—"}</p>
                </td>
                <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                  <p className="superadmin-heading text-xs font-semibold">{item.labTechnicianName || "—"}</p>
                  <p className="superadmin-text-muted mt-0.5 font-mono text-[10px]">{item.labTechnicianId || "—"}</p>
                </td>
                <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                  <p className="superadmin-text-body text-xs font-semibold">
                    <span className="block text-[10px] uppercase text-slate-500">Assigned</span>
                    {tableDateLabel(item.assignedAt)}
                  </p>
                  <p className="superadmin-text-body mt-1 text-xs font-semibold">
                    <span className="block text-[10px] uppercase text-slate-500">Result</span>
                    {tableDateLabel(item.resultDate)}
                  </p>
                </td>
                <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                  <div className="superadmin-shop-view-shell inline-flex items-center gap-1 rounded-xl border p-1">
                    {item.reportId && (
                      <button className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition" onClick={() => onReport(item.id)} title="Open report" type="button">
                        <FileText size={15} />
                      </button>
                    )}
                    <button className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition" onClick={() => onView(item)} title="View test details" type="button">
                      <Eye size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TestDetails({ item, onReport }) {
  const resultValues = parseJson(item.resultValues, []);
  const resultText = Array.isArray(resultValues)
    ? resultValues.map((row) => `${row.parameter || row.name || "Value"}: ${row.value ?? row.result ?? "—"}`).join(" · ")
    : valueLabel(resultValues);
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Detail label="Doctor" value={`${item.doctorName || "—"}${item.doctorId ? ` (${item.doctorId})` : ""}`} />
      <Detail label="Assigned at" value={dateLabel(item.assignedAt)} />
      <Detail label="Required date" value={item.dueDate} />
      <Detail label="Priority" value={item.priority} />
      <Detail label="Assignment instructions" value={item.instructions} />
      <Detail label="Additional notes" value={item.additionalNotes} />
      <Detail label="Test fee" value={item.testFee !== null && item.testFee !== undefined ? `₹${item.testFee}` : "—"} />
      <Detail label="Current status" value={item.status} />
      <Detail label="Lab technician" value={`${item.labTechnicianName || "—"}${item.labTechnicianId ? ` (${item.labTechnicianId})` : ""}`} />
      <Detail label="Container ID" value={item.containerId} />
      <Detail label="Container type" value={item.containerType} />
      <Detail label="Sample volume" value={item.sampleVolumeMl !== null && item.sampleVolumeMl !== undefined ? `${item.sampleVolumeMl} ml` : "—"} />
      <Detail label="Fasting status" value={item.fastingStatus} />
      <Detail label="Storage location" value={item.storageLocation} />
      <Detail label="Collection site" value={item.collectionSite} />
      <Detail label="Collected at" value={dateLabel(item.collectedAt)} />
      <Detail label="Result date" value={dateLabel(item.resultDate)} />
      <Detail label="Critical value" value={item.isCriticalValue ? "Yes" : "No"} />
      <Detail label="Result summary" value={item.sampleResultSummary || item.reportSummary} />
      <Detail label="Result values" value={resultText} />
      <Detail label="Report uploaded" value={dateLabel(item.reportUploadedAt)} />
      <Detail label="Doctor review" value={item.doctorReviewStatus} />
      <Detail label="Doctor comments" value={item.doctorComments} />
      <Detail label="Payment status" value={item.paymentStatus} />
      <Detail label="Report amount" value={item.reportAmount !== null && item.reportAmount !== undefined ? `₹${item.reportAmount}` : "—"} />
      <Detail label="Amount paid" value={item.amountPaid !== null && item.amountPaid !== undefined ? `₹${item.amountPaid}` : "—"} />
      <Detail label="Payment method" value={item.paymentMethod} />
      <Detail label="Payment reference" value={item.paymentReference} />
      <Detail label="Payment date" value={dateLabel(item.paymentDate)} />
      <Detail label="Handover status" value={item.handoverStatus} />
      <Detail label="Handed over at" value={dateLabel(item.handedOverAt)} />
      <Detail label="Handover mode" value={item.handoverMode} />
      <Detail label="Received by" value={item.receivedByName} />
      <Detail label="Receiver relation" value={item.receivedByRelation} />
      <Detail label="Receiver mobile" value={item.receivedByMobile} />
      {item.reportId && (
        <div className="sm:col-span-2 lg:col-span-3">
          <button className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold" onClick={() => onReport(item.id)} type="button"><FileText size={15} /> Open uploaded report</button>
        </div>
      )}
    </div>
  );
}

export default function AdminLabPatientDetails() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [patient, setPatient] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [activeTab, setActiveTab] = useState("patient");
  const [selectedTest, setSelectedTest] = useState(null);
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

  const openReport = async (itemId) => {
    const reportWindow = window.open("", "_blank");
    if (!reportWindow) {
      setError("Allow pop-ups to open the lab report.");
      return;
    }
    reportWindow.document.title = "Loading lab report";
    reportWindow.document.body.textContent = "Loading lab report…";
    try {
      const { data } = await api.get(`/lab-tests/${itemId}/report`, {
        params: { view: 1 },
        responseType: "blob",
      });
      const url = URL.createObjectURL(data);
      reportWindow.location.href = url;
      const cleanup = window.setInterval(() => {
        if (reportWindow.closed) {
          URL.revokeObjectURL(url);
          window.clearInterval(cleanup);
        }
      }, 2000);
    } catch {
      reportWindow.close();
      setError("Could not open the lab report.");
    }
  };

  const grouped = useMemo(() => {
    const result = { blood: [], urine: [], scan: [], ecg: [], xray: [], reports: [] };
    assignments.forEach((item) => {
      const key = categoryKey(item.sampleType);
      if (result[key]) result[key].push(item);
      if (item.reportId) result.reports.push(item);
    });
    return result;
  }, [assignments]);

  const activeItems = activeTab === "patient" ? [] : activeTab === "reports" ? grouped.reports : grouped[activeTab];
  const activeTabInfo = TABS.find((tab) => tab.key === activeTab);

  return (
    <main className="space-y-5 pb-8">
      <button className="superadmin-action-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold" onClick={() => navigate("/admin/lab-reports")} type="button"><ArrowLeft size={15} /> Back to Lab Reports</button>
      <section className="superadmin-profile-hero relative overflow-hidden rounded-3xl border p-5 shadow-xl sm:p-6">
        <div className="relative flex items-start gap-4"><span className="superadmin-profile-code-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"><FlaskConical size={23} /></span><div><p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">Complete lab history</p><h1 className="superadmin-profile-hero-name mt-1 text-xl font-black sm:text-2xl">{patient ? patientName(patient) : "Patient lab details"}</h1><p className="superadmin-profile-hero-email mt-1 text-xs">{patient?.patientId || "—"} · {patient?.mobileNumber || "No mobile"}</p></div></div>
      </section>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {loading ? <p className="py-10 text-center text-sm text-slate-500">Loading complete lab history...</p> : (
        <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="superadmin-dashboard-section h-fit rounded-2xl border p-3 lg:sticky lg:top-4">
            <p className="superadmin-text-subtle px-2 pb-2 text-[10px] font-black uppercase tracking-[0.14em]">Lab workspace</p>
            <nav className="space-y-1">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const count = tab.key === "patient" ? null : tab.key === "reports" ? grouped.reports.length : grouped[tab.key]?.length || 0;
                return (
                  <button className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition ${activeTab === tab.key ? "superadmin-dashboard-accent-button" : "superadmin-text-body hover:bg-[var(--color-hover)]"}`} key={tab.key} onClick={() => setActiveTab(tab.key)} type="button">
                    <Icon size={16} /><span className="flex-1">{tab.label}</span>{count !== null && <span className={`rounded-full px-2 py-0.5 text-[10px] ${activeTab === tab.key ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"}`}>{count}</span>}
                  </button>
                );
              })}
            </nav>
          </aside>
          <section className="min-w-0">
            {activeTab === "patient" ? <PatientDetails patient={patient || {}} /> : (
              <div>
                <div className="mb-4 flex items-center gap-3">
                  {activeTabInfo && <span className="superadmin-profile-code-icon flex h-10 w-10 items-center justify-center rounded-xl"><activeTabInfo.icon size={18} /></span>}
                  <div><h2 className="superadmin-heading text-lg font-black">{activeTabInfo?.label}</h2><p className="superadmin-text-muted text-xs">{activeTab === "reports" ? "Only tests with uploaded reports." : `All ${activeTabInfo?.label || "lab"} assignments for this patient.`}</p></div>
                </div>
                {activeItems.length ? <TestTable items={activeItems} onReport={openReport} onView={setSelectedTest} /> : <p className="superadmin-dashboard-section rounded-2xl border py-12 text-center text-sm text-slate-500">{activeTab === "reports" ? "No uploaded reports found." : `No ${activeTabInfo?.label || "lab"} assignments found.`}</p>}
              </div>
            )}
          </section>
        </div>
      )}
      {selectedTest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#082B59]/55 p-3 backdrop-blur-sm">
          <section className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-[#f7fafc] shadow-2xl">
            <header className="sticky top-0 z-10 flex items-start justify-between gap-4 rounded-t-3xl bg-gradient-to-r from-[#082B59] to-[#00877F] p-5 text-white">
              <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/70">Complete test details</p><h2 className="mt-1 text-lg font-black">{selectedTest.testName || "Lab test"}</h2><p className="text-xs text-white/75">{selectedTest.sampleType || "—"} · {selectedTest.status || "—"}</p></div>
              <button aria-label="Close" className="cursor-pointer rounded-full p-2 hover:bg-white/15" onClick={() => setSelectedTest(null)} type="button"><X size={20} /></button>
            </header>
            <div className="p-4 sm:p-5"><TestDetails item={selectedTest} onReport={openReport} /></div>
          </section>
        </div>
      )}
    </main>
  );
}
