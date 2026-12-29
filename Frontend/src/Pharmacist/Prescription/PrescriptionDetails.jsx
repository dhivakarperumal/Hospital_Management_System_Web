import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  ExternalLink,
  Image as ImageIcon,
  LoaderCircle,
  Pill,
  ReceiptText,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { formatUnitCount, pluralizeUnit } from "../Utils/medicineUnits";

const frequencyLabels = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  night: "Night",
};

const genderLabels = {
  male: "Male",
  female: "Female",
  other: "Other",
  prefer_not_to_say: "Prefer not to say",
};

function formatDisplayDate(value) {
  if (!value) return "—";
  const key = String(value).slice(0, 10);
  const date = new Date(`${key}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return key;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function DetailTile({ label, value, accentClass = "text-[#082B59]", mono = false }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">{label}</p>
      <p className={`mt-1 break-words text-sm font-semibold ${mono ? "font-mono" : ""} ${accentClass}`}>
        {value !== null && value !== undefined && value !== "" ? value : "—"}
      </p>
    </div>
  );
}

export default function PrescriptionDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [prescription, setPrescription] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isPreparingBill, setIsPreparingBill] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const rawId = decodeURIComponent(id || "");
    api.get(`/prescriptions/${encodeURIComponent(rawId)}`)
      .then(({ data }) => {
        if (!cancelled) setPrescription(data.prescription || null);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setLoadError(requestError.response?.data?.message || "Could not load prescription details.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleCreateOrOpenBill = async () => {
    if (!prescription) return;
    if (!prescription.isDoctorPrescription) {
      navigate("/pharmacist/sales", { state: { prescription } });
      return;
    }
    if (prescription.hasManualItems) {
      navigate("/pharmacist/prescriptions", {
        state: { reviewDoctorPrescriptionId: prescription.id },
      });
      return;
    }
    setIsPreparingBill(true);
    setLoadError("");
    try {
      const { data } = await api.post(
        `/prescriptions/from-doctor/${encodeURIComponent(prescription.doctorPrescriptionId)}`,
      );
      navigate("/pharmacist/sales", { state: { prescription: data.prescription } });
    } catch (requestError) {
      setLoadError(requestError.response?.data?.message || "Could not prepare bill for this prescription.");
    } finally {
      setIsPreparingBill(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-[24px] border border-white/90 bg-white/90 py-24 text-xs font-bold uppercase tracking-widest text-[#082B59] shadow-sm">
        <LoaderCircle className="h-4 w-4 animate-spin text-[#00877F]" />
        Loading prescription details…
      </div>
    );
  }

  if (loadError && !prescription) {
    return (
      <div className="space-y-4">
        <Link
          to="/pharmacist/prescriptions"
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#082B59]/20 bg-white px-4 py-2 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Prescriptions
        </Link>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700" role="alert">
          {loadError}
        </div>
      </div>
    );
  }

  if (!prescription) return null;

  const medicines = Array.isArray(prescription.medicines) ? prescription.medicines : [];
  const totalUnits = medicines.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const isDoctorRx = prescription.source === "doctor";
  const billingStatus = prescription.billingOrder?.orderStatus === "confirmed"
    ? "Confirmed Bill"
    : prescription.billingOrder?.orderStatus === "draft"
      ? "Draft Bill"
      : "Awaiting Billing";

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Header Banner */}
      <header className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#082B59] via-[#085A8C] to-[#00877F] px-6 py-6 text-white shadow-[0_18px_40px_-20px_rgba(8,43,89,0.5)] sm:px-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Link
              to="/pharmacist/prescriptions"
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white/90 backdrop-blur-sm transition hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Prescriptions
            </Link>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-white/25 bg-white/15 px-3 py-1 font-mono text-[11px] font-bold tracking-wide text-white">
                {prescription.prescriptionId || "RX"}
              </span>
              <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${isDoctorRx ? "bg-[#e6f0ff] text-[#082B59]" : "bg-[#e2faf5] text-[#007a73]"}`}>
                {isDoctorRx ? <Stethoscope className="h-3 w-3" /> : <ClipboardList className="h-3 w-3" />}
                {isDoctorRx ? "Doctor Prescription" : "Pharmacy Prescription"}
              </span>
              <span className="rounded-full border border-white/25 bg-white/12 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#ccf4ed]">
                {billingStatus}
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-black tracking-tight sm:text-3xl">
              {prescription.patientName || "Patient Prescription"}
            </h1>
            <p className="mt-1 text-xs text-white/80 sm:text-sm">
              Patient ID: <strong className="font-mono text-white">{prescription.patientId || "—"}</strong>
              {" · "}Date: <strong className="text-white">{formatDisplayDate(prescription.date)}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {prescription.image && (
              <a
                href={resolveMediaUrl(prescription.image)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/30 bg-white/12 px-4 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/22"
              >
                <ImageIcon className="h-4 w-4" />
                View Image
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <button
              type="button"
              disabled={isPreparingBill}
              onClick={handleCreateOrOpenBill}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-5 text-xs font-bold text-[#082B59] shadow-md transition hover:bg-[#e8f8f5] hover:text-[#007a73] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ReceiptText className="h-4 w-4 text-[#00877F]" />
              {isPreparingBill
                ? "Preparing…"
                : prescription.billingOrder?.invoiceNumber
                  ? `Open ${prescription.billingOrder.invoiceNumber}`
                  : prescription.hasManualItems
                    ? "Review & Bill"
                    : "Create Bill"}
            </button>
          </div>
        </div>
      </header>

      {loadError && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">
          {loadError}
        </p>
      )}

      {prescription.hasManualItems && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-5 py-3.5 text-xs font-semibold text-amber-800">
          One or more medicines in this doctor prescription were entered manually or lack a unit price. Click <strong>Review &amp; Bill</strong> to match them with your pharmacy catalogue before creating the invoice.
        </div>
      )}

      {/* Patient & Metadata Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-[22px] border border-white/90 bg-white/92 p-5 shadow-[0_14px_32px_-20px_rgba(8,43,89,0.2)] ring-1 ring-[#082B59]/10 backdrop-blur-md lg:col-span-7 sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59]">
              <UserRound className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-[#082B59]">Patient Details</h2>
              <p className="text-xs text-slate-500">Complete patient information recorded on this prescription</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <DetailTile label="Patient Name" value={prescription.patientName} />
            <DetailTile label="Patient ID" value={prescription.patientId} accentClass="text-[#00877F]" mono />
            <DetailTile label="Age (Years)" value={prescription.patientAge !== null && prescription.patientAge !== undefined ? `${prescription.patientAge} yrs` : "—"} />
            <DetailTile label="Gender" value={genderLabels[String(prescription.patientGender || "").toLowerCase()] || prescription.patientGender} />
            <DetailTile label="Mobile Number" value={prescription.patientMobile} mono />
            <DetailTile label="Blood Group" value={prescription.patientBloodGroup} accentClass="text-[#087EBD]" />
          </div>
        </section>

        <section className="rounded-[22px] border border-white/90 bg-white/92 p-5 shadow-[0_14px_32px_-20px_rgba(8,43,89,0.2)] ring-1 ring-[#00877F]/15 backdrop-blur-md lg:col-span-5 sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#e2faf5] to-[#b8ece3] text-[#00877F]">
              <CalendarDays className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-[#082B59]">Prescription Summary</h2>
              <p className="text-xs text-slate-500">Source, billing status &amp; totals</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <DetailTile label="Prescription Date" value={formatDisplayDate(prescription.date)} />
            <DetailTile label="Source" value={isDoctorRx ? "Doctor Sent" : "Pharmacy Created"} />
            <DetailTile
              label={isDoctorRx ? "Prescribed By" : "Pharmacist"}
              value={isDoctorRx && prescription.doctorName ? `Dr. ${prescription.doctorName}` : prescription.pharmacistName}
            />
            <DetailTile
              label="Invoice / Bill"
              value={prescription.billingOrder?.invoiceNumber || "Not billed yet"}
              accentClass={prescription.billingOrder?.invoiceNumber ? "text-[#00877F]" : "text-slate-500"}
              mono={Boolean(prescription.billingOrder?.invoiceNumber)}
            />
            <DetailTile label="Total Medicines" value={`${medicines.length} item${medicines.length === 1 ? "" : "s"}`} />
            <DetailTile label="Total Amount" value={money(prescription.totalAmount)} accentClass="text-[#00877F] text-base" />
          </div>
        </section>
      </div>

      {/* Doctor Notes / Uploaded Image */}
      {(prescription.notes || prescription.image) && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {prescription.notes && (
            <section className="rounded-[22px] border border-white/90 bg-white/92 p-5 shadow-[0_14px_32px_-20px_rgba(8,43,89,0.2)] ring-1 ring-[#082B59]/10">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#082B59]">Doctor Notes</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{prescription.notes}</p>
            </section>
          )}
          {prescription.image && (
            <section className="rounded-[22px] border border-white/90 bg-white/92 p-5 shadow-[0_14px_32px_-20px_rgba(8,43,89,0.2)] ring-1 ring-[#00877F]/15">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#082B59]">Prescription Image</h3>
                <a
                  href={resolveMediaUrl(prescription.image)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#00877F] hover:underline"
                >
                  Open full size <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <img
                src={resolveMediaUrl(prescription.image)}
                alt="Uploaded prescription"
                className="max-h-72 w-full rounded-xl border border-slate-200 object-contain bg-slate-50"
              />
            </section>
          )}
        </div>
      )}

      {/* Prescribed Medicines Detail Cards / Table */}
      <section className="rounded-[22px] border border-white/90 bg-white/95 shadow-[0_14px_32px_-20px_rgba(8,43,89,0.22)] ring-1 ring-[#00877F]/15 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73]">
              <Pill className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[15px] font-extrabold text-[#082B59]">Prescribed Medicines</h2>
              <p className="text-xs text-slate-500">
                {medicines.length} medicine{medicines.length === 1 ? "" : "s"} · Total quantity: {totalUnits.toLocaleString("en-IN")} units
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#e5f6f3] px-4 py-1.5 text-sm font-extrabold text-[#007a73]">
            Grand Total: {money(prescription.totalAmount)}
          </span>
        </div>

        <div className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
          {medicines.length ? medicines.map((item, index) => {
            const unitLabel = item.unitLabel || "unit";
            const unitPlural = pluralizeUnit(unitLabel, 2);
            const qty = Number(item.quantity || 0);
            const unitPrice = Number(item.pricePerTablet || 0);
            const lineTotal = item.lineTotal !== undefined ? Number(item.lineTotal) : qty * unitPrice;
            const instructions = Array.isArray(item.instructions) ? item.instructions.filter(Boolean) : [];
            const frequencies = Array.isArray(item.frequency) ? item.frequency : [];

            return (
              <article
                key={`${item.medicineId || item.medicineName}-${index}`}
                className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.2)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#082B59] px-4 py-3 text-white sm:px-5 border-b-[3px] border-[#00A99D]">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15 text-xs font-black text-[#7BE9DD]">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-extrabold">{item.medicineName || "Medicine"}</h3>
                      <p className="truncate text-[11px] text-white/75">
                        {[item.genericName, item.category, item.medicineType].filter(Boolean).join(" · ") || "Catalogue details"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-[#99f6e4]">
                      Qty: {formatUnitCount(qty, unitLabel)}
                    </span>
                    <span className="rounded-full bg-[#00A99D] px-3 py-1 text-xs font-extrabold text-white">
                      {money(lineTotal)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4 sm:p-5">
                  <DetailTile label="Medicine ID" value={item.medicineId || "Manual entry"} mono />
                  <DetailTile label={`Units per day (${unitLabel}/day)`} value={item.dosage || item.originalDosage} />
                  <DetailTile label="Duration (Days)" value={item.duration ? `${item.duration} day${Number(item.duration) === 1 ? "" : "s"}` : "—"} />
                  <DetailTile label={`Quantity to dispense (${unitPlural})`} value={formatUnitCount(qty, unitLabel)} accentClass="text-[#00877F]" />
                  <DetailTile label={`Dose qty (${unitLabel})`} value={item.tabletsPerDose ?? "1"} />
                  <DetailTile label={`Price per ${unitLabel}`} value={unitPrice > 0 ? money(unitPrice) : "Not priced"} />
                  <DetailTile label="Route of administration" value={item.route} />
                  <DetailTile label="Timing" value={item.timing} />
                </div>

                <div className="flex flex-col gap-3 border-t border-slate-100 bg-[#f8fafc] px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:px-5">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">Frequency</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {frequencies.length ? frequencies.map((freq) => (
                        <span
                          key={freq}
                          className="rounded-full border border-[#00877F]/30 bg-[#e5f6f3] px-3 py-0.5 text-[11px] font-bold text-[#007a73]"
                        >
                          {frequencyLabels[freq] || freq}
                        </span>
                      )) : <span className="text-xs text-slate-400">—</span>}
                    </div>
                  </div>
                  <div className="sm:max-w-md sm:text-right">
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">Instructions</p>
                    {instructions.length ? (
                      <ul className="mt-1 space-y-0.5 text-xs font-medium text-slate-700">
                        {instructions.map((text, idx) => (
                          <li key={idx}>{text}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-xs text-slate-400">No special instructions</p>
                    )}
                  </div>
                </div>
              </article>
            );
          }) : (
            <p className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
              No medicines recorded on this prescription.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
