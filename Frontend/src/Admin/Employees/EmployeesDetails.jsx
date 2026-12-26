import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BriefcaseBusiness,
  Building2,
  GraduationCap,
  Landmark,
  LoaderCircle,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api.js";
import { formatCurrency } from "../../utils/currency.js";
import { resolveMediaUrl } from "../../utils/media.js";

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

function StatusBadge({ value, fallback = "active" }) {
  const raw = String(value || fallback).trim().toLowerCase();
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold capitalize ${STATUS_STYLES[raw] || STATUS_STYLES.inactive}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {raw}
    </span>
  );
}

function EmployeeAvatar({ employee }) {
  const [imageError, setImageError] = useState(false);
  const name = getFullName(employee);
  const imageUrl = !imageError ? resolveMediaUrl(employee?.profile_image) : "";
  if (imageUrl) {
    return <img src={imageUrl} alt={name} onError={() => setImageError(true)} className="h-12 w-12 shrink-0 rounded-2xl border border-[var(--color-border)] object-cover shadow-sm" />;
  }
  return (
    <span aria-hidden="true" className="superadmin-metric-forest flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-black tracking-wide">
      {getInitials(name)}
    </span>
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

export default function EmployeesDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [details, setDetails] = useState({ id: null, employee: null, error: "" });

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/admin/employees/${id}`, { signal: controller.signal })
      .then(({ data }) => {
        setDetails({ id, employee: data?.employee || null, error: "" });
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load employee details:", requestError);
        setDetails({
          id,
          employee: null,
          error: requestError.response?.data?.message || "Could not load employee details.",
        });
      });
    return () => controller.abort();
  }, [id]);

  const loading = details.id !== id;
  const employee = loading ? null : details.employee;
  const error = loading ? "" : details.error;
  const backToEmployees = () => navigate("/admin/employees");
  if (loading) {
    return (
      <main className="flex min-h-64 items-center justify-center">
        <p role="status" className="superadmin-text-muted inline-flex items-center gap-2 text-sm font-semibold">
          <LoaderCircle size={18} className="animate-spin" /> Loading employee details...
        </p>
      </main>
    );
  }
  if (error || !employee) {
    return (
      <main className="space-y-4 pb-6">
        <p role="alert" className="superadmin-profile-error-text rounded-2xl border p-5 text-sm font-semibold">
          {error || "Employee not found."}
        </p>
        <button type="button" onClick={backToEmployees} className="superadmin-dashboard-accent-button inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold">
          <ArrowLeft size={16} /> Back to employees
        </button>
      </main>
    );
  }

  const fullName = getFullName(employee);
  const educationRows = parseArray(employee.education).filter((row) =>
    row && Object.values(row).some((value) => String(value || "").trim()),
  );
  const permissions = parseArray(employee.access_permissions);

  return (
    <main className="space-y-5 pb-6">
      <header className="superadmin-profile-hero flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-5 sm:p-6">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#5FE3D4]">Employee Profile</p>
          <h1 className="superadmin-profile-hero-name mt-1 truncate text-xl font-black sm:text-2xl">{fullName}</h1>
          <p className="superadmin-profile-hero-email mt-1 text-xs">{employee.employee_code || "Employee details"}</p>
        </div>
        <button type="button" onClick={backToEmployees} className="superadmin-dashboard-accent-button inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold">
          <ArrowLeft size={16} /> Back to employees
        </button>
      </header>

      <section aria-label={`Details for ${fullName}`} className="superadmin-dashboard-panel space-y-6 rounded-3xl border p-4 sm:p-6">
          <div className="superadmin-shop-accent-box flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4">
            <div className="flex min-w-0 items-center gap-3.5">
              <EmployeeAvatar employee={employee} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="superadmin-table-method rounded-md border px-2 py-0.5 font-mono text-[11px] font-black text-[var(--color-primary-dark)]">{employee.employee_code || "—"}</span>
                  <span className="superadmin-table-pill rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize">{toLabel(employee.role || employee.login_role)}</span>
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
              ["Aadhaar number", maskValue(employee.aadhaar_number)],
              ["PAN number", maskValue(employee.pan_number)],
              ["Referral code", employee.referral_code],
            ]}
            wideField={["Permanent address", employee.permanent_address]}
          />

          <DetailSection
            title="Employment Details"
            icon={BriefcaseBusiness}
            fields={[
              ["Employee category", employee.employee_category],
              ["Department", employee.department],
              ["Designation", employee.designation],
              ["Role", toLabel(employee.role)],
              ["Reporting manager", employee.reporting_manager],
              ["Employment type", employee.employment_type],
              ["Shift type", toLabel(employee.shift_type)],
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
              ["Account number", maskValue(employee.account_number)],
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
                <span className="superadmin-table-icon flex h-7 w-7 items-center justify-center rounded-lg border"><GraduationCap size={14} aria-hidden="true" /></span>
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
      </section>
    </main>
  );
}