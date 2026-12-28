import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock3,
  CreditCard,
  LoaderCircle,
  RefreshCw,
  Search,
  Stethoscope,
  UserPlus,
  UserRound,
  Video,
  X,
} from "lucide-react";
import api from "../../api.js";
import { formatCurrency } from "../../utils/currency.js";

const STEPS = [
  { id: "info", label: "Appointment Info", hint: "Mode & source", icon: CalendarDays },
  { id: "patient", label: "Patient Details", hint: "Search or register", icon: UserRound },
  { id: "doctor", label: "Doctor & Dept.", hint: "Branch & specialist", icon: Stethoscope },
  { id: "schedule", label: "Date & Time Slot", hint: "Live availability", icon: Clock3 },
  { id: "clinical", label: "Clinical Notes", hint: "Complaint & history", icon: ClipboardList },
  { id: "payment", label: "Payment & Review", hint: "Billing summary", icon: CreditCard },
];

const OPTIONS = {
  appointmentType: ["In-Person", "Video Consultation", "Follow-up"],
  bookingSource: ["Reception", "Website", "Mobile App", "Phone Call", "Walk-in"],
  consultationType: ["New Consultation", "Review Consultation", "Emergency"],
  paymentMethod: ["Cash", "UPI", "Card", "Online", "Insurance", "Pay Later"],
  paymentStatus: ["Paid", "Pending", "Partial"],
};

const APPOINTMENT_TYPE_META = {
  "In-Person": { icon: Building2, desc: "Clinic visit at branch" },
  "Video Consultation": { icon: Video, desc: "Remote video consult" },
  "Follow-up": { icon: RefreshCw, desc: "Post-visit review" },
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const dateInputValue = (value) =>
  value instanceof Date
    ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`
    : String(value || "").slice(0, 10);
const currentDateTime = () => new Date().toISOString();

const formatDisplayDate = (value) => {
  if (!value) return "—";
  const raw = String(value).slice(0, 10);
  const date = new Date(`${raw}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? raw
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const ageAt = (date) => {
  if (!date) return "";
  const birth = new Date(`${date}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return "";
  const now = new Date();
  const age =
    now.getFullYear() -
    birth.getFullYear() -
    (now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate()) ? 1 : 0);
  return age >= 0 ? String(age) : "";
};

const getInitials = (firstName, lastName) =>
  [firstName, lastName]
    .filter(Boolean)
    .map((part) => String(part).trim()[0]?.toUpperCase())
    .join("")
    .slice(0, 2) || "PT";

const emptyForm = () => ({
  appointmentType: "In-Person",
  bookingSource: "Reception",
  consultationType: "New Consultation",
  appointmentDate: today(),
  appointmentTime: "",
  departmentId: "",
  doctorId: "",
  consultationFee: "",
  discount: "0",
  tax: "0",
  paymentMethod: "Pay Later",
  paymentStatus: "Pending",
  transactionReference: "",
  reasonForVisit: "",
  symptoms: "",
  medicalHistory: "",
  additionalNotes: "",
});

const emptyNewPatient = () => ({
  firstName: "",
  lastName: "",
  gender: "",
  dateOfBirth: "",
  mobileNumber: "",
  email: "",
  fullAddress: "",
  emergencyContactPerson: "",
  emergencyRelationship: "",
  emergencyMobileNumber: "",
});

const labelClass = "superadmin-profile-label block text-[11px] font-bold uppercase tracking-wider";
const inputClass =
  "superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-[var(--color-text-secondary)]/70";
const errorInputClass = "border-rose-500 focus:border-rose-500 focus:ring-rose-100";

function Field({ label, required = false, error, hint, className = "", children }) {
  return (
    <label className={`${labelClass} min-w-0 ${className}`}>
      <span>
        {label}
        {required && <span className="ml-1 text-rose-600">*</span>}
      </span>
      {children}
      {error ? (
        <span
          role="alert"
          className="mt-1 block text-[11px] font-medium normal-case tracking-normal text-rose-600"
        >
          {error}
        </span>
      ) : hint ? (
        <span className="superadmin-text-muted mt-1 block text-[11px] font-normal normal-case tracking-normal">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function SelectWrapper({ error, children }) {
  return (
    <span className="relative block">
      {children}
      <ChevronDown
        size={15}
        aria-hidden="true"
        className={`pointer-events-none absolute right-3 top-1/2 mt-0.5 -translate-y-1/2 ${
          error ? "text-rose-500" : "superadmin-icon-muted"
        }`}
      />
    </span>
  );
}

export default function AddAppointment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(id);
  const cardTopRef = useRef(null);

  const [activeStep, setActiveStep] = useState("info");
  const [completedSteps, setCompletedSteps] = useState(() => new Set());
  const [form, setForm] = useState(emptyForm);
  const [originalSlot, setOriginalSlot] = useState(null);
  const [branch, setBranch] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [slots, setSlots] = useState([]);
  const [slotSummary, setSlotSummary] = useState({ available: 0, booked: 0, blocked: 0 });
  const [patients, setPatients] = useState([]);
  const [searchingPatients, setSearchingPatients] = useState(false);
  const [patient, setPatient] = useState(null);
  const [query, setQuery] = useState("");
  const [registerPatient, setRegisterPatient] = useState(false);
  const [newPatient, setNewPatient] = useState(emptyNewPatient);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [session, setSession] = useState("All");
  const [code, setCode] = useState("");
  const [bookedAppointment, setBookedAppointment] = useState(null);
  const [loadedAvailabilityKey, setLoadedAvailabilityKey] = useState("");

  const activeIndex = STEPS.findIndex((step) => step.id === activeStep);
  const currentStep = STEPS[activeIndex] || STEPS[0];
  const CurrentIcon = currentStep.icon;
  const progressPercent = Math.round(((activeIndex + 1) / STEPS.length) * 100);

  const consultationFee = Number(form.consultationFee || 0);
  const discount = Number(form.discount || 0);
  const tax = Number(form.tax || 0);
  const total = useMemo(
    () => Math.max(0, consultationFee - discount + tax),
    [consultationFee, discount, tax],
  );

  const availabilityKey = form.doctorId && form.appointmentDate ? `${form.doctorId}:${form.appointmentDate}` : "";
  const loadingSlots = Boolean(availabilityKey && loadedAvailabilityKey !== availabilityKey);

  const selectedDoctor = useMemo(
    () => doctors.find((doctor) => String(doctor.id) === String(form.doctorId)) || null,
    [doctors, form.doctorId],
  );

  const clearError = (...keys) => {
    setErrors((current) => {
      if (!keys.some((key) => current[key])) return current;
      const next = { ...current };
      keys.forEach((key) => delete next[key]);
      return next;
    });
  };

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    clearError(key);
  };

  const setNew = (key, rawValue) => {
    let value = rawValue;
    if (key === "mobileNumber" || key === "emergencyMobileNumber") {
      value = String(rawValue || "").replace(/\D/g, "").slice(0, 10);
    }
    setNewPatient((current) => ({ ...current, [key]: value }));
    clearError(`new_${key}`);
  };

  const resetBookingForm = () => {
    setForm(emptyForm());
    setOriginalSlot(null);
    setDoctors([]);
    setSlots([]);
    setSlotSummary({ available: 0, booked: 0, blocked: 0 });
    setLoadedAvailabilityKey("");
    setPatients([]);
    setPatient(null);
    setQuery("");
    setRegisterPatient(false);
    setNewPatient(emptyNewPatient());
    setErrors({});
    setSession("All");
    setCompletedSteps(new Set());
    setActiveStep("info");
    setBookedAppointment(null);
  };

  useEffect(() => {
    if (!bookedAppointment) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") resetBookingForm();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [bookedAppointment]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [context, dept] = await Promise.all([api.get("/appointments/context"), api.get("/departments")]);
        if (!active) return;
        setBranch(context.data.branch);
        setDepartments(dept.data.departments || []);
        if (editing) {
          const { data } = await api.get(`/appointments/${id}`);
          if (!active) return;
          const item = data.appointment;
          const details = typeof item.patient_data === "string"
            ? JSON.parse(item.patient_data)
            : item.patient_data || {};
          const appointmentDate = dateInputValue(item.appointment_date);
          const appointmentTime = String(item.appointment_time).slice(0, 5);
          setCode(item.appointment_code);
          setOriginalSlot({
            doctorId: item.doctor_id,
            date: appointmentDate,
            time: appointmentTime,
          });
          setForm({
            ...emptyForm(),
            appointmentType: item.appointment_type,
            bookingSource: item.booking_source,
            consultationType: item.consultation_type,
            appointmentDate,
            appointmentTime,
            departmentId: item.department_id,
            doctorId: item.doctor_id,
            consultationFee: String(item.consultation_fee),
            discount: String(item.discount),
            tax: String(item.tax),
            paymentMethod: item.payment_method,
            paymentStatus: item.payment_status,
            transactionReference: item.transaction_reference || "",
            reasonForVisit: item.reason_for_visit || "",
            symptoms: item.symptoms || "",
            medicalHistory: item.medical_history || "",
            additionalNotes: item.additional_notes || "",
          });
          setPatient({
            id: item.patient_id,
            patientUuid: item.patient_id,
            patientId: item.patient_code,
            firstName: details.firstName || item.patient_name?.split(" ")[0] || "",
            lastName: details.lastName || item.patient_name?.split(" ").slice(1).join(" ") || "",
            gender: details.gender || "",
            dateOfBirth: details.dateOfBirth || "",
            mobileNumber: item.patient_mobile,
            email: item.patient_email || "",
            fullAddress: details.fullAddress || "",
          });
          setQuery(`${item.patient_code} · ${item.patient_name}`);
        }
      } catch (error) {
        if (active) toast.error(error.response?.data?.message || "Unable to load appointment form data.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [editing, id]);

  useEffect(() => {
    let active = true;
    if (!form.departmentId) return () => { active = false; };
    api.get("/doctors/by-department", { params: { departmentId: form.departmentId } })
      .then(({ data }) => { if (active) setDoctors(data.doctors || []); })
      .catch((error) => { if (active) toast.error(error.response?.data?.message || "Unable to load doctors."); });
    return () => { active = false; };
  }, [form.departmentId]);

  useEffect(() => {
    let active = true;
    if (!form.doctorId || !form.appointmentDate) return () => { active = false; };
    api.get("/appointments/available-slots", { params: { doctorId: form.doctorId, date: form.appointmentDate } })
      .then(({ data }) => {
        if (active) {
          setSlots(data.slots || []);
          setSlotSummary(data.summary || { available: 0, booked: 0, blocked: 0 });
        }
      })
      .catch((error) => { if (active) toast.error(error.response?.data?.message || "Unable to load availability."); })
      .finally(() => { if (active) setLoadedAvailabilityKey(`${form.doctorId}:${form.appointmentDate}`); });
    return () => { active = false; };
  }, [form.doctorId, form.appointmentDate]);

  useEffect(() => {
    if (!query.trim() || (patient?.patientId && query.includes(patient.patientId))) {
      return undefined;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setSearchingPatients(true);
      api.get("/admin/patients", { params: { q: query.trim(), page: 1, pageSize: 8 } })
        .then(({ data }) => { if (active) setPatients(data.patients || []); })
        .catch((error) => { if (active) toast.error(error.response?.data?.message || "Unable to search patients."); })
        .finally(() => { if (active) setSearchingPatients(false); });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, patient]);

  const scrollToTop = () => {
    cardTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const goToStep = (stepId) => {
    setActiveStep(stepId);
    scrollToTop();
  };

  function choosePatient(value) {
    setPatient(value);
    setQuery(`${value.patientId || ""} · ${value.firstName || ""} ${value.lastName || ""}`.trim());
    setPatients([]);
    setRegisterPatient(false);
    clearError("patient");
  }

  function clearSelectedPatient() {
    setPatient(null);
    setQuery("");
    setPatients([]);
  }

  function validateStep(stepId) {
    const next = {};
    if (stepId === "patient") {
      if (registerPatient) {
        if (!newPatient.firstName.trim()) next.new_firstName = "First name is required.";
        if (!newPatient.lastName.trim()) next.new_lastName = "Last name is required.";
        if (!newPatient.gender) next.new_gender = "Select a gender.";
        if (newPatient.mobileNumber.length < 10) next.new_mobileNumber = "Enter a valid 10-digit mobile number.";
        if (newPatient.email.trim() && !EMAIL_REGEX.test(newPatient.email.trim())) {
          next.new_email = "Enter a valid email address.";
        }
        if (!newPatient.fullAddress.trim()) next.new_fullAddress = "Address is required.";
        if (!newPatient.emergencyContactPerson.trim()) {
          next.new_emergencyContactPerson = "Emergency contact name is required.";
        }
        if (!newPatient.emergencyRelationship.trim()) {
          next.new_emergencyRelationship = "Emergency relationship is required.";
        }
        if (newPatient.emergencyMobileNumber.length < 10) {
          next.new_emergencyMobileNumber = "Enter a valid 10-digit emergency mobile number.";
        }
      } else if (!patient) {
        next.patient = "Search and select an existing patient, or switch to Register New.";
      }
    }

    if (stepId === "doctor") {
      if (!form.departmentId) next.departmentId = "Select a department.";
      if (!form.doctorId) next.doctorId = "Select a doctor.";
      if (form.consultationFee === "" || Number(form.consultationFee) < 0) {
        next.consultationFee = "Enter a valid consultation fee (0 or more).";
      }
    }

    if (stepId === "schedule") {
      if (!form.appointmentDate) next.appointmentDate = "Choose an appointment date.";
      if (!form.appointmentTime) next.appointmentTime = "Select an available time slot.";
    }

    if (stepId === "clinical") {
      if (!form.reasonForVisit.trim()) next.reasonForVisit = "Reason for visit is required.";
    }

    return next;
  }

  function stepKeys(stepId) {
    if (stepId === "patient") {
      return [
        "patient",
        "new_firstName",
        "new_lastName",
        "new_gender",
        "new_mobileNumber",
        "new_email",
        "new_fullAddress",
        "new_emergencyContactPerson",
        "new_emergencyRelationship",
        "new_emergencyMobileNumber",
      ];
    }
    if (stepId === "doctor") return ["departmentId", "doctorId", "consultationFee"];
    if (stepId === "schedule") return ["appointmentDate", "appointmentTime"];
    if (stepId === "clinical") return ["reasonForVisit"];
    return [];
  }

  const stepHasErrors = (stepId) => stepKeys(stepId).some((key) => Boolean(errors[key]));
  const stepHasRequired = (stepId) => ["patient", "doctor", "schedule", "clinical"].includes(stepId);

  function validateAllSteps() {
    const allErrors = {};
    let firstInvalid = "";
    for (const step of STEPS) {
      const stepErrors = validateStep(step.id);
      if (Object.keys(stepErrors).length > 0) {
        Object.assign(allErrors, stepErrors);
        if (!firstInvalid) firstInvalid = step.id;
      }
    }
    return { allErrors, firstInvalid };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (activeIndex < STEPS.length - 1) {
      const stepErrors = validateStep(activeStep);
      if (Object.keys(stepErrors).length > 0) {
        setErrors((current) => ({ ...current, ...stepErrors }));
        toast.error("Please fix the highlighted fields before continuing.");
        return;
      }
      setCompletedSteps((current) => new Set(current).add(activeStep));
      goToStep(STEPS[activeIndex + 1].id);
      return;
    }

    const { allErrors, firstInvalid } = validateAllSteps();
    if (firstInvalid) {
      setErrors(allErrors);
      goToStep(firstInvalid);
      toast.error("Please complete the required appointment details.");
      return;
    }

    setSaving(true);
    try {
      let patientRecord = patient;
      if (registerPatient) {
        const { data } = await api.post("/admin/patients", {
          patientType: "New Patient",
          ...newPatient,
          visitType: "OPD (Outpatient)",
          department: form.departmentId,
          doctorName: selectedDoctor?.name || "",
          chiefComplaint: form.reasonForVisit || "Appointment booking",
          registrationDateTime: currentDateTime(),
        });
        patientRecord = data.patient;
        setPatient(patientRecord);
        setQuery(`${patientRecord.patientId || ""} · ${patientRecord.firstName || ""} ${patientRecord.lastName || ""}`.trim());
        setRegisterPatient(false);
      }

      const payload = {
        ...form,
        patientId: patientRecord.patientUuid,
        consultationFee: Number(form.consultationFee || 0),
        discount: Number(form.discount || 0),
        tax: Number(form.tax || 0),
        totalAmount: total,
      };
      const { data } = editing
        ? await api.put(`/appointments/${id}`, payload)
        : await api.post("/appointments", payload);

      if (editing) {
        toast.success("Appointment updated.");
        navigate("/admin/appointments");
      } else {
        setBookedAppointment(data.appointment);
        toast.success(`Appointment ${data.appointment.appointment_code} booked.`);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to save the appointment.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="space-y-5 pb-6">
        <div className="superadmin-skeleton h-28 animate-pulse rounded-3xl" />
        <div className="grid gap-5 lg:grid-cols-[276px_minmax(0,1fr)]">
          <div className="superadmin-skeleton h-96 animate-pulse rounded-2xl" />
          <div className="superadmin-skeleton h-96 animate-pulse rounded-2xl" />
        </div>
      </main>
    );
  }

  const shownSlots = slots.filter((slot) => session === "All" || slot.session === session);
  const expiredCount = slots.filter((slot) => slot.status === "Expired").length;
  const displayPatientName = registerPatient
    ? [newPatient.firstName, newPatient.lastName].filter(Boolean).join(" ").trim()
    : patient
      ? [patient.firstName, patient.lastName].filter(Boolean).join(" ").trim()
      : "";

  const isCurrentOriginalSlot = (slot) =>
    Boolean(
      editing
      && originalSlot
      && originalSlot.doctorId === form.doctorId
      && originalSlot.date === form.appointmentDate
      && originalSlot.time === slot.time,
    );

  return (
    <main ref={cardTopRef} className="space-y-5 pb-6">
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
              {editing ? <CalendarDays size={22} aria-hidden="true" /> : <CalendarPlus size={22} aria-hidden="true" />}
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Admin · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                {editing ? "Update Appointment" : "Book Appointment"}
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                Select a patient, assign a doctor and available time slot, and review billing in one place.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur">
              <span aria-hidden="true" className="superadmin-dashboard-accent-bg h-2 w-2 rounded-full" />
              {code || `Step ${activeIndex + 1} of ${STEPS.length}`}
            </span>
            <button
              type="button"
              onClick={() => navigate("/admin/appointments")}
              className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition"
            >
              <ArrowLeft size={16} aria-hidden="true" /> All Appointments
            </button>
          </div>
        </div>
      </section>

      {/* Mobile / Tablet Stepper */}
      <div className="superadmin-dashboard-section hide-scrollbar overflow-x-auto rounded-2xl border p-2 lg:hidden">
        <div role="tablist" aria-label="Appointment booking steps" className="flex min-w-max items-center gap-1.5">
          {STEPS.map(({ id: stepId, label, icon: Icon }, index) => {
            const isActive = activeStep === stepId;
            const hasErr = stepHasErrors(stepId);
            const isDone = completedSteps.has(stepId) && !isActive && !hasErr;
            return (
              <button
                key={stepId}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => goToStep(stepId)}
                className={`inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition ${
                  isActive
                    ? "superadmin-shop-view-active"
                    : hasErr
                      ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                      : isDone
                        ? "bg-[var(--color-light-teal)] text-[var(--color-primary-dark)]"
                        : "superadmin-text-muted hover:bg-[var(--color-background)]"
                }`}
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-white/20 text-[10px] font-black">
                  {isDone ? <Check size={12} aria-hidden="true" /> : index + 1}
                </span>
                <Icon size={14} className="hidden sm:block" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <form noValidate onSubmit={handleSubmit} className="grid items-start gap-5 lg:grid-cols-[276px_minmax(0,1fr)]">
        {/* Desktop Left Column */}
        <aside className="hidden space-y-4 lg:sticky lg:top-24 lg:block">
          {/* Step Rail */}
          <div className="superadmin-dashboard-section rounded-2xl border p-3">
            <div className="px-2 pb-3 pt-1">
              <div className="flex items-center justify-between gap-2">
                <p className="superadmin-profile-rail-kicker text-[10px] font-black uppercase tracking-[0.18em]">
                  Booking Steps
                </p>
                <span className="superadmin-text-muted text-[11px] font-bold tabular-nums">
                  {progressPercent}%
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--color-background)]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-accent)] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div role="tablist" aria-label="Appointment booking sections" className="space-y-1">
              {STEPS.map(({ id: stepId, label, hint, icon: Icon }, index) => {
                const isActive = activeStep === stepId;
                const hasErr = stepHasErrors(stepId);
                const isDone = completedSteps.has(stepId) && !isActive && !hasErr;
                const hasReq = stepHasRequired(stepId);

                return (
                  <button
                    key={stepId}
                    type="button"
                    role="tab"
                    id={`appointment-tab-${stepId}`}
                    aria-selected={isActive}
                    aria-controls={`appointment-panel-${stepId}`}
                    onClick={() => goToStep(stepId)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition ${
                      isActive
                        ? "superadmin-profile-tab-active"
                        : hasErr
                          ? "bg-rose-50/70 text-rose-700 ring-1 ring-rose-200/80 hover:bg-rose-50"
                          : "superadmin-profile-tab-idle"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                        isActive
                          ? "superadmin-profile-tab-icon-active shadow-sm"
                          : hasErr
                            ? "bg-rose-100 text-rose-600"
                            : isDone
                              ? "bg-[var(--color-light-teal)] text-[var(--color-primary-dark)]"
                              : "superadmin-profile-tab-icon-idle"
                      }`}
                    >
                      {isDone ? (
                        <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                      ) : (
                        <Icon size={16} aria-hidden="true" />
                      )}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-[13px] font-bold leading-tight">
                        <span className="truncate">{label}</span>
                        {hasReq && (
                          <span className="text-[11px] font-black text-rose-500" title="Has required fields">*</span>
                        )}
                      </span>
                      <span
                        className={`mt-0.5 block truncate text-[11px] font-medium ${
                          hasErr ? "text-rose-600" : "superadmin-text-muted"
                        }`}
                      >
                        {hasErr ? "Action needed" : `${index + 1}. ${hint}`}
                      </span>
                    </span>

                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="superadmin-profile-tab-dot h-2 w-2 shrink-0 rounded-full"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Booking Summary Card */}
          <div className="superadmin-dashboard-section space-y-3 rounded-2xl border p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="superadmin-profile-rail-kicker text-[10px] font-black uppercase tracking-[0.18em]">
                Live Summary
              </p>
              <span className="superadmin-dashboard-badge-primary rounded-full border px-2 py-0.5 text-[10px] font-bold">
                {form.appointmentType}
              </span>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="superadmin-shop-info-card rounded-xl border px-3 py-2">
                <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Patient</dt>
                <dd className="superadmin-heading mt-0.5 truncate font-bold">
                  {displayPatientName || "Not selected"}
                </dd>
              </div>
              <div className="superadmin-shop-info-card rounded-xl border px-3 py-2">
                <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Doctor</dt>
                <dd className="superadmin-heading mt-0.5 truncate font-bold">
                  {selectedDoctor ? `Dr. ${selectedDoctor.name.replace(/^Dr\.?\s*/i, "")}` : "Not selected"}
                </dd>
                {form.departmentId && (
                  <p className="superadmin-text-muted truncate text-[11px]">{form.departmentId}</p>
                )}
              </div>
              <div className="superadmin-shop-info-card rounded-xl border px-3 py-2">
                <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Schedule</dt>
                <dd className="superadmin-heading mt-0.5 font-bold">
                  {form.appointmentDate ? formatDisplayDate(form.appointmentDate) : "—"}
                  {form.appointmentTime ? ` · ${form.appointmentTime}` : ""}
                </dd>
              </div>
            </dl>

            <div className="superadmin-shop-accent-box flex items-center justify-between rounded-xl border px-3 py-2.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-primary-dark)]">
                Total Payable
              </span>
              <span className="superadmin-heading text-base font-black tabular-nums">
                {formatCurrency(total)}
              </span>
            </div>
          </div>
        </aside>

        {/* Right Form Card */}
        <section
          id={`appointment-panel-${activeStep}`}
          role="tabpanel"
          aria-labelledby={`appointment-tab-${activeStep}`}
          className="superadmin-dashboard-section flex flex-col overflow-hidden rounded-2xl border"
        >
          {/* Card Header */}
          <header className="superadmin-divider flex flex-wrap items-center justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <CurrentIcon size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                  {currentStep.label}
                </h3>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  {currentStep.hint} · Step {activeIndex + 1} of {STEPS.length}
                </p>
              </div>
            </div>
            {activeStep === "info" ? (
              <span className="superadmin-dashboard-badge-accent rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-wider">
                {code || "Auto-ID Enabled"}
              </span>
            ) : (
              <span className="superadmin-table-pill rounded-full border px-3 py-1 text-[11px] font-bold tabular-nums">
                {activeIndex + 1} / {STEPS.length}
              </span>
            )}
          </header>

          {/* Form Body */}
          <div className="p-5 sm:p-6">
            {activeStep === "info" && (
              <div className="space-y-5">
                <div>
                  <span className={labelClass}>
                    Appointment Type<span className="ml-1 text-rose-600">*</span>
                  </span>
                  <div className="mt-2 grid gap-3 sm:grid-cols-3">
                    {OPTIONS.appointmentType.map((type) => {
                      const meta = APPOINTMENT_TYPE_META[type];
                      const TypeIcon = meta.icon;
                      const selected = form.appointmentType === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => set("appointmentType", type)}
                          className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 text-left transition ${
                            selected
                              ? "border-[var(--color-primary)]/50 bg-[var(--color-light-teal)]/70 shadow-sm ring-1 ring-[var(--color-primary)]/20"
                              : "border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]/30 hover:bg-[var(--color-background)]"
                          }`}
                        >
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                              selected
                                ? "superadmin-profile-tab-icon-active shadow-sm"
                                : "superadmin-profile-tab-icon-idle"
                            }`}
                          >
                            <TypeIcon size={18} aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="superadmin-heading block truncate text-sm font-extrabold">
                              {type}
                            </span>
                            <span className="superadmin-text-muted block truncate text-xs">
                              {meta.desc}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Booking Date" hint="Automatically set to today.">
                    <input
                      type="date"
                      value={today()}
                      readOnly
                      aria-readonly="true"
                      className={`${inputClass} superadmin-profile-input-readonly cursor-not-allowed font-semibold`}
                    />
                  </Field>

                  <Field label="Booking Source" required>
                    <SelectWrapper>
                      <select
                        value={form.bookingSource}
                        onChange={(event) => set("bookingSource", event.target.value)}
                        className={`${inputClass} cursor-pointer appearance-none pr-9`}
                      >
                        {OPTIONS.bookingSource.map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                    </SelectWrapper>
                  </Field>

                  <Field label="Consultation Type" required>
                    <SelectWrapper>
                      <select
                        value={form.consultationType}
                        onChange={(event) => set("consultationType", event.target.value)}
                        className={`${inputClass} cursor-pointer appearance-none pr-9`}
                      >
                        {OPTIONS.consultationType.map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                    </SelectWrapper>
                  </Field>
                </div>
              </div>
            )}

            {activeStep === "patient" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="superadmin-shop-view-shell inline-flex rounded-xl border p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPatients([]);
                        setRegisterPatient(false);
                        clearError("patient");
                      }}
                      className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition ${
                        !registerPatient
                          ? "superadmin-shop-view-active"
                          : "superadmin-text-muted hover:text-[var(--color-heading)]"
                      }`}
                    >
                      <Search size={14} aria-hidden="true" /> Existing Patient
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPatients([]);
                        setRegisterPatient(true);
                        setPatient(null);
                        setQuery("");
                        clearError("patient");
                      }}
                      className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition ${
                        registerPatient
                          ? "superadmin-shop-view-active"
                          : "superadmin-text-muted hover:text-[var(--color-heading)]"
                      }`}
                    >
                      <UserPlus size={14} aria-hidden="true" /> Register New
                    </button>
                  </div>

                  {!registerPatient && patient && (
                    <span className="superadmin-badge-success inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold">
                      <Check size={14} aria-hidden="true" /> Patient Selected
                    </span>
                  )}
                </div>

                {!registerPatient ? (
                  <div className="space-y-4">
                    <div className="relative">
                      <label className={labelClass}>
                        <span>Search Patient Record<span className="ml-1 text-rose-600">*</span></span>
                        <span className="relative block">
                          <Search
                            size={16}
                            aria-hidden="true"
                            className="superadmin-icon-muted pointer-events-none absolute left-3.5 top-1/2 mt-0.5 -translate-y-1/2"
                          />
                          <input
                            className={`${inputClass} pl-10 pr-10 ${errors.patient ? errorInputClass : ""}`}
                            placeholder="Search by patient ID, name, or mobile number..."
                            value={query}
                            onChange={(event) => {
                              setPatients([]);
                              setQuery(event.target.value);
                              setPatient(null);
                              clearError("patient");
                            }}
                          />
                          {searchingPatients ? (
                            <LoaderCircle
                              size={16}
                              aria-hidden="true"
                              className="absolute right-3 top-1/2 mt-0.5 -translate-y-1/2 animate-spin text-[var(--color-primary)]"
                            />
                          ) : query ? (
                            <button
                              type="button"
                              onClick={clearSelectedPatient}
                              aria-label="Clear search"
                              className="superadmin-icon-muted absolute right-2.5 top-1/2 mt-0.5 -translate-y-1/2 cursor-pointer rounded-lg p-1 hover:bg-[var(--color-background)]"
                            >
                              <X size={15} aria-hidden="true" />
                            </button>
                          ) : null}
                        </span>
                      </label>

                      {errors.patient && (
                        <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                          {errors.patient}
                        </p>
                      )}

                      {patients.length > 0 && (
                        <div className="absolute z-20 mt-2 max-h-72 w-full overflow-auto rounded-2xl border border-[var(--color-border)] bg-white p-1.5 shadow-xl">
                          {patients.map((value) => (
                            <button
                              key={value.id}
                              type="button"
                              onClick={() => choosePatient(value)}
                              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[var(--color-light-teal)]/65"
                            >
                              <span className="flex min-w-0 items-center gap-3">
                                <span className="superadmin-metric-forest flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-black">
                                  {getInitials(value.firstName, value.lastName)}
                                </span>
                                <span className="min-w-0">
                                  <span className="superadmin-heading block truncate text-sm font-bold">
                                    {value.firstName} {value.lastName}
                                  </span>
                                  <span className="superadmin-text-muted block truncate text-xs">
                                    <span className="font-mono font-bold text-[var(--color-primary-dark)]">
                                      {value.patientId}
                                    </span>
                                    {value.mobileNumber ? ` · ${value.mobileNumber}` : ""}
                                  </span>
                                </span>
                              </span>
                              <span className="superadmin-dashboard-badge-primary shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold">
                                Select
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {patient ? (
                      <div className="superadmin-shop-accent-box rounded-2xl border p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-primary)]/15 pb-3.5">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="superadmin-metric-forest flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-black">
                              {getInitials(patient.firstName, patient.lastName)}
                            </span>
                            <div className="min-w-0">
                              <span className="superadmin-table-method inline-flex rounded-md border px-2 py-0.5 font-mono text-[11px] font-black text-[var(--color-primary-dark)]">
                                {patient.patientId || "—"}
                              </span>
                              <p className="superadmin-heading mt-1 truncate text-base font-extrabold">
                                {patient.firstName} {patient.lastName}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={clearSelectedPatient}
                            className="superadmin-action-pill cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition"
                          >
                            Change
                          </button>
                        </div>

                        <dl className="mt-3.5 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                          <div className="rounded-xl bg-white/85 p-3 ring-1 ring-[var(--color-border)]">
                            <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Gender / Age</dt>
                            <dd className="superadmin-heading mt-1 font-bold">
                              {patient.gender || "—"}
                              {patient.dateOfBirth ? ` · ${ageAt(patient.dateOfBirth)} yrs` : ""}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-white/85 p-3 ring-1 ring-[var(--color-border)]">
                            <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Mobile</dt>
                            <dd className="superadmin-heading mt-1 font-bold">{patient.mobileNumber || "—"}</dd>
                          </div>
                          <div className="rounded-xl bg-white/85 p-3 ring-1 ring-[var(--color-border)]">
                            <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Email</dt>
                            <dd className="superadmin-heading mt-1 truncate font-bold">{patient.email || "—"}</dd>
                          </div>
                          <div className="rounded-xl bg-white/85 p-3 ring-1 ring-[var(--color-border)]">
                            <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">DOB</dt>
                            <dd className="superadmin-heading mt-1 font-bold">
                              {patient.dateOfBirth ? formatDisplayDate(patient.dateOfBirth) : "—"}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-white/85 p-3 ring-1 ring-[var(--color-border)] sm:col-span-2 lg:col-span-4">
                            <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Address</dt>
                            <dd className="superadmin-heading mt-1 font-semibold">{patient.fullAddress || "—"}</dd>
                          </div>
                        </dl>
                      </div>
                    ) : !query ? (
                      <div className="superadmin-shop-info-card rounded-2xl border border-dashed p-6 text-center">
                        <span className="superadmin-empty-icon mx-auto flex h-12 w-12 items-center justify-center rounded-2xl">
                          <Search size={20} aria-hidden="true" />
                        </span>
                        <p className="superadmin-heading mt-3 text-sm font-bold">Find a registered patient</p>
                        <p className="superadmin-text-muted mt-1 text-xs">
                          Start typing a patient ID, name, or phone number above, or switch to “Register New”.
                        </p>
                      </div>
                    ) : !searchingPatients && patients.length === 0 ? (
                      <p className="superadmin-text-muted rounded-xl border border-dashed border-[var(--color-border)] px-4 py-3 text-xs font-medium">
                        No matching patient found. Try a different search or switch to “Register New”.
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <Field label="First Name" required error={errors.new_firstName}>
                      <input
                        className={`${inputClass} ${errors.new_firstName ? errorInputClass : ""}`}
                        placeholder="Enter first name"
                        value={newPatient.firstName}
                        onChange={(event) => setNew("firstName", event.target.value)}
                      />
                    </Field>
                    <Field label="Last Name" required error={errors.new_lastName}>
                      <input
                        className={`${inputClass} ${errors.new_lastName ? errorInputClass : ""}`}
                        placeholder="Enter last name"
                        value={newPatient.lastName}
                        onChange={(event) => setNew("lastName", event.target.value)}
                      />
                    </Field>
                    <Field label="Gender" required error={errors.new_gender}>
                      <SelectWrapper error={errors.new_gender}>
                        <select
                          className={`${inputClass} cursor-pointer appearance-none pr-9 ${errors.new_gender ? errorInputClass : ""}`}
                          value={newPatient.gender}
                          onChange={(event) => setNew("gender", event.target.value)}
                        >
                          <option value="">Select gender</option>
                          {["Female", "Male", "Other"].map((item) => (
                            <option key={item}>{item}</option>
                          ))}
                        </select>
                      </SelectWrapper>
                    </Field>
                    <Field
                      label="Date of Birth"
                      hint={newPatient.dateOfBirth ? `Age: ${ageAt(newPatient.dateOfBirth)} yrs` : "Optional"}
                    >
                      <input
                        type="date"
                        max={today()}
                        className={inputClass}
                        value={newPatient.dateOfBirth}
                        onChange={(event) => setNew("dateOfBirth", event.target.value)}
                      />
                    </Field>
                    <Field label="Mobile Number" required error={errors.new_mobileNumber}>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="9876543210"
                        className={`${inputClass} ${errors.new_mobileNumber ? errorInputClass : ""}`}
                        value={newPatient.mobileNumber}
                        onChange={(event) => setNew("mobileNumber", event.target.value)}
                      />
                    </Field>
                    <Field label="Email" error={errors.new_email}>
                      <input
                        type="email"
                        placeholder="patient@example.com"
                        className={`${inputClass} ${errors.new_email ? errorInputClass : ""}`}
                        value={newPatient.email}
                        onChange={(event) => setNew("email", event.target.value)}
                      />
                    </Field>
                    <Field
                      label="Address"
                      required
                      error={errors.new_fullAddress}
                      className="sm:col-span-2 xl:col-span-3"
                    >
                      <textarea
                        rows={2}
                        placeholder="Enter full residential address"
                        className={`${inputClass} resize-y ${errors.new_fullAddress ? errorInputClass : ""}`}
                        value={newPatient.fullAddress}
                        onChange={(event) => setNew("fullAddress", event.target.value)}
                      />
                    </Field>
                    <Field label="Emergency Contact Name" required error={errors.new_emergencyContactPerson}>
                      <input
                        placeholder="Full name"
                        className={`${inputClass} ${errors.new_emergencyContactPerson ? errorInputClass : ""}`}
                        value={newPatient.emergencyContactPerson}
                        onChange={(event) => setNew("emergencyContactPerson", event.target.value)}
                      />
                    </Field>
                    <Field label="Emergency Relationship" required error={errors.new_emergencyRelationship}>
                      <input
                        placeholder="e.g. Parent, Spouse"
                        className={`${inputClass} ${errors.new_emergencyRelationship ? errorInputClass : ""}`}
                        value={newPatient.emergencyRelationship}
                        onChange={(event) => setNew("emergencyRelationship", event.target.value)}
                      />
                    </Field>
                    <Field label="Emergency Mobile" required error={errors.new_emergencyMobileNumber}>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="9876543210"
                        className={`${inputClass} ${errors.new_emergencyMobileNumber ? errorInputClass : ""}`}
                        value={newPatient.emergencyMobileNumber}
                        onChange={(event) => setNew("emergencyMobileNumber", event.target.value)}
                      />
                    </Field>
                  </div>
                )}
              </div>
            )}

            {activeStep === "doctor" && (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Hospital Branch" hint="Assigned from your signed-in account.">
                    <input
                      value={branch?.name || "Your assigned branch"}
                      readOnly
                      aria-readonly="true"
                      className={`${inputClass} superadmin-profile-input-readonly cursor-not-allowed font-semibold`}
                    />
                  </Field>

                  <Field label="Consultation Fee (₹)" required error={errors.consultationFee}>
                    <input
                      min="0"
                      step="0.01"
                      type="number"
                      placeholder="0.00"
                      className={`${inputClass} ${errors.consultationFee ? errorInputClass : ""}`}
                      value={form.consultationFee}
                      onChange={(event) => set("consultationFee", event.target.value)}
                    />
                  </Field>

                  <Field label="Department" required error={errors.departmentId}>
                    <SelectWrapper error={errors.departmentId}>
                      <select
                        className={`${inputClass} cursor-pointer appearance-none pr-9 ${errors.departmentId ? errorInputClass : ""}`}
                        value={form.departmentId}
                        onChange={(event) => {
                          setDoctors([]);
                          setSlots([]);
                          setSlotSummary({ available: 0, booked: 0, blocked: 0 });
                          setLoadedAvailabilityKey("");
                          setForm((current) => ({
                            ...current,
                            departmentId: event.target.value,
                            doctorId: "",
                            appointmentTime: "",
                          }));
                          clearError("departmentId", "doctorId", "appointmentTime");
                        }}
                      >
                        <option value="">Select department</option>
                        {departments.map((dept) => (
                          <option key={dept.id} value={dept.id}>{dept.name}</option>
                        ))}
                      </select>
                    </SelectWrapper>
                  </Field>

                  <Field label="Doctor" required error={errors.doctorId}>
                    <SelectWrapper error={errors.doctorId}>
                      <select
                        disabled={!form.departmentId}
                        className={`${inputClass} cursor-pointer appearance-none pr-9 disabled:cursor-not-allowed disabled:bg-[var(--color-background)] disabled:opacity-70 ${errors.doctorId ? errorInputClass : ""}`}
                        value={form.doctorId}
                        onChange={(event) => {
                          setSlots([]);
                          setSlotSummary({ available: 0, booked: 0, blocked: 0 });
                          setLoadedAvailabilityKey("");
                          setForm((current) => ({
                            ...current,
                            doctorId: event.target.value,
                            appointmentTime: "",
                          }));
                          clearError("doctorId", "appointmentTime");
                        }}
                      >
                        <option value="">{form.departmentId ? "Select doctor" : "Choose a department first"}</option>
                        {doctors.map((doctor) => (
                          <option key={doctor.id} value={doctor.id}>
                            {doctor.name}{doctor.specialization ? ` · ${doctor.specialization}` : ""}
                          </option>
                        ))}
                      </select>
                    </SelectWrapper>
                  </Field>
                </div>

                {form.departmentId && doctors.length === 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
                    No active doctor is listed for <strong>{form.departmentId}</strong>. Add an active staff member with a doctor role or designation in Employee Management.
                  </div>
                )}

                {selectedDoctor && (
                  <div className="superadmin-shop-accent-box flex items-center gap-3.5 rounded-2xl border p-4">
                    <span className="superadmin-metric-forest flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-black">
                      {getInitials(selectedDoctor.name.split(" ")[0], selectedDoctor.name.split(" ").slice(1).join(" "))}
                    </span>
                    <div className="min-w-0">
                      <p className="superadmin-heading truncate text-sm font-extrabold">
                        Dr. {selectedDoctor.name.replace(/^Dr\.?\s*/i, "")}
                      </p>
                      <p className="superadmin-text-muted truncate text-xs font-medium">
                        {[selectedDoctor.designation, selectedDoctor.specialization, form.departmentId]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeStep === "schedule" && (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[240px_1fr]">
                  <Field label="Appointment Date" required error={errors.appointmentDate}>
                    <input
                      min={editing ? undefined : today()}
                      type="date"
                      className={`${inputClass} ${errors.appointmentDate ? errorInputClass : ""}`}
                      value={form.appointmentDate}
                      onChange={(event) => {
                        setSlots([]);
                        setSlotSummary({ available: 0, booked: 0, blocked: 0 });
                        setLoadedAvailabilityKey("");
                        setForm((current) => ({
                          ...current,
                          appointmentDate: event.target.value,
                          appointmentTime: "",
                        }));
                        clearError("appointmentDate", "appointmentTime");
                      }}
                    />
                  </Field>

                  <div className="superadmin-shop-info-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 sm:self-end">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-secondary)]">
                      <Clock3 size={15} className="shrink-0 text-[var(--color-primary-dark)]" aria-hidden="true" />
                      Slot duration follows the doctor’s schedule.
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="superadmin-badge-success inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold">
                        <span className="h-1.5 w-1.5 rounded-full bg-current" /> {slotSummary.available} available
                      </span>
                      <span className="superadmin-badge-danger inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold">
                        <span className="h-1.5 w-1.5 rounded-full bg-current" /> {slotSummary.booked} booked
                      </span>
                      <span className="superadmin-badge-warning inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold">
                        <span className="h-1.5 w-1.5 rounded-full bg-current" /> {slotSummary.blocked} blocked
                      </span>
                      {expiredCount > 0 && (
                        <span className="superadmin-badge-muted inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold">
                          {expiredCount} past
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="superadmin-shop-view-shell inline-flex flex-wrap rounded-xl border p-1">
                    {["All", "Morning", "Afternoon", "Evening"].map((item) => (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={session === item}
                        onClick={() => setSession(item)}
                        className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                          session === item
                            ? "superadmin-shop-view-active"
                            : "superadmin-text-muted hover:text-[var(--color-heading)]"
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                  {form.appointmentTime && (
                    <span className="superadmin-dashboard-badge-primary inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold">
                      <Check size={13} aria-hidden="true" /> Selected: {form.appointmentTime}
                    </span>
                  )}
                </div>

                {errors.appointmentTime && (
                  <p role="alert" className="text-xs font-medium text-rose-600">
                    {errors.appointmentTime}
                  </p>
                )}

                {!form.doctorId ? (
                  <div className="superadmin-shop-info-card rounded-2xl border border-dashed p-8 text-center">
                    <span className="superadmin-empty-icon mx-auto flex h-12 w-12 items-center justify-center rounded-2xl">
                      <Stethoscope size={20} aria-hidden="true" />
                    </span>
                    <p className="superadmin-heading mt-3 text-sm font-bold">Select a doctor first</p>
                    <p className="superadmin-text-muted mt-1 text-xs">
                      Choose a department and doctor in Step 3 to load available appointment slots.
                    </p>
                    <button
                      type="button"
                      onClick={() => goToStep("doctor")}
                      className="superadmin-action-pill mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition"
                    >
                      <ArrowLeft size={14} aria-hidden="true" /> Go to Doctor &amp; Dept.
                    </button>
                  </div>
                ) : loadingSlots ? (
                  <div className="flex min-h-36 items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-6 text-sm font-semibold text-[var(--color-primary-dark)]">
                    <LoaderCircle size={18} className="mr-2 animate-spin" aria-hidden="true" />
                    Loading available slots...
                  </div>
                ) : shownSlots.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                    {shownSlots.map((slot) => {
                      const isCurrent = isCurrentOriginalSlot(slot);
                      const isAvailable = slot.status === "Available" || isCurrent;
                      const isSelected = form.appointmentTime === slot.time;

                      const slotTone = isSelected
                        ? "superadmin-shop-view-active border-transparent text-white shadow-md"
                        : isAvailable
                          ? "border-[var(--color-border)] bg-white text-[var(--color-heading)] hover:-translate-y-0.5 hover:border-[var(--color-primary)] hover:bg-[var(--color-light-teal)]/50"
                          : slot.status === "Booked"
                            ? "cursor-not-allowed border-rose-200/80 bg-rose-50/70 text-rose-500"
                            : slot.status === "Blocked"
                              ? "cursor-not-allowed border-amber-200/80 bg-amber-50/70 text-amber-600"
                              : "cursor-not-allowed border-dashed border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-text-secondary)]/60";

                      return (
                        <button
                          key={slot.time}
                          type="button"
                          disabled={!isAvailable}
                          onClick={() => set("appointmentTime", slot.time)}
                          className={`rounded-xl border px-3 py-3 text-center transition ${isAvailable ? "cursor-pointer" : ""} ${slotTone}`}
                        >
                          <span className="flex items-center justify-center gap-1 text-sm font-extrabold tabular-nums">
                            {isSelected && <Check size={14} aria-hidden="true" />}
                            {slot.time}
                          </span>
                          <span
                            className={`mt-0.5 block text-[10px] font-bold uppercase tracking-wide ${
                              isSelected ? "text-white/90" : "opacity-80"
                            }`}
                          >
                            {isSelected ? "Selected" : isCurrent ? "Current" : slot.status}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-6 text-center text-xs font-semibold text-amber-800">
                    No working hours are available for this doctor on {formatDisplayDate(form.appointmentDate)}
                    {session !== "All" ? ` (${session})` : ""}. Try selecting another date or session.
                  </div>
                )}
              </div>
            )}

            {activeStep === "clinical" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Reason for Visit"
                  required
                  error={errors.reasonForVisit}
                  hint={`${form.reasonForVisit.length} / 500 characters`}
                  className="sm:col-span-2"
                >
                  <input
                    maxLength={500}
                    placeholder="e.g. Routine check-up, persistent fever, follow-up review"
                    className={`${inputClass} ${errors.reasonForVisit ? errorInputClass : ""}`}
                    value={form.reasonForVisit}
                    onChange={(event) => set("reasonForVisit", event.target.value)}
                  />
                </Field>

                <Field label="Symptoms / Description" className="sm:col-span-2">
                  <textarea
                    rows={3}
                    placeholder="Describe presenting symptoms and duration..."
                    className={`${inputClass} resize-y`}
                    value={form.symptoms}
                    onChange={(event) => set("symptoms", event.target.value)}
                  />
                </Field>

                <Field label="Previous Medical History">
                  <textarea
                    rows={3}
                    placeholder="Past conditions, surgeries, allergies..."
                    className={`${inputClass} resize-y`}
                    value={form.medicalHistory}
                    onChange={(event) => set("medicalHistory", event.target.value)}
                  />
                </Field>

                <Field label="Additional Notes">
                  <textarea
                    rows={3}
                    placeholder="Special instructions or reception notes..."
                    className={`${inputClass} resize-y`}
                    value={form.additionalNotes}
                    onChange={(event) => set("additionalNotes", event.target.value)}
                  />
                </Field>
              </div>
            )}

            {activeStep === "payment" && (
              <div className="space-y-5">
                {/* Live Billing Summary Strip */}
                <div className="superadmin-shop-accent-box grid gap-3 rounded-2xl border p-4 sm:grid-cols-4">
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Consultation Fee</p>
                    <p className="superadmin-heading mt-1 text-base font-black tabular-nums">{formatCurrency(consultationFee)}</p>
                  </div>
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Tax / GST</p>
                    <p className="mt-1 text-base font-black tabular-nums text-[#0F7A4F]">+ {formatCurrency(tax)}</p>
                  </div>
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-extrabold uppercase tracking-wider">Discount</p>
                    <p className="mt-1 text-base font-black tabular-nums text-rose-600">− {formatCurrency(discount)}</p>
                  </div>
                  <div className="rounded-xl bg-white/90 px-3.5 py-2 shadow-sm ring-1 ring-[var(--color-primary)]/25">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--color-primary-dark)]">
                      Total Payable
                    </p>
                    <p className="superadmin-heading mt-0.5 text-lg font-black tabular-nums">{formatCurrency(total)}</p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Consultation Fee (₹)">
                    <input
                      min="0"
                      step="0.01"
                      type="number"
                      className={inputClass}
                      value={form.consultationFee}
                      onChange={(event) => set("consultationFee", event.target.value)}
                    />
                  </Field>
                  <Field label="Discount (₹)">
                    <input
                      min="0"
                      step="0.01"
                      type="number"
                      className={inputClass}
                      value={form.discount}
                      onChange={(event) => set("discount", event.target.value)}
                    />
                  </Field>
                  <Field label="Tax / GST (₹)">
                    <input
                      min="0"
                      step="0.01"
                      type="number"
                      className={inputClass}
                      value={form.tax}
                      onChange={(event) => set("tax", event.target.value)}
                    />
                  </Field>
                  <Field label="Payment Method">
                    <SelectWrapper>
                      <select
                        className={`${inputClass} cursor-pointer appearance-none pr-9`}
                        value={form.paymentMethod}
                        onChange={(event) => set("paymentMethod", event.target.value)}
                      >
                        {OPTIONS.paymentMethod.map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                    </SelectWrapper>
                  </Field>
                  <Field label="Payment Status">
                    <SelectWrapper>
                      <select
                        className={`${inputClass} cursor-pointer appearance-none pr-9`}
                        value={form.paymentStatus}
                        onChange={(event) => set("paymentStatus", event.target.value)}
                      >
                        {OPTIONS.paymentStatus.map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                    </SelectWrapper>
                  </Field>
                  <Field label="Transaction Reference">
                    <input
                      placeholder="Optional UPI / card ref."
                      className={inputClass}
                      value={form.transactionReference}
                      onChange={(event) => set("transactionReference", event.target.value)}
                    />
                  </Field>
                </div>

                {/* Compact Review Box */}
                <div className="superadmin-shop-info-card rounded-2xl border p-4">
                  <p className="superadmin-profile-rail-kicker mb-3 text-[10px] font-black uppercase tracking-[0.18em]">
                    Appointment Review
                  </p>
                  <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Patient</dt>
                      <dd className="superadmin-heading mt-0.5 font-bold">{displayPatientName || "—"}</dd>
                    </div>
                    <div>
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Department / Doctor</dt>
                      <dd className="superadmin-heading mt-0.5 font-bold">
                        {form.departmentId || "—"}
                        {selectedDoctor ? ` · Dr. ${selectedDoctor.name.replace(/^Dr\.?\s*/i, "")}` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Date &amp; Time</dt>
                      <dd className="superadmin-heading mt-0.5 font-bold">
                        {formatDisplayDate(form.appointmentDate)}{form.appointmentTime ? ` · ${form.appointmentTime}` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Mode &amp; Source</dt>
                      <dd className="superadmin-heading mt-0.5 font-bold">
                        {form.appointmentType} · {form.bookingSource}
                      </dd>
                    </div>
                    <div>
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Consultation</dt>
                      <dd className="superadmin-heading mt-0.5 font-bold">{form.consultationType}</dd>
                    </div>
                    <div>
                      <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">Reason</dt>
                      <dd className="superadmin-heading mt-0.5 truncate font-bold">{form.reasonForVisit || "—"}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            )}
          </div>

          {/* Card Footer */}
          <footer className="superadmin-modal-footer flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                activeIndex === 0
                  ? navigate("/admin/appointments")
                  : goToStep(STEPS[activeIndex - 1].id)
              }
              className="superadmin-action-pill inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeft size={16} aria-hidden="true" /> {activeIndex === 0 ? "Cancel" : "Previous"}
            </button>

            <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
              {STEPS.map((step, index) => (
                <span
                  key={step.id}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    index === activeIndex
                      ? "w-6 bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-accent)]"
                      : index < activeIndex || completedSteps.has(step.id)
                        ? "w-2 bg-[var(--color-primary)]/50"
                        : "w-1.5 bg-[var(--color-border)]"
                  }`}
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60"
            >
              {saving ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> Saving...
                </>
              ) : activeIndex === STEPS.length - 1 ? (
                <>
                  {editing ? "Save Changes" : "Book Appointment"} <CalendarCheck size={16} aria-hidden="true" />
                </>
              ) : (
                <>
                  Save &amp; Next <ArrowRight size={16} aria-hidden="true" />
                </>
              )}
            </button>
          </footer>
        </section>
      </form>

      {/* Blurred Booking Confirmation Popup */}
      {bookedAppointment && (
        <div
          onClick={(event) => {
            if (event.target === event.currentTarget) resetBookingForm();
          }}
          className="superadmin-modal-backdrop fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto p-4 backdrop-blur-md"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="appointment-booked-title"
            className="superadmin-modal-shell w-full max-w-2xl overflow-hidden rounded-3xl"
          >
            <div className="superadmin-profile-hero relative isolate overflow-hidden px-6 py-8 text-center sm:px-10">
              <div
                aria-hidden="true"
                className="superadmin-profile-hero-ring absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[28px]"
              />
              <div
                aria-hidden="true"
                className="superadmin-profile-hero-glow-gold absolute -left-8 -bottom-16 -z-10 h-44 w-44 rounded-full blur-2xl"
              />
              <button
                type="button"
                onClick={resetBookingForm}
                aria-label="Close confirmation dialog"
                className="superadmin-modal-close absolute right-4 top-4 cursor-pointer rounded-full p-2 transition"
              >
                <X size={18} aria-hidden="true" />
              </button>
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-[#5FE3D4] ring-1 ring-[#5FE3D4]/40 backdrop-blur">
                <CheckCircle2 size={32} aria-hidden="true" />
              </span>
              <p className="superadmin-dashboard-accent mt-4 text-[10px] font-black uppercase tracking-[0.2em]">
                Booking Confirmed
              </p>
              <h2 id="appointment-booked-title" className="superadmin-profile-hero-name mt-1.5 text-2xl font-black sm:text-3xl">
                Appointment booked successfully
              </h2>
              <p className="superadmin-profile-hero-email mx-auto mt-2 max-w-md text-xs sm:text-sm">
                The time slot is reserved and the appointment record is saved for your hospital branch.
              </p>
            </div>

            <div className="p-6 sm:p-8">
              <div className="grid gap-3 text-left sm:grid-cols-2">
                {[
                  ["Appointment ID", bookedAppointment.appointment_code],
                  ["Patient", bookedAppointment.patient_name || displayPatientName],
                  ["Date & Time", `${formatDisplayDate(bookedAppointment.appointment_date)} · ${String(bookedAppointment.appointment_time || "").slice(0, 5)}`],
                  ["Total Payable", formatCurrency(bookedAppointment.total_amount ?? total)],
                ].map(([label, value]) => (
                  <div key={label} className="superadmin-shop-info-card rounded-xl border p-4">
                    <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">{label}</p>
                    <p className="superadmin-heading mt-1 break-all text-base font-extrabold">{value || "—"}</p>
                  </div>
                ))}
              </div>

              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate("/admin/appointments")}
                  className="superadmin-action-pill inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-bold transition"
                >
                  <ArrowLeft size={16} aria-hidden="true" /> All Appointments
                </button>
                <button
                  type="button"
                  onClick={resetBookingForm}
                  className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
                >
                  <CalendarPlus size={16} aria-hidden="true" /> Book Another
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
