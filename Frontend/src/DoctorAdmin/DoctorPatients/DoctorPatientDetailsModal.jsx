import { useEffect, useState } from "react";
import { FileText, UserRound, X } from "lucide-react";
import api from "../../api";
import { getLabTestDisplayStatus, getLabTestStatusClass } from "./labTestDisplay";

function Detail({ label, value }) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2.5">
      <p className="superadmin-text-subtle text-[9px] font-bold uppercase tracking-wider">{label}</p>
      <p className="superadmin-heading mt-1 text-xs font-semibold">{value || "—"}</p>
    </div>
  );
}

export default function DoctorPatientDetailsModal({ patient: rowPatient, onClose }) {
  const [patient, setPatient] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/lab-tests/doctor/patients/${rowPatient.id}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!data?.patient || !Array.isArray(data.assignments)) {
          throw new TypeError("Patient details response is invalid.");
        }
        setPatient(data.patient);
        setAssignments(data.assignments);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.response?.data?.message || "Could not load patient information.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [rowPatient.id]);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[#031326]/70 p-4 backdrop-blur-sm">
      <section role="dialog" aria-modal="true" aria-labelledby="doctor-patient-detail-title" className="superadmin-dashboard-panel my-auto max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-3xl border shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] p-5">
          <div className="flex items-center gap-3">
            <span className="superadmin-metric-forest flex h-10 w-10 items-center justify-center rounded-xl">
              <UserRound size={18} />
            </span>
            <div>
              <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Authorized patient record</p>
              <h2 id="doctor-patient-detail-title" className="superadmin-heading mt-1 text-lg font-black">
                {patient?.name || [rowPatient.firstName, rowPatient.lastName].filter(Boolean).join(" ") || "Patient details"}
              </h2>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close patient details" className="superadmin-action-pill rounded-lg border p-2">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="max-h-[75vh] space-y-5 overflow-y-auto p-5">
          {loading && (
            <div role="status" aria-label="Loading patient details" className="space-y-3">
              <div className="superadmin-skeleton h-24 animate-pulse rounded-2xl" />
              <div className="superadmin-skeleton h-20 animate-pulse rounded-2xl" />
            </div>
          )}
          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}
          {patient && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Detail label="Patient ID" value={patient.patientId} />
                <Detail label="Patient name" value={patient.name} />
                <Detail label="Age" value={patient.age === null ? "—" : `${patient.age} years`} />
                <Detail label="Gender" value={patient.gender} />
                <Detail label="Mobile" value={patient.mobileNumber} />
                <Detail label="Department" value={patient.department} />
                <Detail label="Assigned doctor" value={patient.assignedDoctor} />
                <Detail label="Hospital" value={patient.hospitalName} />
                <Detail label="Clinical status" value={patient.status} />
              </div>
              <section>
                <div className="mb-3 flex items-center gap-2">
                  <FileText size={14} className="text-[var(--color-primary)]" aria-hidden="true" />
                  <h3 className="superadmin-heading text-xs font-black uppercase tracking-wide">Lab test assignments</h3>
                </div>
                {assignments.length ? (
                  <div className="space-y-2">
                    {assignments.map((item) => (
                      <article key={item.itemId} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="superadmin-text-subtle text-[9px] font-bold uppercase tracking-wide">Lab technician</p>
                            <p className="superadmin-heading mt-0.5 text-xs font-bold">{item.employeeName || "Name unavailable"}</p>
                          </div>
                          <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${getLabTestStatusClass(item.status)}`}>
                            {getLabTestDisplayStatus(item.status)}
                          </span>
                        </div>
                        {item.resultSummary && <p className="superadmin-text-muted mt-2 text-xs">{item.resultSummary}</p>}
                        {item.doctorComments && <p className="mt-1 text-xs font-medium text-teal-700">Doctor review: {item.doctorComments}</p>}
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="superadmin-text-muted rounded-xl bg-[var(--color-background)] p-4 text-xs">No lab tests have been assigned to this patient.</p>
                )}
              </section>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
