import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Eye, Pill, UserRound, X } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";

const dateLabel = (value) => value ? new Date(value).toLocaleString("en-IN") : "—";
const dateOnlyLabel = (value) => value ? new Date(value).toLocaleDateString("en-IN") : "—";
const valueLabel = (value) => value === null || value === undefined || value === "" ? "—" : String(value);
const patientName = (patient) => [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim() || "Unnamed patient";
const money = (value) => `₹${Number(value || 0).toFixed(2)}`;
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

const TABS = [
  { key: "patient", label: "Patient Details", icon: UserRound },
  { key: "prescriptions", label: "Prescriptions", icon: Pill },
];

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

function PrescriptionTable({ prescriptions, onView }) {
  return (
    <div className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
      <div className="overflow-x-auto overscroll-x-contain">
        <table className="w-full min-w-[1080px] table-auto border-separate border-spacing-0 text-left text-sm">
          <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
            <tr>
              <th scope="col" className="px-4 py-4">Prescription</th>
              <th scope="col" className="px-4 py-4">Status</th>
              <th scope="col" className="px-4 py-4">Doctor</th>
              <th scope="col" className="px-4 py-4">Pharmacist</th>
              <th scope="col" className="whitespace-nowrap px-4 py-4">Prescription / Created Date</th>
              <th scope="col" className="whitespace-nowrap px-4 py-4">Actions</th>
            </tr>
          </thead>
          <tbody>
            {prescriptions.map((prescription) => (
              <tr className="superadmin-table-row group/row transition-colors" key={prescription.id}>
                <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                  <p className="superadmin-heading font-extrabold">{prescription.prescriptionId || prescription.id}</p>
                  <p className="superadmin-text-muted mt-0.5 text-xs">{prescription.source === "doctor" ? "Doctor prescription" : "Pharmacist prescription"}</p>
                </td>
                <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                  <span className="superadmin-badge-warning inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold">{prescription.billingOrder?.orderStatus || prescription.source || "Prescription"}</span>
                  <p className="superadmin-text-muted mt-1 text-[10px]">{prescription.billingOrder?.paymentStatus || "No billing status"}</p>
                </td>
                <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                  <p className="superadmin-heading text-xs font-semibold">{prescription.doctorName || "—"}</p>
                  <p className="superadmin-text-muted mt-0.5 font-mono text-[10px]">{prescription.doctorId || "—"}</p>
                </td>
                <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                  <p className="superadmin-heading text-xs font-semibold">{prescription.pharmacistName || "—"}</p>
                  <p className="superadmin-text-muted mt-0.5 font-mono text-[10px]">{prescription.pharmacistId || "—"}</p>
                </td>
                <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                  <p className="superadmin-text-body text-xs font-semibold">
                    <span className="block text-[10px] uppercase text-slate-500">Prescription</span>
                    {dateOnlyLabel(prescription.date)}
                  </p>
                  <p className="superadmin-text-body mt-1 text-xs font-semibold">
                    <span className="block text-[10px] uppercase text-slate-500">Created</span>
                    {tableDateLabel(prescription.createdAt)}
                  </p>
                </td>
                <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                  <div className="superadmin-shop-view-shell inline-flex items-center gap-1 rounded-xl border p-1">
                    <button className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition" onClick={() => onView(prescription)} title="View prescription details" type="button">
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

function PrescriptionDetails({ prescription }) {
  const medicines = Array.isArray(prescription.medicines) ? prescription.medicines : [];
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Prescription ID" value={prescription.prescriptionId || prescription.id} />
        <Detail label="Prescription Date" value={dateLabel(prescription.date)} />
        <Detail label="Created" value={dateLabel(prescription.createdAt)} />
        <Detail label="Source" value={prescription.source} />
        <Detail label="Patient" value={prescription.patientName} />
        <Detail label="Patient ID" value={prescription.patientId} />
        <Detail label="Age" value={prescription.patientAge} />
        <Detail label="Gender" value={prescription.patientGender} />
        <Detail label="Mobile" value={prescription.patientMobile} />
        <Detail label="Blood group" value={prescription.patientBloodGroup} />
        <Detail label="Doctor" value={prescription.doctorName} />
        <Detail label="Doctor ID" value={prescription.doctorId} />
        <Detail label="Doctor Prescription ID" value={prescription.doctorPrescriptionId} />
        <Detail label="Pharmacist" value={prescription.pharmacistName} />
        <Detail label="Pharmacist ID" value={prescription.pharmacistId} />
        <Detail label="Manual items" value={prescription.hasManualItems ? "Yes" : "No"} />
        <Detail label="Total amount" value={money(prescription.totalAmount)} />
        <Detail label="Billing invoice" value={prescription.billingOrder?.invoiceNumber} />
        <Detail label="Billing order status" value={prescription.billingOrder?.orderStatus} />
        <Detail label="Payment status" value={prescription.billingOrder?.paymentStatus} />
        <Detail label="Notes" value={prescription.notes} />
        <Detail label="Image" value={prescription.image} />
      </div>
      <h3 className="superadmin-heading mt-5 text-xs font-black uppercase tracking-wide">Medicines</h3>
      <div className="mt-2 space-y-2">
        {medicines.length ? medicines.map((medicine, index) => (
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3" key={`${medicine.medicineId || index}-${index}`}>
            <p className="text-xs font-bold text-[#082B59]">{medicine.medicineName || medicine.name || "Medicine"} · {medicine.medicineId || "No medicine ID"}</p>
            <p className="mt-1 text-[11px] text-slate-500">Dose: {valueLabel(medicine.dosage)} · Frequency: {(medicine.frequency || []).join(", ") || "—"} · Route: {valueLabel(medicine.route)} · Duration: {valueLabel(medicine.duration)} · Quantity: {valueLabel(medicine.quantity)} · Timing: {valueLabel(medicine.timing)}</p>
            <p className="mt-1 text-[11px] text-slate-500">Price/unit: {money(medicine.pricePerTablet)} · Instructions: {(medicine.instructions || []).join("; ") || "—"}</p>
          </div>
        )) : <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">No medicines recorded.</p>}
      </div>
    </div>
  );
}

export default function AdminPharmacyPatientDetails() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [patient, setPatient] = useState(null);
  const [prescriptions, setPrescriptions] = useState([]);
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [activeTab, setActiveTab] = useState("patient");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const [patientResponse, prescriptionResponse] = await Promise.all([
          api.get(`/admin/patients/${patientId}`, { signal: controller.signal }),
          api.get("/prescriptions", { signal: controller.signal }),
        ]);
        const selectedPatient = patientResponse.data?.patient;
        if (!selectedPatient) throw new Error("Patient not found.");
        setPatient(selectedPatient);
        setPrescriptions((prescriptionResponse.data?.prescriptions || []).filter((item) =>
          String(item.patientId || "") === String(selectedPatient.patientId || "")));
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError.response?.data?.message || requestError.message || "Could not load this patient's pharmacy history.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [patientId]);

  const openPrescription = async (prescription) => {
    setDetailLoading(true);
    setError("");
    try {
      const { data } = await api.get(`/prescriptions/${encodeURIComponent(prescription.id)}`);
      setSelectedPrescription(data.prescription || null);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load prescription details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const sortedPrescriptions = useMemo(() => [...prescriptions].sort((a, b) =>
    String(b.date || "").localeCompare(String(a.date || ""))), [prescriptions]);

  return (
    <main className="space-y-5 pb-8">
      <button className="superadmin-action-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold" onClick={() => navigate("/admin/pharmacy")} type="button"><ArrowLeft size={15} /> Back to Pharmacy</button>
      <section className="superadmin-profile-hero relative overflow-hidden rounded-3xl border p-5 shadow-xl sm:p-6">
        <div className="relative flex items-start gap-4"><span className="superadmin-profile-code-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"><Pill size={23} /></span><div><p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">Complete pharmacy history</p><h1 className="superadmin-profile-hero-name mt-1 text-xl font-black sm:text-2xl">{patient ? patientName(patient) : "Patient pharmacy details"}</h1><p className="superadmin-profile-hero-email mt-1 text-xs">{patient?.patientId || "—"} · {patient?.mobileNumber || "No mobile"}</p></div></div>
      </section>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {loading ? <p className="py-10 text-center text-sm text-slate-500">Loading complete pharmacy history...</p> : (
        <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="superadmin-dashboard-section h-fit rounded-2xl border p-3 lg:sticky lg:top-4">
            <p className="superadmin-text-subtle px-2 pb-2 text-[10px] font-black uppercase tracking-[0.14em]">Pharmacy workspace</p>
            <nav className="space-y-1">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const count = tab.key === "prescriptions" ? prescriptions.length : null;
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
                <div className="mb-4"><h2 className="superadmin-heading text-lg font-black">Prescriptions</h2><p className="superadmin-text-muted text-xs">All prescriptions for this patient. Click View to open complete prescription details.</p></div>
                {detailLoading && <p className="mb-3 text-sm text-slate-500">Loading prescription details...</p>}
                {sortedPrescriptions.length ? <PrescriptionTable prescriptions={sortedPrescriptions} onView={openPrescription} /> : <p className="superadmin-dashboard-section rounded-2xl border py-12 text-center text-sm text-slate-500">No prescriptions found for this patient.</p>}
              </div>
            )}
          </section>
        </div>
      )}
      {selectedPrescription && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#082B59]/55 p-3 backdrop-blur-sm">
          <section className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-[#f7fafc] shadow-2xl">
            <header className="sticky top-0 z-10 flex items-start justify-between gap-4 rounded-t-3xl bg-gradient-to-r from-[#082B59] to-[#00877F] p-5 text-white">
              <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/70">Complete prescription details</p><h2 className="mt-1 text-lg font-black">{selectedPrescription.prescriptionId || selectedPrescription.id}</h2><p className="text-xs text-white/75">{selectedPrescription.source || "prescription"} · {dateLabel(selectedPrescription.date)}</p></div>
              <button aria-label="Close" className="cursor-pointer rounded-full p-2 hover:bg-white/15" onClick={() => setSelectedPrescription(null)} type="button"><X size={20} /></button>
            </header>
            <div className="p-4 sm:p-5"><PrescriptionDetails prescription={selectedPrescription} /></div>
          </section>
        </div>
      )}
    </main>
  );
}
