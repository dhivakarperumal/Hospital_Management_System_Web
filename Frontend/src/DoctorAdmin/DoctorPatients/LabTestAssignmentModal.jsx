import { useEffect, useMemo, useState } from "react";
import { CalendarDays, FlaskConical, Search, UserRound, X } from "lucide-react";
import { toast } from "react-hot-toast";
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
  const [departments, setDepartments] = useState([]);
  const [departmentId, setDepartmentId] = useState("");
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
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      api.get(`/lab-tests/doctor/patients/${rowPatient.id}`, { signal: controller.signal }),
      api.get("/lab-tests/departments", { signal: controller.signal }),
    ])
      .then(([patientResponse, departmentResponse]) => {
        if (!patientResponse.data?.patient || !Array.isArray(departmentResponse.data?.departments)) {
          throw new TypeError("Lab assignment context response is invalid.");
        }
        setPatient(patientResponse.data.patient);
        setDepartments(departmentResponse.data.departments);
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        const message = requestError.response?.data?.message || "Could not load patient or lab department information.";
        setError(message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [rowPatient.id]);

  useEffect(() => {
    if (!departmentId) return undefined;
    const controller = new AbortController();
    Promise.all([
      api.get("/lab-tests/list", { params: { departmentId }, signal: controller.signal }),
      api.get("/lab-tests/employees", { params: { departmentId }, signal: controller.signal }),
    ])
      .then(([testResponse, employeeResponse]) => {
        if (!Array.isArray(testResponse.data?.tests) || !Array.isArray(employeeResponse.data?.employees)) {
          throw new TypeError("Lab department catalog response is invalid.");
        }
        setTests(testResponse.data.tests);
        setEmployees(employeeResponse.data.employees);
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.response?.data?.message || "Could not load tests and active lab employees.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCatalog(false);
      });
    return () => controller.abort();
  }, [departmentId]);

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

  const changeDepartment = (value) => {
    setLoadingCatalog(Boolean(value));
    setTests([]);
    setEmployees([]);
    setSelectedTests([]);
    setEmployeeId("");
    setDepartmentId(value);
  };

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
    if (!departmentId || !selectedTests.length || !employeeId || !requiredDate) {
      setError("Choose a department, at least one test, a lab employee, and a required date.");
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
        departmentId: Number(departmentId),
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

  const inputClass = "superadmin-profile-input w-full rounded-xl border px-3 py-2.5 text-sm";

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[#031326]/70 p-3 backdrop-blur-sm sm:p-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="lab-assignment-title"
        className="superadmin-dashboard-panel my-auto max-h-[94vh] w-full max-w-4xl overflow-hidden rounded-3xl border shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--color-border)] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="superadmin-metric-forest flex h-11 w-11 items-center justify-center rounded-xl">
              <FlaskConical size={20} />
            </span>
            <div>
              <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Laboratory management</p>
              <h2 id="lab-assignment-title" className="superadmin-heading mt-1 text-xl font-black">Assign lab tests</h2>
              <p className="superadmin-text-muted mt-1 text-xs">Create one assignment with one or more tests.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close lab assignment" className="superadmin-action-pill rounded-lg border p-2">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[calc(94vh-88px)] overflow-y-auto p-5 sm:p-6">
          {error && (
            <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </p>
          )}
          {loading ? (
            <div role="status" aria-label="Loading assignment information" className="space-y-3">
              <div className="superadmin-skeleton h-24 animate-pulse rounded-2xl" />
              <div className="superadmin-skeleton h-52 animate-pulse rounded-2xl" />
            </div>
          ) : patient ? (
            <>
              <section className="mb-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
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

              {departments.length === 0 ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
                  No active lab employee departments are configured for this hospital.
                </p>
              ) : (
                <form onSubmit={submit} className="space-y-5">
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="block">
                      <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Lab department</span>
                      <select required value={departmentId} onChange={(event) => changeDepartment(event.target.value)} className={inputClass}>
                        <option value="">Select a lab department</option>
                        {departments.map((department) => (
                          <option key={department.id} value={department.id}>{department.name}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Test priority</span>
                      <select value={priority} onChange={(event) => setPriority(event.target.value)} className={inputClass}>
                        <option value="Normal">Normal</option>
                        <option value="Urgent">Urgent</option>
                        <option value="Emergency">Emergency</option>
                      </select>
                    </label>
                  </div>

                  <section className="rounded-2xl border border-[var(--color-border)] p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="superadmin-heading text-xs font-black uppercase tracking-wide">Select lab tests</h3>
                        <p className="superadmin-text-muted mt-1 text-[10px]">Each test keeps its own sample type.</p>
                      </div>
                      <div className="flex flex-wrap items-end gap-3">
                        <label className="block min-w-40">
                          <span className="superadmin-text-subtle mb-1 block text-[9px] font-bold uppercase tracking-wider">Test category</span>
                          <select
                            value={testCategory}
                            onChange={(event) => setTestCategory(event.target.value)}
                            className={inputClass}
                          >
                            <option value="">All test categories</option>
                            {TEST_CATEGORIES.map((category) => (
                              <option key={category.value} value={category.value}>{category.label}</option>
                            ))}
                          </select>
                        </label>
                        <span className="superadmin-text-muted pb-2 text-[10px]">{selectedTests.length} selected</span>
                      </div>
                    </div>
                    {loadingCatalog ? (
                      <div role="status" aria-label="Loading lab tests" className="space-y-2">
                        <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
                        <div className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
                      </div>
                    ) : !departmentId ? (
                      <p className="superadmin-text-muted rounded-xl bg-[var(--color-background)] p-4 text-xs">Choose a department to load tests.</p>
                    ) : filteredTests.length ? (
                      <div className="space-y-2">
                        {filteredTests.map((test) => {
                          const selected = selectedTests.find((item) => String(item.testId) === String(test.id));
                          return (
                            <div key={test.id} className="flex flex-col gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3 sm:flex-row sm:items-center">
                              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={Boolean(selected)}
                                  onChange={() => toggleTest(test)}
                                  className="mt-0.5 h-4 w-4 accent-teal-600"
                                />
                                <span className="min-w-0">
                                  <span className="superadmin-heading block text-xs font-bold">{test.name}</span>
                                  <span className="superadmin-text-muted mt-1 block text-[10px]">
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
                        No {testCategory ? `${testCategory} ` : ""}tests are configured for this department.
                      </p>
                    )}
                  </section>

                  <section className="rounded-2xl border border-[var(--color-border)] p-4">
                    <div className="mb-3">
                      <h3 className="superadmin-heading text-xs font-black uppercase tracking-wide">Lab employee</h3>
                      <p className="superadmin-text-muted mt-1 text-[10px]">Only active employees in this hospital and department are shown.</p>
                    </div>
                    {departmentId && (
                      <>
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
                            {filteredEmployees.map((employee) => (
                              <button
                                key={employee.id}
                                type="button"
                                role="radio"
                                aria-checked={String(employeeId) === String(employee.id)}
                                onClick={() => setEmployeeId(String(employee.id))}
                                className={`rounded-xl border p-3 text-left transition ${
                                  String(employeeId) === String(employee.id)
                                    ? "border-teal-500 bg-teal-50 ring-2 ring-teal-500/15"
                                    : "border-[var(--color-border)] bg-[var(--color-background)] hover:border-teal-300"
                                }`}
                              >
                                <span className="superadmin-heading block text-xs font-bold">{employee.name}</span>
                                <span className="superadmin-text-muted mt-1 block text-[10px]">
                                  {employee.employeeId} · {employee.designation || "Lab employee"}
                                </span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <p className="superadmin-text-muted rounded-xl bg-[var(--color-background)] p-4 text-xs">
                            {employees.length ? "No employees match your search." : "No active lab employees are available in this department."}
                          </p>
                        )}
                      </>
                    )}
                    {selectedEmployee && (
                      <p className="mt-3 text-[10px] font-semibold text-teal-700">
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

                  <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                    <button type="button" disabled={saving} onClick={onClose} className="superadmin-action-pill rounded-xl border px-4 py-2.5 text-xs font-bold">
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving || loadingCatalog || !selectedTests.length || !employeeId}
                      className="superadmin-profile-primary-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold disabled:cursor-wait disabled:opacity-60"
                    >
                      <FlaskConical size={14} aria-hidden="true" />
                      {saving ? "Assigning tests..." : `Assign ${selectedTests.length || ""} test${selectedTests.length === 1 ? "" : "s"}`}
                    </button>
                  </div>
                </form>
              )}
            </>
          ) : (
            <p className="superadmin-text-muted py-8 text-center text-sm">Patient information could not be loaded.</p>
          )}
        </div>
      </section>
    </div>
  );
}
