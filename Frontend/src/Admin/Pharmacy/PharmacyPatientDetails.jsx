import { useEffect, useState } from "react";
import { ArrowLeft, Eye, Pill } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";

const dateLabel = (value) => value ? new Date(value).toLocaleString("en-IN") : "—";
const valueLabel = (value) => value === null || value === undefined || value === "" ? "—" : String(value);
const patientName = (patient) => [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim() || "Unnamed patient";
const money = (value) => `₹${Number(value || 0).toFixed(2)}`;

function Detail({ label, value }) {
  return <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"><dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-words text-xs font-semibold text-[#082B59]">{valueLabel(value)}</dd></div>;
}

export default function AdminPharmacyPatientDetails() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [patient, setPatient] = useState(null);
  const [prescriptions, setPrescriptions] = useState([]);
  const [selectedPrescription, setSelectedPrescription] = useState(null);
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

  return (
    <main className="space-y-5 pb-8">
      <button className="superadmin-action-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold" onClick={() => navigate("/admin/pharmacy")} type="button"><ArrowLeft size={15} /> Back to Pharmacy</button>
      <section className="superadmin-profile-hero relative overflow-hidden rounded-3xl border p-5 shadow-xl sm:p-6"><div className="relative flex items-start gap-4"><span className="superadmin-profile-code-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"><Pill size={23} /></span><div><p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">Complete pharmacy history</p><h1 className="superadmin-profile-hero-name mt-1 text-xl font-black sm:text-2xl">{patient ? patientName(patient) : "Patient pharmacy details"}</h1><p className="superadmin-profile-hero-email mt-1 text-xs">{patient?.patientId || "—"} · {patient?.mobileNumber || "No mobile"}</p></div></div></section>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {loading ? <p className="py-10 text-center text-sm text-slate-500">Loading complete pharmacy history...</p> : selectedPrescription ? (
        <article className="superadmin-dashboard-section rounded-2xl border p-4">
          <div className="flex items-start justify-between gap-3"><div><p className="superadmin-heading text-sm font-black">{selectedPrescription.prescriptionId || selectedPrescription.id}</p><p className="superadmin-text-muted mt-1 text-[11px]">{dateLabel(selectedPrescription.date)} · {selectedPrescription.source || "prescription"}</p></div><button className="cursor-pointer text-xs font-bold text-[#00877F]" onClick={() => setSelectedPrescription(null)} type="button">Back to prescriptions</button></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Detail label="Patient" value={selectedPrescription.patientName} /><Detail label="Patient ID" value={selectedPrescription.patientId} /><Detail label="Age" value={selectedPrescription.patientAge} /><Detail label="Gender" value={selectedPrescription.patientGender} /><Detail label="Mobile" value={selectedPrescription.patientMobile} /><Detail label="Blood group" value={selectedPrescription.patientBloodGroup} />
            <Detail label="Doctor" value={selectedPrescription.doctorName} /><Detail label="Doctor prescription ID" value={selectedPrescription.doctorPrescriptionId} /><Detail label="Source" value={selectedPrescription.source} /><Detail label="Manual items" value={selectedPrescription.hasManualItems ? "Yes" : "No"} /><Detail label="Pharmacist" value={selectedPrescription.pharmacistName} /><Detail label="Created" value={dateLabel(selectedPrescription.createdAt)} />
            <Detail label="Total amount" value={money(selectedPrescription.totalAmount)} /><Detail label="Billing invoice" value={selectedPrescription.billingInvoiceNumber} /><Detail label="Billing order status" value={selectedPrescription.billingOrderStatus} /><Detail label="Payment status" value={selectedPrescription.billingPaymentStatus} /><Detail label="Notes" value={selectedPrescription.notes} /><Detail label="Image" value={selectedPrescription.image} />
          </div>
          <h3 className="superadmin-heading mt-5 text-xs font-black uppercase tracking-wide">Medicines</h3>
          <div className="mt-2 space-y-2">{(selectedPrescription.medicines || []).map((medicine, index) => <div className="rounded-xl border border-slate-100 bg-slate-50 p-3" key={`${medicine.medicineId || index}-${index}`}><p className="text-xs font-bold text-[#082B59]">{medicine.medicineName || medicine.name || "Medicine"} · {medicine.medicineId || "No medicine ID"}</p><p className="mt-1 text-[11px] text-slate-500">Dose: {valueLabel(medicine.dosage)} · Frequency: {(medicine.frequency || []).join(", ") || "—"} · Route: {valueLabel(medicine.route)} · Duration: {valueLabel(medicine.duration)} · Quantity: {valueLabel(medicine.quantity)} · Timing: {valueLabel(medicine.timing)}</p><p className="mt-1 text-[11px] text-slate-500">Price/unit: {money(medicine.pricePerTablet)} · Instructions: {(medicine.instructions || []).join("; ") || "—"}</p></div>)}</div>
        </article>
      ) : (
        <section className="superadmin-dashboard-section rounded-2xl border p-4">
          <h2 className="superadmin-heading text-sm font-black">Patient prescriptions</h2>
          {detailLoading && <p className="mt-3 text-sm text-slate-500">Loading prescription details...</p>}
          <div className="mt-4 space-y-3">{prescriptions.map((prescription) => <button className="superadmin-shop-grid-card flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 text-left transition hover:-translate-y-0.5" key={prescription.id} onClick={() => openPrescription(prescription)} type="button"><span><span className="superadmin-heading block text-sm font-black">{prescription.prescriptionId || prescription.id}</span><span className="superadmin-text-muted mt-1 block text-[11px]">{dateLabel(prescription.date)} · Dr. {prescription.doctorName || "—"} · {money(prescription.totalAmount)}</span></span><Eye size={16} className="text-[#00877F]" /></button>)}</div>
          {!prescriptions.length && <p className="py-10 text-center text-sm text-slate-500">No prescriptions found for this patient.</p>}
        </section>
      )}
    </main>
  );
}
