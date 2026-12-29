import { useEffect, useMemo, useState } from "react";
import { Pill, Plus, Search, Trash2, UserRound, X } from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../../api";

const FREQUENCIES = [
  ["morning", "Morning"],
  ["afternoon", "Afternoon"],
  ["evening", "Evening"],
  ["night", "Night"],
];
const PATIENT_PAGE_SIZE = 25;

function localDateValue() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function createMedicineRow() {
  return {
    key: `${Date.now()}-${Math.random()}`,
    medicineId: "",
    dosage: "",
    route: "",
    frequency: [],
    durationDays: "",
    quantity: "",
    instructions: "",
  };
}

export default function MedicationPrescriptionModal({ initialPatient = null, onClose, onCreated }) {
  const [patients, setPatients] = useState([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [patientPage, setPatientPage] = useState(1);
  const [patientPagination, setPatientPagination] = useState({ totalPages: 1 });
  const [selectedPatient, setSelectedPatient] = useState(initialPatient);
  const [medicines, setMedicines] = useState([]);
  const [medicineRows, setMedicineRows] = useState([createMedicineRow()]);
  const [date, setDate] = useState(localDateValue);
  const [notes, setNotes] = useState("");
  const [loadingPatients, setLoadingPatients] = useState(!initialPatient);
  const [loadingMedicines, setLoadingMedicines] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (selectedPatient) return undefined;
    const controller = new AbortController();
    api.get("/doctor/patients", {
      params: {
        page: patientPage,
        pageSize: PATIENT_PAGE_SIZE,
        ...(patientSearch.trim() ? { q: patientSearch.trim() } : {}),
      },
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!Array.isArray(data?.patients) || !data?.pagination) {
          throw new TypeError("Patient selection response is invalid.");
        }
        setPatients(data.patients);
        setPatientPagination(data.pagination);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.response?.data?.message || "Could not load your assigned patients.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingPatients(false);
      });
    return () => controller.abort();
  }, [patientPage, patientSearch, selectedPatient]);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/doctor/prescriptions/medicines", { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.medicines)) {
          throw new TypeError("Medicine catalogue response is invalid.");
        }
        setMedicines(data.medicines);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.response?.data?.message || "Could not load active medicines.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingMedicines(false);
      });
    return () => controller.abort();
  }, []);

  const inputClass = "superadmin-profile-input w-full rounded-xl border px-3 py-2.5 text-xs";
  const canSubmit = useMemo(() => (
    Boolean(selectedPatient) &&
    medicineRows.length > 0 &&
    medicineRows.every((row) => row.medicineId && row.dosage.trim() &&
      row.frequency.length > 0 && row.durationDays && row.quantity)
  ), [medicineRows, selectedPatient]);

  const updateMedicineRow = (key, updates) => {
    setMedicineRows((rows) => rows.map((row) => row.key === key ? { ...row, ...updates } : row));
    setError("");
  };

  const selectMedicine = (key, medicineId) => {
    const medicine = medicines.find((item) => item.id === medicineId);
    updateMedicineRow(key, {
      medicineId,
      dosage: medicine?.dosageInstruction || "",
    });
  };

  const toggleFrequency = (key, frequency) => {
    setMedicineRows((rows) => rows.map((row) => {
      if (row.key !== key) return row;
      const selected = row.frequency.includes(frequency);
      return {
        ...row,
        frequency: selected
          ? row.frequency.filter((item) => item !== frequency)
          : [...row.frequency, frequency],
      };
    }));
    setError("");
  };

  const selectPatient = (patient) => {
    setSelectedPatient(patient);
    setMedicineRows([createMedicineRow()]);
    setNotes("");
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!selectedPatient) {
      setError("Select a patient assigned to you.");
      return;
    }
    if (medicineRows.some((row) => !row.frequency.length)) {
      setError("Select at least one daily time for each medicine.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const { data } = await api.post("/doctor/prescriptions", {
        patientId: selectedPatient.id,
        date,
        notes,
        medicines: medicineRows.map((row) => ({
          medicineId: row.medicineId,
          dosage: row.dosage,
          route: row.route,
          frequency: row.frequency,
          durationDays: Number(row.durationDays),
          quantity: Number(row.quantity),
          instructions: row.instructions,
        })),
      });
      toast.success(data.message || "Medication prescription saved.");
      onCreated?.();
      onClose();
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not save the medication prescription.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[#031326]/70 p-3 backdrop-blur-sm sm:p-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="medication-prescription-title"
        className="superadmin-dashboard-panel my-auto max-h-[94vh] w-full max-w-4xl overflow-hidden rounded-3xl border shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--color-border)] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="superadmin-metric-forest flex h-11 w-11 items-center justify-center rounded-xl">
              <Pill size={20} />
            </span>
            <div>
              <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Doctor prescription</p>
              <h2 id="medication-prescription-title" className="superadmin-heading mt-1 text-xl font-black">
                Medication prescription
              </h2>
              <p className="superadmin-text-muted mt-1 text-xs">Select your patient and enter the prescribed medicines.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close medication prescription" className="superadmin-action-pill rounded-lg border p-2">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={submit} className="max-h-[calc(94vh-88px)] space-y-5 overflow-y-auto p-5 sm:p-6">
          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </p>
          )}

          <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h3 className="superadmin-heading text-xs font-black uppercase tracking-wide">Patient</h3>
                <p className="superadmin-text-muted mt-1 text-[10px]">Only patients assigned to your doctor account are listed.</p>
              </div>
              {selectedPatient && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPatient(null);
                    setLoadingPatients(true);
                    setError("");
                  }}
                  className="superadmin-action-pill rounded-lg border px-3 py-2 text-[10px] font-bold"
                >
                  Change patient
                </button>
              )}
            </div>
            {selectedPatient ? (
              <div className="flex items-center gap-3 rounded-xl border border-teal-200 bg-white p-3">
                <UserRound size={16} className="text-teal-700" aria-hidden="true" />
                <div>
                  <p className="superadmin-heading text-xs font-bold">
                    {[selectedPatient.firstName, selectedPatient.lastName].filter(Boolean).join(" ") || "Patient"}
                  </p>
                  <p className="superadmin-text-muted mt-1 text-[10px]">{selectedPatient.patientCode || selectedPatient.id}</p>
                </div>
              </div>
            ) : (
              <>
                <label className="relative mb-3 block">
                  <Search size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={patientSearch}
                    onChange={(event) => {
                      setPatientSearch(event.target.value);
                      setPatientPage(1);
                    }}
                    placeholder="Search patient name, ID, or mobile"
                    aria-label="Search assigned patients for prescription"
                    className={`${inputClass} pl-9`}
                  />
                </label>
                {loadingPatients ? (
                  <div role="status" aria-label="Loading assigned patients" className="space-y-2">
                    <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
                    <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
                  </div>
                ) : patients.length ? (
                  <div className="space-y-2">
                    {patients.map((patient) => (
                      <button
                        key={patient.id}
                        type="button"
                        onClick={() => selectPatient(patient)}
                        className="superadmin-action-pill flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left"
                      >
                        <span>
                          <span className="superadmin-heading block text-xs font-bold">
                            {[patient.firstName, patient.lastName].filter(Boolean).join(" ") || "Patient"}
                          </span>
                          <span className="superadmin-text-muted mt-1 block text-[10px]">
                            {patient.patientCode || "Patient"}{patient.mobileNumber ? ` · ${patient.mobileNumber}` : ""}
                          </span>
                        </span>
                        <span className="whitespace-nowrap rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[9px] font-bold text-blue-800">
                          Select
                        </span>
                      </button>
                    ))}
                    {patientPagination.totalPages > 1 && (
                      <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-3">
                        <button
                          type="button"
                          disabled={patientPage <= 1}
                          onClick={() => setPatientPage((current) => Math.max(1, current - 1))}
                          className="superadmin-action-pill rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-50"
                        >
                          Previous
                        </button>
                        <span className="superadmin-text-muted text-xs">Page {patientPage} of {patientPagination.totalPages}</span>
                        <button
                          type="button"
                          disabled={patientPage >= patientPagination.totalPages}
                          onClick={() => setPatientPage((current) => Math.min(patientPagination.totalPages, current + 1))}
                          className="superadmin-action-pill rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-50"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="superadmin-text-muted rounded-xl bg-white p-4 text-center text-xs">
                    {patientSearch ? "No patients match your search." : "No patients are currently assigned to you."}
                  </p>
                )}
              </>
            )}
          </section>

          {selectedPatient && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="superadmin-text-subtle block text-[10px] font-bold uppercase tracking-wider">
                  Prescription date
                  <input required type="date" value={date} onChange={(event) => setDate(event.target.value)} className={`${inputClass} mt-1.5`} />
                </label>
                <div className="superadmin-text-subtle rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider">
                  Selected patient
                  <p className="superadmin-heading mt-1 text-xs font-semibold normal-case">
                    {[selectedPatient.firstName, selectedPatient.lastName].filter(Boolean).join(" ") || "Patient"}
                  </p>
                </div>
              </div>

              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="superadmin-heading text-xs font-black uppercase tracking-wide">Medicines</h3>
                    <p className="superadmin-text-muted mt-1 text-[10px]">Enter dose, route, schedule, duration, and quantity for each item.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMedicineRows((rows) => [...rows, createMedicineRow()])}
                    className="superadmin-action-pill inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[10px] font-bold"
                  >
                    <Plus size={13} aria-hidden="true" /> Add medicine
                  </button>
                </div>

                {loadingMedicines ? (
                  <div role="status" aria-label="Loading medicine catalogue" className="superadmin-skeleton h-24 animate-pulse rounded-xl" />
                ) : medicines.length ? medicineRows.map((row, index) => (
                  <article key={row.key} className="space-y-4 rounded-2xl border border-[var(--color-border)] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <h4 className="superadmin-heading text-xs font-bold">Medicine {index + 1}</h4>
                      {medicineRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setMedicineRows((rows) => rows.filter((item) => item.key !== row.key))}
                          aria-label={`Remove medicine ${index + 1}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-[10px] font-bold text-rose-700"
                        >
                          <Trash2 size={12} aria-hidden="true" /> Remove
                        </button>
                      )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <label className="superadmin-text-subtle block text-[10px] font-bold uppercase tracking-wider sm:col-span-2 lg:col-span-3">
                        Medicine
                        <select
                          required
                          value={row.medicineId}
                          onChange={(event) => selectMedicine(row.key, event.target.value)}
                          className={`${inputClass} mt-1.5`}
                        >
                          <option value="">Select a medicine</option>
                          {medicines.map((medicine) => (
                            <option key={medicine.id} value={medicine.id}>
                              {medicine.name}{medicine.genericName ? ` · ${medicine.genericName}` : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="superadmin-text-subtle block text-[10px] font-bold uppercase tracking-wider">
                        Dosage
                        <input required maxLength={128} value={row.dosage} onChange={(event) => updateMedicineRow(row.key, { dosage: event.target.value })} placeholder="e.g. 500 mg" className={`${inputClass} mt-1.5`} />
                      </label>
                      <label className="superadmin-text-subtle block text-[10px] font-bold uppercase tracking-wider">
                        Route
                        <input maxLength={128} value={row.route} onChange={(event) => updateMedicineRow(row.key, { route: event.target.value })} placeholder="e.g. oral" className={`${inputClass} mt-1.5`} />
                      </label>
                      <label className="superadmin-text-subtle block text-[10px] font-bold uppercase tracking-wider">
                        Duration (days)
                        <input required min="1" max="3650" type="number" value={row.durationDays} onChange={(event) => updateMedicineRow(row.key, { durationDays: event.target.value })} className={`${inputClass} mt-1.5`} />
                      </label>
                      <label className="superadmin-text-subtle block text-[10px] font-bold uppercase tracking-wider">
                        Quantity
                        <input required min="1" max="100000" type="number" value={row.quantity} onChange={(event) => updateMedicineRow(row.key, { quantity: event.target.value })} className={`${inputClass} mt-1.5`} />
                      </label>
                      <label className="superadmin-text-subtle block text-[10px] font-bold uppercase tracking-wider sm:col-span-2">
                        Instructions
                        <input maxLength={1000} value={row.instructions} onChange={(event) => updateMedicineRow(row.key, { instructions: event.target.value })} placeholder="Additional directions for this medicine" className={`${inputClass} mt-1.5`} />
                      </label>
                    </div>
                    <fieldset>
                      <legend className="superadmin-text-subtle mb-2 text-[10px] font-bold uppercase tracking-wider">Daily schedule</legend>
                      <div className="flex flex-wrap gap-2">
                        {FREQUENCIES.map(([value, label]) => (
                          <label key={value} className="superadmin-action-pill inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[10px] font-semibold">
                            <input type="checkbox" checked={row.frequency.includes(value)} onChange={() => toggleFrequency(row.key, value)} className="h-3.5 w-3.5 accent-teal-700" />
                            {label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </article>
                )) : (
                  <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
                    {error || "No active medicines are available for this hospital."}
                  </p>
                )}
              </section>

              <label className="superadmin-text-subtle block text-[10px] font-bold uppercase tracking-wider">
                Prescription notes
                <textarea maxLength={5000} rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add additional clinical instructions" className={`${inputClass} mt-1.5 resize-y`} />
              </label>
            </>
          )}

          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
            <button type="button" onClick={onClose} disabled={saving} className="superadmin-action-pill rounded-xl border px-4 py-2.5 text-xs font-bold">
              Cancel
            </button>
            {selectedPatient && (
              <button
                type="submit"
                disabled={saving || loadingMedicines || !medicines.length || !canSubmit}
                className="superadmin-profile-primary-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Pill size={14} aria-hidden="true" />
                {saving ? "Saving prescription..." : "Save prescription"}
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
