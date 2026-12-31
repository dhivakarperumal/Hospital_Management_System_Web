import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  Clock3,
  Download,
  FlaskConical,
  FileText,
  History,
  LoaderCircle,
  MapPin,
  ShieldCheck,
  Store,
  UsersRound,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api.js";

const TABS = [
  { id: "overview", label: "Branch overview", icon: Store },
  { id: "employees", label: "Employees", icon: UsersRound },
  { id: "usage-counts", label: "Usage counts", icon: FlaskConical },
  { id: "documents", label: "Documents", icon: FileText },
  { id: "activity", label: "Activity history", icon: History }
];

const STATUS_STYLES = {
  active: "superadmin-badge-success",
  approved: "superadmin-badge-success",
  paid: "superadmin-badge-success",
  pending: "superadmin-badge-warning",
  inactive: "superadmin-badge-muted",
  unpaid: "superadmin-badge-danger",
  rejected: "superadmin-badge-danger",
  suspended: "superadmin-badge-danger",
  expired: "superadmin-badge-orange"
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value
  );
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function StatusBadge({ value }) {
  const status = String(value || "pending").toLowerCase();
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ring-1 ring-inset ${STATUS_STYLES[status] || STATUS_STYLES.pending}`}>
      {status}
    </span>
  );
}

function InfoCard({ label, value, wide = false }) {
  return (
    <div className={`superadmin-shop-info-card group rounded-2xl border p-4 transition hover:shadow-sm ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="superadmin-text-subtle text-[11px] font-bold uppercase tracking-[0.12em]">{label}</dt>
      <dd className="superadmin-heading mt-2 break-words whitespace-pre-wrap text-sm font-semibold leading-6">{value ?? "—"}</dd>
    </div>
  );
}

function SectionHeading({ icon: Icon, title, description, tone = "superadmin-metric-forest" }) {
  return (
    <div className="superadmin-divider flex items-start gap-3.5 border-b pb-5">
      <span className={`${tone} flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl`}>
        <Icon size={20} />
      </span>
      <div>
        <h2 className="superadmin-heading text-lg font-extrabold tracking-tight sm:text-xl">{title}</h2>
        <p className="superadmin-text-muted mt-1 text-sm leading-6">{description}</p>
      </div>
    </div>
  );
}

function EmptyState({ children }) {
  return (
    <div className="superadmin-settings-module-card flex min-h-40 flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-8 text-center">
      <span className="superadmin-empty-icon mb-3 flex h-10 w-10 items-center justify-center rounded-full shadow-sm"><FileText size={18} /></span>
      <p className="superadmin-text-muted max-w-sm text-sm leading-6">{children}</p>
    </div>
  );
}

export default function HospitalDetails({ backTo = "/superadmin/branches" }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [details, setDetails] = useState({ shopId: null, shop: null, loading: true, error: "" });
  const [activeTab, setActiveTab] = useState("overview");
  const [retryCount, setRetryCount] = useState(0);
  const [employeeList, setEmployeeList] = useState({ branchId: null, employees: [], loading: false, error: "" });
  const [employeeRetryCount, setEmployeeRetryCount] = useState(0);
  const [usageData, setUsageData] = useState({ branchId: null, counts: null, loading: false, error: "" });
  const [usageRetryCount, setUsageRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/super-admin/hospital-branches/${id}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!data?.shop) throw new TypeError("Branch details response is invalid");
        setDetails({ shopId: id, shop: data.shop, loading: false, error: "" });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load hospital branch details:", error);
        setDetails({
          shopId: id,
          shop: null,
          loading: false,
          error: error.response?.data?.message || "Could not load this hospital branch."
        });
      });
    return () => controller.abort();
  }, [id, retryCount]);

  useEffect(() => {
    if (activeTab !== "employees") return undefined;
    const controller = new AbortController();
    api.get(`/super-admin/hospital-branches/${id}/employees`, { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.employees)) throw new TypeError("Hospital employees response is invalid");
        setEmployeeList({ branchId: id, employees: data.employees, loading: false, error: "" });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load hospital employees:", error);
        setEmployeeList({
          branchId: id,
          employees: [],
          loading: false,
          error: error.response?.data?.message || "Could not load hospital employees.",
        });
      });
    return () => controller.abort();
  }, [activeTab, employeeRetryCount, id]);

  useEffect(() => {
    if (activeTab !== "usage-counts") return undefined;
    const controller = new AbortController();
    api.get(`/super-admin/hospital-branches/${id}/usage-counts`, { signal: controller.signal })
      .then(({ data }) => {
        const counts = data?.counts;
        if (
          !counts
          || !Number.isSafeInteger(counts.patientCount)
          || counts.patientCount < 0
          || !Number.isSafeInteger(counts.labTestCount)
          || counts.labTestCount < 0
          || !Number.isSafeInteger(counts.pharmacyOrderCount)
          || counts.pharmacyOrderCount < 0
        ) {
          throw new TypeError("Hospital usage counts response is invalid");
        }
        setUsageData({ branchId: id, counts, loading: false, error: "" });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load hospital usage counts:", error);
        setUsageData({
          branchId: id,
          counts: null,
          loading: false,
          error: error.response?.data?.message || "Could not load hospital usage counts.",
        });
      });
    return () => controller.abort();
  }, [activeTab, id, usageRetryCount]);

  const loading = details.shopId !== id || details.loading;
  const loadError = details.shopId === id ? details.error : "";
  const shop = details.shopId === id ? details.shop : null;
  const employeeListIsCurrent = employeeList.branchId === id;
  const employeesLoading = !employeeListIsCurrent || employeeList.loading;
  const employees = employeeListIsCurrent ? employeeList.employees : [];
  const employeesError = employeeListIsCurrent ? employeeList.error : "";
  const usageDataIsCurrent = usageData.branchId === id;
  const usageCountsLoading = !usageDataIsCurrent || usageData.loading;
  const usageCounts = usageDataIsCurrent ? usageData.counts : null;
  const usageCountsError = usageDataIsCurrent ? usageData.error : "";

  const downloadDocument = async (document) => {
    try {
      const { data } = await api.get(
        `/super-admin/hospital-branches/${id}/documents/${document.id}`,
        { responseType: "blob" }
      );
      const url = window.URL.createObjectURL(data);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = document.original_name;
      link.click();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not download this document.");
    }
  };

  const approvalStatus = shop?.approval_status || (shop?.approved_at ? "approved" : "pending");
  const retryEmployees = () => {
    setEmployeeList({ branchId: null, employees: [], loading: true, error: "" });
    setEmployeeRetryCount((count) => count + 1);
  };
  const retryUsageCounts = () => {
    setUsageData({ branchId: null, counts: null, loading: true, error: "" });
    setUsageRetryCount((count) => count + 1);
  };

  return (
    <main className="mx-auto w-full max-w-[1480px] space-y-5 pb-8">
      {loading ? (
        <div role="status" className="superadmin-profile-surface flex min-h-80 items-center justify-center rounded-3xl border text-sm font-semibold superadmin-text-muted">
          <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> Loading branch details…
        </div>
      ) : loadError ? (
        <div role="alert" className="superadmin-profile-error-card rounded-3xl border p-8 text-center">
          <p className="superadmin-profile-error-text font-semibold">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setDetails({ shopId: null, shop: null, loading: true, error: "" });
              setRetryCount((count) => count + 1);
            }}
            className="superadmin-profile-primary-btn mt-4 rounded-xl px-5 py-2.5 text-sm font-bold transition hover:-translate-y-0.5"
          >
            Retry
          </button>
        </div>
      ) : shop ? (
        <>
          <header className="superadmin-profile-hero relative isolate overflow-hidden rounded-[28px] border px-5 py-6 sm:px-8 sm:py-8">
            <div aria-hidden="true" className="superadmin-profile-hero-ring absolute -right-16 -top-32 -z-10 h-80 w-80 rounded-full border-[34px]" />
            <div aria-hidden="true" className="superadmin-profile-hero-glow-gold absolute -bottom-28 right-40 -z-10 h-56 w-56 rounded-full blur-3xl" />
            <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-start">
              <div className="flex min-w-0 items-start gap-4">
                <span className="superadmin-metric-burgundy flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl">
                  <Store size={25} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="superadmin-dashboard-accent text-[11px] font-extrabold uppercase tracking-[0.2em]">{shop.shop_code || "HOSPITAL BRANCH"}</p>
                    <span className="superadmin-hero-chip rounded-full border px-2.5 py-1 text-[10px] font-semibold">BRANCH PROFILE</span>
                  </div>
                  <h1 className="superadmin-profile-hero-name mt-2 break-words text-2xl font-black tracking-tight sm:text-3xl">{shop.shop_name}</h1>
                  <div className="superadmin-profile-hero-email mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                    <span className="inline-flex items-center gap-1.5"><Building2 size={14} className="superadmin-dashboard-accent" />{shop.owner_name || "Branch manager not provided"}</span>
                    {(shop.city || shop.district || shop.state) && <span className="inline-flex items-center gap-1.5"><MapPin size={14} className="superadmin-dashboard-accent" />{[shop.city, shop.district, shop.state].filter(Boolean).join(", ")}</span>}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 lg:justify-end">
                <div className="superadmin-hero-stat-card min-w-36 rounded-2xl px-4 py-3 backdrop-blur-sm">
                  <p className="superadmin-profile-hero-meta flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.13em]"><ShieldCheck size={13} /> Approval</p>
                  <div className="mt-2"><StatusBadge value={approvalStatus} /></div>
                </div>
                <div className="superadmin-hero-stat-card min-w-36 rounded-2xl px-4 py-3 backdrop-blur-sm">
                  <p className="superadmin-profile-hero-meta text-[10px] font-bold uppercase tracking-[0.13em]">Operational status</p>
                  <div className="mt-2"><StatusBadge value={shop.status} /></div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(backTo)}
                  className="superadmin-hero-secondary-button group inline-flex items-center gap-2 self-start rounded-xl border px-4 py-3 text-sm font-bold backdrop-blur-md transition"
                >
                  <ArrowLeft size={16} className="transition group-hover:-translate-x-0.5" /> {backTo === "/superadmin/users" ? "Back to hospitals" : "Back to branches"}
                </button>
              </div>
            </div>
          </header>

          <div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
            <nav aria-label="Hospital branch details" className="superadmin-profile-surface rounded-3xl border p-3.5 lg:sticky lg:top-4">
              <div className="px-3 pb-3 pt-1.5">
                <p className="superadmin-profile-rail-kicker text-[10px] font-extrabold uppercase tracking-[0.18em]">Management</p>
                <p className="superadmin-heading mt-1 text-sm font-bold">Branch information</p>
              </div>
              <div role="tablist" aria-label="Branch detail sections" className="superadmin-divider flex gap-1.5 overflow-x-auto border-t pt-2.5 lg:flex-col">
                {TABS.map(({ id: tabId, label, icon: Icon }) => (
                  <button
                    key={tabId}
                    type="button"
                    role="tab"
                    id={`gold-shop-detail-tab-${tabId}`}
                    aria-selected={activeTab === tabId}
                    aria-controls={`gold-shop-detail-panel-${tabId}`}
                    onClick={() => setActiveTab(tabId)}
                    className={`group inline-flex min-w-max items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-semibold transition lg:w-full ${activeTab === tabId ? "superadmin-profile-tab-active" : "superadmin-profile-tab-idle"}`}
                  >
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition ${activeTab === tabId ? "superadmin-profile-tab-icon-active" : "superadmin-profile-tab-icon-idle"}`}><Icon size={16} /></span>
                    <span>{label}</span>
                    {activeTab === tabId && <span className="superadmin-profile-tab-dot ml-auto hidden h-2 w-2 rounded-full lg:block" />}
                  </button>
                ))}
              </div>
            </nav>

            <section
              role="tabpanel"
              id={`gold-shop-detail-panel-${activeTab}`}
              aria-labelledby={`gold-shop-detail-tab-${activeTab}`}
              className="superadmin-profile-surface min-w-0 rounded-3xl border p-5 sm:p-7"
            >
              {activeTab === "overview" && (
                <div className="space-y-6">
                  <SectionHeading icon={Store} title="Branch overview" description="Administrator, contact, location, and audit information for this hospital branch." tone="superadmin-metric-forest" />
                  <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <InfoCard label="Branch code" value={shop.shop_code} />
                    <InfoCard label="Branch manager name" value={shop.owner_name} />
                    <InfoCard label="Mobile" value={shop.mobile} />
                    <InfoCard label="Email" value={shop.email} />
                    <InfoCard label="Branch login username" value={shop.owner_username} />
                    <InfoCard label="GST number" value={shop.gst_number} />
                    <InfoCard label="City / District / State" value={[shop.city, shop.district, shop.state].filter(Boolean).join(", ")} />
                    <InfoCard label="Pincode" value={shop.pincode} />
                    <InfoCard label="Address" value={shop.address} wide />
                    <InfoCard label="Maximum outlets / counters" value={shop.max_branches} />
                    <InfoCard label="Maximum staff" value={shop.max_staff} />
                    <InfoCard label="Approval status" value={<StatusBadge value={approvalStatus} />} />
                    <InfoCard label="Operational status" value={<StatusBadge value={shop.status} />} />
                    <InfoCard label="Created by" value={shop.created_by_name} />
                    <InfoCard label="Updated by" value={shop.updated_by_name} />
                    <InfoCard label="Created at" value={formatDate(shop.created_at)} />
                    <InfoCard label="Updated at" value={formatDate(shop.updated_at)} />
                    <InfoCard label="Admin notes" value={shop.notes} wide />
                  </dl>
                </div>
              )}

              {activeTab === "employees" && (
                <div className="space-y-6">
                  <SectionHeading icon={UsersRound} title="Employees" description="Staff records associated with this hospital branch." tone="superadmin-metric-blue" />
                  {employeesLoading ? (
                    <div role="status" className="superadmin-text-muted flex min-h-40 items-center justify-center text-sm font-semibold">
                      <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> Loading employees…
                    </div>
                  ) : employeesError ? (
                    <div role="alert" className="superadmin-profile-error-card rounded-2xl border p-6 text-center">
                      <p className="superadmin-profile-error-text font-semibold">{employeesError}</p>
                      <button type="button" onClick={retryEmployees} className="superadmin-profile-primary-btn mt-4 rounded-xl px-4 py-2 text-sm font-bold">
                        Retry
                      </button>
                    </div>
                  ) : employees.length ? (
                    <div className="overflow-x-auto rounded-2xl border">
                      <table className="w-full min-w-[760px] border-separate border-spacing-0 text-left text-sm">
                        <thead className="superadmin-table-header text-[10px] font-extrabold uppercase tracking-[0.12em]">
                          <tr>
                            <th className="border-b border-[var(--color-border)] px-4 py-3">Employee</th>
                            <th className="border-b border-[var(--color-border)] px-4 py-3">Department / role</th>
                            <th className="border-b border-[var(--color-border)] px-4 py-3">Contact</th>
                            <th className="border-b border-[var(--color-border)] px-4 py-3">Employment status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {employees.map((employee) => (
                            <tr key={employee.id} className="superadmin-table-row">
                              <td className="border-b border-[var(--color-border)] px-4 py-3">
                                <p className="superadmin-heading font-bold">{[employee.first_name, employee.last_name].filter(Boolean).join(" ") || "Unnamed employee"}</p>
                                <p className="superadmin-text-muted mt-0.5 text-xs">{employee.employee_code || "—"}</p>
                              </td>
                              <td className="border-b border-[var(--color-border)] px-4 py-3">
                                <p className="superadmin-heading">{employee.department || "—"}</p>
                                <p className="superadmin-text-muted mt-0.5 text-xs">{employee.designation || employee.role || "—"}</p>
                              </td>
                              <td className="border-b border-[var(--color-border)] px-4 py-3">
                                <p className="superadmin-heading">{employee.official_email || employee.personal_email || "—"}</p>
                                <p className="superadmin-text-muted mt-0.5 text-xs">{employee.mobile_number || "—"}</p>
                              </td>
                              <td className="border-b border-[var(--color-border)] px-4 py-3">
                                <StatusBadge value={employee.employment_status || "Active"} />
                                <p className="superadmin-text-muted mt-1 text-[10px]">Account {employee.account_status || "not linked"}</p>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyState>No employees are registered for this hospital branch.</EmptyState>
                  )}
                </div>
              )}

              {activeTab === "usage-counts" && (
                <div className="space-y-6">
                  <SectionHeading icon={FlaskConical} title="Usage counts" description="Live totals of patient, lab test, and pharmacy order records for this branch." tone="superadmin-metric-indigo" />
                  {usageCountsLoading ? (
                    <div role="status" className="superadmin-text-muted flex min-h-40 items-center justify-center text-sm font-semibold">
                      <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> Loading usage counts…
                    </div>
                  ) : usageCountsError ? (
                    <div role="alert" className="superadmin-profile-error-card rounded-2xl border p-6 text-center">
                      <p className="superadmin-profile-error-text font-semibold">{usageCountsError}</p>
                      <button type="button" onClick={retryUsageCounts} className="superadmin-profile-primary-btn mt-4 rounded-xl px-4 py-2 text-sm font-bold">
                        Retry
                      </button>
                    </div>
                  ) : usageCounts ? (
                    <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      <InfoCard label="Registered patients" value={Number(usageCounts.patientCount).toLocaleString("en-IN")} />
                      <InfoCard label="Lab test records" value={Number(usageCounts.labTestCount).toLocaleString("en-IN")} />
                      <InfoCard label="Pharmacy orders" value={Number(usageCounts.pharmacyOrderCount).toLocaleString("en-IN")} />
                    </dl>
                  ) : null}
                </div>
              )}

              {activeTab === "documents" && (
                <div className="space-y-6">
                  <SectionHeading icon={FileText} title="Branch documents" description="Private files uploaded for this hospital branch." tone="superadmin-metric-indigo" />
                  {shop.documents?.length ? (
                    <ul className="space-y-3">
                      {shop.documents.map((document) => (
                        <li key={document.id} className="superadmin-shop-info-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 transition hover:shadow-sm sm:p-5">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="superadmin-table-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"><FileText size={19} /></span>
                            <div className="min-w-0">
                              <p className="superadmin-heading truncate text-sm font-semibold">{document.original_name}</p>
                              <p className="superadmin-text-muted mt-1 text-xs capitalize">{document.document_type?.replaceAll("_", " ")} · {formatDate(document.created_at)}</p>
                            </div>
                          </div>
                          <button type="button" onClick={() => downloadDocument(document)} className="superadmin-action-pill inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition">
                            <Download size={14} /> Download
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : <EmptyState>No documents have been uploaded for this hospital branch.</EmptyState>}
                </div>
              )}

              {activeTab === "activity" && (
                <div className="space-y-6">
                  <SectionHeading icon={History} title="Activity history" description="Recent changes and actions for this hospital branch." tone="superadmin-metric-blue" />
                  {shop.activity?.length ? (
                    <ol className="relative space-y-3 before:absolute before:bottom-5 before:left-[19px] before:top-5 before:w-px before:bg-[color-mix(in_srgb,var(--color-primary)_14%,transparent)]">
                      {shop.activity.map((event) => (
                        <li key={event.id} className="superadmin-shop-info-card relative flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 pl-14 transition hover:shadow-sm">
                          <span className="superadmin-table-icon absolute left-2.5 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border-4 border-white"><Clock3 size={15} /></span>
                          <div>
                            <span className="superadmin-heading font-semibold capitalize">{event.action.replaceAll(".", " ")}</span>
                            <p className="superadmin-text-muted mt-1 text-xs">{event.actor_name || "System"}</p>
                          </div>
                          <time className="superadmin-text-muted text-xs font-medium">{formatDate(event.created_at)}</time>
                        </li>
                      ))}
                    </ol>
                  ) : <EmptyState>No activity has been recorded for this hospital branch.</EmptyState>}
                </div>
              )}
            </section>
          </div>
        </>
      ) : null}

    </main>
  );
}