import { useEffect, useState } from "react";
import { Search, Stethoscope, UserCheck, X } from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../../api.js";

const getPatientName = (patient) =>
  [patient?.firstName, patient?.middleName, patient?.lastName].filter(Boolean).join(" ").trim()
  || "Unnamed Patient";

export default function AssignDoctorModal({ onClose, onAssigned }) {
  const [patientQuery, setPatientQuery] = useState("");
  const [patients, setPatients] = useState([]);
  const [patientId, setPatientId] = useState("");
  const [doctors, setDoctors] = useState([]);
  const [doctorId, setDoctorId] = useState("");
  const [patientsLoading, setPatientsLoading] = useState(true);
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [patientError, setPatientError] = useState("");
  const [doctorError, setDoctorError] = useState("");
  const [submitError, setSubmitError] = useState("");

  const selectedPatient = patients.find((patient) => String(patient.id) === patientId);
  const selectedDoctor = doctors.find((doctor) => String(doctor.id) === doctorId);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      api.get("/admin/patients", {
        params: {
          q: patientQuery.trim(),
          page: 1,
          pageSize: 100,
        },
        signal: controller.signal,
      })
        .then(({ data }) => {
          if (!Array.isArray(data?.patients)) throw new TypeError("Patient list response is invalid.");
          setPatients(data.patients);
          setPatientError("");
        })
        .catch((requestError) => {
          if (controller.signal.aborted) return;
          setPatients([]);
          setPatientError(requestError.response?.data?.message || "Could not load hospital patients.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setPatientsLoading(false);
        });
    }, patientQuery ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [patientQuery]);

  useEffect(() => {
    if (!selectedPatient) return undefined;
    const controller = new AbortController();
    api.get("/doctors/by-department", {
      params: selectedPatient.department ? { departmentId: selectedPatient.department } : {},
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!Array.isArray(data?.doctors)) throw new TypeError("Doctor list response is invalid.");
        setDoctors(data.doctors);
        setDoctorError("");
        const currentDoctorId = String(selectedPatient.doctorId || "");
        setDoctorId(
          data.doctors.some((doctor) => String(doctor.id) === currentDoctorId)
            ? currentDoctorId
            : "",
        );
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setDoctors([]);
        setDoctorError(requestError.response?.data?.message || "Could not load doctors for this patient.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setDoctorsLoading(false);
      });
    return () => controller.abort();
  }, [selectedPatient]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  const choosePatient = (value) => {
    const patient = patients.find((item) => String(item.id) === value);
    setPatientId(value);
    setDoctors([]);
    setDoctorId(patient?.doctorId ? String(patient.doctorId) : "");
    setDoctorError("");
    setSubmitError("");
    if (value) setDoctorsLoading(true);
  };

  const updatePatientSearch = (event) => {
    setPatientQuery(event.target.value);
    setPatientsLoading(true);
    setPatientId("");
    setDoctorId("");
    setDoctors([]);
    setDoctorError("");
    setPatientError("");
    setSubmitError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!selectedPatient || !selectedDoctor) {
      setSubmitError("Choose a patient and a doctor before assigning.");
      return;
    }

    setSubmitting(true);
    setSubmitError("");
    try {
      await api.put(`/admin/patients/${selectedPatient.id}/doctor`, { doctorId });
      toast.success(`Dr. ${selectedDoctor.name} assigned to ${getPatientName(selectedPatient)}.`);
      onAssigned();
      onClose();
    } catch (requestError) {
      setSubmitError(requestError.response?.data?.message || "Could not assign this doctor.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = "mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10 disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="assign-doctor-title"
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-[var(--color-border)] px-5 py-4 sm:px-7">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
              Patient management
            </p>
            <h2 id="assign-doctor-title" className="mt-1 text-xl font-black text-[var(--color-text)]">
              Assign a doctor
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
              Select a patient first; doctors are limited to that patient’s department.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close doctor assignment"
            className="rounded-xl p-2 text-[var(--color-text-secondary)] transition hover:bg-[var(--color-background)] disabled:opacity-50"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={submit} className="space-y-5 px-5 py-5 sm:px-7 sm:py-6">
          {submitError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
              {submitError}
            </p>
          )}

          <label className="block">
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
              <Search size={13} aria-hidden="true" /> Search patient
            </span>
            <input
              type="search"
              value={patientQuery}
              onChange={updatePatientSearch}
              placeholder="Search patient ID, name, mobile, or email"
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
              Patient
            </span>
            <select
              required
              value={patientId}
              onChange={(event) => choosePatient(event.target.value)}
              disabled={patientsLoading || Boolean(patientError)}
              className={inputClass}
            >
              <option value="">
                {patientsLoading ? "Loading patients..." : "Choose a patient"}
              </option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {[patient.patientId, getPatientName(patient), patient.department].filter(Boolean).join(" · ")}
                </option>
              ))}
            </select>
            {patientError && <span role="alert" className="mt-1.5 block text-xs text-rose-600">{patientError}</span>}
            {!patientsLoading && !patientError && patients.length === 100 && (
              <span className="mt-1.5 block text-xs text-[var(--color-text-secondary)]">
                Showing the latest 100 patients. Search to find other records.
              </span>
            )}
          </label>

          <label className="block">
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
              <Stethoscope size={13} aria-hidden="true" /> Doctor
            </span>
            <select
              required
              value={doctorId}
              onChange={(event) => {
                setDoctorId(event.target.value);
                setSubmitError("");
              }}
              disabled={!selectedPatient || doctorsLoading || Boolean(doctorError)}
              className={inputClass}
            >
              <option value="">
                {!selectedPatient
                  ? "Choose a patient first"
                  : doctorsLoading
                    ? "Loading department doctors..."
                    : "Choose a doctor"}
              </option>
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {[doctor.name, doctor.specialization || doctor.department].filter(Boolean).join(" · ")}
                </option>
              ))}
            </select>
            {doctorError && <span role="alert" className="mt-1.5 block text-xs text-rose-600">{doctorError}</span>}
            {selectedPatient?.doctorName && (
              <span className="mt-1.5 block text-xs text-[var(--color-text-secondary)]">
                Currently assigned to {selectedPatient.doctorName}
              </span>
            )}
            {selectedPatient && !doctorsLoading && !doctorError && doctors.length === 0 && (
              <span className="mt-1.5 block text-xs text-[var(--color-text-secondary)]">
                No active doctors are available for {selectedPatient.department || "this department"}.
              </span>
            )}
          </label>

          <div className="flex flex-col-reverse gap-2 border-t border-[var(--color-border)] pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-[var(--color-border)] px-5 py-3 text-sm font-bold text-[var(--color-text)] hover:bg-[var(--color-background)] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || patientsLoading || doctorsLoading || !selectedPatient || !selectedDoctor}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-white transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <UserCheck size={16} aria-hidden="true" />
              {submitting ? "Assigning..." : "Assign doctor"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
