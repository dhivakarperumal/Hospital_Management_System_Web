import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { BedDouble, CalendarClock, LoaderCircle, Search, UserRound, X } from "lucide-react";
import api from "../../api";

const fieldClass =
  "superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-[var(--color-text-secondary)]/70";
const labelClass = "superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider";

function currentDateTimeValue() {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

function patientName(patient) {
  return [patient.firstName, patient.lastName].filter(Boolean).join(" ") || "Patient";
}

function patientAge(patient) {
  if (patient.age !== undefined && patient.age !== null && patient.age !== "") return patient.age;
  if (!patient.dateOfBirth) return "—";
  const dateOfBirth = new Date(patient.dateOfBirth);
  if (Number.isNaN(dateOfBirth.getTime())) return "—";
  const now = new Date();
  let age = now.getFullYear() - dateOfBirth.getFullYear();
  const beforeBirthday = now.getMonth() < dateOfBirth.getMonth()
    || (now.getMonth() === dateOfBirth.getMonth() && now.getDate() < dateOfBirth.getDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 ? age : "—";
}

function FormField({ label, required = false, error, children }) {
  return (
    <label className={labelClass}>
      {label}{required && <span className="ml-1 text-rose-600">*</span>}
      {children}
      {error && <span className="mt-1 block text-xs font-semibold normal-case text-rose-600">{error}</span>}
    </label>
  );
}

export default function BedAssignmentModal({ floors, rooms, beds, hospitalId, onClose, onAssign }) {
  const [patientSearch, setPatientSearch] = useState("");
  const [patientMatches, setPatientMatches] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [searchingPatients, setSearchingPatients] = useState(false);
  const [patientSearchError, setPatientSearchError] = useState("");
  const [form, setForm] = useState(() => ({
    floorId: "",
    roomId: "",
    bedId: "",
    admissionDateTime: currentDateTimeValue(),
    reasonForAdmission: "",
    additionalNotes: "",
  }));
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const query = patientSearch.trim();
    const requestId = ++requestIdRef.current;
    if (query.length < 2 || selectedPatient) return undefined;

    const controller = new AbortController();
    const timerId = window.setTimeout(async () => {
      setSearchingPatients(true);
      setPatientSearchError("");
      try {
        const { data } = await api.get("/admin/patients", {
          params: { q: query, page: 1, pageSize: 20 },
          signal: controller.signal,
        });
        if (requestId === requestIdRef.current) {
          setPatientMatches(Array.isArray(data?.patients) ? data.patients : []);
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Could not search patients for bed assignment:", error);
        if (requestId === requestIdRef.current) {
          setPatientMatches([]);
          setPatientSearchError(error.response?.data?.message || "Could not search patients.");
        }
      } finally {
        if (!controller.signal.aborted && requestId === requestIdRef.current) {
          setSearchingPatients(false);
        }
      }
    }, 250);
    return () => {
      window.clearTimeout(timerId);
      controller.abort();
    };
  }, [patientSearch, selectedPatient]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

  const activeFloors = useMemo(
    () => floors.filter((floor) => floor.status === "active"),
    [floors],
  );
  const availableRooms = useMemo(
    () => rooms.filter((room) => room.floorId === form.floorId && room.status === "active"),
    [rooms, form.floorId],
  );
  const availableBeds = useMemo(
    () => beds.filter((bed) => (
      bed.floorId === form.floorId
      && bed.roomId === form.roomId
      && bed.bedStatus === "available"
    )),
    [beds, form.floorId, form.roomId],
  );
  const selectedBed = availableBeds.find((bed) => bed.id === form.bedId);

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
    setSubmitError("");
  };

  const choosePatient = (patient) => {
    setSelectedPatient(patient);
    setPatientSearch(patientName(patient));
    setPatientMatches([]);
    setPatientSearchError("");
    setErrors((current) => ({ ...current, patientId: "" }));
    setSubmitError("");
  };

  const handlePatientSearch = (event) => {
    const value = event.target.value;
    setPatientSearch(value);
    setSelectedPatient(null);
    if (value.trim().length < 2) {
      setPatientMatches([]);
      setSearchingPatients(false);
    }
    setPatientSearchError("");
    setErrors((current) => ({ ...current, patientId: "" }));
  };

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!selectedPatient?.patientUuid) nextErrors.patientId = "Choose a patient from the search results.";
    if (!form.floorId) nextErrors.floorId = "Choose a ward.";
    if (!form.roomId) nextErrors.roomId = "Choose a room.";
    if (!form.bedId) nextErrors.bedId = "Choose an available bed.";
    if (!form.admissionDateTime) nextErrors.admissionDateTime = "Admission date and time are required.";
    if (!form.reasonForAdmission.trim()) nextErrors.reasonForAdmission = "Reason for admission is required.";
    setErrors(nextErrors);
    setSubmitError("");
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      await onAssign({
        hospitalId,
        patientId: selectedPatient.patientUuid,
        floorId: form.floorId,
        roomId: form.roomId,
        bedId: form.bedId,
        admissionDateTime: form.admissionDateTime,
        reasonForAdmission: form.reasonForAdmission.trim(),
        additionalNotes: form.additionalNotes.trim(),
      });
      onClose();
    } catch (error) {
      console.error("Could not assign a bed:", error);
      setSubmitError(error.response?.data?.message || error.message || "Could not assign this bed. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      className="superadmin-modal-backdrop fixed inset-0 z-[140] flex items-center justify-center overflow-y-auto p-3 backdrop-blur-md sm:p-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="bed-assignment-title"
        className="superadmin-modal-shell my-auto max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-3xl"
        initial={{ opacity: 0, y: 22, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.98 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
      >
        <header className="superadmin-profile-hero relative isolate overflow-hidden px-5 py-5 sm:px-7">
          <div
            aria-hidden="true"
            className="superadmin-profile-hero-ring absolute -right-10 -top-20 -z-10 h-44 w-44 rounded-full border-[22px]"
          />
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close bed assignment"
            className="superadmin-modal-close absolute right-4 top-4 cursor-pointer rounded-full p-2 transition disabled:opacity-50"
          >
            <X size={18} aria-hidden="true" />
          </button>
          <div className="flex items-center gap-3 pr-10">
            <span className="superadmin-profile-code-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
              <BedDouble size={20} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Inpatient Admission
              </p>
              <h2 id="bed-assignment-title" className="superadmin-profile-hero-name text-lg font-black">
                Bed Assignment
              </h2>
              <p className="superadmin-profile-hero-email text-xs">
                Select a patient and an available bed in this hospital.
              </p>
            </div>
          </div>
        </header>

        <form onSubmit={submit} className="space-y-5 p-4 sm:p-6">
          <section aria-labelledby="assignment-patient-heading">
            <h3 id="assignment-patient-heading" className="superadmin-heading mb-3 flex items-center gap-2 text-sm font-extrabold">
              <UserRound size={16} aria-hidden="true" /> Patient Details
            </h3>
            <FormField label="Search patient" required error={errors.patientId}>
              <span className="relative block">
                <Search size={16} className="superadmin-icon-muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="search"
                  value={patientSearch}
                  onChange={handlePatientSearch}
                  autoComplete="off"
                  placeholder="Name, patient ID, or mobile number"
                  className={`${fieldClass} pl-10`}
                />
                {searchingPatients && (
                  <LoaderCircle size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-[var(--color-primary)]" aria-label="Searching patients" />
                )}
                {patientMatches.length > 0 && !selectedPatient && (
                  <div className="superadmin-modal-shell absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border p-1 shadow-xl">
                    {patientMatches.map((patient) => (
                      <button
                        key={patient.patientUuid}
                        type="button"
                        onClick={() => choosePatient(patient)}
                        className="superadmin-table-row flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-[var(--color-background)]"
                      >
                        <span className="min-w-0">
                          <span className="superadmin-heading block truncate text-sm font-bold">{patientName(patient)}</span>
                          <span className="superadmin-text-muted block truncate text-xs">
                            {patient.patientId || "No patient ID"} · {patient.mobileNumber || "No mobile"}
                          </span>
                        </span>
                        <span className="superadmin-text-subtle shrink-0 text-[10px] font-semibold">
                          {patient.gender || "—"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </span>
              {patientSearchError && (
                <span className="mt-1 block text-xs font-semibold normal-case text-rose-600">{patientSearchError}</span>
              )}
              {!searchingPatients && patientSearch.trim().length >= 2 && !selectedPatient && !patientSearchError && patientMatches.length === 0 && (
                <span className="superadmin-text-muted mt-1 block text-xs font-medium normal-case">No patients found.</span>
              )}
            </FormField>

            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Patient ID", selectedPatient?.patientId || "—"],
                ["Mobile", selectedPatient?.mobileNumber || "—"],
                ["Age", selectedPatient ? patientAge(selectedPatient) : "—"],
                ["Gender", selectedPatient?.gender || "—"],
              ].map(([label, value]) => (
                <div key={label} className="superadmin-shop-info-card min-h-16 rounded-xl border px-3 py-2.5">
                  <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">{label}</p>
                  <p className="superadmin-heading mt-1 truncate text-sm font-semibold">{value}</p>
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="assignment-location-heading">
            <h3 id="assignment-location-heading" className="superadmin-heading mb-3 flex items-center gap-2 text-sm font-extrabold">
              <BedDouble size={16} aria-hidden="true" /> Room &amp; Bed Details
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Ward" required error={errors.floorId}>
                <select
                  value={form.floorId}
                  onChange={(event) => {
                    const floorId = event.target.value;
                    setForm((current) => ({ ...current, floorId, roomId: "", bedId: "" }));
                    setErrors((current) => ({ ...current, floorId: "", roomId: "", bedId: "" }));
                    setSubmitError("");
                  }}
                  className={`${fieldClass} cursor-pointer`}
                >
                  <option value="">Select a ward</option>
                  {activeFloors.map((floor) => (
                    <option key={floor.id} value={floor.id}>{floor.floorName} · {floor.floorNumber}</option>
                  ))}
                </select>
                {activeFloors.length === 0 && (
                  <span className="superadmin-text-muted mt-1 block text-xs font-medium normal-case">No active wards are available.</span>
                )}
              </FormField>
              <FormField label="Room" required error={errors.roomId}>
                <select
                  value={form.roomId}
                  disabled={!form.floorId}
                  onChange={(event) => {
                    const roomId = event.target.value;
                    setForm((current) => ({ ...current, roomId, bedId: "" }));
                    setErrors((current) => ({ ...current, roomId: "", bedId: "" }));
                    setSubmitError("");
                  }}
                  className={`${fieldClass} cursor-pointer disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  <option value="">Select a room</option>
                  {availableRooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      Room {room.roomNumber} · {room.roomName}{room.wardName ? ` · ${room.wardName}` : ""}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Available bed" required error={errors.bedId}>
                <select
                  value={form.bedId}
                  disabled={!form.roomId}
                  onChange={(event) => updateForm("bedId", event.target.value)}
                  className={`${fieldClass} cursor-pointer disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  <option value="">Select an available bed</option>
                  {availableBeds.map((bed) => (
                    <option key={bed.id} value={bed.id}>Bed {bed.bedNumber} · {bed.bedCode || bed.bedType}</option>
                  ))}
                </select>
                {form.roomId && availableBeds.length === 0 && (
                  <span className="superadmin-text-muted mt-1 block text-xs font-medium normal-case">No available beds in this room.</span>
                )}
              </FormField>
              <FormField label="Daily bed charge">
                <div className={`${fieldClass} flex items-center bg-[var(--color-background)]`}>
                  {selectedBed
                    ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(selectedBed.dailyCharge) || 0)
                    : "Select a bed to view charges"}
                </div>
              </FormField>
              <FormField label="Admission date & time" required error={errors.admissionDateTime}>
                <span className="relative block">
                  <CalendarClock size={16} className="superadmin-icon-muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="datetime-local"
                    value={form.admissionDateTime}
                    onChange={(event) => updateForm("admissionDateTime", event.target.value)}
                    className={`${fieldClass} pl-10`}
                  />
                </span>
              </FormField>
              <FormField label="Reason for admission" required error={errors.reasonForAdmission}>
                <input
                  type="text"
                  maxLength={500}
                  value={form.reasonForAdmission}
                  onChange={(event) => updateForm("reasonForAdmission", event.target.value)}
                  placeholder="Enter reason for admission"
                  className={fieldClass}
                />
              </FormField>
              <div className="sm:col-span-2">
                <FormField label="Additional notes">
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={form.additionalNotes}
                    onChange={(event) => updateForm("additionalNotes", event.target.value)}
                    placeholder="Optional notes for this admission"
                    className={`${fieldClass} min-h-20 resize-y`}
                  />
                </FormField>
              </div>
            </div>
          </section>

          {submitError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-700">
              {submitError}
            </p>
          )}

          <footer className="flex flex-col-reverse gap-2 border-t border-[var(--color-border)]/70 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="superadmin-action-pill min-h-11 cursor-pointer rounded-xl border px-5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-extrabold transition disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <BedDouble size={16} aria-hidden="true" />}
              {saving ? "Assigning…" : "Assign Bed"}
            </button>
          </footer>
        </form>
      </motion.section>
    </motion.div>
  );
}
