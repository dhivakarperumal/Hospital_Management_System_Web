import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  BedDouble,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  CreditCard,
  FlaskConical,
  Link2,
  LoaderCircle,
  Pill,
  Plus,
  ReceiptText,
  Search,
  Stethoscope,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import CustomSelect from "../../Components/CustomSelect.jsx";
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

const LABEL_CLASS = "superadmin-profile-label block text-[10.5px] font-extrabold uppercase tracking-[0.09em]";
const INPUT_CLASS =
  "superadmin-profile-input mt-1.5 min-h-10 w-full rounded-xl border px-3 py-2 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-[var(--color-text-secondary)]/70 disabled:cursor-not-allowed disabled:opacity-60";

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function getInitials(value) {
  return String(value || "PT")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "PT";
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

function SelectField({ value, onChange, children, className = "", ...props }) {
  return (
    <span className="relative mt-1.5 block">
      <CustomSelect
        value={value}
        onChange={onChange}
        className={`superadmin-profile-input min-h-10 w-full cursor-pointer appearance-none rounded-xl border pl-3 pr-9 text-sm font-medium outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
        {...props}
      >
        {children}
      </CustomSelect>
      <ChevronDown
        size={15}
        aria-hidden="true"
        className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
      />
    </span>
  );
}

export default function AddBilling() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [patientQuery, setPatientQuery] = useState(searchParams.get("patientId") || "");
  const [patients, setPatients] = useState([]);
  const [patientLoading, setPatientLoading] = useState(false);
  const [patientSearched, setPatientSearched] = useState(false);
  const [patientError, setPatientError] = useState("");
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [options, setOptions] = useState({ doctors: [], departments: [], categories: CATEGORIES.map(([id]) => id) });
  const [optionsError, setOptionsError] = useState("");
  const [integrations, setIntegrations] = useState({
    labItems: [],
    pharmacyOrders: [],
    appointments: [],
    bedAllocations: [],
    assignedDoctor: null,
  });
  const [integrationPatientId, setIntegrationPatientId] = useState("");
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
      setPatientSearched(false);
      setPatientError("");
      return undefined;
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      setPatientLoading(true);
      setPatientSearched(false);
      api.get("/billing/patients", { params: { search: query }, signal: controller.signal })
        .then(({ data }) => {
          if (!Array.isArray(data?.data?.patients)) throw new TypeError("Patient search response is invalid.");
          setPatients(data.data.patients);
          setPatientSearched(true);
          setPatientError("");
        })
        .catch((requestError) => {
          if (controller.signal.aborted) return;
          setPatients([]);
          setPatientSearched(true);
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
    if (!selectedPatient?.id) {
      setIntegrations({
        labItems: [],
        pharmacyOrders: [],
        appointments: [],
        bedAllocations: [],
        assignedDoctor: null,
      });
      setIntegrationPatientId("");
      setIntegrationError("");
      setIntegrationLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setIntegrations({
      labItems: [],
      pharmacyOrders: [],
      appointments: [],
      bedAllocations: [],
      assignedDoctor: null,
    });
    setIntegrationPatientId("");
    setIntegrationError("");
    setIntegrationLoading(true);
    api.get(`/billing/integrations/${encodeURIComponent(selectedPatient.id)}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.data?.labItems) || !Array.isArray(data?.data?.pharmacyOrders)
          || !Array.isArray(data?.data?.appointments) || !Array.isArray(data?.data?.bedAllocations)
          || (data.data.assignedDoctor !== null && typeof data.data.assignedDoctor !== "object")) {
          throw new TypeError("Patient billing integrations response is invalid.");
        }
        setIntegrations(data.data);
        setIntegrationPatientId(selectedPatient.id);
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
  }, [selectedPatient]);

  useEffect(() => {
    if (!selectedPatient?.id || integrationLoading || integrationError
      || integrationPatientId !== selectedPatient.id) return;

    const appointmentItems = integrations.appointments.map((item) => createItem({
      category: "consultation",
      serviceName: item.serviceName,
      quantity: "1",
      unitPrice: String(item.unitPrice),
      sourceType: "appointment",
      sourceId: item.id,
    }));
    const bedItems = integrations.bedAllocations
      .filter((item) => Number(item.stayDays) > 0 && Number(item.dailyCharge) > 0)
      .map((item) => createItem({
        category: "room",
        serviceName: `Bed stay - Admission ${item.admissionId}`,
        quantity: String(item.stayDays),
        maxQuantity: String(item.stayDays),
        unitPrice: String(item.dailyCharge),
        sourceType: "bed",
        sourceId: item.id,
        allowDuplicate: true,
      }));
    const appointmentDoctor = integrations.appointments[0];
    const selectedDoctor = options.doctors?.find((doctor) => doctor.id === doctorId);
    const assignedDoctor = doctorId && integrations.assignedDoctor?.id === doctorId
      ? integrations.assignedDoctor
      : null;
    const autoDoctor = selectedDoctor || assignedDoctor;
    const employeeFeeItem = !existingBill && integrations.appointments.length === 0
      && Number(autoDoctor?.doctorFees ?? autoDoctor?.doctorFee) > 0
      ? [createItem({
          category: "consultation",
          serviceName: `Consultation fee - ${autoDoctor.name}`,
          quantity: "1",
          unitPrice: String(autoDoctor.doctorFees ?? autoDoctor.doctorFee),
          sourceType: "employee_fee",
          sourceId: autoDoctor.id,
          allowDuplicate: true,
        })]
      : [];
    const automaticItems = [...bedItems, ...appointmentItems, ...employeeFeeItem];

    const selectedDoctorId = appointmentDoctor?.doctorId || integrations.assignedDoctor?.id;
    if (selectedDoctorId) {
      setDoctorId((current) => current || selectedDoctorId);
      setDepartment((current) => current || appointmentDoctor?.department || integrations.assignedDoctor?.department || "");
    }
    if (bedItems.length > 0) {
      setBillingType("IP");
      if (!existingBill) {
        setAdmissionNumber((current) => current || integrations.bedAllocations[0]?.admissionId || "");
      }
    }
    setItems((current) => {
      const retained = current.filter((item) => (
        !["bed", "appointment", "employee_fee"].includes(item.sourceType)
      ));
      const completedRetained = retained.filter((item) => (
        item.sourceType !== "manual" || item.serviceName.trim() || item.unitPrice
      ));
      const next = [...completedRetained, ...automaticItems];
      return next.length ? next : [createItem()];
    });
  }, [
    doctorId,
    existingBill,
    integrationError,
    integrationLoading,
    integrationPatientId,
    integrations,
    options.doctors,
    selectedPatient,
  ]);

  const totals = useMemo(() => items.reduce((sum, item) => {
    const line = calculateItem(item);
    return {
      subtotal: sum.subtotal + line.subtotal,
      discount: sum.discount + line.discount,
      tax: sum.tax + line.tax,
      total: sum.total + line.total,
    };
  }, { subtotal: 0, discount: 0, tax: 0, total: 0 }), [items]);

  const totalLinkedCount = integrations.labItems.length
    + integrations.pharmacyOrders.length
    + integrations.appointments.length
    + integrations.bedAllocations.length
    + (integrations.appointments.length === 0 && Number(
      options.doctors?.find((doctor) => doctor.id === doctorId)?.doctorFees
        ?? (integrations.assignedDoctor?.id === doctorId ? integrations.assignedDoctor.doctorFee : 0),
    ) > 0 ? 1 : 0);

  const addedSourceKeys = useMemo(
    () => new Set(items.filter((item) => item.sourceId).map((item) => `${item.sourceType}:${item.sourceId}`)),
    [items],
  );

  const initialPaidNumeric = Math.max(0, Number(initialPaymentAmount) || 0);
  const projectedBalance = Math.max(0, Math.round((totals.total - initialPaidNumeric) * 100) / 100);

  const updateItem = (index, key, value) => {
    setItems((current) => current.map((item, itemIndex) => (
      itemIndex === index ? { ...item, [key]: value } : item
    )));
  };

  const addLinkedItem = (item) => {
    const nextItem = createItem(item);
    const existing = items.find((current) => current.sourceType === nextItem.sourceType && current.sourceId === nextItem.sourceId);
    if (existing && (!existing.allowDuplicate
      || ["pharmacy", "bed", "employee_fee"].includes(nextItem.sourceType))) {
      toast.error("This service is already in the bill.");
      return;
    }
    if (existing) nextItem.allowDuplicate = true;
    setItems((currentItems) => [
      ...currentItems.filter((currentItem) => currentItem.serviceName || currentItem.unitPrice),
      nextItem,
    ]);
    toast.success(`Added "${nextItem.serviceName}" to bill.`);
  };

  const selectPatient = (patient) => {
    setSelectedPatient(patient);
    setPatientQuery(patient.name);
    setPatients([]);
    setPatientSearched(false);
    setDoctorId("");
    setDepartment("");
    setItems((current) => {
      const manualItems = current.filter((item) => (
        item.sourceType === "manual" && (item.serviceName.trim() || item.unitPrice)
      ));
      return manualItems.length ? manualItems : [createItem()];
    });
    setError("");
  };

  const clearPatient = () => {
    setSelectedPatient(null);
    setPatientQuery("");
    setPatients([]);
    setPatientSearched(false);
    setPatientError("");
    setDoctorId("");
    setDepartment("");
    setItems((current) => {
      const manualItems = current.filter((item) => (
        item.sourceType === "manual" && (item.serviceName.trim() || item.unitPrice)
      ));
      return manualItems.length ? manualItems : [createItem()];
    });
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
        items: validItems.map(({ key: _key, maxQuantity: _maxQuantity, ...item }) => ({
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
    return (
      <div role="status" aria-label="Loading bill" className="space-y-5 pb-8">
        <div className="superadmin-skeleton h-32 animate-pulse rounded-3xl" />
        <div className="superadmin-skeleton h-56 animate-pulse rounded-2xl" />
        <div className="superadmin-skeleton h-72 animate-pulse rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8">
      {/* Hero Banner */}
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-3xl border p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="superadmin-profile-hero-ring absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[28px]"
        />
        <div
          aria-hidden="true"
          className="superadmin-profile-hero-glow-gold absolute -right-2 -top-14 -z-10 h-44 w-44 rounded-full blur-2xl"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="superadmin-profile-code-icon mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner">
              <ReceiptText size={22} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Reception · Hospital Billing
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                {existingBill ? "Continue Inpatient Bill" : "Create New Bill"}
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                {existingBill
                  ? `Add new inpatient charges to invoice ${existingBill.invoiceNumber}.`
                  : "Build a clear, itemized invoice, import linked services, and record initial payments."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("/receptionist/billing")}
            className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 self-start rounded-xl border px-4 py-2.5 text-sm font-bold transition sm:self-center"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Back to Billing
          </button>
        </div>
      </section>

      {error && (
        <div role="alert" className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-xs font-semibold text-rose-800 sm:text-sm">
          <AlertTriangle size={17} className="shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {optionsError && (
        <div role="alert" className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs font-semibold text-amber-800 sm:text-sm">
          <AlertTriangle size={17} className="shrink-0" aria-hidden="true" />
          <span>{optionsError}</span>
        </div>
      )}

      <form onSubmit={submitBill} className="space-y-5">
        {/* Patient & Visit */}
        <section className="superadmin-table-wrapper rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
          <header className="superadmin-divider flex flex-col justify-between gap-3 rounded-t-2xl border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <UserRound size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                  Patient &amp; Visit
                </h2>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  Patient records are scoped to your authorized hospital branch.
                </p>
              </div>
            </div>

            <div className="superadmin-shop-view-shell inline-flex self-start rounded-xl border p-1 sm:self-center" role="group" aria-label="Billing type">
              {["OP", "IP"].map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={billingType === type}
                  disabled={Boolean(existingBill)}
                  onClick={() => setBillingType(type)}
                  className={`min-h-9 cursor-pointer whitespace-nowrap rounded-lg px-3.5 text-xs font-extrabold transition disabled:cursor-not-allowed ${
                    billingType === type
                      ? "superadmin-dashboard-accent-button"
                      : "superadmin-text-subtle hover:text-[var(--color-primary-dark)] disabled:opacity-50"
                  }`}
                >
                  {type === "OP" ? "Outpatient (OP)" : "Inpatient (IP)"}
                </button>
              ))}
            </div>
          </header>

          <div className="space-y-4 p-5 sm:p-6">
            {existingBill && (
              <div className="grid gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--color-accent)_26%,transparent)] bg-[var(--color-light-blue)]/65 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Invoice</p>
                  <p className="superadmin-heading mt-1 font-mono text-sm font-black">{existingBill.invoiceNumber}</p>
                </div>
                <div>
                  <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Current Total</p>
                  <p className="superadmin-heading mt-1 text-sm font-extrabold tabular-nums">{formatCurrency(existingBill.totalAmount)}</p>
                </div>
                <div>
                  <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Balance Due</p>
                  <p className="mt-1 text-sm font-extrabold text-rose-700 tabular-nums">{formatCurrency(existingBill.balanceDue)}</p>
                </div>
                <div>
                  <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Admission</p>
                  <p className="superadmin-heading mt-1 font-mono text-sm font-bold">{existingBill.admissionNumber || "—"}</p>
                </div>
              </div>
            )}

            {!existingBill && (
              <div className="relative">
                <label htmlFor="billing-patient-search" className={LABEL_CLASS}>
                  Search Patient<span className="ml-1 text-rose-600">*</span>
                </label>
                <div className="relative mt-1.5">
                  <Search
                    size={16}
                    aria-hidden="true"
                    className="superadmin-icon-muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
                  />
                  <input
                    id="billing-patient-search"
                    value={patientQuery}
                    onChange={(event) => {
                      setSelectedPatient(null);
                      setPatientQuery(event.target.value);
                    }}
                    placeholder="Search by patient name, ID, phone, or receipt number..."
                    autoComplete="off"
                    className="superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 pr-10 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-[var(--color-text-secondary)]/70"
                  />
                  {patientLoading ? (
                    <LoaderCircle
                      size={16}
                      aria-hidden="true"
                      className="superadmin-icon-muted absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin"
                    />
                  ) : patientQuery ? (
                    <button
                      type="button"
                      onClick={clearPatient}
                      aria-label="Clear patient search"
                      className="superadmin-icon-muted absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1 transition hover:text-[var(--color-primary-dark)]"
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                {patientError && (
                  <p role="alert" className="mt-2 text-xs font-semibold text-rose-700">{patientError}</p>
                )}

                {!selectedPatient && patients.length > 0 && (
                  <div className="absolute z-30 mt-1.5 max-h-72 w-full overflow-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-[0_18px_42px_-12px_rgba(8,43,89,0.22)]">
                    {patients.map((patient) => (
                      <button
                        key={patient.id}
                        type="button"
                        onClick={() => selectPatient(patient)}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[var(--color-light-teal)]/65"
                      >
                        <span
                          aria-hidden="true"
                          className="superadmin-metric-forest flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-black"
                        >
                          {getInitials(patient.name)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="superadmin-heading block truncate text-sm font-extrabold">
                            {patient.name}
                          </span>
                          <span className="superadmin-text-muted block truncate text-xs">
                            <span className="font-mono">{patient.patientCode || patient.id}</span>
                            {patient.mobileNumber ? ` · ${patient.mobileNumber}` : ""}
                          </span>
                        </span>
                        <span className="superadmin-table-pill shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold">
                          {patient.patientType || "Patient"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {!selectedPatient && !patientLoading && patientSearched && !patientError && patients.length === 0 && patientQuery.trim().length >= 2 && (
                  <p className="superadmin-text-muted mt-2 text-xs font-medium">
                    No matching patients found for &ldquo;{patientQuery.trim()}&rdquo;.
                  </p>
                )}
              </div>
            )}

            {selectedPatient && (
              <div className="flex flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-black"
                    >
                      {getInitials(selectedPatient.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Patient</p>
                      <p className="superadmin-heading truncate text-sm font-extrabold">{selectedPatient.name}</p>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Patient ID</p>
                    <p className="superadmin-heading mt-1 truncate font-mono text-xs font-bold">
                      {selectedPatient.patientCode || selectedPatient.id}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Phone</p>
                    <p className="superadmin-heading mt-1 truncate text-xs font-bold">
                      {selectedPatient.mobileNumber || "—"}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Current Status</p>
                    <p className="superadmin-heading mt-1 truncate text-xs font-bold">
                      {selectedPatient.status || "—"}
                    </p>
                  </div>
                </div>
                {!existingBill && (
                  <button
                    type="button"
                    onClick={clearPatient}
                    className="superadmin-action-pill inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border px-3 text-xs font-bold transition"
                  >
                    Change
                  </button>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {billingType === "IP" && (
                <label className={LABEL_CLASS}>
                  Admission Number<span className="ml-1 text-rose-600">*</span>
                  <input
                    required
                    disabled={Boolean(existingBill)}
                    value={admissionNumber}
                    onChange={(event) => setAdmissionNumber(event.target.value)}
                    maxLength={64}
                    placeholder="e.g. ADM-2026-001"
                    className={`${INPUT_CLASS} min-h-11`}
                  />
                </label>
              )}

              <label className={LABEL_CLASS}>
                Doctor
                <SelectField
                  value={doctorId}
                  onChange={(event) => setDoctorId(event.target.value)}
                  className="min-h-11"
                >
                  <option value="">Select doctor (optional)</option>
                  {options.doctors?.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>{doctor.name}</option>
                  ))}
                </SelectField>
              </label>

              <label className={LABEL_CLASS}>
                Department
                <SelectField
                  value={department}
                  onChange={(event) => setDepartment(event.target.value)}
                  className="min-h-11"
                >
                  <option value="">Select department (optional)</option>
                  {options.departments?.map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </SelectField>
              </label>
            </div>
          </div>
        </section>

        {/* Linked Services */}
        {selectedPatient && !existingBill && (
          <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
            <header className="superadmin-divider flex flex-col justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                  <Link2 size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                    Linked Services
                  </h2>
                  <p className="superadmin-text-muted truncate text-xs font-medium">
                    Bed days and consultation fees are added automatically; labs and pharmacy can be imported.
                  </p>
                </div>
              </div>
              {integrationLoading ? (
                <span role="status" className="superadmin-text-muted inline-flex items-center gap-1.5 text-xs font-semibold">
                  <LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> Loading…
                </span>
              ) : (
                <span className="superadmin-dashboard-badge-accent self-start rounded-full border px-3 py-1 text-[11px] font-black tabular-nums sm:self-center">
                  {totalLinkedCount} available
                </span>
              )}
            </header>

            <div className="p-5 sm:p-6">
              {integrationError && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                  {integrationError}
                </p>
              )}

              {integrationLoading && (
                <div className="grid gap-3 md:grid-cols-2">
                  {[1, 2].map((skeleton) => (
                    <div key={skeleton} className="superadmin-skeleton h-16 animate-pulse rounded-xl" />
                  ))}
                </div>
              )}

              {!integrationLoading && !integrationError && totalLinkedCount > 0 && (
                <div className="grid gap-3 md:grid-cols-2">
                  {integrations.bedAllocations.map((item) => {
                    const added = addedSourceKeys.has(`bed:${item.id}`);
                    return (
                      <button
                        key={`bed-${item.id}`}
                        type="button"
                        disabled={added}
                        onClick={() => addLinkedItem({
                          category: "room",
                          serviceName: `Bed stay - Admission ${item.admissionId}`,
                          quantity: String(item.stayDays),
                          maxQuantity: String(item.stayDays),
                          unitPrice: String(item.dailyCharge),
                          sourceType: "bed",
                          sourceId: item.id,
                          allowDuplicate: true,
                        })}
                        className={`superadmin-shop-info-card flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                          added ? "border-emerald-300 bg-emerald-50/50" : "cursor-pointer hover:border-[var(--color-primary)]/45"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-light-teal)] text-[var(--color-primary-dark)]">
                            <BedDouble size={18} aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="superadmin-heading block truncate text-xs font-extrabold">Bed stay</span>
                            <span className="superadmin-text-muted mt-0.5 block truncate text-[11px]">
                              {item.stayDays} unbilled day(s) × {formatCurrency(item.dailyCharge)}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0">
                          {added ? (
                            <span className="superadmin-badge-success inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold">
                              <CheckCircle2 size={12} aria-hidden="true" /> Added automatically
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-light-teal)] px-2.5 py-1.5 text-[11px] font-extrabold text-[var(--color-primary-dark)] tabular-nums">
                              <Plus size={12} aria-hidden="true" /> {formatCurrency(item.stayDays * item.dailyCharge)}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}

                  {integrations.appointments.length === 0 && Number(
                    options.doctors?.find((doctor) => doctor.id === doctorId)?.doctorFees
                      ?? (integrations.assignedDoctor?.id === doctorId ? integrations.assignedDoctor.doctorFee : 0),
                  ) > 0 && (() => {
                    const doctor = options.doctors?.find((option) => option.id === doctorId);
                    const doctorFee = Number(doctor?.doctorFees
                      ?? (integrations.assignedDoctor?.id === doctorId ? integrations.assignedDoctor.doctorFee : 0));
                    const doctorName = doctor?.name
                      || (integrations.assignedDoctor?.id === doctorId ? integrations.assignedDoctor.name : "");
                    const added = addedSourceKeys.has(`employee_fee:${doctorId}`);
                    return (
                      <button
                        type="button"
                        disabled={added}
                        onClick={() => addLinkedItem({
                          category: "consultation",
                          serviceName: `Consultation fee - ${doctorName}`,
                          quantity: "1",
                          unitPrice: String(doctorFee),
                          sourceType: "employee_fee",
                          sourceId: doctorId,
                          allowDuplicate: true,
                        })}
                        className={`superadmin-shop-info-card flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                          added ? "border-emerald-300 bg-emerald-50/50" : "cursor-pointer hover:border-[var(--color-primary)]/45"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-light-teal)] text-[var(--color-primary-dark)]">
                            <Stethoscope size={18} aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="superadmin-heading block truncate text-xs font-extrabold">Doctor consultation fee</span>
                            <span className="superadmin-text-muted mt-0.5 block truncate text-[11px]">{doctorName}</span>
                          </span>
                        </span>
                        <span className="shrink-0">
                          {added ? (
                            <span className="superadmin-badge-success inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold">
                              <CheckCircle2 size={12} aria-hidden="true" /> Added automatically
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-light-teal)] px-2.5 py-1.5 text-[11px] font-extrabold text-[var(--color-primary-dark)] tabular-nums">
                              <Plus size={12} aria-hidden="true" /> {formatCurrency(doctorFee)}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })()}

                  {integrations.labItems.map((item) => {
                    const added = addedSourceKeys.has(`lab:${item.id}`);
                    return (
                      <button
                        key={`lab-${item.id}`}
                        type="button"
                        onClick={() => addLinkedItem({
                          category: "lab",
                          serviceName: item.serviceName,
                          unitPrice: String(item.unitPrice),
                          sourceType: "lab",
                          sourceId: item.id,
                        })}
                        className={`superadmin-shop-info-card flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition hover:-translate-y-0.5 ${
                          added ? "border-emerald-300 bg-emerald-50/50" : "hover:border-[var(--color-primary)]/45"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-light-blue)] text-[var(--color-accent-dark)]">
                            <FlaskConical size={18} aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="superadmin-heading block truncate text-xs font-extrabold">{item.serviceName}</span>
                            <span className="superadmin-text-muted mt-0.5 block truncate text-[11px]">
                              {item.department} · {item.status}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0">
                          {added ? (
                            <span className="superadmin-badge-success inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold">
                              <CheckCircle2 size={12} aria-hidden="true" /> Added
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-light-teal)] px-2.5 py-1.5 text-[11px] font-extrabold text-[var(--color-primary-dark)]">
                              <Plus size={12} aria-hidden="true" /> {formatCurrency(item.unitPrice)}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}

                  {integrations.pharmacyOrders.map((item) => {
                    const added = addedSourceKeys.has(`pharmacy:${item.id}`);
                    return (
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
                        className={`superadmin-shop-info-card flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition hover:-translate-y-0.5 ${
                          added ? "border-emerald-300 bg-emerald-50/50" : "hover:border-[var(--color-primary)]/45"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                            <Pill size={18} aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="superadmin-heading block truncate text-xs font-extrabold">
                              Pharmacy {item.invoiceNumber}
                            </span>
                            <span className="superadmin-text-muted mt-0.5 block truncate text-[11px]">
                              Outstanding order balance
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0">
                          {added ? (
                            <span className="superadmin-badge-success inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold">
                              <CheckCircle2 size={12} aria-hidden="true" /> Added
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-light-teal)] px-2.5 py-1.5 text-[11px] font-extrabold text-[var(--color-primary-dark)] tabular-nums">
                              <Plus size={12} aria-hidden="true" /> {formatCurrency(item.balanceDue)}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}

                  {integrations.appointments.map((item) => {
                    const added = addedSourceKeys.has(`appointment:${item.id}`);
                    return (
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
                        className={`superadmin-shop-info-card flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition hover:-translate-y-0.5 ${
                          added ? "border-emerald-300 bg-emerald-50/50" : "hover:border-[var(--color-primary)]/45"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-light-teal)] text-[var(--color-primary-dark)]">
                            <Stethoscope size={18} aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="superadmin-heading block truncate text-xs font-extrabold">{item.serviceName}</span>
                            <span className="superadmin-text-muted mt-0.5 block truncate text-[11px]">
                              {item.department}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0">
                          {added ? (
                            <span className="superadmin-badge-success inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold">
                              <CheckCircle2 size={12} aria-hidden="true" /> Added
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-light-teal)] px-2.5 py-1.5 text-[11px] font-extrabold text-[var(--color-primary-dark)] tabular-nums">
                              <Plus size={12} aria-hidden="true" /> {formatCurrency(item.unitPrice)}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {!integrationLoading && !integrationError && totalLinkedCount === 0 && (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)] px-5 py-8 text-center">
                  <span className="superadmin-empty-icon flex h-11 w-11 items-center justify-center rounded-2xl">
                    <Link2 size={19} aria-hidden="true" />
                  </span>
                  <p className="superadmin-heading mt-3 text-sm font-extrabold">No unbilled linked services</p>
                  <p className="superadmin-text-muted mt-1 text-xs">
                    You can still add charges manually in the Bill Items section below.
                  </p>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Bill Items */}
        <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
          <header className="superadmin-divider flex flex-col justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <ClipboardList size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                  Bill Items
                </h2>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  Discount and tax are percentages; each line total updates automatically.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setItems((current) => [...current, createItem()])}
              className="superadmin-action-pill inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-xl border px-3.5 text-xs font-extrabold transition sm:self-center"
            >
              <Plus size={15} aria-hidden="true" /> Add Item
            </button>
          </header>

          <div className="space-y-3 p-4 sm:p-5">
            {items.map((item, index) => {
              const line = calculateItem(item);
              return (
                <article
                  key={item.key}
                  className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)]/75 p-4 transition hover:border-[var(--color-primary)]/35"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)]/80 pb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black">
                        Item #{index + 1}
                      </span>
                      {item.sourceId && (
                        <span className="superadmin-dashboard-badge-accent inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase">
                          {item.sourceType} linked
                        </span>
                      )}
                      {!["bed", "employee_fee"].includes(item.sourceType) && (
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-[var(--color-text-secondary)]">
                          <input
                            type="checkbox"
                            checked={item.allowDuplicate}
                            onChange={(event) => updateItem(index, "allowDuplicate", event.target.checked)}
                            className="h-3.5 w-3.5 cursor-pointer accent-[var(--color-primary)]"
                          />
                          Allow duplicate billing
                        </label>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="superadmin-heading text-sm font-black tabular-nums">
                        {formatCurrency(line.total)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove billing item ${index + 1}`}
                        title={items.length === 1 ? "At least one item is required" : "Remove item"}
                        onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                        disabled={items.length === 1}
                        className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-1.5 transition disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
                    <label className={`${LABEL_CLASS} lg:col-span-3`}>
                      Category
                      <SelectField
                        value={item.category}
                        onChange={(event) => updateItem(index, "category", event.target.value)}
                        disabled={["bed", "employee_fee"].includes(item.sourceType)}
                      >
                        {CATEGORIES.map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </SelectField>
                    </label>
                    <label className={`${LABEL_CLASS} lg:col-span-9`}>
                      Service Name<span className="ml-1 text-rose-600">*</span>
                      <input
                        required
                        value={item.serviceName}
                        onChange={(event) => updateItem(index, "serviceName", event.target.value)}
                        maxLength={191}
                        placeholder="Enter service, consultation, test, or charge description"
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className={`${LABEL_CLASS} lg:col-span-3`}>
                      Quantity<span className="ml-1 text-rose-600">*</span>
                      <input
                        required
                        type="number"
                        min={["bed", "employee_fee"].includes(item.sourceType) ? "1" : "0.001"}
                        max={item.sourceType === "bed" ? item.maxQuantity : undefined}
                        step={["bed", "employee_fee"].includes(item.sourceType) ? "1" : "0.001"}
                        value={item.quantity}
                        onChange={(event) => updateItem(index, "quantity", event.target.value)}
                        disabled={item.sourceType === "employee_fee"}
                        className={`${INPUT_CLASS} tabular-nums`}
                      />
                    </label>
                    <label className={`${LABEL_CLASS} lg:col-span-3`}>
                      Unit Price (₹)<span className="ml-1 text-rose-600">*</span>
                      <input
                        required
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        value={item.unitPrice}
                        onChange={(event) => updateItem(index, "unitPrice", event.target.value)}
                        disabled={["bed", "employee_fee"].includes(item.sourceType)}
                        className={`${INPUT_CLASS} tabular-nums`}
                      />
                    </label>
                    <label className={`${LABEL_CLASS} lg:col-span-3`}>
                      Discount (%)
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.001"
                        value={item.discountPercent}
                        onChange={(event) => updateItem(index, "discountPercent", event.target.value)}
                        className={`${INPUT_CLASS} tabular-nums`}
                      />
                    </label>
                    <label className={`${LABEL_CLASS} lg:col-span-3`}>
                      Tax (%)
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.001"
                        value={item.taxPercent}
                        onChange={(event) => updateItem(index, "taxPercent", event.target.value)}
                        className={`${INPUT_CLASS} tabular-nums`}
                      />
                    </label>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Totals & Payment Footer */}
          <div className="grid gap-5 border-t border-[var(--color-border)] bg-[var(--color-background)]/80 p-5 sm:p-6 lg:grid-cols-[1fr_390px]">
            <div className="grid content-start gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Subtotal</p>
                <p className="superadmin-heading mt-1.5 text-lg font-black tabular-nums">
                  {formatCurrency(totals.subtotal)}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Discount</p>
                <p className="mt-1.5 text-lg font-black text-amber-700 tabular-nums">
                  - {formatCurrency(totals.discount)}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Tax</p>
                <p className="superadmin-heading mt-1.5 text-lg font-black tabular-nums">
                  {formatCurrency(totals.tax)}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3.5">
                <span className="superadmin-heading text-sm font-black">Net Amount</span>
                <span className="text-2xl font-black text-[var(--color-primary-dark)] tabular-nums">
                  {formatCurrency(totals.total)}
                </span>
              </div>

              {!existingBill && (
                <div className="mt-4 space-y-3">
                  <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-text-secondary)]">
                    <CreditCard size={14} className="text-[var(--color-primary-dark)]" aria-hidden="true" />
                    Initial Payment (Optional)
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className={LABEL_CLASS}>
                      Amount (₹)
                      <input
                        type="number"
                        min="0"
                        max={totals.total}
                        step="0.01"
                        placeholder="0.00"
                        value={initialPaymentAmount}
                        onChange={(event) => setInitialPaymentAmount(event.target.value)}
                        className={`${INPUT_CLASS} tabular-nums`}
                      />
                    </label>
                    <label className={LABEL_CLASS}>
                      Method
                      <SelectField
                        value={initialPaymentMethod}
                        onChange={(event) => setInitialPaymentMethod(event.target.value)}
                      >
                        {PAYMENT_METHODS.map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </SelectField>
                    </label>
                  </div>
                  {initialPaymentMethod !== "cash" && (
                    <label className={LABEL_CLASS}>
                      Transaction Reference
                      <input
                        value={initialPaymentReference}
                        onChange={(event) => setInitialPaymentReference(event.target.value)}
                        maxLength={191}
                        placeholder="UPI ref, card auth code, or bank ID"
                        className={INPUT_CLASS}
                      />
                    </label>
                  )}
                  {initialPaidNumeric > 0 && totals.total > 0 && (
                    <div className="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-xs font-semibold">
                      <span className="superadmin-text-muted">Balance after payment</span>
                      <span className={`font-extrabold tabular-nums ${projectedBalance > 0 ? "text-rose-700" : "text-emerald-700"}`}>
                        {formatCurrency(projectedBalance)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {existingBill && (
                <p className="mt-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2.5 text-xs font-medium text-[var(--color-text-secondary)]">
                  Current bill <strong className="superadmin-heading tabular-nums">{formatCurrency(existingBill.totalAmount)}</strong>
                  {" · "}Outstanding <strong className="text-rose-700 tabular-nums">{formatCurrency(existingBill.balanceDue)}</strong>
                </p>
              )}

              <button
                type="submit"
                disabled={saving || totals.total <= 0}
                className={`superadmin-dashboard-accent-button mt-4 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold transition ${
                  saving ? "disabled:cursor-wait" : "disabled:cursor-not-allowed"
                }`}
              >
                {saving ? (
                  <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Check size={16} aria-hidden="true" />
                )}
                {saving ? "Saving bill…" : existingBill ? "Add Charges to Bill" : "Create Bill"}
              </button>
            </div>
          </div>
        </section>
      </form>
    </div>
  );
}
