import CustomSelect from "../../Components/CustomSelect.jsx";
import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  LoaderCircle,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Store,
  Trash2,
  X
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../../api.js";
import AddIceCreamShop from "./AddHospital.jsx";
import { formatCurrency } from "../../utils/currency.js";

const DEMO_PLANS = [
  { id: 1, plan_name: "Starter Parlor", plan_type: "live", status: "active", monthly_price: 2999, quarterly_price: 8499, half_yearly_price: 15999, yearly_price: 29999, days_price: 499, duration_days: 7, free_trial_days: 0 },
  { id: 2, plan_name: "Pro Scoop Lounge", plan_type: "live", status: "active", monthly_price: 5999, quarterly_price: 16499, half_yearly_price: 31499, yearly_price: 59999, days_price: 799, duration_days: 7, free_trial_days: 7 },
  { id: 3, plan_name: "Enterprise Franchise", plan_type: "lifetime", status: "active", lifetime_price: 149999 },
  { id: 4, plan_name: "7-Day Parlor Trial", plan_type: "trial", status: "active", trial_days: 7, trial_amount: 0 }
];

const DEMO_BRANCHES = [
  {
    id: 101,
    shop_uuid: "mm-br-001-chennai",
    shop_code: "MM-BR-001",
    shop_name: "MIC Monaco Marina Parlor",
    owner_name: "Arjun Karthik",
    owner_username: "arjun.marina",
    mobile: "9840123456",
    email: "marina@micmonaco.in",
    city: "Chennai",
    district: "Chennai",
    state: "Tamil Nadu",
    pincode: "600001",
    address: "42 Anna Salai, Marina Promenade",
    gst_number: "33AABCU9603R1ZM",
    max_branches: 4,
    max_staff: 28,
    status: "active",
    approval_status: "approved",
    approved_at: "2026-01-15T10:00:00.000Z",
    plan_id: 2,
    plan_name: "Pro Scoop Lounge",
    account_plan_type: "live",
    current_subscription_id: 201,
    subscription_id: 201,
    duration: "yearly",
    subscription_amount: 59999,
    account_start_date: "2026-01-15",
    account_end_date: "2027-01-14",
    subscription_status: "active",
    payment_status: "paid",
    current_payment_status: "paid",
    subscription_is_current: 1,
    is_lifetime: 0,
    notes: "Flagship MIC Monaco ice cream shop branch in Chennai.",
    created_at: "2026-01-15T09:15:00.000Z",
    updated_at: "2026-12-01T11:20:00.000Z"
  },
  {
    id: 102,
    shop_uuid: "mm-br-002-bengaluru",
    shop_code: "MM-BR-002",
    shop_name: "MIC Monaco Indiranagar Lounge",
    owner_name: "Divya Narayanan",
    owner_username: "divya.indiranagar",
    mobile: "9884511223",
    email: "indiranagar@micmonaco.in",
    city: "Bengaluru",
    district: "Bengaluru Urban",
    state: "Karnataka",
    pincode: "560001",
    address: "18 MG Road, Indiranagar",
    gst_number: "29AABCA4567B1Z2",
    max_branches: 2,
    max_staff: 16,
    status: "pending",
    approval_status: "pending",
    approved_at: null,
    plan_id: 1,
    plan_name: "Starter Parlor",
    account_plan_type: "live",
    current_subscription_id: 202,
    subscription_id: 202,
    duration: "monthly",
    subscription_amount: 2999,
    account_start_date: "2026-12-10",
    account_end_date: "2027-01-09",
    subscription_status: "pending",
    payment_status: "pending",
    current_payment_status: "pending",
    subscription_is_current: 0,
    is_lifetime: 0,
    notes: "Awaiting Super Admin branch approval.",
    created_at: "2026-12-10T11:30:00.000Z",
    updated_at: "2026-12-10T11:30:00.000Z"
  },
  {
    id: 103,
    shop_uuid: "mm-br-003-coimbatore",
    shop_code: "MM-BR-003",
    shop_name: "MIC Monaco RS Puram Scoop Bar",
    owner_name: "Suresh Babu",
    owner_username: "suresh.rspuram",
    mobile: "9790112244",
    email: "rspuram@micmonaco.in",
    city: "Coimbatore",
    district: "Coimbatore",
    state: "Tamil Nadu",
    pincode: "641018",
    address: "110 Avinashi Road, RS Puram",
    gst_number: "33AAACG7890L1Z5",
    max_branches: 3,
    max_staff: 22,
    status: "active",
    approval_status: "approved",
    approved_at: "2025-11-01T09:00:00.000Z",
    plan_id: 3,
    plan_name: "Enterprise Franchise",
    account_plan_type: "lifetime",
    current_subscription_id: 203,
    subscription_id: 203,
    duration: "lifetime",
    subscription_amount: 149999,
    account_start_date: "2025-11-01",
    account_end_date: null,
    subscription_status: "active",
    payment_status: "paid",
    current_payment_status: "paid",
    subscription_is_current: 1,
    is_lifetime: 1,
    notes: "Signature gelato & dessert lounge serving western Tamil Nadu.",
    created_at: "2025-11-01T08:00:00.000Z",
    updated_at: "2026-10-18T15:10:00.000Z"
  },
  {
    id: 104,
    shop_uuid: "mm-br-004-madurai",
    shop_code: "MM-BR-004",
    shop_name: "MIC Monaco Anna Nagar Outlet",
    owner_name: "Meenakshi Sundaram",
    owner_username: "meenakshi.annanagar",
    mobile: "9443210987",
    email: "annanagar@micmonaco.in",
    city: "Madurai",
    district: "Madurai",
    state: "Tamil Nadu",
    pincode: "625001",
    address: "24 Bypass Road, Anna Nagar",
    gst_number: "33AAACS1122F1Z9",
    max_branches: 1,
    max_staff: 9,
    status: "inactive",
    approval_status: "approved",
    approved_at: "2026-06-01T11:00:00.000Z",
    plan_id: 1,
    plan_name: "Starter Parlor",
    account_plan_type: "expired",
    current_subscription_id: 204,
    subscription_id: 204,
    duration: "quarterly",
    subscription_amount: 8499,
    account_start_date: "2026-06-01",
    account_end_date: "2026-08-31",
    subscription_status: "expired",
    payment_status: "paid",
    current_payment_status: "paid",
    subscription_is_current: 0,
    is_lifetime: 0,
    notes: "Branch currently marked inactive.",
    created_at: "2026-06-01T10:20:00.000Z",
    updated_at: "2026-09-01T00:00:00.000Z"
  }
];

const DEMO_AGENCY_SUMMARY = {
  total_shops: 4,
  pending_shops: 1,
  active_shops: 2,
  expired_subscriptions: 1
};

const PAGE_SIZE = 10;

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const STATUS_STYLES = {
  approved: "superadmin-badge-success",
  active: "superadmin-badge-success",
  inactive: "superadmin-badge-muted",
  pending: "superadmin-badge-warning",
  rejected: "superadmin-badge-danger",
  suspended: "superadmin-badge-danger",
  expired: "superadmin-badge-orange",
  paid: "superadmin-badge-success",
  unpaid: "superadmin-badge-danger",
  failed: "superadmin-badge-danger"
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
const isLifetimeSubscription = (subscription) => Number(subscription?.is_lifetime) === 1
  || String(subscription?.duration || "").toLowerCase() === "lifetime";
const effectiveSubscriptionStatus = (subscription) => {
  const rawStatus = String(subscription?.subscription_status || "").toLowerCase();
  const endDate = String(subscription?.account_end_date ?? subscription?.end_date ?? "").slice(0, 10);
  if (!isLifetimeSubscription(subscription) && endDate && endDate < today()) return "expired";
  if (rawStatus === "expired") return "active";
  return rawStatus || "pending";
};
const subscriptionExpiryLabel = (subscription) => isLifetimeSubscription(subscription)
  ? "Lifetime / No Expiry"
  : formatDate(subscription?.account_end_date ?? subscription?.end_date);

const calculateTrialEndDate = (startDate, trialDays) => {
  if (!startDate || !Number.isSafeInteger(trialDays) || trialDays < 1) return "";
  const date = new Date(`${startDate}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return "";
  date.setUTCDate(date.getUTCDate() + trialDays - 1);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

const getInitials = (value) =>
  String(value || "Branch")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

const hasCurrentSubscription = (shop) => shop.subscription_is_current === true
  || Number(shop.subscription_is_current) === 1;
const approvalStatus = (shop) => shop.approval_status || (shop.approved_at ? "approved" : "pending");
const accountPlanTypeLabel = (shop) => isLifetimeSubscription(shop)
  ? shop.account_plan_type === "live" ? "Lifetime" : shop.account_plan_type || "Lifetime"
  : shop.account_plan_type === "expired" ? "Trial expired" : shop.account_plan_type || "—";

const formatAmount = formatCurrency;

const paymentMethodValue = (value) => {
  const method = String(value || "").trim().toLowerCase();
  return ["cash", "upi"].includes(method) ? method : "";
};

const isVerifiablePayment = (shop, payment) => Boolean(payment)
  && ["pending", "unpaid"].includes(String(payment.payment_status || "").toLowerCase())
  && ["pending", "unpaid"].includes(String(shop.payment_status || "").toLowerCase())
  && Number(payment.subscription_id) === Number(shop.current_subscription_id);

function StatusBadge({ value }) {
  const status = String(value || "pending").toLowerCase();
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ring-1 ring-inset ${STATUS_STYLES[status] || STATUS_STYLES.pending}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {status}
    </span>
  );
}

function StatCard({ label, value, note, icon: Icon, theme }) {
  const themes = {
    emerald: {
      card: "superadmin-stat-card-purple",
      icon: "superadmin-metric-forest",
      note: "superadmin-stat-note-purple",
      dot: "superadmin-metric-dot-forest",
      glow: "superadmin-metric-glow-forest",
      bar: "superadmin-stat-bar-purple"
    },
    amber: {
      card: "superadmin-stat-card-amber",
      icon: "superadmin-metric-blue",
      note: "superadmin-stat-note-amber",
      dot: "superadmin-metric-dot-blue",
      glow: "superadmin-metric-glow-blue",
      bar: "superadmin-stat-bar-amber"
    },
    sky: {
      card: "superadmin-stat-card-emerald",
      icon: "superadmin-metric-gold",
      note: "superadmin-stat-note-emerald",
      dot: "superadmin-metric-dot-gold",
      glow: "superadmin-metric-glow-gold",
      bar: "superadmin-stat-bar-emerald"
    },
    rose: {
      card: "superadmin-stat-card-rose",
      icon: "superadmin-metric-rust",
      note: "superadmin-stat-note-rose",
      dot: "superadmin-metric-dot-rust",
      glow: "superadmin-metric-glow-rust",
      bar: "superadmin-stat-bar-rose"
    }
  };
  const colors = themes[theme];

  return (
    <article className={`group relative isolate flex min-h-36 flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl ${colors.card}`}>
      <span aria-hidden="true" className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`} />
      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="superadmin-text-subtle truncate text-[11px] font-extrabold uppercase tracking-[0.12em]">{label}</p>
          <p className="superadmin-heading mt-2 text-3xl font-black leading-none tracking-tight tabular-nums">{Number(value || 0).toLocaleString("en-IN")}</p>
        </div>
        <span className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
          <Icon size={22} strokeWidth={2} />
        </span>
      </div>
      <div className="relative mt-4 flex items-center justify-between gap-2">
        <p className={`flex items-center gap-1.5 truncate text-[11px] font-bold ${colors.note}`}>
          <span className={`h-2 w-2 shrink-0 rounded-full ${colors.dot}`} />
          {note}
        </p>
        <span className="flex items-end gap-0.5 opacity-65" aria-hidden="true">
          <span className={`h-2 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-3.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-2.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-4 w-1 rounded-full ${colors.bar}`} />
        </span>
      </div>
    </article>
  );
}

function Modal({ title, onClose, children, footer, wide = false }) {
  return (
    <div className="superadmin-modal-backdrop fixed inset-0 z-[115] flex h-screen items-center justify-center overflow-hidden backdrop-blur-sm [height:100dvh]">
      <section role="dialog" aria-modal="true" aria-label={title} className={`superadmin-modal-shell flex h-[90vh] min-h-0 w-full ${wide ? "max-w-5xl" : "max-w-2xl"} flex-col overflow-hidden rounded-none sm:rounded-3xl [height:90dvh]`}>
        <header className="superadmin-modal-header flex shrink-0 items-center justify-between gap-4 px-5 py-4">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="superadmin-modal-close rounded-full p-2 transition">
            <X size={19} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <div className="w-full">{children}</div>
        </div>
        {footer && (
          <footer className="superadmin-modal-footer flex shrink-0 justify-end gap-2 px-4 py-4 sm:px-5">
            {footer}
          </footer>
        )}
      </section>
    </div>
  );
}

const shopInformationFields = (shop) => [
  ["Branch code", shop.shop_code],
  ["Branch manager", shop.owner_name],
  ["Mobile", shop.mobile],
  ["Email", shop.email],
  ["GST number", shop.gst_number],
  ["Address", shop.address],
  ["City / District / State", [shop.city, shop.district, shop.state].filter(Boolean).join(", ")],
  ["Pincode", shop.pincode],
  ["Maximum outlets / counters", shop.max_branches],
  ["Maximum staff", shop.max_staff],
  ["Created by", shop.created_by_name],
  ["Updated by", shop.updated_by_name],
  ["Created at", formatDate(shop.created_at)],
  ["Updated at", formatDate(shop.updated_at)]
];

function ShopDetails({ shop, loading }) {
  if (loading) {
    return <div className="flex min-h-48 items-center justify-center text-stone-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />Loading branch details…</div>;
  }
  if (!shop) return <p className="p-6 text-sm text-stone-600">Branch details could not be loaded.</p>;

  const detailFields = shopInformationFields(shop);

  return (
    <div className="w-full space-y-5">
      <div className="superadmin-shop-accent-box flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4">
        <div>
          <h3 className="superadmin-heading text-lg font-bold">{shop.shop_name}</h3>
          <p className="superadmin-text-muted mt-1 text-xs">Branch code: {shop.shop_code}</p>
        </div>
        <StatusBadge value={approvalStatus(shop)} />
      </div>

      <section>
        <h3 className="mb-3 font-bold text-stone-800">Ice cream shop branch information</h3>
        <dl className="grid gap-3 sm:grid-cols-2">
          {detailFields.map(([label, value]) => (
            <div key={label} className="rounded-xl border border-stone-200 bg-white p-3">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">{label}</dt>
              <dd className="mt-1 break-words text-sm font-medium text-stone-800">{value || "—"}</dd>
            </div>
          ))}
          <div className="rounded-xl border border-stone-200 bg-white p-3 sm:col-span-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Admin notes</dt>
            <dd className="mt-1 whitespace-pre-wrap text-sm text-stone-800">{shop.notes || "—"}</dd>
          </div>
        </dl>
      </section>


      <section>
        <h3 className="mb-3 font-bold text-stone-800">Activity history</h3>
        <ol className="space-y-2">
          {(shop.activity || []).map((event) => (
            <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white p-3 text-sm">
              <span className="font-medium text-stone-700">{event.action.replaceAll(".", " ")}</span>
              <span className="text-xs text-stone-500">{event.actor_name || "System"} · {formatDate(event.created_at)}</span>
            </li>
          ))}
          {!shop.activity?.length && <li className="rounded-xl border border-stone-200 bg-white p-3 text-sm text-stone-500">No activity yet.</li>}
        </ol>
      </section>
    </div>
  );
}

export default function AllGoldsShop() {
  const navigate = useNavigate();
  const location = useLocation();
  const [shops, setShops] = useState([]);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [plans, setPlans] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [modal, setModal] = useState(() => location.state?.openAddShop ? "create" : null);
  const [selectedShop, setSelectedShop] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [viewMode, setViewMode] = useState("table");
  const [pendingApproval, setPendingApproval] = useState(null);
  const [approvalDetailLoadingShopId, setApprovalDetailLoadingShopId] = useState(null);
  const [approvalSubmitting, setApprovalSubmitting] = useState(false);
  const [rejectingShopId, setRejectingShopId] = useState(null);
  const [approvalCredentials, setApprovalCredentials] = useState(null);
  const [paymentVerification, setPaymentVerification] = useState(null);
  const [paymentDetailsLoadingShopId, setPaymentDetailsLoadingShopId] = useState(null);
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const [paymentForm, setPaymentForm] = useState({ transactionId: "", paymentMethod: "", verificationRemarks: "" });
  const [subscriptionForm, setSubscriptionForm] = useState(() => ({ planId: "", duration: "monthly", startDate: today() }));
  const [subscriptionIntent, setSubscriptionIntent] = useState("change");
  const [buyPlanSearch, setBuyPlanSearch] = useState("");
  const [buyPlanPage, setBuyPlanPage] = useState(1);
  const [buyPlanShops, setBuyPlanShops] = useState([]);
  const [buyPlanPagination, setBuyPlanPagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [buyPlanLoading, setBuyPlanLoading] = useState(false);
  const [buyPlanError, setBuyPlanError] = useState("");
  const [buyPlanRetry, setBuyPlanRetry] = useState(0);

  useEffect(() => {
    if (!location.state?.openAddShop) return;
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/super-admin/subscription-plans", { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.plans)) throw new TypeError("Subscription plans response is invalid");
        setPlans(data.plans);
        setSubscriptionForm((current) => {
          const planId = current.planId || String(data.plans[0]?.id || "");
          const plan = data.plans.find((item) => String(item.id) === planId);
          return {
            ...current,
            planId,
            duration: plan?.plan_type === "trial"
              ? "days"
              : plan?.plan_type === "lifetime" ? "lifetime" : current.duration
          };
        });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.warn("Subscription plans unavailable, using preview plans:", error?.response?.status || error?.message);
          setPlans((current) => (current.length ? current : DEMO_PLANS));
          setSubscriptionForm((current) => ({
            ...current,
            planId: current.planId || String(DEMO_PLANS[0].id),
          }));
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/super-admin/gold-shops", {
      params: {
        page,
        pageSize: PAGE_SIZE,
        search: debouncedSearch,
        status: statusFilter,
        ...(planFilter !== "all" ? { planId: planFilter } : {})
      },
      signal: controller.signal
    })
      .then(({ data }) => {
        if (!Array.isArray(data?.shops) || !data?.pagination || !data?.summary) {
          throw new TypeError("Ice cream shop branch list response is invalid");
        }
        setIsPreviewMode(false);
        setShops(data.shops);
        setPagination(data.pagination);
        setSummary(data.summary);
        setLoadError("");
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.error("Failed to load ice cream shop branches:", error);
          const query = debouncedSearch.trim().toLowerCase();
          const filtered = DEMO_BRANCHES.filter((agency) => {
            const matchesSearch = !query || [agency.shop_name, agency.shop_code, agency.owner_name, agency.mobile]
              .some((field) => String(field || "").toLowerCase().includes(query));
            const matchesStatus = statusFilter === "all" || agency.status === statusFilter;
            const matchesPlan = planFilter === "all" || String(agency.plan_id) === String(planFilter);
            return matchesSearch && matchesStatus && matchesPlan;
          });
          setIsPreviewMode(true);
          setShops(filtered);
          setPlans((current) => (current.length ? current : DEMO_PLANS));
          setSummary(DEMO_AGENCY_SUMMARY);
          setPagination({
            page: 1,
            pageSize: PAGE_SIZE,
            total: filtered.length,
            totalPages: Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
          });
          setLoadError("");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [debouncedSearch, page, planFilter, reloadTick, statusFilter]);

  useEffect(() => {
    if (modal !== "buy-plan-shops") return undefined;
    const controller = new AbortController();
    api.get("/super-admin/gold-shops", {
      params: { page: buyPlanPage, pageSize: 8, search: buyPlanSearch.trim(), status: "all" },
      signal: controller.signal
    })
      .then(({ data }) => {
        if (!Array.isArray(data?.shops) || !data?.pagination) {
          throw new TypeError("Ice cream shop branch chooser response is invalid");
        }
        setBuyPlanShops(data.shops);
        setBuyPlanPagination(data.pagination);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.error("Failed to load ice cream shop branches for plan purchase:", error);
          const query = buyPlanSearch.trim().toLowerCase();
          const fallback = DEMO_BRANCHES.filter((agency) => !query || [agency.shop_name, agency.shop_code, agency.owner_name, agency.mobile].some((field) => String(field || "").toLowerCase().includes(query)));
          setBuyPlanShops(fallback);
          setBuyPlanPagination({ page: 1, totalPages: 1, total: fallback.length });
          setBuyPlanError("");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setBuyPlanLoading(false);
      });
    return () => controller.abort();
  }, [modal, buyPlanPage, buyPlanSearch, buyPlanRetry]);

  useEffect(() => {
    if (modal !== "details" || !selectedShop?.id || isPreviewMode) return undefined;
    const controller = new AbortController();
    api.get(`/super-admin/gold-shops/${selectedShop.id}`, { signal: controller.signal })
      .then(({ data }) => setSelectedShop(data.shop))
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.error("Failed to load ice cream shop branch details:", error);
          toast.error(error.response?.data?.message || "Could not load branch details.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [isPreviewMode, modal, selectedShop?.id]);

  const planOptions = useMemo(() => plans.map((plan) => ({
    ...plan,
    displayName: `${plan.plan_name} · ${formatAmount(plan.monthly_price)}/mo`
  })), [plans]);

  const refreshList = () => {
    setLoading(true);
    setLoadError("");
    if (page !== 1) {
      setPage(1);
      return;
    }
    setReloadTick((value) => value + 1);
  };

  const saveShop = async (payload, addAnother = false) => {
    if (isPreviewMode) {
      toast("Preview mode active — connect live backend to persist branch changes.", { icon: "ℹ️" });
      setModal(null);
      return;
    }
    setSubmitting(true);
    try {
      const { subscription, credentials, documents, ...shop } = payload;
      const formData = new FormData();
      formData.append("payload", JSON.stringify({
        ...shop,
        ...(credentials ? { credentials } : {}),
        ...(subscription ? { subscription } : {})
      }));
      if (documents?.profilePhoto) formData.append("profilePhoto", documents.profilePhoto);
      const response = modal === "edit"
        ? await api.put(`/super-admin/gold-shops/${selectedShop.id}`, formData)
        : await api.post("/super-admin/gold-shops", formData);
      toast.success(response.data?.message || (modal === "edit" ? "Ice cream shop branch updated." : "Ice cream shop branch created."));
      if (addAnother) {
        setFormKey((key) => key + 1);
      } else {
        setModal(null);
      }
      refreshList();
    } catch (error) {
      console.error("Failed to save ice cream shop branch.", { status: error.response?.status });
      toast.error(error.response?.data?.message || "Could not save this ice cream shop branch.");
    } finally {
      setSubmitting(false);
    }
  };

  const openDetails = (shop) => {
    navigate(`/superadmin/branches/${shop.id}`);
  };

  const openPaymentConfirmation = () => {
    if (selectedShop) openShopPaymentConfirmation(selectedShop);
  };

  const openShopPaymentConfirmation = async (shopRow) => {
    if (isPreviewMode) {
      const payment = {
        id: (shopRow.current_subscription_id || 201) + 100,
        subscription_id: shopRow.current_subscription_id || shopRow.subscription_id || 201,
        amount: shopRow.subscription_amount,
        payment_status: shopRow.current_payment_status || shopRow.payment_status || "pending",
        payment_method: "upi",
        transaction_id: `UPI-DRV-${shopRow.id}`
      };
      setPaymentVerification({ shop: shopRow, payment });
      setPaymentForm({
        transactionId: payment.transaction_id,
        paymentMethod: "upi",
        verificationRemarks: ""
      });
      return;
    }
    setPaymentDetailsLoadingShopId(shopRow.id);
    try {
      const { data } = await api.get(`/super-admin/gold-shops/${shopRow.id}/payment`);
      const shop = data?.shop;
      if (!data || !shop || !Array.isArray(shop.payments)
        || !Object.prototype.hasOwnProperty.call(data, "payment")) {
        throw new TypeError("Branch payment details response is invalid");
      }
      const payment = data.payment;
      setPaymentVerification({ shop, payment });
      setPaymentForm({
        transactionId: payment?.transaction_id || "",
        paymentMethod: paymentMethodValue(payment?.payment_method) || "upi",
        verificationRemarks: ""
      });
    } catch (error) {
      console.error("Failed to load branch payment details:", error);
      toast.error(error.response?.data?.message || "Could not load this branch's payment details.");
    } finally {
      setPaymentDetailsLoadingShopId(null);
    }
  };

  const confirmSubscriptionPayment = async (event) => {
    event.preventDefault();
    if (!paymentVerification?.shop || !paymentVerification.payment || paymentSubmitting) return;
    const { shop, payment } = paymentVerification;
    if (!isVerifiablePayment(shop, payment)) return;
    if (!window.confirm(`Confirm the ${formatAmount(payment.amount)} payment for ${shop.shop_name}? Only continue after independently verifying the transaction.`)) return;
    if (isPreviewMode) {
      toast("Preview mode active — sign in with Super Admin backend to confirm live payments.", { icon: "ℹ️" });
      setPaymentVerification(null);
      return;
    }
    setPaymentSubmitting(true);
    try {
      const { data } = await api.put(
        `/super-admin/gold-shops/${shop.id}/payment/verify`,
        paymentForm
      );
      if (!data?.shop) throw new TypeError("Payment confirmation response is invalid");
      setSelectedShop(data.shop);
      setPaymentVerification(null);
      toast.success(data.message || "Subscription payment confirmed.");
      refreshList();
    } catch (error) {
      console.error("Failed to confirm subscription payment:", error);
      toast.error(error.response?.data?.message || "Could not confirm this subscription payment.");
    } finally {
      setPaymentSubmitting(false);
    }
  };

  const openEdit = (shop) => {
    if (isPreviewMode) {
      toast("Preview mode active — connect live backend to edit branch records.", { icon: "ℹ️" });
      return;
    }
    setSelectedShop(shop);
    setModal("edit");
  };

  const openSubscriptionForShop = (shop, intent = "change") => {
    setSelectedShop(shop);
    setSubscriptionIntent(intent);
    setSubscriptionForm((current) => ({ ...current, startDate: today() }));
    setModal("subscription");
  };

  const openBuyPlan = () => {
    setBuyPlanSearch("");
    setBuyPlanPage(1);
    setBuyPlanShops([]);
    setBuyPlanError("");
    setBuyPlanLoading(true);
    setModal("buy-plan-shops");
  };

  const changeStatus = async (shop) => {
    const nextStatus = shop.status === "active" ? "suspended" : "active";
    const action = nextStatus === "active" ? "activate" : "suspend";
    if (!window.confirm(`Are you sure you want to ${action} ${shop.shop_name}?`)) return;
    if (isPreviewMode) {
      setShops((current) => current.map((item) => (item.id === shop.id ? { ...item, status: nextStatus } : item)));
      toast.success(`Preview updated: ${shop.shop_name} marked ${nextStatus}.`);
      return;
    }
    try {
      const { data } = await api.patch(`/super-admin/gold-shops/${shop.id}/status`, { status: nextStatus });
      toast.success(data.message || `Branch ${action}d.`);
      refreshList();
    } catch (error) {
      console.error(`Failed to ${action} ice cream shop branch:`, error);
      toast.error(error.response?.data?.message || `Could not ${action} this branch.`);
    }
  };

  const approveShop = async (shop) => {
    if (isPreviewMode) {
      setPendingApproval(shop);
      return;
    }
    setApprovalDetailLoadingShopId(shop.id);
    try {
      const { data } = await api.get(`/super-admin/gold-shops/${shop.id}`);
      if (!data?.shop) throw new TypeError("Branch details response is invalid");
      setPendingApproval(data.shop);
    } catch (error) {
      console.error("Failed to load branch details for approval:", error);
      toast.error(error.response?.data?.message || "Could not load all branch details for approval.");
    } finally {
      setApprovalDetailLoadingShopId(null);
    }
  };

  const confirmApproveShop = async () => {
    if (!pendingApproval || approvalSubmitting) return;
    if (isPreviewMode) {
      setShops((current) => current.map((item) => (
        item.id === pendingApproval.id
          ? { ...item, approval_status: "approved", approved_at: new Date().toISOString(), status: item.payment_status === "paid" ? "active" : "inactive" }
          : item
      )));
      setPendingApproval(null);
      toast.success("Preview updated: ice cream shop branch approved.");
      return;
    }
    setApprovalSubmitting(true);
    try {
      const { data } = await api.post(`/super-admin/gold-shops/${pendingApproval.id}/approve`);
      setApprovalCredentials({
        identifier: data.credentials?.identifier || data.shop?.owner_email || pendingApproval.email || "",
        username: data.shop?.owner_username || "",
        userId: data.shop?.owner_user_id || "",
        name: data.shop?.owner_name || pendingApproval.owner_name || "",
        mobile: data.shop?.mobile || pendingApproval.mobile || "",
        temporaryPassword: data.credentials?.temporaryPassword || ""
      });
      setPendingApproval(null);
      toast.success(data.message || "Ice cream shop branch approved.");
      refreshList();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not approve this ice cream shop branch.");
    } finally {
      setApprovalSubmitting(false);
    }
  };

  const rejectShop = async (shop) => {
    if (!window.confirm(`Reject ${shop.shop_name}? Its pending login credentials will be removed.`)) return;
    if (isPreviewMode) {
      setShops((current) => current.map((item) => (
        item.id === shop.id ? { ...item, approval_status: "rejected", status: "rejected" } : item
      )));
      toast.success("Preview updated: ice cream shop branch rejected.");
      return;
    }
    setRejectingShopId(shop.id);
    try {
      const { data } = await api.post(`/super-admin/gold-shops/${shop.id}/reject`);
      toast.success(data.message || "Ice cream shop branch rejected.");
      refreshList();
    } catch (error) {
      console.error("Failed to reject ice cream shop branch:", error);
      toast.error(error.response?.data?.message || "Could not reject this ice cream shop branch.");
    } finally {
      setRejectingShopId(null);
    }
  };

  const archiveShop = async (shop) => {
    if (!window.confirm(`Archive ${shop.shop_name}? Its record and history will be retained.`)) return;
    if (isPreviewMode) {
      setShops((current) => current.filter((item) => item.id !== shop.id));
      toast.success("Preview updated: ice cream shop branch archived.");
      return;
    }
    try {
      const { data } = await api.delete(`/super-admin/gold-shops/${shop.id}`);
      toast.success(data.message || "Ice cream shop branch archived.");
      refreshList();
    } catch (error) {
      console.error("Failed to archive ice cream shop branch:", error);
      toast.error(error.response?.data?.message || "Could not archive this branch.");
    }
  };

  const submitSubscription = async (event) => {
    event.preventDefault();
    if (!selectedShop) return;
    if (isTrialPlan && (!hasTrialDays || !trialEndDate || !hasSubscriptionPrice)) {
      toast.error("The selected trial plan is missing a valid duration, amount, or start date.");
      return;
    }
    if (isLifetimePlan && !hasSubscriptionPrice) {
      toast.error("The selected Lifetime Plan must have a positive one-time price.");
      return;
    }
    if (isPreviewMode) {
      toast("Preview mode active — sign in with Super Admin backend to assign live plans.", { icon: "ℹ️" });
      setModal(null);
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post(`/super-admin/gold-shops/${selectedShop.id}/subscription`, {
        planId: Number(subscriptionForm.planId),
        duration: subscriptionForm.duration,
        startDate: subscriptionForm.startDate
      });
      toast.success(data.message || "Subscription added.");
      setModal(null);
      refreshList();
    } catch (error) {
      console.error("Failed to update branch subscription:", error);
      toast.error(error.response?.data?.message || "Could not update subscription.");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedPlan = plans.find((plan) => String(plan.id) === String(subscriptionForm.planId));
  const isTrialPlan = selectedPlan?.plan_type === "trial";
  const isLifetimePlan = selectedPlan?.plan_type === "lifetime";
  const trialDays = Number(selectedPlan?.trial_days);
  const hasTrialDays = Number.isSafeInteger(trialDays) && trialDays > 0;
  const trialEndDate = isTrialPlan && hasTrialDays
    ? calculateTrialEndDate(subscriptionForm.startDate, trialDays)
    : "";
  const subscriptionPrice = selectedPlan
    ? isTrialPlan
      ? Number(selectedPlan.trial_amount)
      : Number(selectedPlan[subscriptionForm.duration === "days" ? "days_price" : `${subscriptionForm.duration}_price`] || 0)
    : 0;
  const hasSubscriptionPrice = Number.isFinite(subscriptionPrice)
    && (isTrialPlan ? subscriptionPrice >= 0 : subscriptionPrice > 0);
  const hasDayDuration = Number(selectedPlan?.duration_days) > 0 && Number(selectedPlan?.days_price) > 0;
  const hasFilters = Boolean(search.trim()) || statusFilter !== "all" || planFilter !== "all";
  const firstVisibleShop = shops.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastVisibleShop = shops.length ? firstVisibleShop + shops.length - 1 : 0;

  return (
    <main className="space-y-5 pb-6">
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-3xl border p-5 sm:p-6">
        <div aria-hidden="true" className="superadmin-profile-hero-ring absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[28px]" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-gold absolute -right-2 -top-14 -z-10 h-44 w-44 rounded-full blur-2xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="superadmin-profile-code-icon mt-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner">
              <Store size={23} />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">Super Admin · MIC Monaco</p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">Ice Cream Shop Branches</h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">Manage ice cream shop branch onboarding, approvals, and branch operations from one place.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3 py-2 text-[11px] font-bold backdrop-blur">
              <span className="superadmin-dashboard-accent-bg h-2 w-2 animate-pulse rounded-full" />
              Branch operations
            </span>
            <button
              type="button"
              onClick={() => { setSelectedShop(null); setModal("create"); }}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
            >
              <Plus size={17} /> Add Ice Cream Branch
            </button>
          </div>
        </div>
      </section>

      {isPreviewMode && (
        <div className="superadmin-preview-banner flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs shadow-sm">
          <div className="flex items-center gap-2.5">
            <span className="superadmin-dashboard-accent-bg h-2.5 w-2.5 animate-pulse rounded-full" />
            <span className="superadmin-dashboard-accent font-bold">Preview Mode:</span>
            <span className="superadmin-profile-hero-email">Showing sample MIC Monaco ice cream shop branches while live branch API endpoints are unavailable.</span>
          </div>
          <button
            type="button"
            onClick={() => { setLoading(true); setReloadTick((value) => value + 1); }}
            className="superadmin-hero-secondary-button rounded-lg border px-3 py-1.5 text-[11px] font-bold transition"
          >
            Retry Live Sync
          </button>
        </div>
      )}

      <section aria-label="Ice cream shop branch summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Branches" value={summary.total_shops} note="All ice cream shop branches" icon={Store} theme="emerald" />
        <StatCard label="Pending" value={summary.pending_shops} note="Awaiting activation" icon={Clock3} theme="amber" />
        <StatCard label="Active" value={summary.active_shops} note="Operating branches" icon={CheckCircle2} theme="sky" />
        <StatCard label="Inactive" value={summary.inactive_shops} note="Inactive branches" icon={ShieldAlert} theme="rose" />
      </section>

      <section aria-label="Branch search and filters" className="superadmin-dashboard-section rounded-2xl border p-3 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search ice cream shop branches</span>
            <Search className="superadmin-icon-muted absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
            <input
              value={search}
              onChange={(event) => { setLoading(true); setSearch(event.target.value); setPage(1); }}
              className="superadmin-profile-input min-h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none transition"
              placeholder="Search by branch name, code, manager, or mobile..."
            />
          </label>
          <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
            <span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-1 text-[11px] font-bold uppercase tracking-wide">
              <SlidersHorizontal size={14} /> Filters
            </span>
            <CustomSelect value={statusFilter} onChange={(event) => { setLoading(true); setStatusFilter(event.target.value); setPage(1); }} aria-label="Filter by operational branch status" className="superadmin-profile-input min-h-10 min-w-[145px] rounded-xl border px-3 text-xs font-semibold outline-none transition">
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="pending">Pending</option>
              <option value="suspended">Suspended</option>
            </CustomSelect>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setPage(1);
                  setLoading(true);
                }}
                className="superadmin-shop-btn-reject inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition"
              >
                <RotateCcw size={14} /> Reset
              </button>
            )}
            <div className="superadmin-shop-view-shell ml-auto inline-flex rounded-xl border p-1">
              <button type="button" title="Table view" aria-label="Table view" aria-pressed={viewMode === "table"} onClick={() => setViewMode("table")} className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition ${viewMode === "table" ? "superadmin-shop-view-active" : "superadmin-text-subtle hover:text-[var(--color-primary)]"}`}><List size={16} /></button>
              <button type="button" title="Grid view" aria-label="Grid view" aria-pressed={viewMode === "grid"} onClick={() => setViewMode("grid")} className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition ${viewMode === "grid" ? "superadmin-shop-view-active" : "superadmin-text-subtle hover:text-[var(--color-primary)]"}`}><LayoutGrid size={16} /></button>
            </div>
          </div>
        </div>
      </section>

      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border">
        {loading ? (
          <div className="space-y-3 p-5" aria-label="Loading branches" role="status">
            {[1, 2, 3, 4].map((row) => <div key={row} className="superadmin-skeleton h-14 animate-pulse rounded-xl" />)}
          </div>
        ) : loadError ? (
          <div role="alert" className="flex flex-col items-center gap-3 p-10 text-center">
            <span className="superadmin-profile-error-icon flex h-12 w-12 items-center justify-center rounded-2xl"><ShieldAlert size={22} /></span>
            <p className="superadmin-profile-error-text max-w-md text-sm font-semibold">{loadError}</p>
            <button type="button" onClick={refreshList} className="superadmin-profile-primary-btn rounded-xl px-4 py-2 text-xs font-bold transition">Try again</button>
          </div>
        ) : !shops.length ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl"><Store size={25} /></span>
            <h3 className="superadmin-heading mt-4 text-sm font-extrabold">{hasFilters ? "No branches match these filters" : "No ice cream shop branches yet"}</h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">{hasFilters ? "Try changing the search or filters to find the branch you’re looking for." : "Register the first ice cream shop branch to begin managing operations."}</p>
            {hasFilters ? (
              <button type="button" onClick={() => { setSearch(""); setStatusFilter("all"); setPlanFilter("all"); setPage(1); setLoading(true); }} className="superadmin-action-pill mt-4 inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition">
                <RotateCcw size={14} /> Clear filters
              </button>
            ) : (
              <button type="button" onClick={() => { setSelectedShop(null); setModal("create"); }} className="superadmin-dashboard-accent-button mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition">
                <Plus size={15} /> Add Ice Cream Branch
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {shops.map((shop) => {
              const isPendingApproval = approvalStatus(shop) === "pending";
              const canActivate = approvalStatus(shop) === "approved";
              const action = shop.status === "active" ? "Suspend Branch" : "Activate Branch";
              return (
              <article key={shop.id} className="superadmin-shop-grid-card group relative overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="superadmin-metric-forest flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-black">
                      {getInitials(shop.shop_name)}
                    </span>
                    <div className="min-w-0">
                      <p className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-1 font-mono text-[10px] font-black tracking-wide">{shop.shop_code}</p>
                      <h3 className="superadmin-heading mt-1 truncate font-bold">{shop.shop_name}</h3>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <StatusBadge value={approvalStatus(shop)} />
                    <p className="superadmin-text-muted mt-1 text-[11px] capitalize">Branch {shop.status}</p>
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div className="superadmin-shop-info-card col-span-2 rounded-xl border p-3"><dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Branch Manager</dt><dd className="superadmin-heading mt-1 font-semibold">{shop.owner_name || "—"}</dd></div>
                  <div className="superadmin-shop-info-card col-span-2 rounded-xl border p-3"><dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">Mobile</dt><dd className="superadmin-heading mt-1 font-semibold">{shop.mobile || "—"}</dd></div>
                  <div className="superadmin-shop-info-card rounded-xl border p-3"><dt className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wide">City</dt><dd className="superadmin-heading mt-1 truncate font-semibold">{shop.city || "—"}</dd></div>
                </dl>
                <div className="superadmin-divider mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  {isPendingApproval && (
                    <>
                      <button
                        type="button"
                        disabled={approvalSubmitting || rejectingShopId !== null || approvalDetailLoadingShopId !== null}
                        onClick={() => approveShop(shop)}
                        title="Approve and create login"
                        className="superadmin-shop-btn-approve whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-bold disabled:cursor-wait disabled:opacity-50"
                      >
                        {approvalDetailLoadingShopId === shop.id ? "Loading…" : approvalSubmitting && pendingApproval?.id === shop.id ? "Approving…" : "Approve"}
                      </button>
                      <button
                        type="button"
                        disabled={approvalSubmitting || rejectingShopId !== null || approvalDetailLoadingShopId !== null}
                        onClick={() => rejectShop(shop)}
                        title="Reject this branch"
                        className="superadmin-shop-btn-reject whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-bold disabled:cursor-wait disabled:opacity-50"
                      >
                        {rejectingShopId === shop.id ? "Rejecting…" : "Reject"}
                      </button>
                    </>
                  )}
                  <div className="flex items-center gap-1">
                  <button type="button" onClick={() => openDetails(shop)} className="superadmin-table-action rounded-lg border p-2 transition" title="View details" aria-label={`View details for ${shop.shop_name}`}><Eye size={16} /></button>
                  <button type="button" onClick={() => openEdit(shop)} className="superadmin-shop-icon-btn-blue rounded-lg p-2 transition" title="Edit branch" aria-label={`Edit ${shop.shop_name}`}><Pencil size={16} /></button>
                  <button type="button" title={canActivate || shop.status === "active" ? action : "Branch approval is required"} aria-label={`${action}: ${shop.shop_name}`} disabled={shop.status !== "active" && !canActivate} onClick={() => changeStatus(shop)} className="superadmin-shop-icon-btn-emerald rounded-lg p-2 transition disabled:cursor-not-allowed disabled:opacity-35"><CheckCircle2 size={16} /></button>
                  <button type="button" onClick={() => archiveShop(shop)} className="superadmin-shop-icon-btn-rose rounded-lg p-2 transition" title="Archive branch" aria-label={`Archive ${shop.shop_name}`}><Trash2 size={16} /></button>
                  </div>
                </div>
              </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[920px] table-auto border-separate border-spacing-0 text-left text-sm">
              <thead className="superadmin-table-header text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th className="whitespace-nowrap px-4 py-4">Branch ID</th><th className="px-4 py-4">Ice Cream Branch</th><th className="px-4 py-4">Manager</th><th className="px-4 py-4">Approval status</th><th className="px-4 py-4">Review</th><th className="px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shops.map((shop) => {
                  const isPendingApproval = approvalStatus(shop) === "pending";
                  const canActivate = approvalStatus(shop) === "approved";
                  const action = shop.status === "active" ? "Suspend Branch" : "Activate Branch";
                  return (
                    <tr key={shop.id} className="superadmin-table-row transition-colors">
                      <td className="whitespace-nowrap px-4 py-4"><span className="superadmin-table-cell-accent rounded-md border px-2 py-1 font-mono text-[11px] font-black">{shop.shop_code}</span></td>
                      <td className="px-4 py-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[10px] font-black">{getInitials(shop.shop_name)}</span>
                          <div className="min-w-0">
                            <p className="superadmin-heading truncate font-bold">{shop.shop_name}</p>
                            <p className="superadmin-text-muted mt-1 truncate text-xs">{shop.email || "No email"}</p>
                            <p className={`mt-1 inline-flex items-center gap-1.5 text-[10px] font-bold capitalize ${shop.status === "active" ? "superadmin-stat-note-emerald" : "superadmin-text-subtle"}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${shop.status === "active" ? "superadmin-metric-dot-gold" : "superadmin-status-dot-neutral"}`} />
                              Branch {shop.status || "unknown"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2.5">
                          <span className="superadmin-table-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[10px] font-black">{getInitials(shop.owner_name || shop.shop_name)}</span>
                          <div>
                            <p className="superadmin-text-body whitespace-nowrap font-semibold">{shop.owner_name || "—"}</p>
                            <p className="superadmin-text-muted mt-1 whitespace-nowrap text-xs">{shop.mobile || "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4"><StatusBadge value={approvalStatus(shop)} /></td>
                      <td className="px-4 py-4">
                        {isPendingApproval ? (
                          <div className="flex items-center gap-2">
                            <button type="button" disabled={approvalSubmitting || rejectingShopId !== null || approvalDetailLoadingShopId !== null} aria-label={`Approve ${shop.shop_name}`} onClick={() => approveShop(shop)} className="superadmin-shop-btn-approve whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-bold disabled:cursor-wait disabled:opacity-50">
                              {approvalDetailLoadingShopId === shop.id ? "Loading…" : approvalSubmitting && pendingApproval?.id === shop.id ? "Approving…" : "Approve"}
                            </button>
                            <button type="button" title={`Reject ${shop.shop_name}`} disabled={approvalSubmitting || rejectingShopId !== null || approvalDetailLoadingShopId !== null} aria-label={`Reject ${shop.shop_name}`} onClick={() => rejectShop(shop)} className="superadmin-shop-btn-reject rounded-lg border p-2 disabled:cursor-wait disabled:opacity-50">
                              <X size={16} aria-hidden="true" />
                            </button>
                          </div>
                        ) : "—"}
                      </td>
                      <td className="px-4 py-4">
                        <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                          <button type="button" title="View branch details" aria-label={`View branch details for ${shop.shop_name}`} onClick={() => openDetails(shop)} className="superadmin-table-action rounded-lg border-0 p-2 transition"><Eye size={16} /></button>
                          <button type="button" title="Edit branch" aria-label={`Edit ${shop.shop_name}`} onClick={() => openEdit(shop)} className="superadmin-shop-icon-btn-blue rounded-lg p-2 transition"><Pencil size={16} /></button>
                          <button type="button" title={canActivate || shop.status === "active" ? action : "Branch approval is required"} aria-label={`${action}: ${shop.shop_name}`} disabled={shop.status !== "active" && !canActivate} onClick={() => changeStatus(shop)} className="superadmin-shop-icon-btn-emerald rounded-lg p-2 transition disabled:cursor-not-allowed disabled:opacity-35"><CheckCircle2 size={16} /></button>
                          <button type="button" title="Archive branch" aria-label={`Archive ${shop.shop_name}`} onClick={() => archiveShop(shop)} className="superadmin-shop-icon-btn-rose rounded-lg p-2 transition"><Trash2 size={16} /></button>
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
            Showing <span className="superadmin-heading font-bold">{firstVisibleShop}–{lastVisibleShop}</span> of <span className="superadmin-heading font-bold">{Number(pagination.total || 0).toLocaleString("en-IN")}</span> branches
          </p>
          <div className="flex items-center gap-2">
            <span className="superadmin-text-muted mr-1 text-xs font-semibold">Page {page} of {Math.max(Number(pagination.totalPages || 1), 1)}</span>
            <button type="button" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((current) => Math.max(current - 1, 1)); }} className="superadmin-table-action inline-flex h-9 w-9 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={17} /></button>
            <button type="button" aria-label="Next page" disabled={page >= (pagination.totalPages || 1) || loading} onClick={() => { setLoading(true); setPage((current) => current + 1); }} className="superadmin-table-action inline-flex h-9 w-9 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight size={17} /></button>
          </div>
        </footer>
      </section>

      {modal === "create" && (
        <AddIceCreamShop key={formKey} mode="create" plans={plans} submitting={submitting} onCancel={() => setModal(null)} onSubmit={saveShop} />
      )}
      {modal === "edit" && (
        <AddIceCreamShop mode="edit" initialShop={selectedShop} plans={plans} submitting={submitting} onCancel={() => setModal(null)} onSubmit={saveShop} />
      )}
      {pendingApproval && (
        <Modal
          title="Verify branch approval"
          wide
          footer={(
            <>
              <button type="button" disabled={approvalSubmitting} onClick={() => setPendingApproval(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 disabled:opacity-50">Cancel</button>
              <button type="button" disabled={approvalSubmitting} onClick={confirmApproveShop} className="superadmin-profile-primary-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold disabled:cursor-wait disabled:opacity-60">
                {approvalSubmitting && <LoaderCircle size={16} className="animate-spin" />}
                {approvalSubmitting ? "Approving…" : "Verify & Approve"}
              </button>
            </>
          )}
          onClose={() => {
            if (!approvalSubmitting) setPendingApproval(null);
          }}
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-600">Confirm the ice cream shop branch and manager details before approving. This creates the Branch Admin account.</p>
            <section>
              <h3 className="mb-3 font-bold text-slate-800">Branch information</h3>
              <dl className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-lg bg-white p-3"><dt className="text-xs font-semibold text-slate-500">Branch name</dt><dd className="mt-1 font-semibold text-slate-800">{pendingApproval.shop_name || "—"}</dd></div>
                <div className="rounded-lg bg-white p-3"><dt className="text-xs font-semibold text-slate-500">Branch status</dt><dd className="mt-1 font-semibold capitalize text-slate-800">{pendingApproval.status || "—"}</dd></div>
                {shopInformationFields(pendingApproval).map(([label, value]) => (
                  <div key={label} className="rounded-lg bg-white p-3">
                    <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                    <dd className="mt-1 break-words whitespace-pre-wrap font-semibold text-slate-800">{value || "—"}</dd>
                  </div>
                ))}
                <div className="rounded-lg bg-white p-3 sm:col-span-2 lg:col-span-3">
                  <dt className="text-xs font-semibold text-slate-500">Admin notes</dt>
                  <dd className="mt-1 whitespace-pre-wrap font-semibold text-slate-800">{pendingApproval.notes || "—"}</dd>
                </div>
              </dl>
            </section>
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">The password set during registration will remain unchanged and will not be displayed.</p>
          </div>
        </Modal>
      )}
      {approvalCredentials && (
        <Modal
          title="Branch Admin login approved"
          onClose={() => setApprovalCredentials(null)}
          footer={<button type="button" onClick={() => setApprovalCredentials(null)} className="superadmin-dashboard-accent-button rounded-xl px-4 py-2.5 text-sm font-extrabold">Done</button>}
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {approvalCredentials.temporaryPassword
                ? "The account is active. Log in with the mobile number and temporary password below. Email or username can also be used; change the temporary password after login."
                : "The account is active. Log in with the mobile number and the password entered during registration. Email or username can also be used; the password cannot be viewed again because only its secure hash is stored."}
            </p>
            <div className="grid gap-3">
              {approvalCredentials.mobile && (
                <label className="superadmin-shop-accent-box rounded-xl border p-3 text-xs font-semibold">
                  Login ID (mobile number)
                  <input readOnly value={approvalCredentials.mobile} className="superadmin-profile-input mt-1.5 w-full rounded-lg border px-3 py-2 text-sm" />
                </label>
              )}
              <label className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-500">
                Email ID (also accepted)
                <input readOnly value={approvalCredentials.identifier} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800" />
              </label>
              {approvalCredentials.username && (
                <label className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-500">
                  Username
                  <input readOnly value={approvalCredentials.username} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800" />
                </label>
              )}
              {approvalCredentials.userId && (
                <label className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-500">
                  User ID
                  <input readOnly value={approvalCredentials.userId} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800" />
                </label>
              )}
              {approvalCredentials.name && (
                <label className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-500">
                  Name
                  <input readOnly value={approvalCredentials.name} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800" />
                </label>
              )}
              {approvalCredentials.temporaryPassword && (
                <label className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-500">
                  Temporary password
                  <input readOnly value={approvalCredentials.temporaryPassword} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-800" />
                </label>
              )}
              {!approvalCredentials.temporaryPassword && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Use the password created in the Login Credential tab. It is not recoverable from the database.</p>
              )}
            </div>
          </div>
        </Modal>
      )}
    </main>
  );
}