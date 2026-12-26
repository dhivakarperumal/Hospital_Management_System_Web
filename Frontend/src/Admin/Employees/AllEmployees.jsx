import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  GraduationCap,
  Landmark,
  LayoutGrid,
  List,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import CustomSelect from "../../Components/CustomSelect.jsx";
import api from "../../api.js";
import { formatCurrency } from "../../utils/currency.js";
import { resolveMediaUrl } from "../../utils/media.js";

const PAGE_SIZE = 10;

const STATUS_STYLES = {
  active: "superadmin-badge-success",
  confirmed: "superadmin-badge-success",
  probation: "superadmin-badge-warning",
  pending: "superadmin-badge-warning",
  inactive: "superadmin-badge-muted",
  resigned: "superadmin-badge-orange",
  terminated: "superadmin-badge-danger",
};

const getFullName = (employee) =>
  [employee?.first_name, employee?.last_name].filter(Boolean).join(" ").trim()
  || employee?.username
  || "Unnamed Employee";

const getInitials = (value) =>
  String(value || "EM")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "EM";

const formatDate = (value) => {
  if (!value) return "—";
  const raw = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T00:00:00`
    : value;
  const date = new Date(raw);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const maskValue = (value, visibleDigits = 4) => {
  const str = String(value || "").trim();
  if (!str) return "—";
  if (str.length <= visibleDigits) return str;
  return `${"•".repeat(Math.min(8, Math.max(4, str.length - visibleDigits)))}${str.slice(-visibleDigits)}`;
};

const toLabel = (value) => {
  const str = String(value || "").trim();
  if (!str) return "—";
  return str.charAt(0).toUpperCase() + str.slice(1).replaceAll("_", " ");
};

const parseArray = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const getEmploymentStatusKey = (employee) =>
  String(employee?.employment_status || "Active").trim().toLowerCase();

const isEmployeeInactive = (employee) =>
  String(employee?.account_status || "active").trim().toLowerCase() === "inactive"
  || ["inactive", "resigned", "terminated"].includes(getEmploymentStatusKey(employee));

const isEmployeeProbation = (employee) =>
  !isEmployeeInactive(employee) && getEmploymentStatusKey(employee) === "probation";

function StatusBadge({ value, fallback = "active" }) {
  const raw = String(value || fallback).trim().toLowerCase();
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold capitalize ${
        STATUS_STYLES[raw] || STATUS_STYLES.inactive
      }`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {raw}
    </span>
  );
}

function EmployeeAvatar({ employee, size = "md" }) {
  const [imageError, setImageError] = useState(false);
  const name = getFullName(employee);
  const imageUrl = !imageError ? resolveMediaUrl(employee?.profile_image) : "";
  const dimensions = size === "lg" ? "h-12 w-12 rounded-2xl text-sm" : "h-10 w-10 rounded-xl text-[11px]";

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name}
        onError={() => setImageError(true)}
        className={`${dimensions} shrink-0 border border-[var(--color-border)] object-cover shadow-sm`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`superadmin-metric-forest flex ${dimensions} shrink-0 items-center justify-center font-black tracking-wide`}
    >
      {getInitials(name)}
    </span>
  );
}

function StatCard({ label, value, note, icon: Icon, theme }) {
  const themes = {
    teal: {
      card: "superadmin-stat-card-purple",
      icon: "superadmin-metric-forest",
      note: "superadmin-stat-note-purple",
      dot: "superadmin-metric-dot-forest",
      glow: "superadmin-metric-glow-forest",
      bar: "superadmin-stat-bar-purple",
    },
    amber: {
      card: "superadmin-stat-card-amber",
      icon: "superadmin-metric-blue",
      note: "superadmin-stat-note-amber",
      dot: "superadmin-metric-dot-blue",
      glow: "superadmin-metric-glow-blue",
      bar: "superadmin-stat-bar-amber",
    },
    emerald: {
      card: "superadmin-stat-card-emerald",
      icon: "superadmin-metric-gold",
      note: "superadmin-stat-note-emerald",
      dot: "superadmin-metric-dot-gold",
      glow: "superadmin-metric-glow-gold",
      bar: "superadmin-stat-bar-emerald",
    },
    rose: {
      card: "superadmin-stat-card-rose",
      icon: "superadmin-metric-rust",
      note: "superadmin-stat-note-rose",
      dot: "superadmin-metric-dot-rust",
      glow: "superadmin-metric-glow-rust",
      bar: "superadmin-stat-bar-rose",
    },
  };
  const colors = themes[theme];

  return (
    <article
      className={`group relative isolate flex min-h-36 flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl ${colors.card}`}
    >
      <span
        aria-hidden="true"
        className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`}
      />
      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="superadmin-text-subtle truncate text-[11px] font-extrabold uppercase tracking-[0.12em]">
            {label}
          </p>
          <p className="superadmin-heading mt-2 text-3xl font-black leading-none tracking-tight tabular-nums">
            {Number(value || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <span className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
          <Icon size={22} strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
      <div className="relative mt-4 flex items-center justify-between gap-2">
        <p className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[11px] font-bold ${colors.note}`}>
          <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${colors.dot}`} />
          <span className="truncate">{note}</span>
        </p>
        <span className="flex shrink-0 items-end gap-0.5 opacity-65" aria-hidden="true">
          <span className={`h-2 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-3.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-2.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-4 w-1 rounded-full ${colors.bar}`} />
        </span>
      </div>
    </article>
  );
}

function DetailSection({ title, icon: Icon, fields, columns = "sm:grid-cols-2 lg:grid-cols-3", wideField }) {
  return (
    <section>
      <div className="mb-3 flex items-center gap-2">
        <span className="superadmin-table-icon flex h-7 w-7 items-center justify-center rounded-lg border">
          <Icon size={14} aria-hidden="true" />
        </span>
        <h3 className="superadmin-heading text-sm font-extrabold tracking-tight">{title}</h3>
      </div>
      <dl className={`grid gap-3 ${columns}`}>
        {fields.map(([label, value]) => (
          <div key={label} className="superadmin-shop-info-card rounded-xl border p-3">
            <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">{label}</dt>
            <dd className="superadmin-heading mt-1 break-words text-sm font-semibold">{value || "—"}</dd>
          </div>
        ))}
        {wideField && (
          <div className="superadmin-shop-info-card rounded-xl border p-3 sm:col-span-2 lg:col-span-3">
            <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">{wideField[0]}</dt>
            <dd className="superadmin-heading mt-1 whitespace-pre-wrap break-words text-sm font-medium">{wideField[1] || "—"}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

function EmployeeDetailsModal({ employee, onClose }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const fullName = getFullName(employee);
  const educationRows = parseArray(employee.education).filter((row) =>
    row && Object.values(row).some((val) => String(val || "").trim()),
  );
  const permissions = parseArray(employee.access_permissions);

  return (
    <div
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="superadmin-modal-backdrop fixed inset-0 z-[120] flex h-screen items-center justify-center overflow-hidden p-0 backdrop-blur-sm sm:p-4 [height:100dvh]"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Employee details for ${fullName}`}
        className="superadmin-modal-shell flex h-[92vh] min-h-0 w-full max-w-5xl flex-col overflow-hidden rounded-none sm:rounded-3xl [height:92dvh]"
      >
        <header className="superadmin-modal-header flex shrink-0 items-center justify-between gap-4 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#5FE3D4]">Employee Profile</p>
            <h2 className="mt-0.5 truncate text-lg font-black text-white sm:text-xl">{fullName}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="superadmin-modal-close cursor-pointer rounded-full p-2 transition"
          >
            <X size={19} />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <div className="superadmin-shop-accent-box flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4">
            <div className="flex min-w-0 items-center gap-3.5">
              <EmployeeAvatar employee={employee} size="lg" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="superadmin-table-method rounded-md border px-2 py-0.5 font-mono text-[11px] font-black text-[var(--color-primary-dark)]">
                    {employee.employee_code || "—"}
                  </span>
                  <span className="superadmin-table-pill rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize">
                    {toLabel(employee.role || employee.login_role)}
                  </span>
                </div>
                <p className="superadmin-heading mt-1.5 truncate text-base font-extrabold">{fullName}</p>
                <p className="superadmin-text-muted mt-0.5 truncate text-xs font-medium">
                  {[employee.designation, employee.department].filter(Boolean).join(" · ") || "No designation or department assigned"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge value={employee.employment_status || "Active"} />
              <StatusBadge value={employee.account_status || "active"} />
            </div>
          </div>

          <DetailSection
            title="Personal Information"
            icon={UserRound}
            fields={[
              ["Full name", fullName],
              ["Gender", toLabel(employee.gender)],
              ["Date of birth", formatDate(employee.date_of_birth)],
              ["Blood group", employee.blood_group],
              ["Marital status", toLabel(employee.marital_status)],
              ["Nationality", employee.nationality],
              ["Mobile number", employee.mobile_number],
              ["Alternate mobile", employee.alternate_mobile],
              ["Personal email", employee.personal_email],
              ["Aadhaar number", maskValue(employee.aadhaar_number, 4)],
              ["PAN number", maskValue(employee.pan_number, 4)],
              ["Referral code", employee.referral_code],
            ]}
            wideField={["Permanent address", employee.permanent_address]}
          />

          <DetailSection
            title="Employment Details"
            icon={BriefcaseBusiness}
            fields={[
              ["Department", employee.department],
              ["Designation", employee.designation],
              ["Role", toLabel(employee.role)],
              ["Reporting manager", employee.reporting_manager],
              ["Employment type", employee.employment_type],
              ["Work location", employee.work_location],
              ["Joining date", formatDate(employee.joining_date)],
              ["Confirmation date", formatDate(employee.confirmation_date)],
              ["Employment status", toLabel(employee.employment_status)],
            ]}
          />

          <DetailSection
            title="Emergency Contact"
            icon={Phone}
            columns="sm:grid-cols-2"
            fields={[
              ["Contact person", employee.emergency_contact_person],
              ["Relationship", employee.emergency_relationship],
              ["Primary number", employee.emergency_contact_number],
              ["Alternate number", employee.emergency_alternate_number],
            ]}
            wideField={["Contact address", employee.emergency_contact_address]}
          />

          <DetailSection
            title="Compensation & Banking"
            icon={Landmark}
            fields={[
              ["Salary type", employee.salary_type],
              ["Basic salary", formatCurrency(employee.basic_salary)],
              ["Allowances", formatCurrency(employee.allowances)],
              ["Deductions", formatCurrency(employee.deductions)],
              ["Net salary", formatCurrency(employee.net_salary)],
              ["Bank name", employee.bank_name],
              ["Account holder", employee.account_holder_name],
              ["Account number", maskValue(employee.account_number, 4)],
              ["IFSC code", employee.ifsc_code],
              ["UPI ID", employee.upi_id],
            ]}
          />

          <DetailSection
            title="Professional & Identification"
            icon={ShieldCheck}
            fields={[
              ["Registration number", employee.professional_registration_number],
              ["Registration council", employee.registration_council],
              ["Specialization", employee.professional_specialization],
              ["Experience", employee.years_of_experience != null && employee.years_of_experience !== "" ? `${employee.years_of_experience} yrs` : "—"],
              ["Previous hospital", employee.previous_hospital_name],
              ["License expiry", formatDate(employee.license_expiry_date)],
              ["Driving licence", employee.driving_license_number],
              ["Vehicle number", employee.vehicle_registration_number],
            ]}
          />

          {educationRows.length > 0 && (
            <section>
              <div className="mb-3 flex items-center gap-2">
                <span className="superadmin-table-icon flex h-7 w-7 items-center justify-center rounded-lg border">
                  <GraduationCap size={14} aria-hidden="true" />
                </span>
                <h3 className="superadmin-heading text-sm font-extrabold tracking-tight">Education</h3>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {educationRows.map((row, index) => (
                  <div key={`${row.qualification || "edu"}-${index}`} className="superadmin-shop-info-card rounded-xl border p-3.5 text-sm">
                    <p className="superadmin-heading font-bold">{row.qualification || "Qualification"}</p>
                    <p className="superadmin-text-muted mt-0.5 text-xs">{row.institution || "Institution not specified"}</p>
                    <div className="superadmin-text-subtle mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium">
                      {row.specialization && <span>Specialization: {row.specialization}</span>}
                      {row.percentage && <span>Score: {row.percentage}</span>}
                      {row.yearOfPassing && <span>Year: {row.yearOfPassing}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <DetailSection
            title="Login & Access"
            icon={Building2}
            fields={[
              ["Username", employee.username],
              ["Official email", employee.official_email],
              ["Login mobile", employee.login_mobile],
              ["Login role", toLabel(employee.login_role)],
              ["Account status", toLabel(employee.account_status)],
              ["Created at", formatDate(employee.created_at)],
              ["Last updated", formatDate(employee.updated_at)],
              ...(permissions.length ? [["Permissions", permissions.join(", ")]] : []),
            ]}
          />
        </div>

        <footer className="superadmin-modal-footer flex shrink-0 justify-end gap-2 px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="superadmin-dashboard-accent-button cursor-pointer rounded-xl px-5 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
          >
            Close
          </button>
        </footer>
      </section>
    </div>
  );
}

export default function AllEmployees() {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState("table");
  const [page, setPage] = useState(1);
  const [selectedEmployee, setSelectedEmployee] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/admin/employees", { signal: controller.signal })
      .then(({ data }) => {
        setEmployees(Array.isArray(data?.employees) ? data.employees : []);
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load employees:", requestError);
        setEmployees([]);
        setError(requestError.response?.data?.message || "Could not load employees. Please try again.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadTick]);

  const refreshList = () => {
    setLoading(true);
    setError("");
    setReloadTick((current) => current + 1);
  };

  const departments = useMemo(() => {
    const unique = new Set();
    for (const employee of employees) {
      const value = String(employee.department || "").trim();
      if (value) unique.add(value);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [employees]);

  const summary = useMemo(() => {
    let probation = 0;
    let inactive = 0;
    let active = 0;
    for (const employee of employees) {
      if (isEmployeeInactive(employee)) inactive += 1;
      else if (isEmployeeProbation(employee)) probation += 1;
      else active += 1;
    }
    return { total: employees.length, probation, active, inactive };
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLowerCase();
    return employees.filter((employee) => {
      if (departmentFilter !== "all") {
        if (String(employee.department || "").trim().toLowerCase() !== departmentFilter.toLowerCase()) {
          return false;
        }
      }
      if (statusFilter !== "all") {
        if (statusFilter === "inactive") {
          if (!isEmployeeInactive(employee)) return false;
        } else if (statusFilter === "active") {
          if (isEmployeeInactive(employee) || isEmployeeProbation(employee)) return false;
        } else if (getEmploymentStatusKey(employee) !== statusFilter) {
          return false;
        }
      }
      if (!query) return true;
      const haystack = [
        getFullName(employee),
        employee.employee_code,
        employee.department,
        employee.designation,
        employee.role,
        employee.login_role,
        employee.official_email,
        employee.personal_email,
        employee.mobile_number,
        employee.login_mobile,
        employee.username,
        employee.work_location,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [departmentFilter, employees, search, statusFilter]);

  const totalPages = Math.max(Math.ceil(filteredEmployees.length / PAGE_SIZE), 1);
  const currentPage = Math.min(page, totalPages);
  const visibleEmployees = useMemo(
    () => filteredEmployees.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [currentPage, filteredEmployees],
  );
  const firstVisible = visibleEmployees.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const lastVisible = visibleEmployees.length ? firstVisible + visibleEmployees.length - 1 : 0;
  const hasFilters = Boolean(search.trim()) || departmentFilter !== "all" || statusFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setDepartmentFilter("all");
    setStatusFilter("all");
    setPage(1);
  };

  const handleUnavailableAction = (action) => {
    toast(`${action} employee is not connected to the backend yet.`, { icon: "ℹ️" });
  };

  return (
    <main className="space-y-5 pb-6">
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
              <Users size={23} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Admin · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                All Employees
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                Manage hospital staff records, departments, roles, and account access from one place.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-bold backdrop-blur">
              <span aria-hidden="true" className="superadmin-dashboard-accent-bg h-2 w-2 animate-pulse rounded-full" />
              Staff directory
            </span>
            <button
              type="button"
              onClick={() => navigate("/admin/employees/add")}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
            >
              <Plus size={17} aria-hidden="true" /> Add Employee
            </button>
          </div>
        </div>
      </section>

      {/* Summary Stat Cards */}
      <section aria-label="Employee summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Employees"
          value={summary.total}
          note="All hospital staff"
          icon={Users}
          theme="teal"
        />
        <StatCard
          label="Probation"
          value={summary.probation}
          note="Awaiting confirmation"
          icon={Clock3}
          theme="amber"
        />
        <StatCard
          label="Active"
          value={summary.active}
          note="Active staff members"
          icon={CheckCircle2}
          theme="emerald"
        />
        <StatCard
          label="Inactive"
          value={summary.inactive}
          note="Inactive or exited staff"
          icon={ShieldAlert}
          theme="rose"
        />
      </section>

      {/* Search & Filters Bar */}
      <section aria-label="Employee search and filters" className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search employees</span>
            <Search className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" aria-hidden="true" />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className="superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none transition"
              placeholder="Search by employee name, code, department, email, or mobile..."
            />
          </label>

          <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
            <span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-1 text-[11px] font-bold uppercase tracking-wide">
              <SlidersHorizontal size={14} aria-hidden="true" /> Filters
            </span>

            {departments.length > 0 && (
              <div className="relative">
                <CustomSelect
                  value={departmentFilter}
                  onChange={(event) => {
                    setDepartmentFilter(event.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by department"
                  className="superadmin-profile-input min-h-10 min-w-[155px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                >
                  <option value="all">All departments</option>
                  {departments.map((department) => (
                    <option key={department} value={department}>{department}</option>
                  ))}
                </CustomSelect>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                />
              </div>
            )}

            <div className="relative">
              <CustomSelect
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                aria-label="Filter by employee status"
                className="superadmin-profile-input min-h-10 min-w-[145px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="probation">Probation</option>
                <option value="confirmed">Confirmed</option>
                <option value="inactive">Inactive</option>
                <option value="resigned">Resigned</option>
                <option value="terminated">Terminated</option>
              </CustomSelect>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
              />
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Reset
              </button>
            )}

            <div className="superadmin-shop-view-shell ml-auto inline-flex rounded-xl border p-1">
              <button
                type="button"
                title="Table view"
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition ${
                  viewMode === "table"
                    ? "superadmin-shop-view-active"
                    : "superadmin-text-subtle hover:text-[var(--color-primary)]"
                }`}
              >
                <List size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                title="Grid view"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition ${
                  viewMode === "grid"
                    ? "superadmin-shop-view-active"
                    : "superadmin-text-subtle hover:text-[var(--color-primary)]"
                }`}
              >
                <LayoutGrid size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Table / Grid Container */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.22)]">
        {loading ? (
          <div className="space-y-3 p-5" aria-label="Loading employees" role="status">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="flex flex-col items-center gap-3 p-10 text-center">
            <span className="superadmin-profile-error-icon flex h-12 w-12 items-center justify-center rounded-2xl">
              <ShieldAlert size={22} aria-hidden="true" />
            </span>
            <p className="superadmin-profile-error-text max-w-md text-sm font-semibold">{error}</p>
            <button
              type="button"
              onClick={refreshList}
              className="superadmin-profile-primary-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition"
            >
              Try again
            </button>
          </div>
        ) : !filteredEmployees.length ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
              <Users size={25} aria-hidden="true" />
            </span>
            <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
              {hasFilters ? "No employees match these filters" : "No employees yet"}
            </h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
              {hasFilters
                ? "Try changing the search or filters to find the staff member you’re looking for."
                : "Add your first hospital employee to begin managing staff records."}
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="superadmin-action-pill mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Clear filters
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate("/admin/employees/add")}
                className="superadmin-dashboard-accent-button mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5"
              >
                <Plus size={15} aria-hidden="true" /> Add Employee
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleEmployees.map((employee) => {
              const name = getFullName(employee);
              const email = employee.official_email || employee.personal_email || "No email";
              const mobile = employee.mobile_number || employee.login_mobile || "—";
              const inactive = isEmployeeInactive(employee);
              return (
                <article
                  key={employee.id}
                  className="superadmin-shop-grid-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <EmployeeAvatar employee={employee} />
                        <div className="min-w-0">
                          <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black tracking-wide">
                            {employee.employee_code || "—"}
                          </span>
                          <h3 className="superadmin-heading mt-1 truncate font-bold">{name}</h3>
                          <p className="superadmin-text-muted truncate text-xs">{email}</p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <StatusBadge value={employee.employment_status || "Active"} />
                        <p className={`mt-1 text-[10px] font-bold capitalize ${inactive ? "superadmin-text-subtle" : "text-[#0F7A4F]"}`}>
                          Account {employee.account_status || "active"}
                        </p>
                      </div>
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Department</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{employee.department || "—"}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Designation</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{employee.designation || "—"}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Mobile</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{mobile}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Role</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold capitalize">
                          {toLabel(employee.role || employee.login_role)}
                        </dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Joined</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{formatDate(employee.joining_date)}</dd>
                      </div>
                      <div className="superadmin-shop-info-card rounded-xl border p-3">
                        <dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Location</dt>
                        <dd className="superadmin-heading mt-1 truncate font-semibold">{employee.work_location || "—"}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="superadmin-divider mt-4 flex items-center justify-between gap-2 border-t pt-3">
                    <span className="superadmin-text-muted truncate text-[11px] font-semibold">
                      {employee.employment_type || "Staff record"}
                    </span>
                    <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                      <button
                        type="button"
                        onClick={() => setSelectedEmployee(employee)}
                        title="View employee details"
                        aria-label={`View details for ${name}`}
                        className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
                      >
                        <Eye size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUnavailableAction("Editing")}
                        title="Edit employee"
                        aria-label={`Edit ${name}`}
                        className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-2 transition"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUnavailableAction("Deleting")}
                        title="Delete employee"
                        aria-label={`Delete ${name}`}
                        className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-2 transition"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[920px] table-auto border-separate border-spacing-0 text-left text-sm">
              <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th className="whitespace-nowrap px-4 py-4">Employee ID</th>
                  <th className="px-4 py-4">Employee</th>
                  <th className="px-4 py-4">Department</th>
                  <th className="px-4 py-4">Contact</th>
                  <th className="whitespace-nowrap px-4 py-4">Role</th>
                  <th className="whitespace-nowrap px-4 py-4">Status</th>
                  <th className="whitespace-nowrap px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleEmployees.map((employee) => {
                  const name = getFullName(employee);
                  const email = employee.official_email || employee.personal_email || "No email";
                  const mobile = employee.mobile_number || employee.login_mobile || "—";
                  const accountStatus = String(employee.account_status || "active").toLowerCase();
                  const accountActive = accountStatus === "active";

                  return (
                    <tr key={employee.id} className="superadmin-table-row group/row transition-colors">
                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-1 font-mono text-[11px] font-black">
                          {employee.employee_code || "—"}
                        </span>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="flex min-w-0 items-center gap-3">
                          <EmployeeAvatar employee={employee} />
                          <div className="min-w-0">
                            <p className="superadmin-heading truncate font-extrabold uppercase tracking-tight">
                              {name}
                            </p>
                            <p className="superadmin-text-muted mt-0.5 truncate text-xs">{email}</p>
                            <p
                              className={`mt-1 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${
                                accountActive ? "superadmin-stat-note-emerald" : "superadmin-status-neutral"
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`h-1.5 w-1.5 rounded-full ${
                                  accountActive ? "superadmin-metric-dot-gold" : "superadmin-status-dot-neutral"
                                }`}
                              />
                              Account {accountStatus}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <p className="superadmin-heading whitespace-nowrap font-semibold">
                          {employee.department || "—"}
                        </p>
                        <p className="superadmin-text-muted mt-0.5 whitespace-nowrap text-xs">
                          {employee.designation || "No designation"}
                        </p>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="flex items-center gap-2.5">
                          <span className="superadmin-table-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-full border">
                            <Phone size={13} aria-hidden="true" />
                          </span>
                          <div>
                            <p className="superadmin-text-body whitespace-nowrap font-semibold">{mobile}</p>
                            <p className="superadmin-text-muted mt-0.5 whitespace-nowrap text-xs">
                              {employee.work_location || (employee.joining_date ? `Joined ${formatDate(employee.joining_date)}` : "—")}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <span className="superadmin-table-pill inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold capitalize">
                          {toLabel(employee.role || employee.login_role)}
                        </span>
                        {employee.employment_type && (
                          <p className="superadmin-text-muted mt-1 whitespace-nowrap text-[11px] font-medium">
                            {employee.employment_type}
                          </p>
                        )}
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <StatusBadge value={employee.employment_status || "Active"} />
                      </td>

                      <td className="border-b border-[var(--color-border)] px-4 py-4 group-last/row:border-b-0">
                        <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                          <button
                            type="button"
                            title="View employee details"
                            aria-label={`View employee details for ${name}`}
                            onClick={() => setSelectedEmployee(employee)}
                            className="superadmin-table-action cursor-pointer rounded-lg border-0 p-2 transition"
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            type="button"
                            title="Edit employee"
                            aria-label={`Edit ${name}`}
                            onClick={() => handleUnavailableAction("Editing")}
                            className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-2 transition"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            title="Delete employee"
                            aria-label={`Delete ${name}`}
                            onClick={() => handleUnavailableAction("Deleting")}
                            className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-2 transition"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <footer className="superadmin-table-toolbar flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="superadmin-text-muted text-xs">
            Showing <span className="superadmin-heading font-bold">{firstVisible}–{lastVisible}</span> of{" "}
            <span className="superadmin-heading font-bold">{filteredEmployees.length.toLocaleString("en-IN")}</span>{" "}
            {filteredEmployees.length === 1 ? "employee" : "employees"}
            {hasFilters && employees.length !== filteredEmployees.length && (
              <span> (filtered from {employees.length.toLocaleString("en-IN")})</span>
            )}
          </p>
          <div className="flex items-center gap-2">
            <span className="superadmin-text-muted mr-1 text-xs font-semibold">
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              aria-label="Previous page"
              disabled={currentPage <= 1 || loading}
              onClick={() => setPage((current) => Math.max(current - 1, 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={currentPage >= totalPages || loading}
              onClick={() => setPage((current) => Math.min(current + 1, totalPages))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
      </section>

      {selectedEmployee && (
        <EmployeeDetailsModal
          employee={selectedEmployee}
          onClose={() => setSelectedEmployee(null)}
        />
      )}
    </main>
  );
}
