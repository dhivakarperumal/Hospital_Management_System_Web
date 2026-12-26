import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media.js";
import {
  BriefcaseBusiness,
  Building2,
  GraduationCap,
  Landmark,
  ShieldCheck,
  Upload,
  UserRound,
  Users,
  X,
} from "lucide-react";

const TABS = [
  { id: "personal", label: "Personal Information", icon: UserRound },
  { id: "emergency", label: "Emergency Contact", icon: Users },
  { id: "employment", label: "Employment Details", icon: BriefcaseBusiness },
  { id: "banking", label: "Banking Details", icon: Landmark },
  { id: "education", label: "Educational Details", icon: GraduationCap },
  { id: "professional", label: "Professional Details", icon: ShieldCheck },
  { id: "documents", label: "Documents", icon: Upload },
  { id: "login", label: "Login & Access", icon: Building2 },
];

const ASSIGN_ROLE_OPTIONS = [
  "doctor",
  "nurse",
  "pharmacist",
  "lab technician",
  "receptionist",
  "accountant",
  "hr",
  "admin",
  "ward boy",
  "housekeeping",
  "security",
  "ambulance driver",
  "other staff",
];

const EMPTY = {
  id: null,
  user_id: null,
  profilePhoto: null,
  employeeCode: "",
  employeeCategory: "",
  firstName: "",
  lastName: "",
  gender: "",
  dateOfBirth: "",
  bloodGroup: "",
  maritalStatus: "",
  nationality: "Indian",
  aadhaarNumber: "",
  panNumber: "",
  mobileNumber: "",
  alternateMobile: "",
  personalEmail: "",
  permanentAddress: "",
  emergencyContactPerson: "",
  emergencyContactNumber: "",
  emergencyRelationship: "",
  emergencyAlternateNumber: "",
  emergencyContactAddress: "",
  department: "",
  designation: "",
  reportingManager: "",
  joiningDate: "",
  confirmationDate: "",
  employmentStatus: "Active",
  employmentType: "Full-time",
  shiftType: "",
  role: "other staff",
  workLocation: "",
  salaryType: "Monthly",
  basicSalary: "",
  allowances: "",
  deductions: "",
  bankName: "",
  accountHolderName: "",
  accountNumber: "",
  ifscCode: "",
  upiId: "",
  drivingLicenceNumber: "",
  vehicleRegistrationNumber: "",
  referralCode: "",
  education: [{ qualification: "", institution: "", specialization: "", percentage: "", yearOfPassing: "" }],
  professionalRegistrationNumber: "",
  registrationCouncil: "",
  professionalSpecialization: "",
  yearsOfExperience: "",
  previousHospitalName: "",
  licenseExpiryDate: "",
  documents: {},
  username: "",
  officialEmail: "",
  loginMobile: "",
  loginRole: "employee",
  accessPermissions: [],
  temporaryPassword: "",
  accountStatus: "active",
};

function createInitialForm(employee) {
  const form = {
    ...EMPTY,
    education: EMPTY.education.map((row) => ({ ...row })),
    documents: { ...EMPTY.documents },
    accessPermissions: [...EMPTY.accessPermissions],
  };
  if (!employee) return form;

  const fieldAliases = {
    driving_license_number: "drivingLicenceNumber",
    profile_image: "profilePhoto",
  };
  const dateFields = new Set(["dateOfBirth", "joiningDate", "confirmationDate", "licenseExpiryDate"]);
  for (const [column, rawValue] of Object.entries(employee)) {
    const key = fieldAliases[column] || column.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
    if (!(key in form) || key === "temporaryPassword") continue;
    let value = rawValue;
    if (dateFields.has(key) && value) {
      value = value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
    }
    if (key === "education" && !Array.isArray(value)) value = [];
    if (key === "documents" && (!value || typeof value !== "object" || Array.isArray(value))) value = {};
    if (key === "accessPermissions" && !Array.isArray(value)) value = [];
    form[key] = value == null ? "" : value;
  }
  form.temporaryPassword = "";
  return form;
}

const inputClass = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-teal-600 focus:ring-4 focus:ring-teal-100";
const labelClass = "block text-xs font-bold uppercase tracking-wide text-slate-600";

function Field({ label, name, value, onChange, type = "text", placeholder, required = false, className = "" }) {
  return (
    <label className={`${labelClass} ${className}`}>
      {label}{required && <span className="ml-1 text-rose-600">*</span>}
      <input type={type} name={name} value={value} onChange={onChange} placeholder={placeholder || `Enter ${label}`} required={required} className={inputClass} />
    </label>
  );
}

function SelectField({ label, name, value, onChange, options, required = false, className = "" }) {
  return (
    <label className={`${labelClass} ${className}`}>
      {label}{required && <span className="ml-1 text-rose-600">*</span>}
      <select name={name} value={value} onChange={onChange} required={required} className={inputClass}>
        <option value="">Select {label}</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

export default function AddEmployees({ employee = null, onCancel, onSuccess }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("personal");
  const [form, setForm] = useState(() => createInitialForm(employee));
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const isEditing = Boolean(employee);
  const activeIndex = TABS.findIndex((tab) => tab.id === activeTab);
  const handleClose = () => {
    if (onCancel) {
      onCancel();
      return;
    }
    navigate("/admin/employees");
  };

  const netSalary = useMemo(
    () => String(Math.max(0, Number(form.basicSalary || 0) + Number(form.allowances || 0) - Number(form.deductions || 0))),
    [form.basicSalary, form.allowances, form.deductions],
  );

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  };

  const updateEducation = (index, field, value) => {
    setForm((current) => ({
      ...current,
      education: current.education.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: value } : row),
    }));
  };

  const handleFile = (field, event) => {
    const file = event.target.files?.[0];
    if (file) setForm((current) => ({ ...current, documents: { ...current.documents, [field]: file } }));
  };

  const handleProfilePhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const uploadData = new FormData();
    uploadData.append("image", file);
    setUploadingPhoto(true);
    try {
      const { data } = await api.post("/uploads/image", uploadData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setForm((current) => ({ ...current, profilePhoto: data.url }));
      toast.success("Employee photo uploaded.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not upload employee photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (activeIndex < TABS.length - 1) {
      setActiveTab(TABS[activeIndex + 1].id);
      return;
    }
    if (!form.firstName || !form.mobileNumber || !form.officialEmail) {
      toast.error("Complete the required personal and login fields.");
      setActiveTab("personal");
      return;
    }
    if (!form.employeeCategory) {
      toast.error("Select an employee category.");
      setActiveTab("employment");
      return;
    }
    setSaving(true);
    const payload = { ...form, netSalary, user_id: form.user_id || null };
    try {
      const { data } = isEditing
        ? await api.put(`/admin/employees/${employee.id}`, payload)
        : await api.post("/admin/employees", payload);
      toast.success(data.message || (isEditing ? "Employee updated." : "Employee created."));
      onSuccess?.(data.employee || payload);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save employee.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[125] flex h-screen items-center justify-center overflow-hidden bg-slate-950/65 p-3 backdrop-blur-sm [height:100dvh]">
      <section role="dialog" aria-modal="true" aria-label={isEditing ? "Edit Employee" : "Add Employee"} className="flex h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-white/20 bg-[#F8FAFC] shadow-2xl">
        <header className="flex shrink-0 items-center justify-between bg-gradient-to-r from-[#051B3A] via-[#082B59] to-[#00877F] px-5 py-4 text-white sm:px-7">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#5FE3D4]">Hospital Employee Management</p>
            <h2 className="mt-1 text-xl font-black sm:text-2xl">{isEditing ? "Edit Employee" : "Add New Employee"}</h2>
          </div>
          <button type="button" onClick={handleClose} aria-label="Close" className="rounded-xl p-2 text-white/70 hover:bg-white/10 hover:text-white"><X size={20} /></button>
        </header>

        <div className="grid grid-cols-3 gap-1 border-b border-slate-200 px-3 py-3 sm:grid-cols-5 lg:grid-cols-9">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setActiveTab(id)} className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 text-center text-[10px] font-bold transition sm:text-xs ${activeTab === id ? "bg-teal-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-100"}`}>
              <Icon size={15} className="hidden sm:block" />{label}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {activeTab === "personal" && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Employee Code" name="employeeCode" value={form.employeeCode || `EMP-${Date.now().toString().slice(-6)}`} onChange={handleChange} placeholder="Auto-generated" className="lg:col-span-1" />
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className={labelClass}>
                    Employee Photo
                    <div className="mt-1.5 flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-3">
                      {form.profilePhoto && (
                        <img
                          src={resolveMediaUrl(form.profilePhoto)}
                          alt="Employee"
                          className="h-16 w-16 rounded-xl border border-slate-200 object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/gif,image/webp"
                          onChange={handleProfilePhoto}
                          disabled={uploadingPhoto}
                          className="w-full text-xs normal-case tracking-normal file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:text-xs file:font-bold file:text-teal-800"
                        />
                        <span className="mt-1 block text-[11px] font-medium normal-case tracking-normal text-slate-500">
                          {uploadingPhoto ? "Uploading photo..." : "JPG, PNG, GIF or WEBP; maximum 5 MB."}
                        </span>
                      </div>
                    </div>
                  </label>
                </div>
                <Field label="First Name" name="firstName" value={form.firstName} onChange={handleChange} required />
                <Field label="Last Name" name="lastName" value={form.lastName} onChange={handleChange} required />
                <SelectField label="Gender" name="gender" value={form.gender} onChange={handleChange} options={["Male", "Female", "Other"]} required />
                <Field label="Date of Birth" name="dateOfBirth" value={form.dateOfBirth} onChange={handleChange} type="date" />
                <SelectField label="Blood Group" name="bloodGroup" value={form.bloodGroup} onChange={handleChange} options={["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]} />
                <SelectField label="Marital Status" name="maritalStatus" value={form.maritalStatus} onChange={handleChange} options={["Single", "Married", "Divorced", "Widowed"]} />
                <Field label="Nationality" name="nationality" value={form.nationality} onChange={handleChange} />
                <Field label="Aadhaar Number" name="aadhaarNumber" value={form.aadhaarNumber} onChange={handleChange} maxLength={12} />
                <Field label="PAN Number" name="panNumber" value={form.panNumber} onChange={handleChange} />
                <Field label="Mobile Number" name="mobileNumber" value={form.mobileNumber} onChange={handleChange} required />
                <Field label="Alternate Mobile" name="alternateMobile" value={form.alternateMobile} onChange={handleChange} />
                <Field label="Personal Email" name="personalEmail" value={form.personalEmail} onChange={handleChange} type="email" className="lg:col-span-2" />
                <label className={`${labelClass} lg:col-span-3`}>Permanent Address<textarea name="permanentAddress" value={form.permanentAddress} onChange={handleChange} rows={3} placeholder="Enter permanent address" className={`${inputClass} resize-y`} /></label>
              </div>
            )}

            {activeTab === "emergency" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Contact Person" name="emergencyContactPerson" value={form.emergencyContactPerson} onChange={handleChange} />
                <Field label="Contact Number" name="emergencyContactNumber" value={form.emergencyContactNumber} onChange={handleChange} />
                <Field label="Relationship" name="emergencyRelationship" value={form.emergencyRelationship} onChange={handleChange} />
                <Field label="Alternate Contact Number" name="emergencyAlternateNumber" value={form.emergencyAlternateNumber} onChange={handleChange} />
                <label className={`${labelClass} sm:col-span-2`}>Contact Address<textarea name="emergencyContactAddress" value={form.emergencyContactAddress} onChange={handleChange} rows={3} placeholder="Enter emergency contact address" className={`${inputClass} resize-y`} /></label>
              </div>
            )}

            {activeTab === "employment" && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <SelectField label="Employee Category" name="employeeCategory" value={form.employeeCategory} onChange={handleChange} options={["Doctor", "Nurse", "Pharmacist", "Lab Technician", "Receptionist", "Accountant", "HR", "Hospital Administrator", "Ward Boy", "Housekeeping", "Security", "Ambulance Driver", "Other Staff"]} required />
                <Field label="Department" name="department" value={form.department} onChange={handleChange} required />
                <Field label="Designation" name="designation" value={form.designation} onChange={handleChange} required />
                <Field label="Team Lead / Reporting Manager" name="reportingManager" value={form.reportingManager} onChange={handleChange} />
                <Field label="Joining Date" name="joiningDate" value={form.joiningDate} onChange={handleChange} type="date" required />
                <Field label="Confirmation Date" name="confirmationDate" value={form.confirmationDate} onChange={handleChange} type="date" />
                <SelectField label="Employment Status" name="employmentStatus" value={form.employmentStatus} onChange={handleChange} options={["Active", "Probation", "Confirmed", "Inactive", "Resigned", "Terminated"]} />
                <SelectField label="Employment Type" name="employmentType" value={form.employmentType} onChange={handleChange} options={["Full-time", "Part-time", "Contract", "Intern", "Visiting"]} />
                <SelectField label="Shift Type" name="shiftType" value={form.shiftType} onChange={handleChange} options={["Morning", "Evening", "Night", "General", "Rotational"]} />
                <SelectField
                  label="Assign Role"
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                  options={ASSIGN_ROLE_OPTIONS.includes(form.role) ? ASSIGN_ROLE_OPTIONS : [form.role, ...ASSIGN_ROLE_OPTIONS]}
                />
                <Field label="Work Location" name="workLocation" value={form.workLocation} onChange={handleChange} />
              </div>
            )}

            {activeTab === "banking" && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <SelectField label="Salary Type" name="salaryType" value={form.salaryType} onChange={handleChange} options={["Monthly", "Hourly", "Contract"]} />
                <Field label="Basic Salary" name="basicSalary" value={form.basicSalary} onChange={handleChange} type="number" />
                <Field label="Allowances" name="allowances" value={form.allowances} onChange={handleChange} type="number" />
                <Field label="Deductions" name="deductions" value={form.deductions} onChange={handleChange} type="number" />
                <label className={`${labelClass}`}>Net Salary<input value={netSalary} readOnly className={`${inputClass} bg-slate-100`} /></label>
                <Field label="Bank Name" name="bankName" value={form.bankName} onChange={handleChange} />
                <Field label="Account Holder Name" name="accountHolderName" value={form.accountHolderName} onChange={handleChange} />
                <Field label="Account Number" name="accountNumber" value={form.accountNumber} onChange={handleChange} />
                <Field label="IFSC Code" name="ifscCode" value={form.ifscCode} onChange={handleChange} />
                <Field label="UPI ID" name="upiId" value={form.upiId} onChange={handleChange} />
              </div>
            )}

            {activeTab === "education" && (
              <div className="space-y-4">
                {form.education.map((row, index) => (
                  <div key={index} className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-5">
                    <Field label="Qualification / Course" name="qualification" value={row.qualification} onChange={(event) => updateEducation(index, "qualification", event.target.value)} />
                    <Field label="Institution Name" name="institution" value={row.institution} onChange={(event) => updateEducation(index, "institution", event.target.value)} />
                    <Field label="Specialization" name="specialization" value={row.specialization} onChange={(event) => updateEducation(index, "specialization", event.target.value)} />
                    <Field label="Percentage / CGPA" name="percentage" value={row.percentage} onChange={(event) => updateEducation(index, "percentage", event.target.value)} />
                    <Field label="Year of Passing" name="yearOfPassing" value={row.yearOfPassing} onChange={(event) => updateEducation(index, "yearOfPassing", event.target.value)} type="number" />
                  </div>
                ))}
                <button type="button" onClick={() => setForm((current) => ({ ...current, education: [...current.education, { qualification: "", institution: "", specialization: "", percentage: "", yearOfPassing: "" }] }))} className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-800">+ Add More Education</button>
              </div>
            )}

            {activeTab === "professional" && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Professional Registration Number" name="professionalRegistrationNumber" value={form.professionalRegistrationNumber} onChange={handleChange} />
                <Field label="Registration Council" name="registrationCouncil" value={form.registrationCouncil} onChange={handleChange} />
                <Field label="Specialization" name="professionalSpecialization" value={form.professionalSpecialization} onChange={handleChange} />
                <Field label="Years of Experience" name="yearsOfExperience" value={form.yearsOfExperience} onChange={handleChange} type="number" />
                <Field label="Previous Hospital Name" name="previousHospitalName" value={form.previousHospitalName} onChange={handleChange} />
                <Field label="License Expiry Date" name="licenseExpiryDate" value={form.licenseExpiryDate} onChange={handleChange} type="date" />
              </div>
            )}

            {activeTab === "documents" && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ["resume", "Resume / CV"],
                  ["aadhaar", "Aadhaar Card"],
                  ["pan", "PAN Card"],
                  ["education", "Educational Certificates"],
                  ["experience", "Experience Certificate"],
                  ["bankPassbook", "Bank Passbook"],
                  ["appointment", "Appointment Letter"],
                  ["professionalLicense", "Professional License"],
                  ["nda", "NDA Document"],
                ].map(([field, label]) => (
                  <label key={field} className={`${labelClass}`}>{label}<input type="file" aria-label={`Upload ${label}`} onChange={(event) => handleFile(field, event)} className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-teal-800`} /><span className="mt-1 block text-[11px] font-medium normal-case tracking-normal text-slate-500">Choose {label.toLowerCase()} file</span></label>
                ))}
              </div>
            )}

            {activeTab === "login" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Username" name="username" value={form.username} onChange={handleChange} required />
                <Field label="Official Email Address" name="officialEmail" value={form.officialEmail} onChange={handleChange} type="email" required />
                <Field label="Mobile Number" name="loginMobile" value={form.loginMobile || form.mobileNumber} onChange={handleChange} required />
                <SelectField label="Login Role" name="loginRole" value={form.loginRole} onChange={handleChange} options={["employee", "doctor", "nurse", "manager", "admin"]} required />
                <SelectField label="Account Status" name="accountStatus" value={form.accountStatus} onChange={handleChange} options={["active", "inactive"]} />
                <Field label="Temporary Password" name="temporaryPassword" value={form.temporaryPassword} onChange={handleChange} type="password" required={!isEditing} />
              </div>
            )}
          </div>

          <footer className="flex shrink-0 items-center justify-between border-t border-slate-200 bg-white px-5 py-4">
            <button type="button" disabled={activeIndex === 0} onClick={() => setActiveTab(TABS[activeIndex - 1].id)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 disabled:opacity-40">Previous</button>
            <button type="submit" disabled={saving || uploadingPhoto} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-extrabold text-white disabled:opacity-60">
              {saving ? "Saving..." : activeIndex === TABS.length - 1 ? (isEditing ? "Update Employee" : "Create Employee") : "Save & Next"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
