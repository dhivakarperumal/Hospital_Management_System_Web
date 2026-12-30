import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays, LoaderCircle, MapPin, Phone, ScanLine, X } from "lucide-react";
import api from "../api.js";

function getPatientName(patient) {
  return [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim()
    || "Unnamed Patient";
}

function formatAge(patient) {
  if (patient.age !== null && patient.age !== undefined && patient.age !== "") {
    return `${patient.age} years`;
  }
  if (!patient.dateOfBirth) return "—";
  const birthDate = new Date(`${String(patient.dateOfBirth).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) return "—";
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  if (
    today.getMonth() < birthDate.getMonth()
    || (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }
  return age >= 0 ? `${age} years` : "—";
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function getPatientAddress(patient) {
  return patient.fullAddress
    || [
      patient.doorNumber,
      patient.streetName,
      patient.areaLocality,
      patient.city,
      patient.district,
      patient.state,
      patient.pincode,
      patient.country,
    ].filter(Boolean).join(", ")
    || "—";
}

export default function PatientBarcodeScanner() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [barcode, setBarcode] = useState("");
  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const closeScanner = () => {
    if (loading) return;
    setOpen(false);
    setBarcode("");
    setPatient(null);
    setError("");
  };

  const findPatient = async (event) => {
    event.preventDefault();
    const patientId = barcode.trim().toUpperCase();
    if (!patientId) {
      setError("Scan a barcode or enter a Patient ID.");
      return;
    }

    setLoading(true);
    setPatient(null);
    setError("");
    try {
      const { data } = await api.get(`/admin/patients/barcode/${encodeURIComponent(patientId)}`);
      if (!data?.patient) {
        setError("Patient not found.");
        return;
      }
      setPatient(data.patient);
    } catch (requestError) {
      if (requestError.response?.status === 400 || requestError.response?.status === 404) {
        setError("Patient not found.");
      } else {
        console.error("Could not look up patient by barcode:", requestError);
        setError(requestError.response?.data?.message || "Could not look up this patient. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
      >
        <ScanLine size={16} aria-hidden="true" /> Scan Barcode
      </button>

      {open && (
        <div
          className="superadmin-modal-backdrop fixed inset-0 z-[140] flex items-center justify-center overflow-y-auto p-4 backdrop-blur-md"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeScanner();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="patient-barcode-scanner-title"
            className="superadmin-modal-shell w-full max-w-xl overflow-hidden rounded-3xl"
          >
            <header className="superadmin-profile-hero relative flex items-start justify-between gap-4 p-5 sm:p-6">
              <div>
                <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.18em]">
                  Patient lookup
                </p>
                <h2 id="patient-barcode-scanner-title" className="superadmin-profile-hero-name mt-1 text-xl font-black">
                  Scan patient barcode
                </h2>
                <p className="superadmin-profile-hero-email mt-1 text-xs">
                  Use a USB barcode scanner or enter the Patient ID manually.
                </p>
              </div>
              <button
                type="button"
                onClick={closeScanner}
                disabled={loading}
                aria-label="Close barcode scanner"
                className="superadmin-modal-close cursor-pointer rounded-full p-2 transition disabled:opacity-50"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <div className="space-y-4 p-5 sm:p-6">
              <form onSubmit={findPatient} className="flex flex-col gap-2 sm:flex-row">
                <input
                  ref={inputRef}
                  type="text"
                  value={barcode}
                  onChange={(event) => {
                    setBarcode(event.target.value);
                    setPatient(null);
                    setError("");
                  }}
                  autoComplete="off"
                  aria-label="Scan or enter Patient ID"
                  placeholder="Scan barcode or enter Patient ID (PAT00001)"
                  className="superadmin-profile-input min-h-11 min-w-0 flex-1 rounded-xl border px-3.5 text-sm font-semibold outline-none transition"
                />
                <button
                  type="submit"
                  disabled={loading || !barcode.trim()}
                  className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-extrabold transition disabled:cursor-wait disabled:opacity-60"
                >
                  {loading ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <ScanLine size={16} aria-hidden="true" />}
                  {loading ? "Searching..." : "Find Patient"}
                </button>
              </form>

              {error && (
                <p role="alert" className="superadmin-profile-error-text rounded-xl border px-3.5 py-2.5 text-sm font-semibold">
                  {error}
                </p>
              )}

              {patient && (
                <article className="superadmin-shop-info-card space-y-4 rounded-2xl border p-4 sm:p-5">
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Patient</p>
                    <h3 className="superadmin-heading mt-1 text-lg font-extrabold">{getPatientName(patient)}</h3>
                    <p className="superadmin-table-cell-accent mt-1 font-mono text-xs font-bold">
                      {patient.patientId || patient.barcodeValue || "—"}
                    </p>
                  </div>
                  <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="superadmin-text-muted text-[11px] font-bold uppercase">Age</dt>
                      <dd className="superadmin-heading mt-0.5 font-semibold">{formatAge(patient)}</dd>
                    </div>
                    <div>
                      <dt className="superadmin-text-muted text-[11px] font-bold uppercase">Gender</dt>
                      <dd className="superadmin-heading mt-0.5 font-semibold">{patient.gender || "—"}</dd>
                    </div>
                    <div>
                      <dt className="superadmin-text-muted inline-flex items-center gap-1 text-[11px] font-bold uppercase">
                        <Phone size={12} aria-hidden="true" /> Mobile
                      </dt>
                      <dd className="superadmin-heading mt-0.5 font-semibold">{patient.mobileNumber || "—"}</dd>
                    </div>
                    <div>
                      <dt className="superadmin-text-muted inline-flex items-center gap-1 text-[11px] font-bold uppercase">
                        <CalendarDays size={12} aria-hidden="true" /> Registered
                      </dt>
                      <dd className="superadmin-heading mt-0.5 font-semibold">
                        {formatDate(patient.registrationDateTime || patient.registeredAt)}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="superadmin-text-muted inline-flex items-center gap-1 text-[11px] font-bold uppercase">
                        <MapPin size={12} aria-hidden="true" /> Address
                      </dt>
                      <dd className="superadmin-heading mt-0.5 break-words font-semibold">{getPatientAddress(patient)}</dd>
                    </div>
                  </dl>
                  <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                    <button
                      type="button"
                      onClick={closeScanner}
                      className="superadmin-action-pill inline-flex min-h-10 cursor-pointer items-center rounded-xl border px-4 text-xs font-bold"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/receptionist/patients/${patient.id}`)}
                      className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center rounded-xl px-4 text-xs font-extrabold"
                    >
                      Open Patient Profile
                    </button>
                  </div>
                </article>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
