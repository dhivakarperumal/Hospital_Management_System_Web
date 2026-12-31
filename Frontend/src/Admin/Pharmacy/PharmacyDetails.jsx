import { useEffect, useMemo, useState } from "react";
import { Eye, Pill, UserRound, X } from "lucide-react";
import api from "../../api";

const dateLabel = (value) => value ? new Date(value).toLocaleString("en-IN") : "—";
const valueLabel = (value) => value === null || value === undefined || value === "" ? "—" : String(value);
const patientName = (patient) => [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim() || "Unnamed patient";
const money = (value) => `₹${Number(value || 0).toFixed(2)}`;

function Detail({ label, value }) {
  return <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"><dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-words text-xs font-semibold text-[#082B59]">{valueLabel(value)}</dd></div>;
}

export default function AdminPharmacy() {
  const [patients, setPatients] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientPrescriptions, setPatientPrescriptions] = useState([]);
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const [patientFirst, prescriptionResponse] = await Promise.all([
          api.get("/admin/patients", { params: { page: 1, pageSize: 100 }, signal: controller.signal }),
          api.get("/prescriptions", { signal: controller.signal }),
        ]);
        const totalPages = Number(patientFirst.data?.pagination?.totalPages || 1);
        const responses = await Promise.all(Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) =>
          api.get("/admin/patients", { params: { page: index + 2, pageSize: 100 }, signal: controller.signal })));
        setPatients([...(patientFirst.data?.patients || []), ...responses.flatMap(({ data }) => data?.patients || [])]);
        setPrescriptions(prescriptionResponse.data?.prescriptions || []);
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError.response?.data?.message || "Could not load pharmacy details.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, []);

  const openPatient = (patient) => {
    setSelectedPatient(patient);
    setSelectedPrescription(null);
    setPatientPrescriptions(prescriptions.filter((item) => String(item.patientId || "") === String(patient.patientId || "")));
  };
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
  const sortedPatients = useMemo(() => [...patients].sort((a, b) => patientName(a).localeCompare(patientName(b))), [patients]);

  return (
    <main className="space-y-5 pb-8">
      <header className="rounded-3xl bg-gradient-to-r from-[#082B59] to-[#00877F] p-5 text-white shadow-xl"><div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15"><Pill className="h-5 w-5" /></span><div><p className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/70">Admin · Hospital pharmacy</p><h1 className="mt-1 text-xl font-black">Pharmacy Details</h1></div></div></header>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-black text-[#082B59]">Hospital patients</h2><p className="mt-1 text-[11px] text-slate-500">Select a patient to view prescriptions, doctor source, medicines, totals, and billing status.</p>
        {loading ? <p className="mt-4 text-sm text-slate-500">Loading patients...</p> : <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{sortedPatients.map((patient) => <button className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-[#00877F] hover:bg-[#effaf8]" key={patient.id} onClick={() => openPatient(patient)} type="button"><span className="flex min-w-0 items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e5f6f3] text-[#00877F]"><UserRound className="h-4 w-4" /></span><span className="min-w-0"><span className="block truncate text-xs font-bold text-[#082B59]">{patientName(patient)}</span><span className="block truncate text-[10px] text-slate-500">{patient.patientId || "No patient ID"} · {patient.mobileNumber || "No mobile"}</span></span></span><Eye className="h-4 w-4 shrink-0 text-[#00877F]" /></button>)}</div>}
      </section>
      {selectedPatient && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#082B59]/55 p-3 backdrop-blur-sm"><section className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-3xl bg-[#f7fafc] shadow-2xl">
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 rounded-t-3xl bg-gradient-to-r from-[#082B59] to-[#00877F] p-5 text-white"><div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">Complete pharmacy history</p><h2 className="mt-1 text-lg font-black">{patientName(selectedPatient)}</h2><p className="text-xs text-white/75">{selectedPatient.patientId || "No patient ID"} · {selectedPatient.mobileNumber || "No mobile"}</p></div><button aria-label="Close" className="cursor-pointer rounded-full p-2 hover:bg-white/15" onClick={() => setSelectedPatient(null)} type="button"><X className="h-5 w-5" /></button></header>
        <div className="space-y-4 p-4 sm:p-5">
          {detailLoading && <p className="text-sm text-slate-500">Loading prescription details...</p>}
          {!selectedPrescription && patientPrescriptions.map((prescription) => <button className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-[#00877F]" key={prescription.id} onClick={() => openPrescription(prescription)} type="button"><span><span className="block text-sm font-black text-[#082B59]">{prescription.prescriptionId || prescription.id}</span><span className="mt-1 block text-[11px] text-slate-500">{dateLabel(prescription.date)} · Dr. {prescription.doctorName || "—"} · {money(prescription.totalAmount)}</span></span><Eye className="h-4 w-4 text-[#00877F]" /></button>)}
          {!selectedPrescription && !patientPrescriptions.length && <p className="py-8 text-center text-sm text-slate-500">No prescriptions found for this patient.</p>}
          {selectedPrescription && <article className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-black text-[#082B59]">{selectedPrescription.prescriptionId || selectedPrescription.id}</p><p className="mt-1 text-[11px] text-slate-500">{dateLabel(selectedPrescription.date)} · {selectedPrescription.source || "prescription"}</p></div><button className="cursor-pointer text-xs font-bold text-[#00877F]" onClick={() => setSelectedPrescription(null)} type="button">Back to prescriptions</button></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="Patient" value={selectedPrescription.patientName} /><Detail label="Patient ID" value={selectedPrescription.patientId} /><Detail label="Age" value={selectedPrescription.patientAge} /><Detail label="Gender" value={selectedPrescription.patientGender} /><Detail label="Mobile" value={selectedPrescription.patientMobile} /><Detail label="Blood group" value={selectedPrescription.patientBloodGroup} />
              <Detail label="Doctor" value={selectedPrescription.doctorName} /><Detail label="Doctor prescription ID" value={selectedPrescription.doctorPrescriptionId} /><Detail label="Source" value={selectedPrescription.source} /><Detail label="Manual items" value={selectedPrescription.hasManualItems ? "Yes" : "No"} /><Detail label="Pharmacist" value={selectedPrescription.pharmacistName} /><Detail label="Created" value={dateLabel(selectedPrescription.createdAt)} />
              <Detail label="Total amount" value={money(selectedPrescription.totalAmount)} /><Detail label="Billing invoice" value={selectedPrescription.billingInvoiceNumber} /><Detail label="Billing order status" value={selectedPrescription.billingOrderStatus} /><Detail label="Payment status" value={selectedPrescription.billingPaymentStatus} /><Detail label="Notes" value={selectedPrescription.notes} /><Detail label="Image" value={selectedPrescription.image} />
            </div>
            <h3 className="mt-5 text-xs font-black uppercase tracking-wide text-[#082B59]">Medicines</h3>
            <div className="mt-2 space-y-2">{(selectedPrescription.medicines || []).map((medicine, index) => <div className="rounded-xl border border-slate-100 bg-slate-50 p-3" key={`${medicine.medicineId || index}-${index}`}><p className="text-xs font-bold text-[#082B59]">{medicine.medicineName || medicine.name || "Medicine"} · {medicine.medicineId || "No medicine ID"}</p><p className="mt-1 text-[11px] text-slate-500">Dose: {valueLabel(medicine.dosage)} · Frequency: {(medicine.frequency || []).join(", ") || "—"} · Route: {valueLabel(medicine.route)} · Duration: {valueLabel(medicine.duration)} · Quantity: {valueLabel(medicine.quantity)} · Timing: {valueLabel(medicine.timing)}</p><p className="mt-1 text-[11px] text-slate-500">Price/unit: {money(medicine.pricePerTablet)} · Instructions: {(medicine.instructions || []).join("; ") || "—"}</p></div>)}</div>
          </article>}
        </div>
      </section></div>}
    </main>
  );
}
