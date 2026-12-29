import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Plus,
  Search,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../../api";

const PAYMENT_METHODS = [
  ["cash", "Cash"],
  ["upi", "UPI"],
  ["card", "Card"],
  ["bank_transfer", "Bank Transfer"],
  ["insurance", "Insurance"],
];
const CATEGORIES = [
  ["consultation", "Consultation"],
  ["lab", "Laboratory"],
  ["pharmacy", "Pharmacy"],
  ["radiology", "Radiology"],
  ["procedure", "Procedure"],
  ["room", "Room / Bed"],
  ["other", "Other"],
];
const INPUT_CLASS = "superadmin-profile-input w-full rounded-xl border px-3 py-2.5 text-xs";

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 })
    .format(Number(value) || 0);
}

function createItem(overrides = {}) {
  return {
    key: `${Date.now()}-${Math.random()}`,
    category: "other",
    serviceName: "",
    quantity: "1",
    unitPrice: "",
    discountPercent: "0",
    taxPercent: "0",
    sourceType: "manual",
    sourceId: "",
    allowDuplicate: false,
    ...overrides,
  };
}

function calculateItem(item) {
  const quantity = Math.max(0, Number(item.quantity) || 0);
  const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
  const discountPercent = Math.min(100, Math.max(0, Number(item.discountPercent) || 0));
  const taxPercent = Math.min(100, Math.max(0, Number(item.taxPercent) || 0));
  const subtotal = Math.round(quantity * unitPrice * 100) / 100;
  const discount = Math.round(subtotal * discountPercent) / 100;
  const tax = Math.round((subtotal - discount) * taxPercent) / 100;
  return { subtotal, discount, tax, total: subtotal - discount + tax };
}

export default function AddBilling() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [patientQuery, setPatientQuery] = useState(searchParams.get("patientId") || "");
  const [patients, setPatients] = useState([]);
  const [patientLoading, setPatientLoading] = useState(false);
  const [patientError, setPatientError] = useState("");
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [options, setOptions] = useState({ doctors: [], departments: [], categories: CATEGORIES.map(([id]) => id) });
  const [optionsError, setOptionsError] = useState("");
  const [integrations, setIntegrations] = useState({ labItems: [], pharmacyOrders: [], appointments: [] });
  const [integrationError, setIntegrationError] = useState("");
  const [integrationLoading, setIntegrationLoading] = useState(false);
  const [billingType, setBillingType] = useState(searchParams.get("billingType") === "IP" ? "IP" : "OP");
  const [admissionNumber, setAdmissionNumber] = useState(searchParams.get("admissionNumber") || "");
  const [doctorId, setDoctorId] = useState("");
  const [department, setDepartment] = useState("");
  const [items, setItems] = useState([createItem()]);
  const [initialPaymentAmount, setInitialPaymentAmount] = useState("");
  const [initialPaymentMethod, setInitialPaymentMethod] = useState("cash");
  const [initialPaymentReference, setInitialPaymentReference] = useState("");
  const [existingBill, setExistingBill] = useState(null);
  const [pageLoading, setPageLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get("/billing/options", { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.data?.doctors) || !Array.isArray(data?.data?.departments)) {
          throw new TypeError("Billing options response is invalid.");
        }
        setOptions(data.data);
        setOptionsError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        const message = requestError.response?.data?.message || "Could not load billing options.";
        setOptionsError(message);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const billId = searchParams.get("billId");
    if (!billId) return undefined;
    const controller = new AbortController();
    setPageLoading(true);
    api.get(`/billing/${encodeURIComponent(billId)}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!data?.data?.id) throw new TypeError("Existing inpatient bill response is invalid.");
        const bill = data.data;
        if (bill.billingType !== "IP" || bill.isFinalInvoice || bill.status === "cancelled") {
          throw new Error("This inpatient bill cannot receive additional charges.");
        }
        setExistingBill(bill);
        setSelectedPatient({
          id: bill.patientId,
          patientCode: bill.patientCode,
          name: bill.patientName,
          firstName: bill.patientName,
        });
        setBillingType("IP");
        setAdmissionNumber(bill.admissionNumber || "");
        setDoctorId(bill.doctorId || "");
        setDepartment(bill.department || "");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.response?.data?.message || requestError.message || "Could not load this inpatient bill.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setPageLoading(false);
      });
    return () => controller.abort();
  }, [searchParams]);

  useEffect(() => {
    const query = patientQuery.trim();
    if (selectedPatient || query.length < 2) {
      setPatients([]);
      setPatientError("");
      return undefined;
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      setPatientLoading(true);
      api.get("/billing/patients", { params: { search: query }, signal: controller.signal })
        .then(({ data }) => {
          if (!Array.isArray(data?.data?.patients)) throw new TypeError("Patient search response is invalid.");
          setPatients(data.data.patients);
          setPatientError("");
        })
        .catch((requestError) => {
          if (controller.signal.aborted) return;
          setPatients([]);
          setPatientError(requestError.response?.data?.message || "Could not search patients.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setPatientLoading(false);
        });
    }, 250);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [patientQuery, selectedPatient]);

  useEffect(() => {
    if (!selectedPatient?.id || existingBill) return undefined;
    const controller = new AbortController();
    setIntegrationLoading(true);
    api.get(`/billing/integrations/${encodeURIComponent(selectedPatient.id)}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.data?.labItems) || !Array.isArray(data?.data?.pharmacyOrders) ||
            !Array.isArray(data?.data?.appointments)) {
          throw new TypeError("Patient billing integrations response is invalid.");
        }
        setIntegrations(data.data);
        setIntegrationError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setIntegrationError(requestError.response?.data?.message || "Could not load the patient's linked services.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setIntegrationLoading(false);
      });
    return () => controller.abort();
  }, [existingBill, selectedPatient]);

  const totals = useMemo(() => items.reduce((sum, item) => {
    const line = calculateItem(item);
    return {
      subtotal: sum.subtotal + line.subtotal,
      discount: sum.discount + line.discount,
      tax: sum.tax + line.tax,
      total: sum.total + line.total,
    };
  }, { subtotal: 0, discount: 0, tax: 0, total: 0 }), [items]);

  const updateItem = (index, key, value) => {
    setItems((current) => current.map((item, itemIndex) => (
      itemIndex === index ? { ...item, [key]: value } : item
    )));
  };

  const addLinkedItem = (item) => {
    const nextItem = createItem(item);
    const existing = items.find((current) => current.sourceType === nextItem.sourceType && current.sourceId === nextItem.sourceId);
    if (existing && (!existing.allowDuplicate || nextItem.sourceType === "pharmacy")) {
      toast.error("This service is already in the bill.");
      return;
    }
    if (existing) nextItem.allowDuplicate = true;
    setItems((currentItems) => [
      ...currentItems.filter((currentItem) => currentItem.serviceName || currentItem.unitPrice),
      nextItem,
    ]);
  };

  const selectPatient = (patient) => {
    setSelectedPatient(patient);
    setPatientQuery(patient.name);
    setPatients([]);
    setError("");
  };

  const submitBill = async (event) => {
    event.preventDefault();
    setError("");
    if (!selectedPatient) {
      setError("Search for and select a patient before creating the bill.");
      return;
    }
    const validItems = items.filter((item) => item.serviceName.trim());
    if (!validItems.length || validItems.length !== items.length) {
      setError("Complete or remove every billing item before saving.");
      return;
    }
    if (validItems.some((item) => Number(item.unitPrice) < 0 || !Number.isFinite(Number(item.unitPrice)))) {
      setError("Enter a valid unit price for every billing item.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        patientId: selectedPatient.id,
        billingType,
        admissionNumber: billingType === "IP" ? admissionNumber.trim() : null,
        doctorId: doctorId || null,
        department: department || null,
        items: validItems.map(({ key: _key, ...item }) => ({
          ...item,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          discountPercent: Number(item.discountPercent) || 0,
          taxPercent: Number(item.taxPercent) || 0,
          sourceId: item.sourceId || null,
        })),
      };
      if (!existingBill && Number(initialPaymentAmount) > 0) {
        payload.initialPayment = {
          amount: Number(initialPaymentAmount),
          method: initialPaymentMethod,
          reference: initialPaymentReference,
        };
      }
      const { data } = existingBill
        ? await api.post(`/billing/${encodeURIComponent(existingBill.id)}/items`, { items: payload.items })
        : await api.post("/billing", payload);
      toast.success(existingBill ? "Charges added to the inpatient bill." : "Bill created successfully.");
      navigate(`/receptionist/billing?bill=${encodeURIComponent(data.data.id)}`);
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not save the bill.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  if (pageLoading) {
    return <div role="status" aria-label="Loading bill" className="superadmin-skeleton h-64 animate-pulse rounded-3xl" />;
  }

  return (
    <main className="mx-auto max-w-7xl space-y-5 pb-8">
      <header className="superadmin-dashboard-hero flex flex-wrap items-center justify-between gap-4 rounded-3xl border px-5 py-6 sm:px-6">
        <div>
          <button type="button" onClick={() => navigate("/receptionist/billing")} className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-white/80 hover:text-white">
            <ArrowLeft size={14} aria-hidden="true" /> Billing dashboard
          </button>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">Hospital billing</p>
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">
            {existingBill ? "Continue Inpatient Bill" : "Create New Bill"}
          </h1>
          <p className="mt-2 text-sm text-white/75">Create a clear, itemized invoice and record payments securely.</p>
        </div>
      </header>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">{error}</p>}
      {optionsError && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">{optionsError}</p>}

      <form onSubmit={submitBill} className="space-y-5">
        <section className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="superadmin-heading text-base font-black">Patient and visit</h2>
              <p className="superadmin-text-muted mt-1 text-xs">Patient records are limited to your authorized branch.</p>
            </div>
            <div className="flex rounded-xl border border-[var(--color-border)] p-1">
              {["OP", "IP"].map((type) => (
                <button
                  key={type}
                  type="button"
                  disabled={Boolean(existingBill)}
                  onClick={() => setBillingType(type)}
                  className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                    billingType === type ? "superadmin-dashboard-accent-button" : "superadmin-text-muted"
                  } disabled:cursor-not-allowed`}
                >
                  {type === "OP" ? "Outpatient (OP)" : "Inpatient (IP)"}
                </button>
              ))}
            </div>
          </div>

          {existingBill && (
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
              <span><strong>Invoice:</strong> {existingBill.invoiceNumber}</span>
              <span><strong>Current total:</strong> {formatCurrency(existingBill.totalAmount)}</span>
              <span><strong>Balance:</strong> {formatCurrency(existingBill.balanceDue)}</span>
              <span><strong>Admission:</strong> {existingBill.admissionNumber}</span>
            </div>
          )}

          {!existingBill && (
            <div className="relative mt-5">
              <label htmlFor="billing-patient-search" className="superadmin-profile-label block text-xs font-bold">Search patient</label>
              <div className="relative mt-1.5">
                <Search size={15} aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="billing-patient-search"
                  value={patientQuery}
                  onChange={(event) => {
                    setSelectedPatient(null);
                    setPatientQuery(event.target.value);
                  }}
                  placeholder="Patient name, ID, phone or receipt number"
                  autoComplete="off"
                  className={`${INPUT_CLASS} pl-9`}
                />
              </div>
              {patientLoading && <p className="superadmin-text-muted mt-2 text-xs">Searching patients…</p>}
              {patientError && <p role="alert" className="mt-2 text-xs font-semibold text-rose-700">{patientError}</p>}
              {patients.length > 0 && (
                <div className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-xl">
                  {patients.map((patient) => (
                    <button
                      key={patient.id}
                      type="button"
                      onClick={() => selectPatient(patient)}
                      className="superadmin-header-theme-hover flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left"
                    >
                      <UserRound size={16} className="superadmin-icon-muted shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="superadmin-heading block truncate text-xs font-bold">{patient.name}</span>
                        <span className="superadmin-text-muted block truncate text-[10px]">{patient.patientCode || patient.id} · {patient.mobileNumber}</span>
                      </span>
                      <span className="superadmin-text-subtle text-[10px]">{patient.patientType || "Patient"}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {selectedPatient && (
            <div className="mt-5 grid gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div><p className="superadmin-text-subtle text-[10px] font-bold uppercase">Patient</p><p className="superadmin-heading mt-1 text-xs font-bold">{selectedPatient.name}</p></div>
              <div><p className="superadmin-text-subtle text-[10px] font-bold uppercase">Patient ID</p><p className="superadmin-heading mt-1 text-xs font-bold">{selectedPatient.patientCode || selectedPatient.id}</p></div>
              <div><p className="superadmin-text-subtle text-[10px] font-bold uppercase">Phone</p><p className="superadmin-heading mt-1 text-xs font-bold">{selectedPatient.mobileNumber || "—"}</p></div>
              <div><p className="superadmin-text-subtle text-[10px] font-bold uppercase">Current status</p><p className="superadmin-heading mt-1 text-xs font-bold">{selectedPatient.status || "—"}</p></div>
            </div>
          )}

          {billingType === "IP" && (
            <label className="superadmin-profile-label mt-4 block max-w-md text-xs font-bold">
              Admission number<span className="ml-1 text-rose-600">*</span>
              <input
                required
                disabled={Boolean(existingBill)}
                value={admissionNumber}
                onChange={(event) => setAdmissionNumber(event.target.value)}
                maxLength={64}
                placeholder="Enter the hospital admission number"
                className={`${INPUT_CLASS} mt-1.5 disabled:opacity-60`}
              />
            </label>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="superadmin-profile-label text-xs font-bold">
              Doctor
              <select value={doctorId} onChange={(event) => setDoctorId(event.target.value)} className={`${INPUT_CLASS} mt-1.5`}>
                <option value="">Select doctor (optional)</option>
                {options.doctors?.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
              </select>
            </label>
            <label className="superadmin-profile-label text-xs font-bold">
              Department
              <select value={department} onChange={(event) => setDepartment(event.target.value)} className={`${INPUT_CLASS} mt-1.5`}>
                <option value="">Select department (optional)</option>
                {options.departments?.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
          </div>
        </section>

        {selectedPatient && !existingBill && (
          <section className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="superadmin-heading text-base font-black">Linked services</h2>
                <p className="superadmin-text-muted mt-1 text-xs">Add assigned labs, unpaid pharmacy orders, or pending consultation fees.</p>
              </div>
              {integrationLoading && <span role="status" className="superadmin-text-muted text-xs">Loading services…</span>}
            </div>
            {integrationError && <p role="alert" className="mt-3 text-xs font-semibold text-rose-700">{integrationError}</p>}
            {!integrationLoading && !integrationError && (
              <div className="mt-4 grid gap-2 md:grid-cols-2">
                {integrations.labItems.map((item) => (
                  <button
                    key={`lab-${item.id}`}
                    type="button"
                    onClick={() => addLinkedItem({
                      category: "lab", serviceName: item.serviceName, unitPrice: String(item.unitPrice),
                      sourceType: "lab", sourceId: item.id,
                    })}
                    className="superadmin-shop-info-card flex items-center justify-between gap-3 rounded-xl border p-3 text-left"
                  >
                    <span><span className="superadmin-heading block text-xs font-bold">{item.serviceName}</span><span className="superadmin-text-muted mt-1 block text-[10px]">{item.department} · {item.status}</span></span>
                    <span className="shrink-0 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold">Add lab charge</span>
                  </button>
                ))}
                {integrations.pharmacyOrders.map((item) => (
                  <button
                    key={`pharmacy-${item.id}`}
                    type="button"
                    onClick={() => addLinkedItem({
                      category: "pharmacy",
                      serviceName: `Pharmacy order ${item.invoiceNumber} balance`,
                      quantity: "1",
                      unitPrice: String(item.balanceDue),
                      sourceType: "pharmacy",
                      sourceId: item.id,
                    })}
                    className="superadmin-shop-info-card flex items-center justify-between gap-3 rounded-xl border p-3 text-left"
                  >
                    <span><span className="superadmin-heading block text-xs font-bold">Pharmacy {item.invoiceNumber}</span><span className="superadmin-text-muted mt-1 block text-[10px]">Outstanding order balance</span></span>
                    <span className="shrink-0 text-xs font-extrabold">{formatCurrency(item.balanceDue)}</span>
                  </button>
                ))}
                {integrations.appointments.map((item) => (
                  <button
                    key={`appointment-${item.id}`}
                    type="button"
                    onClick={() => addLinkedItem({
                      category: "consultation",
                      serviceName: item.serviceName,
                      quantity: "1",
                      unitPrice: String(item.unitPrice),
                      sourceType: "appointment",
                      sourceId: item.id,
                    })}
                    className="superadmin-shop-info-card flex items-center justify-between gap-3 rounded-xl border p-3 text-left"
                  >
                    <span><span className="superadmin-heading block text-xs font-bold">{item.serviceName}</span><span className="superadmin-text-muted mt-1 block text-[10px]">{item.department}</span></span>
                    <span className="shrink-0 text-xs font-extrabold">{formatCurrency(item.unitPrice)}</span>
                  </button>
                ))}
                {!integrations.labItems.length && !integrations.pharmacyOrders.length && !integrations.appointments.length && (
                  <p className="superadmin-text-muted rounded-xl border border-dashed p-4 text-xs md:col-span-2">No unbilled linked services found for this patient.</p>
                )}
              </div>
            )}
          </section>
        )}

        <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] p-5">
            <div>
              <h2 className="superadmin-heading text-base font-black">Bill items</h2>
              <p className="superadmin-text-muted mt-1 text-xs">Discount and tax are percentages; each line is calculated automatically.</p>
            </div>
            <button type="button" onClick={() => setItems((current) => [...current, createItem()])} className="superadmin-action-pill inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold">
              <Plus size={14} aria-hidden="true" /> Add item
            </button>
          </div>
          <div className="space-y-3 p-4 sm:p-5">
            {items.map((item, index) => {
              const line = calculateItem(item);
              return (
                <article key={item.key} className="grid gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 xl:grid-cols-[1.05fr_1.7fr_0.65fr_0.85fr_0.7fr_0.7fr_auto]">
                  <label className="superadmin-profile-label text-[10px] font-bold">
                    Category
                    <select value={item.category} onChange={(event) => updateItem(index, "category", event.target.value)} className={`${INPUT_CLASS} mt-1.5`}>
                      {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  <label className="superadmin-profile-label text-[10px] font-bold">
                    Service name
                    <input required value={item.serviceName} onChange={(event) => updateItem(index, "serviceName", event.target.value)} maxLength={191} placeholder="Enter service or charge" className={`${INPUT_CLASS} mt-1.5`} />
                  </label>
                  <label className="superadmin-profile-label text-[10px] font-bold">
                    Quantity
                    <input required type="number" min="0.001" step="0.001" value={item.quantity} onChange={(event) => updateItem(index, "quantity", event.target.value)} className={`${INPUT_CLASS} mt-1.5`} />
                  </label>
                  <label className="superadmin-profile-label text-[10px] font-bold">
                    Unit price (₹)
                    <input required type="number" min="0" step="0.01" value={item.unitPrice} onChange={(event) => updateItem(index, "unitPrice", event.target.value)} className={`${INPUT_CLASS} mt-1.5`} />
                  </label>
                  <label className="superadmin-profile-label text-[10px] font-bold">
                    Discount (%)
                    <input type="number" min="0" max="100" step="0.001" value={item.discountPercent} onChange={(event) => updateItem(index, "discountPercent", event.target.value)} className={`${INPUT_CLASS} mt-1.5`} />
                  </label>
                  <label className="superadmin-profile-label text-[10px] font-bold">
                    Tax (%)
                    <input type="number" min="0" max="100" step="0.001" value={item.taxPercent} onChange={(event) => updateItem(index, "taxPercent", event.target.value)} className={`${INPUT_CLASS} mt-1.5`} />
                  </label>
                  <div className="flex items-end justify-between gap-3 xl:flex-col xl:items-end xl:justify-center">
                    <span className="superadmin-heading text-xs font-extrabold">{formatCurrency(line.total)}</span>
                    <button type="button" aria-label={`Remove billing item ${index + 1}`} onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} disabled={items.length === 1} className="superadmin-action-pill rounded-lg border p-2 text-rose-700 disabled:opacity-40">
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] xl:col-span-7">
                    {item.sourceId && (
                      <span className="rounded-full border px-2.5 py-1 font-bold uppercase">{item.sourceType} linked service</span>
                    )}
                    <label className="inline-flex items-center gap-1.5 font-semibold">
                      <input type="checkbox" checked={item.allowDuplicate} onChange={(event) => updateItem(index, "allowDuplicate", event.target.checked)} />
                      Allow duplicate billing
                    </label>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="grid gap-4 border-t border-[var(--color-border)] bg-[var(--color-background)] p-5 lg:grid-cols-[1fr_360px]">
            <div className="grid gap-3 sm:grid-cols-3">
              <div><p className="superadmin-text-subtle text-[10px] font-bold uppercase">Subtotal</p><p className="superadmin-heading mt-1 text-sm font-bold">{formatCurrency(totals.subtotal)}</p></div>
              <div><p className="superadmin-text-subtle text-[10px] font-bold uppercase">Discount</p><p className="superadmin-heading mt-1 text-sm font-bold">{formatCurrency(totals.discount)}</p></div>
              <div><p className="superadmin-text-subtle text-[10px] font-bold uppercase">Tax</p><p className="superadmin-heading mt-1 text-sm font-bold">{formatCurrency(totals.tax)}</p></div>
            </div>
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="superadmin-heading text-sm font-black">Net amount</span>
                <span className="text-xl font-black text-[var(--color-primary-dark)]">{formatCurrency(totals.total)}</span>
              </div>
              {!existingBill && (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <label className="superadmin-profile-label text-[10px] font-bold">
                    Initial payment (₹)
                    <input type="number" min="0" max={totals.total} step="0.01" value={initialPaymentAmount} onChange={(event) => setInitialPaymentAmount(event.target.value)} className={`${INPUT_CLASS} mt-1.5`} />
                  </label>
                  <label className="superadmin-profile-label text-[10px] font-bold">
                    Method
                    <select value={initialPaymentMethod} onChange={(event) => setInitialPaymentMethod(event.target.value)} className={`${INPUT_CLASS} mt-1.5`}>
                      {PAYMENT_METHODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  {initialPaymentMethod !== "cash" && (
                    <label className="superadmin-profile-label col-span-2 text-[10px] font-bold">
                      Transaction reference
                      <input value={initialPaymentReference} onChange={(event) => setInitialPaymentReference(event.target.value)} maxLength={191} className={`${INPUT_CLASS} mt-1.5`} />
                    </label>
                  )}
                </div>
              )}
              {existingBill && <p className="superadmin-text-muted mt-3 text-[10px]">Current bill amount {formatCurrency(existingBill.totalAmount)} · Outstanding {formatCurrency(existingBill.balanceDue)}</p>}
              <button type="submit" disabled={saving || totals.total <= 0} className="superadmin-profile-primary-btn mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold disabled:cursor-wait disabled:opacity-60">
                <Check size={15} aria-hidden="true" /> {saving ? "Saving bill…" : existingBill ? "Add charges to bill" : "Create bill"}
              </button>
            </div>
          </div>
        </section>
      </form>
    </main>
  );
}