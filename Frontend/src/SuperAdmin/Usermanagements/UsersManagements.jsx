import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api from "../../api";
import CustomSelect from "../../Components/CustomSelect.jsx";
import {
    FiCalendar,
    FiChevronLeft,
    FiChevronRight,
    FiEdit2,
    FiEye,
    FiGrid,
    FiList,
    FiMail,
    FiPhone,
    FiPlus,
    FiSearch,
    FiTrash2,
    FiUser,
    FiUserCheck,
    FiUserPlus,
    FiUserX,
    FiX,
} from "react-icons/fi";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";

const PAGE_SIZE = 8;

const DEMO_OPERATORS = [
    {
        id: 501,
        user_id: "usr-drv-501",
        username: "arjun.metroride",
        name: "Arjun Karthik",
        email: "ops@metroride.in",
        phone: "9840123456",
        address: "42 Anna Salai, Guindy Industrial Estate, Chennai, Tamil Nadu",
        role: "admin",
        status: "Active",
        gold_shop_id: 101,
        shop_name: "MetroRide Mobility Pvt Ltd",
        shop_code: "AG-DRV-101",
        created_at: new Date().toISOString(),
        previewShop: {
            id: 101,
            shop_code: "AG-DRV-101",
            shop_name: "MetroRide Mobility Pvt Ltd",
            owner_name: "Arjun Karthik",
            mobile: "9840123456",
            email: "ops@metroride.in",
            address: "42 Anna Salai, Guindy Industrial Estate",
            city: "Chennai",
            district: "Chennai",
            state: "Tamil Nadu",
            pincode: "600001",
            gst_number: "33AABCU9603R1ZM",
            approval_status: "approved",
            status: "active",
            plan_name: "Pro Mobility",
            subscription_status: "active",
            payment_status: "paid",
            account_start_date: "2026-01-15",
            account_end_date: "2027-01-14",
            max_branches: 4,
            max_staff: 28,
            subscriptions: [
                { id: 201, plan_name: "Pro Mobility", duration: "yearly", amount: 59999, start_date: "2026-01-15", end_date: "2027-01-14", subscription_status: "active", payment_status: "paid" }
            ],
            payments: [
                { id: 301, transaction_id: "UTR84920194821", payment_method: "upi", amount: 59999, payment_status: "paid", payment_date: "2026-01-15T10:15:00.000Z" }
            ],
            documents: [],
            activity: [
                { id: 1, action: "agency.approved", actor_name: "Super Admin", created_at: "2026-01-15T10:20:00.000Z", details: { plan_name: "Pro Mobility", duration: "yearly" } }
            ]
        }
    },
    {
        id: 502,
        user_id: "usr-drv-502",
        username: "divya.qtechx",
        name: "Divya Narayanan",
        email: "express@qtechxhospital.in",
        phone: "9884511223",
        address: "18 MG Road, Indiranagar, Bengaluru, Karnataka",
        role: "admin",
        status: "Active",
        gold_shop_id: 102,
        shop_name: "Q Techx Hospital — Express Care",
        shop_code: "AG-DRV-102",
        created_at: "2026-12-10T11:30:00.000Z",
        previewShop: {
            id: 102,
            shop_code: "AG-DRV-102",
            shop_name: "Q Techx Hospital — Express Care",
            owner_name: "Divya Narayanan",
            mobile: "9884511223",
            email: "express@qtechxhospital.in",
            address: "18 MG Road, Indiranagar",
            city: "Bengaluru",
            district: "Bengaluru Urban",
            state: "Karnataka",
            pincode: "560001",
            gst_number: "29AABCA4567B1Z2",
            approval_status: "pending",
            status: "pending",
            plan_name: "Starter Clinic",
            subscription_status: "pending",
            payment_status: "pending",
            account_start_date: "2026-12-10",
            account_end_date: "2027-01-09",
            max_branches: 2,
            max_staff: 16,
            subscriptions: [
                { id: 202, plan_name: "Starter Clinic", duration: "monthly", amount: 2999, start_date: "2026-12-10", end_date: "2027-01-09", subscription_status: "pending", payment_status: "pending" }
            ],
            payments: [
                { id: 302, transaction_id: "UTR77319022419", payment_method: "upi", amount: 2999, payment_status: "pending", created_at: "2026-12-10T11:30:00.000Z" }
            ],
            documents: [],
            activity: [
                { id: 2, action: "agency.created", actor_name: "Super Admin", created_at: "2026-12-10T11:30:00.000Z", details: { plan_name: "Starter Clinic" } }
            ]
        }
    },
    {
        id: 503,
        user_id: "usr-drv-503",
        username: "suresh.greenwheel",
        name: "Suresh Babu",
        email: "hello@greenwheel.in",
        phone: "9790112244",
        address: "110 Avinashi Road, Peelamedu, Coimbatore, Tamil Nadu",
        role: "admin",
        status: "Active",
        gold_shop_id: 103,
        shop_name: "GreenWheel Rentals",
        shop_code: "AG-DRV-103",
        created_at: "2025-11-01T08:00:00.000Z",
        previewShop: {
            id: 103,
            shop_code: "AG-DRV-103",
            shop_name: "GreenWheel Rentals",
            owner_name: "Suresh Babu",
            mobile: "9790112244",
            email: "hello@greenwheel.in",
            address: "110 Avinashi Road, Peelamedu",
            city: "Coimbatore",
            district: "Coimbatore",
            state: "Tamil Nadu",
            pincode: "641018",
            gst_number: "33AAACG7890L1Z5",
            approval_status: "approved",
            status: "active",
            plan_name: "Enterprise Chauffeur",
            subscription_status: "active",
            payment_status: "paid",
            account_start_date: "2025-11-01",
            account_end_date: null,
            max_branches: 3,
            max_staff: 22,
            subscriptions: [
                { id: 203, plan_name: "Enterprise Chauffeur", duration: "lifetime", amount: 149999, start_date: "2025-11-01", end_date: null, subscription_status: "active", payment_status: "paid" }
            ],
            payments: [
                { id: 303, transaction_id: "CASH-COIM-2025", payment_method: "cash", amount: 149999, payment_status: "paid", payment_date: "2025-11-01T11:45:00.000Z" }
            ],
            documents: [],
            activity: []
        }
    },
    {
        id: 504,
        user_id: "usr-drv-504",
        username: "meenakshi.swifttaxi",
        name: "Meenakshi Sundaram",
        email: "admin@swifttaxi.in",
        phone: "9443210987",
        address: "24 Bypass Road, Ellis Nagar, Madurai, Tamil Nadu",
        role: "admin",
        status: "Inactive",
        gold_shop_id: 104,
        shop_name: "SwiftTaxi Corporate Hubs",
        shop_code: "AG-DRV-104",
        created_at: "2026-06-01T10:20:00.000Z",
        previewShop: {
            id: 104,
            shop_code: "AG-DRV-104",
            shop_name: "SwiftTaxi Corporate Hubs",
            owner_name: "Meenakshi Sundaram",
            mobile: "9443210987",
            email: "admin@swifttaxi.in",
            address: "24 Bypass Road, Ellis Nagar",
            city: "Madurai",
            district: "Madurai",
            state: "Tamil Nadu",
            pincode: "625001",
            gst_number: "33AAACS1122F1Z9",
            approval_status: "approved",
            status: "inactive",
            plan_name: "Starter Clinic",
            subscription_status: "expired",
            payment_status: "paid",
            account_start_date: "2026-06-01",
            account_end_date: "2026-08-31",
            max_branches: 1,
            max_staff: 9,
            subscriptions: [
                { id: 204, plan_name: "Starter Clinic", duration: "quarterly", amount: 8499, start_date: "2026-06-01", end_date: "2026-08-31", subscription_status: "expired", payment_status: "paid" }
            ],
            payments: [],
            documents: [],
            activity: []
        }
    }
];
const DATE_RANGE_OPTIONS = [
    ["all", "All Time"],
    ["today", "Today"],
    ["yesterday", "Yesterday"],
    ["this_week", "This Week"],
    ["last_week", "Last Week"],
    ["this_month", "This Month"],
    ["last_month", "Last Month"],
    ["this_year", "This Year"],
    ["last_year", "Last Year"],
    ["custom", "Custom Date Range"],
];
const superAdminStatTones = {
    forest: {
        card: "superadmin-stat-card-purple",
        icon: "superadmin-metric-forest",
        detail: "text-[var(--color-primary-dark)]",
        dot: "superadmin-metric-dot-forest",
        glow: "superadmin-metric-glow-forest",
        bar: "superadmin-stat-bar-purple",
    },
    gold: {
        card: "superadmin-stat-card-amber",
        icon: "superadmin-metric-blue",
        detail: "text-amber-700",
        dot: "superadmin-metric-dot-blue",
        glow: "superadmin-metric-glow-blue",
        bar: "superadmin-stat-bar-amber",
    },
    blue: {
        card: "superadmin-stat-card-emerald",
        icon: "superadmin-metric-gold",
        detail: "text-[var(--color-success)]",
        dot: "superadmin-metric-dot-gold",
        glow: "superadmin-metric-glow-gold",
        bar: "superadmin-stat-bar-emerald",
    },
    rust: {
        card: "superadmin-stat-card-rose",
        icon: "superadmin-metric-rust",
        detail: "text-rose-700",
        dot: "superadmin-metric-dot-rust",
        glow: "superadmin-metric-glow-rust",
        bar: "superadmin-stat-bar-rose",
    },
};

const getUserStatus = (user) =>
    String(user?.status || "Active").toLowerCase() === "inactive" ? "Inactive" : "Active";

const formatJoinDate = (value, options) => {
    if (!value) return "Not available";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "Not available"
        : date.toLocaleDateString("en-IN", options);
};

const getInitials = (name) =>
    String(name || "Operator")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("");

const dateString = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

const shiftDays = (date, days) => {
    const shifted = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    shifted.setDate(shifted.getDate() + days);
    return shifted;
};

const resolveDatePreset = (preset, now = new Date()) => {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekday = (today.getDay() + 6) % 7;
    const ranges = {
        all: null,
        today: [today, today],
        yesterday: [shiftDays(today, -1), shiftDays(today, -1)],
        this_week: [shiftDays(today, -weekday), shiftDays(today, 6 - weekday)],
        last_week: [shiftDays(today, -weekday - 7), shiftDays(today, -weekday - 1)],
        this_month: [new Date(today.getFullYear(), today.getMonth(), 1), new Date(today.getFullYear(), today.getMonth() + 1, 0)],
        last_month: [new Date(today.getFullYear(), today.getMonth() - 1, 1), new Date(today.getFullYear(), today.getMonth(), 0)],
        this_year: [new Date(today.getFullYear(), 0, 1), new Date(today.getFullYear(), 11, 31)],
        last_year: [new Date(today.getFullYear() - 1, 0, 1), new Date(today.getFullYear() - 1, 11, 31)],
    };
    const range = ranges[preset];
    return range
        ? { preset, startDate: dateString(range[0]), endDate: dateString(range[1]) }
        : { preset: "all", startDate: "", endDate: "" };
};

function SuperAdminDateRangeFilter({ onApply }) {
    const [preset, setPreset] = useState("all");
    const [customRange, setCustomRange] = useState({ startDate: "", endDate: "" });
    const [error, setError] = useState("");

    const selectPreset = (value) => {
        setPreset(value);
        setError("");
        if (value !== "custom") onApply(resolveDatePreset(value));
    };

    const applyCustomRange = () => {
        if (!customRange.startDate || !customRange.endDate) {
            setError("Choose both start and end dates.");
            return;
        }
        if (customRange.startDate > customRange.endDate) {
            setError("Start date cannot be later than end date.");
            return;
        }
        setError("");
        onApply({ preset: "custom", ...customRange });
    };

    const clearFilter = () => {
        setPreset("all");
        setCustomRange({ startDate: "", endDate: "" });
        setError("");
        onApply(resolveDatePreset("all"));
    };

    return (
        <div>
            <div className="flex min-h-10 min-w-0 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm font-semibold text-[var(--color-text)] transition focus-within:border-[var(--color-primary)] focus-within:ring-2 focus-within:ring-[var(--color-light-teal)]">
                <FiCalendar size={16} className="shrink-0 text-[var(--color-primary)]" />
                <CustomSelect value={preset} onChange={(event) => selectPreset(event.target.value)} aria-label="Filter users by date" className="min-h-10 min-w-[145px] rounded-lg border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-semibold text-[var(--color-text)] shadow-none hover:border-[var(--color-primary)] focus:border-[var(--color-primary)]">
                    {DATE_RANGE_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </CustomSelect>
            </div>
            {preset === "custom" && (
                <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
                    <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                        Start Date
                        <input type="date" value={customRange.startDate} onChange={(event) => setCustomRange((range) => ({ ...range, startDate: event.target.value }))} className="superadmin-profile-input mt-1 min-h-10 w-full rounded-lg border px-3 text-sm font-normal focus:outline-none" />
                    </label>
                    <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                        End Date
                        <input type="date" value={customRange.endDate} min={customRange.startDate || undefined} onChange={(event) => setCustomRange((range) => ({ ...range, endDate: event.target.value }))} className="superadmin-profile-input mt-1 min-h-10 w-full rounded-lg border px-3 text-sm font-normal focus:outline-none" />
                    </label>
                    <button type="button" onClick={applyCustomRange} className="superadmin-profile-primary-btn min-h-10 rounded-lg px-4 text-sm font-bold transition">Apply Filter</button>
                    <button type="button" onClick={clearFilter} className="superadmin-action-pill min-h-10 rounded-lg border px-3 text-sm font-bold transition">Clear Filter</button>
                    {error && <p role="alert" className="text-xs font-semibold text-[var(--color-danger)] sm:col-span-4">{error}</p>}
                </div>
            )}
        </div>
    );
}

const Usersmanagements = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [viewMode, setViewMode] = useState("table");
    const [dateRange, setDateRange] = useState({ preset: "all", startDate: "", endDate: "" });
    const [currentPage, setCurrentPage] = useState(1);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editUserId, setEditUserId] = useState(null);
    const [submitLoading, setSubmitLoading] = useState(false);
    const [statusUpdatingUserId, setStatusUpdatingUserId] = useState(null);
    const [formData, setFormData] = useState({
        username: "",
        name: "",
        email: "",
        phone: "",
    });
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(true);
    const [isPreviewMode, setIsPreviewMode] = useState(false);
    const requestId = useRef(0);

    const fetchUsers = useCallback(async () => {
        const currentRequestId = ++requestId.current;
        setLoading(true);
        setRefreshing(true);
        try {
            const response = await api.get("/auth/users", {
                params: { startDate: dateRange.startDate, endDate: dateRange.endDate }
            });
            const data = response.data;
            const records = Array.isArray(data)
                ? data
                : Array.isArray(data?.users)
                    ? data.users
                    : Array.isArray(data?.data)
                        ? data.data
                        : null;

            if (!records) throw new Error("The server returned an invalid user list.");
            const normalizedUsers = records
                .filter((user) => user.gold_shop_id != null || String(user.role || "").toLowerCase() === "admin")
                .map((user) => ({
                    ...user,
                    id: user.id ?? user.user_id,
                    name: user.name || user.username || "Operator",
                    email: user.email || "",
                    phone: user.phone || "",
                    role: String(user.role || "admin").toLowerCase(),
                    status: getUserStatus(user),
                }));
            if (requestId.current === currentRequestId) {
                setIsPreviewMode(false);
                setUsers(normalizedUsers);
            }
            return normalizedUsers;
        } catch (fetchError) {
            console.error("Failed to fetch hospital admins:", fetchError);
            if (requestId.current === currentRequestId) {
                setIsPreviewMode(true);
                setUsers(DEMO_OPERATORS);
            }
            return DEMO_OPERATORS;
        } finally {
            if (requestId.current === currentRequestId) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [dateRange.endDate, dateRange.startDate]);

    useEffect(() => {
        fetchUsers().catch(() => {});
        return () => { requestId.current += 1; };
    }, [fetchUsers]);

    const todayCount = users.filter((user) => {
        if (!user.created_at) return false;
        const joined = new Date(user.created_at);
        const today = new Date();
        return joined.toDateString() === today.toDateString();
    }).length;
    const activeCount = users.filter((user) => user.status === "Active").length;
    const inactiveCount = users.length - activeCount;

    const filteredUsers = useMemo(() => {
        const query = searchTerm.trim().toLowerCase();
        return users.filter((user) => {
            const matchesSearch = !query || [
                user.name,
                user.shop_name,
                user.shop_code,
                user.email,
                user.phone,
                user.id,
            ].some((value) => String(value || "").toLowerCase().includes(query));
            const matchesStatus = statusFilter === "all" || user.status.toLowerCase() === statusFilter;
            const createdYmd = user.created_at ? String(user.created_at).slice(0, 10) : "";
            const matchesStart = !dateRange.startDate || (createdYmd && createdYmd >= dateRange.startDate);
            const matchesEnd = !dateRange.endDate || (createdYmd && createdYmd <= dateRange.endDate);
            return matchesSearch && matchesStatus && matchesStart && matchesEnd;
        });
    }, [dateRange.endDate, dateRange.startDate, users, searchTerm, statusFilter]);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, statusFilter]);

    const totalPages = Math.ceil(filteredUsers.length / PAGE_SIZE);
    const safePage = Math.min(currentPage, Math.max(totalPages, 1));
    const currentItems = filteredUsers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
    const openUserDetails = (user) => {
        if (user.id === null || user.id === undefined) {
            toast.error("This user does not have a valid ID.");
            return;
        }
        navigate(`/superadmin/users/${user.id}`, { state: { previewUser: isPreviewMode ? user : null } });
    };

    const openEditModal = (user) => {
        if (refreshing) return;
        setFormData({
            username: user.username || user.name,
            name: user.name || "",
            email: user.email || "",
            phone: user.phone || "",
        });
        setEditUserId(user.id);
        setIsModalOpen(true);
    };

    const handleSaveUser = async (event) => {
        event.preventDefault();
        if (refreshing) return;
        if (!formData.username.trim() || !formData.email.trim()) {
            toast.error("Username and email are required.");
            return;
        }

        if (isPreviewMode) {
            setUsers((currentUsers) => currentUsers.map((item) => (
                String(item.id) === String(editUserId)
                    ? {
                        ...item,
                        username: formData.username.trim(),
                        name: formData.name.trim() || formData.username.trim(),
                        email: formData.email.trim(),
                        phone: formData.phone.trim(),
                    }
                    : item
            )));
            setIsModalOpen(false);
            toast.success("Preview updated: hospital admin saved.");
            return;
        }
        setSubmitLoading(true);
        try {
            const payload = {
                ...formData,
                username: formData.username.trim(),
                name: formData.name.trim() || formData.username.trim(),
                email: formData.email.trim(),
                phone: formData.phone.trim(),
                role: "admin",
            };
            await api.put(`/auth/users/${editUserId}`, payload);
            toast.success("Hospital admin updated successfully.");
            setIsModalOpen(false);
            await fetchUsers();
        } catch (error) {
            console.error("Failed to save operator:", error);
            toast.error(error.response?.data?.message || "Could not update this hospital admin.");
        } finally {
            setSubmitLoading(false);
        }
    };

    const handleDeleteUser = async (user) => {
        if (refreshing) return;
        if (!window.confirm(`Delete ${user.name} from the hospital admins list? This cannot be undone.`)) return;
        if (isPreviewMode) {
            setUsers((currentUsers) => currentUsers.filter((item) => String(item.id) !== String(user.id)));
            toast.success("Preview updated: operator removed.");
            return;
        }
        try {
            await api.delete(`/auth/users/${user.id}`);
            toast.success("Operator deleted.");
            await fetchUsers();
        } catch (error) {
            console.error("Failed to delete operator:", error);
            toast.error(error.response?.data?.message || "Could not delete this operator.");
        }
    };

    const handleStatusChange = async (user, status) => {
        if (refreshing || statusUpdatingUserId !== null || user.status === status) return;
        if (isPreviewMode) {
            setUsers((currentUsers) => currentUsers.map((currentUser) =>
                String(currentUser.id) === String(user.id)
                    ? { ...currentUser, status }
                    : currentUser
            ));
            toast.success(`Preview updated: ${user.name} is now ${status.toLowerCase()}.`);
            return;
        }
        setStatusUpdatingUserId(user.id);
        try {
            await api.put(`/auth/users/${user.id}`, {
                username: user.username || user.name,
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: user.role,
                status: status.toLowerCase(),
            });
            setUsers((currentUsers) => currentUsers.map((currentUser) =>
                String(currentUser.id) === String(user.id)
                    ? { ...currentUser, status }
                    : currentUser
            ));
            toast.success(`${user.name} status changed to ${status.toLowerCase()}.`);
        } catch (error) {
            console.error("Failed to update hospital admin status:", error);
            toast.error(error.response?.data?.message || "Could not update hospital admin status.");
        } finally {
            setStatusUpdatingUserId(null);
        }
    };

    const statCards = [
        { label: "Total Hospital Admins", value: users.length, note: "Registered hospital accounts", icon: FiUserPlus, tone: "forest" },
        { label: "New Today", value: todayCount, note: "Joined today", icon: FiUserCheck, tone: "gold" },
        { label: "Active Operators", value: activeCount, note: "Active accounts", icon: FiUser, tone: "blue" },
        { label: "Inactive Operators", value: inactiveCount, note: "Inactive accounts", icon: FiUserX, tone: "rust" },
    ];

    return (
        <section className="superadmin-text-body space-y-5 pb-8">
            <div className="mx-auto max-w-[1600px] space-y-5">
                <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-3xl border p-5 sm:p-6">
                    <div aria-hidden="true" className="superadmin-profile-hero-ring pointer-events-none absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[28px]" />
                    <div aria-hidden="true" className="superadmin-profile-hero-glow-gold pointer-events-none absolute -right-2 -top-14 -z-10 h-44 w-44 rounded-full blur-2xl" />
                    <img
                        src="/images/Welcome%20Banner.png"
                        alt=""
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-4 right-6 hidden h-32 w-auto select-none object-contain opacity-20 lg:block"
                    />
                    <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-4">
                            <span className="superadmin-profile-code-icon mt-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner">
                                <FiUserCheck size={22} />
                            </span>
                            <div>
                                <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">Super Admin · Hospital Admins</p>
                                <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">Hospital administrators &amp; staff</h2>
                                <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">Review registered hospital administrator accounts, verify linked hospital branches, and control access status.</p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                            <span className="superadmin-hero-chip inline-flex items-center gap-2 rounded-full border px-3 py-2 text-[11px] font-bold backdrop-blur">
                                <span className="superadmin-dashboard-accent-bg h-2 w-2 animate-pulse rounded-full" />
                                Operator directory
                            </span>
                            <button
                                type="button"
                                onClick={() => navigate("/superadmin/branches", { state: { openAddShop: true } })}
                                className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5"
                            >
                                <FiPlus size={16} /> Add Hospital Branch
                            </button>
                        </div>
                    </div>
                </section>

                {isPreviewMode && (
                    <div className="superadmin-preview-banner flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs shadow-sm">
                        <div className="flex items-center gap-2.5">
                            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--color-warning)]" />
                            <span className="font-bold">Preview Mode:</span>
                            <span>Showing sample Q Techx Hospital administrators while live SuperAdmin API authentication is unavailable.</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => void fetchUsers()}
                            className="superadmin-action-pill rounded-lg border px-3 py-1.5 text-[11px] font-bold transition"
                        >
                            Retry Live Sync
                        </button>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {statCards.map(({ label, value, note, icon: Icon, tone }) => {
                        const colors = superAdminStatTones[tone];
                        return (
                            <article key={label} className={`group relative isolate flex min-h-36 min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-[0_10px_28px_rgba(8,43,89,0.06)] transition duration-200 hover:-translate-y-1 hover:shadow-xl ${colors.card}`}>
                                <span aria-hidden="true" className={`absolute -right-8 -top-10 h-28 w-28 rounded-full opacity-20 blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`} />
                                <div className="relative flex items-start justify-between gap-4">
                                    <div className="min-w-0">
                                        <p className="superadmin-text-subtle truncate text-[11px] font-extrabold uppercase tracking-[0.12em]">{label}</p>
                                        {loading
                                            ? <div className="superadmin-skeleton mt-2 h-8 w-28 animate-pulse rounded-lg" />
                                            : <p className="superadmin-heading mt-2 text-3xl font-black leading-none tracking-tight tabular-nums">{Number(value || 0).toLocaleString("en-IN")}</p>}
                                    </div>
                                    <span className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ${colors.icon}`}>
                                        <Icon size={22} strokeWidth={2} />
                                    </span>
                                </div>
                                <div className="relative mt-4 flex items-center justify-between gap-2">
                                    <p className={`flex items-center gap-1.5 truncate text-[11px] font-bold ${colors.detail}`}>
                                        {loading
                                            ? <span className="superadmin-skeleton h-3 w-24 animate-pulse rounded" />
                                            : (
                                                <>
                                                    <span className={`h-2 w-2 shrink-0 rounded-full ${colors.dot}`} />
                                                    {note}
                                                </>
                                            )}
                                    </p>
                                    <span className="flex items-end gap-0.5 opacity-60" aria-hidden="true">
                                        <span className={`h-2 w-1 rounded-full ${colors.bar}`} />
                                        <span className={`h-3.5 w-1 rounded-full ${colors.bar}`} />
                                        <span className={`h-2.5 w-1 rounded-full ${colors.bar}`} />
                                        <span className={`h-4 w-1 rounded-full ${colors.bar}`} />
                                    </span>
                                </div>
                            </article>
                        );
                    })}
                </div>

                <div className="grid grid-cols-1 items-start gap-4">
                    <div className="superadmin-dashboard-panel flex flex-col gap-3 rounded-2xl border p-3 lg:flex-row lg:items-center lg:justify-between">
                        <label className="relative min-w-0 flex-1">
                            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-primary-dark)]" />
                            <input
                                value={searchTerm}
                                onChange={(event) => setSearchTerm(event.target.value)}
                                placeholder="Search hospital admins by name, phone, email, or ID..."
                                className="superadmin-profile-input w-full rounded-xl border py-2.5 pl-10 pr-3 text-xs outline-none transition placeholder:text-slate-400"
                            />
                        </label>
                        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                            <SuperAdminDateRangeFilter onApply={(range) => {
                                setCurrentPage(1);
                                setDateRange(range);
                            }} />
                            <div className="superadmin-shop-view-shell inline-flex rounded-xl border p-1" role="group" aria-label="Filter users by status">
                                {[
                                    { value: "all", label: "All" },
                                    { value: "active", label: "Active" },
                                    { value: "inactive", label: "Inactive" },
                                ].map(({ value, label }) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setStatusFilter(value)}
                                        aria-pressed={statusFilter === value}
                                        className={`rounded-lg px-3 py-2 text-xs font-bold transition ${statusFilter === value ? "superadmin-shop-view-active" : "superadmin-text-muted hover:bg-white"}`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                            <div className="superadmin-shop-view-shell inline-flex rounded-xl border p-1" role="group" aria-label="Operator view mode">
                                <button
                                    type="button"
                                    onClick={() => setViewMode("card")}
                                    aria-label="Card view"
                                    title="Card view"
                                    aria-pressed={viewMode === "card"}
                                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition ${viewMode === "card" ? "superadmin-shop-view-active" : "superadmin-text-muted hover:bg-white"}`}
                                >
                                    <FiGrid size={15} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode("table")}
                                    aria-label="Table view"
                                    title="Table view"
                                    aria-pressed={viewMode === "table"}
                                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition ${viewMode === "table" ? "superadmin-shop-view-active" : "superadmin-text-muted hover:bg-white"}`}
                                >
                                    <FiList size={15} />
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={() => navigate("/superadmin/branches", { state: { openAddShop: true } })}
                                className="superadmin-profile-primary-btn inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition hover:-translate-y-0.5"
                            >
                                <FiPlus /> Add Hospital
                            </button>
                        </div>
                    </div>
                    <section className="superadmin-table-wrapper min-w-0 overflow-hidden rounded-2xl border shadow-[0_12px_28px_-20px_rgba(8,43,89,0.2)]">
                        {viewMode === "table" ? <div className="overflow-x-auto">
                            <table className="w-full min-w-[720px] border-separate border-spacing-0 text-left">
                                <thead>
                                    <tr className="superadmin-table-header text-[10px] font-extrabold uppercase tracking-[0.12em]">
                                        <th className="rounded-tl-xl border-b border-[var(--color-border)] px-4 py-4">S No</th>
                                        <th className="border-b border-[var(--color-border)] px-4 py-4">Hospital Admin</th>
                                        <th className="border-b border-[var(--color-border)] px-4 py-4">Contact</th>
                                        <th className="border-b border-[var(--color-border)] px-4 py-4">Role</th>
                                        <th className="border-b border-[var(--color-border)] px-4 py-4">Status</th>
                                        <th className="border-b border-[var(--color-border)] px-4 py-4">Join Date</th>
                                        <th className="rounded-tr-xl border-b border-[var(--color-border)] px-4 py-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {loading ? (
                                        <tr><td colSpan="7" className="superadmin-text-muted px-4 py-12 text-center text-sm">Loading hospital admins...</td></tr>
                                    ) : currentItems.length === 0 ? (
                                        <tr><td colSpan="7" className="superadmin-text-muted px-4 py-12 text-center text-sm">No hospital admins match your search.</td></tr>
                                    ) : currentItems.map((user, index) => (
                                        <tr
                                            key={user.id ?? `${user.email}-${index}`}
                                            className="superadmin-table-row transition-colors"
                                        >
                                            <td className="superadmin-text-subtle border-b border-[var(--color-border)] px-3 py-3 text-xs font-medium">{(safePage - 1) * PAGE_SIZE + index + 1}</td>
                                            <td className="border-b border-[var(--color-border)] px-3 py-3">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="superadmin-table-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-extrabold">{getInitials(user.name)}</div>
                                                    <span className="superadmin-heading max-w-[150px] truncate text-xs font-bold">{user.name}</span>
                                                </div>
                                            </td>
                                            <td className="border-b border-[var(--color-border)] px-3 py-3">
                                                <p className="superadmin-text-body max-w-[190px] truncate text-xs font-medium">{user.email || "Email not provided"}</p>
                                                <p className="superadmin-text-subtle mt-0.5 text-[10px]">{user.phone || "Phone not provided"}</p>
                                            </td>
                                            <td className="border-b border-[var(--color-border)] px-3 py-3"><span className="superadmin-table-pill inline-flex rounded-lg border px-2.5 py-1 text-[10px] font-bold capitalize">{user.role}</span></td>
                                            <td className="border-b border-[var(--color-border)] px-3 py-3">
                                                <CustomSelect
                                                    value={user.status}
                                                    onChange={(event) => void handleStatusChange(user, event.target.value)}
                                                    disabled={refreshing || statusUpdatingUserId !== null}
                                                    aria-label={`Change status for ${user.name}`}
                                                    title="Change user status"
                                                    className={`min-h-[34px] rounded-lg border px-2 py-1 text-[10px] font-bold shadow-none disabled:cursor-wait disabled:opacity-60 ${user.status === "Active" ? "superadmin-badge-success" : "superadmin-badge-danger"}`}
                                                >
                                                    <option value="Active">Active</option>
                                                    <option value="Inactive">Inactive</option>
                                                </CustomSelect>
                                            </td>
                                            <td className="superadmin-text-muted border-b border-[var(--color-border)] px-3 py-3 text-xs">{formatJoinDate(user.created_at, { day: "2-digit", month: "short", year: "numeric" })}</td>
                                            <td className="border-b border-[var(--color-border)] px-3 py-3">
                                                <div className="flex justify-end gap-1.5">
                                                    <button type="button" title="View hospital admin" aria-label={`View ${user.name}`} onClick={(event) => { event.stopPropagation(); openUserDetails(user); }} className="superadmin-table-action rounded-lg border p-2 transition"><FiEye size={14} /></button>
                                                    <button type="button" disabled={refreshing} title="Edit hospital admin" aria-label={`Edit ${user.name}`} onClick={(event) => { event.stopPropagation(); openEditModal(user); }} className="superadmin-shop-icon-btn-blue rounded-lg p-2 transition disabled:cursor-not-allowed disabled:opacity-50"><FiEdit2 size={14} /></button>
                                                    <button type="button" disabled={refreshing} title="Delete hospital admin" aria-label={`Delete ${user.name}`} onClick={(event) => { event.stopPropagation(); handleDeleteUser(user); }} className="superadmin-shop-icon-btn-rose rounded-lg p-2 transition disabled:cursor-not-allowed disabled:opacity-50"><FiTrash2 size={14} /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div> : (
                            <div className="p-4">
                                {loading ? (
                                    <p className="superadmin-text-muted py-12 text-center text-sm">Loading hospital admins...</p>
                                ) : currentItems.length === 0 ? (
                                    <p className="superadmin-text-muted py-12 text-center text-sm">No hospital admins match your search.</p>
                                ) : (
                                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                                        {currentItems.map((user) => (
                                            <article
                                                key={user.id ?? user.email}
                                                className="superadmin-shop-grid-card rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:shadow-md"
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="flex min-w-0 items-center gap-2.5">
                                                        <div className="superadmin-avatar flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xs font-extrabold">{getInitials(user.name)}</div>
                                                        <div className="min-w-0">
                                                            <p className="superadmin-heading truncate text-sm font-bold">{user.name}</p>
                                                            <p className="superadmin-text-subtle text-[10px]">Hospital Admin #{user.id ?? "—"}</p>
                                                        </div>
                                                    </div>
                                                    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${user.status === "Active" ? "superadmin-badge-success" : "superadmin-badge-danger"}`}>{user.status}</span>
                                                </div>
                                                <div className="superadmin-divider mt-3 space-y-1.5 border-t pt-3 text-xs">
                                                    <p className="superadmin-text-body truncate">{user.email || "Email not provided"}</p>
                                                    <p className="superadmin-text-muted">{user.phone || "Phone not provided"}</p>
                                                    <p className="superadmin-text-muted capitalize">{user.role} · Joined {formatJoinDate(user.created_at, { day: "2-digit", month: "short", year: "numeric" })}</p>
                                                </div>
                                                <div className="superadmin-divider mt-3 flex justify-end gap-1.5 border-t pt-3">
                                                    <button type="button" title="View hospital admin" aria-label={`View ${user.name}`} onClick={(event) => { event.stopPropagation(); openUserDetails(user); }} className="superadmin-table-action rounded-lg border p-2 transition"><FiEye size={14} /></button>
                                                    <button type="button" disabled={refreshing} title="Edit hospital admin" aria-label={`Edit ${user.name}`} onClick={(event) => { event.stopPropagation(); openEditModal(user); }} className="superadmin-shop-icon-btn-blue rounded-lg p-2 transition disabled:cursor-not-allowed disabled:opacity-50"><FiEdit2 size={14} /></button>
                                                    <button type="button" disabled={refreshing} title="Delete hospital admin" aria-label={`Delete ${user.name}`} onClick={(event) => { event.stopPropagation(); handleDeleteUser(user); }} className="superadmin-shop-icon-btn-rose rounded-lg p-2 transition disabled:cursor-not-allowed disabled:opacity-50"><FiTrash2 size={14} /></button>
                                                </div>
                                            </article>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="superadmin-table-toolbar flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                            <p className="superadmin-text-muted text-xs">
                                Showing {filteredUsers.length ? (safePage - 1) * PAGE_SIZE + 1 : 0} to {Math.min(safePage * PAGE_SIZE, filteredUsers.length)} of {filteredUsers.length} hospital admins
                            </p>
                            <div className="flex items-center justify-end gap-1">
                                <button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={safePage <= 1 || loading} aria-label="Previous page" className="superadmin-table-action rounded-lg border p-2 transition disabled:opacity-40"><FiChevronLeft /></button>
                                <span className="superadmin-shop-view-active min-w-9 rounded-lg px-2.5 py-2 text-center text-xs font-bold">{safePage}</span>
                                <span className="superadmin-text-subtle px-1 text-xs">of {Math.max(totalPages, 1)}</span>
                                <button type="button" onClick={() => setCurrentPage((page) => Math.min(Math.max(totalPages, 1), page + 1))} disabled={safePage >= totalPages || loading} aria-label="Next page" className="superadmin-table-action rounded-lg border p-2 transition disabled:opacity-40"><FiChevronRight /></button>
                            </div>
                        </div>
                    </section>

                </div>
            </div>

            {isModalOpen && (
                <div className="superadmin-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-sm">
                    <form
                        onSubmit={handleSaveUser}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="shop-admin-modal-title"
                        className="superadmin-modal-shell w-full max-w-2xl rounded-3xl"
                    >
                        <div className="superadmin-modal-header flex items-center justify-between gap-4 rounded-t-3xl px-5 py-5 sm:px-7">
                            <div className="flex min-w-0 items-center gap-3">
                                <span className="superadmin-profile-code-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner">
                                    <FiUserPlus size={22} />
                                </span>
                                <div className="min-w-0">
                                    <p className="superadmin-dashboard-accent text-[9px] font-extrabold uppercase tracking-[0.2em]">Hospital admin account</p>
                                    <h2 id="shop-admin-modal-title" className="superadmin-profile-hero-name mt-1 truncate text-lg font-extrabold sm:text-xl">Edit Hospital Admin</h2>
                                    <p className="superadmin-profile-hero-email mt-1 text-xs">Update the hospital administrator profile and contact details.</p>
                                </div>
                            </div>
                            <button type="button" onClick={() => setIsModalOpen(false)} aria-label="Close dialog" className="superadmin-modal-close shrink-0 rounded-xl p-2.5 transition"><FiX size={19} /></button>
                        </div>
                        <div className="grid gap-x-5 gap-y-4 p-5 sm:grid-cols-2 sm:p-7">
                            <div className="flex items-center gap-3 sm:col-span-2">
                                <span className="superadmin-table-cell-accent flex h-7 w-7 items-center justify-center rounded-lg border text-[10px] font-black">01</span>
                                <div>
                                    <h3 className="superadmin-heading text-xs font-extrabold">Profile information</h3>
                                    <p className="superadmin-text-muted mt-0.5 text-[10px]">Update the hospital admin&apos;s profile information.</p>
                                </div>
                            </div>
                            {[
                                { name: "username", label: "Username", required: true, icon: FiUser },
                                { name: "name", label: "Full name", icon: FiUser },
                                { name: "email", label: "Email address", required: true, type: "email", icon: FiMail },
                                { name: "phone", label: "Phone number", type: "tel", icon: FiPhone },
                            ].map((field) => (
                                <label key={field.name} className="superadmin-profile-label block min-w-0 text-xs font-semibold">
                                    <span className="flex items-center justify-between gap-2">
                                        {field.label}
                                        {field.required && <span className="text-[9px] font-bold uppercase tracking-wider text-amber-700">Required</span>}
                                    </span>
                                    <span className="relative mt-1.5 block">
                                        <field.icon aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" size={15} />
                                        <input
                                            name={field.name}
                                            type={field.type || "text"}
                                            required={field.required}
                                            value={formData[field.name]}
                                            onChange={(event) => setFormData((current) => ({ ...current, [field.name]: event.target.value }))}
                                            className="superadmin-profile-input w-full rounded-xl border py-3 pl-10 pr-3 text-sm font-medium outline-none transition placeholder:text-slate-400"
                                        />
                                    </span>
                                </label>
                            ))}
                        </div>
                        <div className="superadmin-modal-footer flex justify-end gap-2 rounded-b-3xl px-5 py-4 sm:px-7">
                            <button type="button" onClick={() => setIsModalOpen(false)} className="superadmin-action-pill rounded-xl border px-5 py-2.5 text-xs font-bold transition">Cancel</button>
                            <button type="submit" disabled={submitLoading} className="superadmin-profile-primary-btn inline-flex min-w-36 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60">
                                {submitLoading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
                                Save Changes
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </section>
    );
};

export default Usersmanagements;
