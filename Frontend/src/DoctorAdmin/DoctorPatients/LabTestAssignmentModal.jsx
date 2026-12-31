import { useEffect, useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, ChevronDown, FlaskConical, LoaderCircle, Search, UserRound, X } from "lucide-react";
import { toast } from "react-hot-toast";
import CustomSelect from "../../Components/CustomSelect.jsx";
import api from "../../api";

const TEST_CATEGORIES = [
  { value: "Blood", label: "Blood tests" },
  { value: "Urine", label: "Urine tests" },
  { value: "Scan", label: "Scans" },
  { value: "X-Ray", label: "X-rays" },
  { value: "ECG", label: "ECG" },
];

function localDateValue() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function patientAge(patient) {
  if (patient?.age !== null && patient?.age !== undefined && patient.age !== "") {
    return `${patient.age} years`;
  }
  if (!patient?.dateOfBirth) return "—";
  const birth = new Date(`${String(patient.dateOfBirth).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return "—";
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  if (today.getMonth() < birth.getMonth() ||
      (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age -= 1;
  return age >= 0 ? `${age} years` : "—";
}

export default function LabTestAssignmentModal({ patient: rowPatient, onClose, onAssigned }) {
  const [patient, setPatient] = useState(null);
  const [tests, setTests] = useState([]);
  const [testCategory, setTestCategory] = useState("");
  const [selectedTests, setSelectedTests] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [employeeId, setEmployeeId] = useState("");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [priority, setPriority] = useState("Normal");
  const [requiredDate, setRequiredDate] = useState(localDateValue);
  const [instructions, setInstructions] = useState("");
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      api.get(`/lab-tests/doctor/patients/${rowPatient.id}`, { signal: controller.signal }),
      api.get("/lab-tests/list", { signal: controller.signal }),
      api.get("/lab-tests/employees", { signal: controller.signal }),
    ])
      .then(([patientResponse, testResponse, employeeResponse]) => {
        if (!patientResponse.data?.patient ||
            !Array.isArray(testResponse.data?.tests) ||
            !Array.isArray(employeeResponse.data?.employees)) {
          throw new TypeError("Lab assignment context response is invalid.");
        }
        setPatient(patientResponse.data.patient);
        setTests(testResponse.data.tests);
        setEmployees(employeeResponse.data.employees);
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        const message = requestError.response?.data?.message || "Could not load patient, tests, or lab employees.";
        setError(message);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoadingCatalog(false);
        }
      });
    return () => controller.abort();
  }, [rowPatient.id]);

  const filteredEmployees = useMemo(() => {
    const query = employeeSearch.trim().toLowerCase();
    if (!query) return employees;
    return employees.filter((employee) => [
      employee.name,
      employee.employeeId,
      employee.designation,
    ].some((value) => String(value || "").toLowerCase().includes(query)));
  }, [employeeSearch, employees]);

  const filteredTests = useMemo(() => {
    if (!testCategory) return tests;
    return tests.filter((test) =>
      String(test.sampleType || "").trim().toLowerCase() === testCategory.toLowerCase()
    );
  }, [testCategory, tests]);

  const selectedEmployee = employees.find((employee) => String(employee.id) === String(employeeId));

  const toggleTest = (test) => {
    setSelectedTests((current) => {
      const existing = current.find((item) => String(item.testId) === String(test.id));
      if (existing) return current.filter((item) => String(item.testId) !== String(test.id));
      return [...current, { testId: test.id, sampleType: test.sampleType || "" }];
    });
  };

  const updateSampleType = (testId, sampleType) => {
    setSelectedTests((current) => current.map((test) =>
      String(test.testId) === String(testId) ? { ...test, sampleType } : test
    ));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!selectedTests.length || !employeeId || !requiredDate) {
      setError("Choose at least one test, a lab employee, and a required date.");
      return;
    }
    if (selectedTests.some((test) => !String(test.sampleType || "").trim())) {
      setError("Enter a sample type for each selected lab test.");
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.post("/lab-tests/assign", {
        patientId: rowPatient.id,
        employeeId: Number(employeeId),
        tests: selectedTests,
        priority,
        requiredDate,
        instructions,
        additionalNotes,
      });
      toast.success(data.message || "Lab tests assigned successfully.");
      onAssigned?.();
      onClose();
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not assign lab tests.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

  const inputClass =
    "superadmin-profile-input w-full rounded-xl border px-3 py-2.5 text-sm outline-none transition placeholder:text-[var(--color-text-secondary)]/70";
  const selectClass =
    "superadmin-profile-input w-full cursor-pointer appearance-none rounded-xl border pl-3 pr-9 py-2.5 text-sm font-medium outline-none transition";

  return (
    <div
      className="superadmin-modal-backdrop fixed inset-0 z-[130] flex items-center justify-center p-3 backdrop-blur-md sm:p-5"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="lab-assignment-title"
        className="superadmin-modal-shell flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl"
      >
        {/* Dark Navy Hero Header */}
        <header className="superadmin-profile-hero relative isolate shrink-0 overflow-hidden px-5 py-4 sm:px-6 sm:py-5">
          <div
            aria-hidden="true"
            className="superadmin-profile-hero-ring absolute -right-10 -top-20 -z-10 h-44 w-44 rounded-full border-[22px]"
          />
          <div
            aria-hidden="true"
            className="superadmin-profile-hero-glow-gold absolute -right-2 -top-12 -z-10 h-32 w-32 rounded-full blur-2xl"
          />
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close lab assignment"
            className="superadmin-modal-close absolute right-4 top-4 cursor-pointer rounded-full p-2 transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X size={18} aria-hidden="true" />
          </button>
          <div className="flex items-center gap-3.5 pr-10">
            <span className="superadmin-profile-code-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-inner">
              <FlaskConical size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Laboratory Management
              </p>
              <h2 id="lab-assignment-title" className="superadmin-profile-hero-name mt-0.5 truncate text-lg font-black sm:text-xl">
                Assign Lab Tests
              </h2>
              <p className="superadmin-profile-hero-email text-xs">
                Create one assignment with one or more diagnostic tests.
              </p>
            </div>
          </div>
        </header>

        {loading ? (
          <div role="status" aria-label="Loading assignment information" className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5 sm:p-6">
            {error && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </p>
            )}
            <div className="superadmin-skeleton h-24 animate-pulse rounded-2xl" />
            <div className="superadmin-skeleton h-52 animate-pulse rounded-2xl" />
          </div>
        ) : patient ? (
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
              {error && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {error}
                </p>
              )}

              <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
                <div className="mb-3 flex items-center gap-2">
                  <UserRound size={15} className="text-[var(--color-primary)]" aria-hidden="true" />
                  <h3 className="superadmin-heading text-xs font-black uppercase tracking-wide">Patient information</h3>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    ["Patient ID", patient.patientId || "—"],
                    ["Patient name", patient.name || "—"],
                    ["Age", patientAge(patient)],
                    ["Gender", patient.gender || "—"],
                    ["Assigned doctor", patient.assignedDoctor || "—"],
                    ["Hospital", patient.hospitalName || "—"],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5">
                      <p className="superadmin-text-subtle text-[9px] font-bold uppercase tracking-wider">{label}</p>
                      <p className="superadmin-heading mt-1 truncate text-xs font-semibold" title={value}>{value}</p>
                    </div>
                  ))}
                </div>
              </section>

              <label className="block max-w-sm">
                <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Test priority</span>
                <span className="relative block">
                  <CustomSelect value={priority} onChange={(event) => setPriority(event.target.value)} className={selectClass}>
                    <option value="Normal">Normal</option>
                    <option value="Urgent">Urgent</option>
                    <option value="Emergency">Emergency</option>
                  </CustomSelect>
                  <ChevronDown size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                </span>
              </label>

              <section className="rounded-2xl border border-[var(--color-border)] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="superadmin-heading text-xs font-black uppercase tracking-wide">Select lab tests</h3>
                    <p className="superadmin-text-muted mt-1 text-[10px]">Each test keeps its own sample type.</p>
                  </div>
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="block min-w-44">
                      <span className="superadmin-text-subtle mb-1 block text-[9px] font-bold uppercase tracking-wider">Test category</span>
                      <span className="relative block">
                        <CustomSelect
                          value={testCategory}
                          onChange={(event) => setTestCategory(event.target.value)}
                          className={selectClass}
                        >
                          <option value="">All test categories</option>
                          {TEST_CATEGORIES.map((category) => (
                            <option key={category.value} value={category.value}>{category.label}</option>
                          ))}
                        </CustomSelect>
                        <ChevronDown size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                      </span>
                    </label>
                    <span className="superadmin-dashboard-badge-accent rounded-full border px-2.5 py-1 text-[10px] font-black tabular-nums mb-1">
                      {selectedTests.length} selected
                    </span>
                  </div>
                </div>
                {loadingCatalog ? (
                  <div role="status" aria-label="Loading lab tests" className="space-y-2">
                    <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
                    <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
                  </div>
                ) : filteredTests.length ? (
                  <div className="space-y-2">
                    {filteredTests.map((test) => {
                      const selected = selectedTests.find((item) => String(item.testId) === String(test.id));
                      return (
                        <div
                          key={test.id}
                          className={`flex flex-col gap-3 rounded-xl border p-3 transition sm:flex-row sm:items-center ${
                            selected
                              ? "border-[var(--color-primary)]/45 bg-[var(--color-light-teal)]/45"
                              : "border-[var(--color-border)] bg-[var(--color-background)]"
                          }`}
                        >
                          <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={Boolean(selected)}
                              onChange={() => toggleTest(test)}
                              className="mt-0.5 h-4 w-4 cursor-pointer accent-teal-600"
                            />
                            <span className="min-w-0">
                              <span className="superadmin-heading block text-xs font-bold">{test.name}</span>
                              <span className="superadmin-text-muted mt-1 block text-[10px] tabular-nums">
                                {test.offerPrice !== null && test.offerPrice !== undefined
                                  ? `Offer: ₹${Number(test.offerPrice).toFixed(2)} · Price: ₹${Number(test.price).toFixed(2)}`
                                  : `Price: ₹${Number(test.price).toFixed(2)}`}
                              </span>
                              <span className="superadmin-text-muted mt-1 block text-[10px]">Recommended sample: {test.sampleType}</span>
                            </span>
                          </label>
                          {selected && (
                            <label className="block sm:w-56">
                              <span className="superadmin-text-subtle mb-1 block text-[9px] font-bold uppercase tracking-wider">Sample type</span>
                              <input
                                required
                                maxLength={120}
                                value={selected.sampleType}
                                onChange={(event) => updateSampleType(test.id, event.target.value)}
                                className={inputClass}
                              />
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="superadmin-text-muted rounded-xl bg-[var(--color-background)] p-4 text-xs">
                    No {testCategory ? `${testCategory} ` : ""}tests are configured for this hospital.
                  </p>
                )}
              </section>

              <section className="rounded-2xl border border-[var(--color-border)] p-4">
                <div className="mb-3">
                  <h3 className="superadmin-heading text-xs font-black uppercase tracking-wide">Lab employee</h3>
                  <p className="superadmin-text-muted mt-1 text-[10px]">Only active lab employees in this hospital are shown.</p>
                </div>
                <label className="relative mb-3 block">
                  <Search size={14} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={employeeSearch}
                    onChange={(event) => setEmployeeSearch(event.target.value)}
                    placeholder="Search name, employee ID, or designation"
                    className={`${inputClass} pl-9`}
                    aria-label="Search lab employees"
                  />
                </label>
                {filteredEmployees.length ? (
                  <div role="radiogroup" aria-label="Select lab employee" className="grid gap-2 sm:grid-cols-2">
                    {filteredEmployees.map((employee) => {
                      const isSelected = String(employeeId) === String(employee.id);
                      return (
                        <button
                          key={employee.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => setEmployeeId(String(employee.id))}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                            isSelected
                              ? "border-[var(--color-primary)] bg-[var(--color-light-teal)]/65 ring-2 ring-[var(--color-primary)]/15"
                              : "border-[var(--color-border)] bg-[var(--color-background)] hover:border-[var(--color-primary)]/45"
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="superadmin-heading block truncate text-xs font-bold">{employee.name}</span>
                            <span className="superadmin-text-muted mt-1 block truncate text-[10px]">
                              {employee.employeeId} · {employee.designation || "Lab employee"}
                            </span>
                          </span>
                          {isSelected && (
                            <CheckCircle2 size={16} className="shrink-0 text-[var(--color-primary-dark)]" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="superadmin-text-muted rounded-xl bg-[var(--color-background)] p-4 text-xs">
                    {employees.length ? "No employees match your search." : "No active lab employees are available in this hospital."}
                  </p>
                )}
                {selectedEmployee && (
                  <p className="mt-3 text-[11px] font-bold text-[var(--color-primary-dark)]">
                    Selected: {selectedEmployee.name} ({selectedEmployee.employeeId})
                  </p>
                )}
              </section>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">
                    <CalendarDays size={12} className="mr-1 inline" aria-hidden="true" /> Required date
                  </span>
                  <input required type="date" min={localDateValue()} value={requiredDate} onChange={(event) => setRequiredDate(event.target.value)} className={inputClass} />
                </label>
                <div className="hidden md:block" />
                <label className="block">
                  <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Doctor instructions</span>
                  <textarea
                    rows={3}
                    maxLength={5000}
                    value={instructions}
                    onChange={(event) => setInstructions(event.target.value)}
                    placeholder="Clinical context and test instructions"
                    className={`${inputClass} resize-y`}
                  />
                </label>
                <label className="block">
                  <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Additional notes</span>
                  <textarea
                    rows={3}
                    maxLength={3000}
                    value={additionalNotes}
                    onChange={(event) => setAdditionalNotes(event.target.value)}
                    placeholder="Additional sample or handling notes"
                    className={`${inputClass} resize-y`}
                  />
                </label>
              </div>
            </div>

            {/* Pinned Footer */}
            <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] bg-[var(--color-background)]/90 px-5 py-3.5 sm:px-6">
              <p className="superadmin-text-muted text-xs font-semibold tabular-nums">
                {selectedTests.length} test{selectedTests.length === 1 ? "" : "s"} selected
                {selectedEmployee ? ` · ${selectedEmployee.name}` : " · Choose a lab employee"}
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={onClose}
                  className="superadmin-action-pill min-h-10 cursor-pointer rounded-xl border px-4 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || loadingCatalog || !selectedTests.length || !employeeId}
                  className={`superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-5 text-xs font-extrabold transition ${
                    saving ? "disabled:cursor-wait" : "disabled:cursor-not-allowed"
                  }`}
                >
                  {saving ? (
                    <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <FlaskConical size={14} aria-hidden="true" />
                  )}
                  {saving ? "Assigning tests..." : `Assign ${selectedTests.length || ""} test${selectedTests.length === 1 ? "" : "s"}`}
                </button>
              </div>
            </footer>
          </form>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
              {error && (
                <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {error}
                </p>
              )}
              <p className="superadmin-text-muted py-8 text-center text-sm">Patient information could not be loaded.</p>
            </div>
            <footer className="flex shrink-0 justify-end border-t border-[var(--color-border)] bg-[var(--color-background)]/90 px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={onClose}
                className="superadmin-action-pill min-h-10 cursor-pointer rounded-xl border px-4 text-xs font-bold transition"
              >
                Close
              </button>
            </footer>
          </>
        )}
      </section>
    </div>
  );
}
