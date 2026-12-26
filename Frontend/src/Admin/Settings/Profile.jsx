import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Bell,
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  Info,
  LockKeyhole,
  LogOut,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { Link, useNavigate } from "react-router-dom";
import { AuthContext } from "../../PrivateRouter/AuthContext";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { getReceiptSettings } from "./receiptSettingsApi";

const EMPTY_PROFILE = {
  user_id: "",
  username: "",
  name: "",
  gold_shop_name: "",
  email: "",
  phone: "",
  address: "",
  role: "",
  status: "",
  created_at: "",
  updated_at: "",
  notification_preferences: { email: true, orders: true },
};

const dateLabel = (
  value,
  options = { day: "2-digit", month: "short", year: "numeric" }
) => {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleDateString("en-IN", options);
};

const dateTimeLabel = (value) => {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const currencyLabel = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const TABS = [
  ["personal-information", UserRound, "Personal Information"],
  ["shop-information", Building2, "Shop Info"],
  ["subscription", CreditCard, "Subscription"],
  ["change-password", LockKeyhole, "Security"],
  ["notification-preferences", Bell, "Notifications"],
  ["activity-log", Activity, "Activity Log"],
  ["account-actions", LogOut, "Account Actions"],
];

const inputClass =
  "w-full rounded-xl border border-[#3B075B]/15 bg-[#FCF9FF] px-3.5 py-2.5 text-sm font-medium text-[#26033D] outline-none transition placeholder:text-[#9684A3] hover:border-[#3B075B]/30 focus:border-[#D4A017] focus:bg-white focus:ring-4 focus:ring-[#D4A017]/15";
const readOnlyInputClass =
  "w-full rounded-xl border border-[#3B075B]/10 bg-[#3B075B]/[0.04] px-3.5 py-2.5 text-sm font-medium text-[#6B5B78] outline-none cursor-not-allowed";
const labelClass =
  "block text-[11px] font-bold uppercase tracking-[0.14em] text-[#563B65]";

const Profile = () => {
  const { user, login, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [shopDetails, setShopDetails] = useState(null);
  const [shopDetailsLoading, setShopDetailsLoading] = useState(true);
  const [shopDetailsError, setShopDetailsError] = useState("");
  const [subscriptionData, setSubscriptionData] = useState(null);
  const [subscriptionLoading, setSubscriptionLoading] = useState(false);
  const [subscriptionError, setSubscriptionError] = useState("");
  const [subscriptionLoaded, setSubscriptionLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [activeSection, setActiveSection] = useState("personal-information");
  const [showDeactivationDialog, setShowDeactivationDialog] = useState(false);
  const [deactivationPassword, setDeactivationPassword] = useState("");
  const [showDeactivationPassword, setShowDeactivationPassword] =
    useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [passwords, setPasswords] = useState({
    current: "",
    next: "",
    confirm: "",
  });
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const imageInputRef = useRef(null);

  const fetchProfile = useCallback(async () => {
    const response = await api.get("/users/me");
    const userData = response.data.user || response.data;
    return {
      ...EMPTY_PROFILE,
      ...userData,
      notification_preferences: {
        ...EMPTY_PROFILE.notification_preferences,
        ...(userData?.notification_preferences || {}),
      },
    };
  }, []);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      setProfile(await fetchProfile());
    } catch (error) {
      setLoadError(
        error.response?.data?.message || "Unable to load your profile."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchProfile]);

  useEffect(() => {
    let active = true;
    fetchProfile()
      .then((nextProfile) => {
        if (active) setProfile(nextProfile);
      })
      .catch((error) => {
        if (active) {
          setLoadError(
            error.response?.data?.message || "Unable to load your profile."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchProfile]);

  const requestShopDetails = useCallback(() => getReceiptSettings(), []);

  const loadSubscription = useCallback(async () => {
    setSubscriptionLoading(true);
    setSubscriptionError("");
    try {
      const response = await api.get("/admin/dashboard");
      setSubscriptionData(response.data?.data || response.data);
    } catch (error) {
      setSubscriptionError(
        error.response?.data?.message || "Unable to load subscription details."
      );
    } finally {
      setSubscriptionLoading(false);
      setSubscriptionLoaded(true);
    }
  }, []);

  const retryShopDetails = () => {
    setShopDetailsLoading(true);
    setShopDetailsError("");
    requestShopDetails()
      .then(setShopDetails)
      .catch((error) =>
        setShopDetailsError(
          error.response?.data?.message || "Unable to load shop details."
        )
      )
      .finally(() => setShopDetailsLoading(false));
  };

  useEffect(() => {
    let active = true;
    requestShopDetails()
      .then((settings) => {
        if (active) setShopDetails(settings);
      })
      .catch((error) => {
        if (active) {
          setShopDetailsError(
            error.response?.data?.message || "Unable to load shop details."
          );
        }
      })
      .finally(() => {
        if (active) setShopDetailsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [requestShopDetails]);

  const initials = useMemo(
    () =>
      (profile.name || profile.username || "A")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join(""),
    [profile.name, profile.username]
  );

  const syncAuthUser = (savedUser) => {
    const token = localStorage.getItem("token");
    if (token && savedUser) {
      login({ ...user, ...savedUser }, token);
    }
  };

  const updateField = (field, value) => {
    setProfile((current) => ({ ...current, [field]: value }));
  };

  const handleLogout = () => {
    logout();
    toast.success("Signed out successfully.");
    navigate("/login", { replace: true });
  };

  const deactivateAccount = async (event) => {
    event.preventDefault();
    setDeactivating(true);
    try {
      await api.post("/users/me/deactivate", {
        currentPassword: deactivationPassword,
      });
      toast.success(
        "Account deactivated. Contact an administrator if you need it reactivated."
      );
      logout();
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to deactivate your account."
      );
    } finally {
      setDeactivating(false);
    }
  };

  const closeDeactivationDialog = () => {
    setShowDeactivationDialog(false);
    setDeactivationPassword("");
    setShowDeactivationPassword(false);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    if (
      !profile.username.trim() ||
      !profile.name.trim() ||
      !profile.email.trim()
    ) {
      toast.error("Name, username, and email are required.");
      return;
    }
    setSaving(true);
    try {
      const response = await api.put("/users/me", {
        username: profile.username,
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        address: profile.address,
      });
      const savedUser = response.data.user || response.data;
      setProfile({
        ...profile,
        ...savedUser,
        notification_preferences: profile.notification_preferences,
      });
      syncAuthUser(savedUser);
      toast.success("Profile saved.");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to save your profile."
      );
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    if (!passwords.current) {
      toast.error("Enter your current password.");
      return;
    }
    if (passwords.next.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (passwords.next !== passwords.confirm) {
      toast.error("The new passwords do not match.");
      return;
    }
    setChangingPassword(true);
    try {
      await api.put("/users/me/password", {
        currentPassword: passwords.current,
        newPassword: passwords.next,
      });
      setPasswords({ current: "", next: "", confirm: "" });
      toast.success("Password updated.");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to update your password."
      );
    } finally {
      setChangingPassword(false);
    }
  };

  const uploadProfileImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Choose a JPG, PNG, or WEBP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Profile images must be 2 MB or smaller.");
      return;
    }
    const formData = new FormData();
    formData.append("image", file);
    setUploadingImage(true);
    try {
      const response = await api.post("/uploads/profile-image", formData);
      const savedUser = response.data.user || response.data;
      setProfile((current) => ({ ...current, ...savedUser }));
      syncAuthUser(savedUser);
      toast.success("Profile photo updated.");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to upload profile photo."
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const removeProfileImage = async () => {
    setUploadingImage(true);
    try {
      const response = await api.delete("/users/me/photo");
      const savedUser = response.data.user || response.data;
      setProfile((current) => ({ ...current, ...savedUser }));
      syncAuthUser(savedUser);
      toast.success("Profile photo removed.");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to remove profile photo."
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const changePreference = async (key) => {
    const previous = profile.notification_preferences;
    const next = { ...previous, [key]: !previous[key] };
    setProfile((current) => ({ ...current, notification_preferences: next }));
    setSavingPreferences(key);
    try {
      const response = await api.put("/users/me/notifications", next);
      const responseUser = response.data.user || response.data;
      setProfile((current) => ({
        ...current,
        notification_preferences: responseUser.notification_preferences,
      }));
      toast.success("Notification preference saved.");
    } catch (error) {
      setProfile((current) => ({
        ...current,
        notification_preferences: previous,
      }));
      toast.error(
        error.response?.data?.message ||
          "Unable to save notification preference."
      );
    } finally {
      setSavingPreferences("");
    }
  };

  if (loading) {
    return (
      <div
        className="admin-dash-panel flex min-h-80 flex-col items-center justify-center gap-3 rounded-3xl border text-sm font-semibold text-[#563B65]"
        role="status"
      >
        <span className="h-11 w-11 animate-spin rounded-full border-4 border-[#3B075B]/15 border-t-[#D4A017]" />
        Loading your profile...
      </div>
    );
  }

  if (loadError) {
    return (
      <section
        className="admin-dash-panel rounded-3xl border border-rose-200 p-6"
        role="alert"
      >
        <p className="font-bold text-rose-700">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadProfile()}
          className="mt-4 cursor-pointer rounded-xl bg-gradient-to-r from-[#26033D] to-[#50066F] px-5 py-2.5 text-sm font-bold text-[#FFD76A] shadow-sm transition hover:brightness-110"
        >
          Retry
        </button>
      </section>
    );
  }

  const memberSince = dateLabel(profile.created_at);
  const roleLabel = (profile.role || "admin").replace(/^\w/, (letter) =>
    letter.toUpperCase()
  );
  const profilePhotoUrl = resolveMediaUrl(profile.profile_image);
  const isAccountActive =
    !profile.status || profile.status.toLowerCase() === "active";

  return (
    <main className="mx-auto max-w-[1400px] space-y-5 pb-10">
      {/* ========== HERO BANNER ========== */}
      <header className="admin-dash-inventory-card relative isolate overflow-hidden rounded-3xl border px-6 py-7 text-white sm:px-8 sm:py-8">
        <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full bg-[#FFD76A]/18 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/4 h-40 w-40 rounded-full bg-[#6A1686]/45 blur-3xl" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-28 h-80 w-80 rounded-full border border-[#FFD76A]/12"
        >
          <div className="absolute inset-9 rounded-full border border-[#FFD76A]/10" />
        </div>

        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div>
            <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-[#FFD76A]/35 bg-[#D4A017]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FFD76A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FFD76A]" />
              MIC Monaco · Account Center
            </div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              Profile &amp; <span className="admin-dash-gold-text">Security</span>
            </h1>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#F8E7C2]/85 sm:text-sm">
              Manage your personal details, linked shop information, password
              security, and notification preferences.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-[#F8E7C2]/25 bg-white/10 px-4 py-2 text-xs font-bold text-white backdrop-blur-md">
            <span className="relative flex h-2 w-2">
              {isAccountActive && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
              )}
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${
                  isAccountActive ? "bg-emerald-400" : "bg-amber-300"
                }`}
              />
            </span>
            <span>{profile.status || "Active"} Account</span>
          </div>
        </div>
      </header>

      {/* ========== IDENTITY SUMMARY CARD ========== */}
      <section className="admin-dash-panel relative grid gap-5 overflow-hidden rounded-3xl border p-5 sm:p-6 md:grid-cols-[auto_1fr_auto] md:items-center">
        <input
          ref={imageInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={uploadProfileImage}
        />

        <div className="flex min-w-0 items-center gap-4">
          <div className="relative shrink-0">
            <div className="rounded-full bg-gradient-to-br from-[#FFF3C4] via-[#D4A017] to-[#A66B00] p-[2.5px] shadow-[0_10px_24px_rgba(38,3,61,0.2)]">
              <div className="flex h-[80px] w-[80px] items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#26033D] to-[#50066F] text-2xl font-black text-[#FFD76A]">
                {profilePhotoUrl ? (
                  <img
                    src={profilePhotoUrl}
                    alt={profile.name || "Profile"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>
            </div>
            <button
              type="button"
              disabled={uploadingImage}
              onClick={() => imageInputRef.current?.click()}
              title="Change profile photo"
              aria-label="Change profile photo"
              className="absolute -bottom-0.5 -right-0.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[#3B075B] to-[#6A1686] text-[#FFD76A] shadow-md transition hover:scale-105 disabled:opacity-60"
            >
              <Camera size={14} />
            </button>
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-xl font-black tracking-tight text-[#26033D]">
              {profile.name || profile.username}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[#6B5B78]">
              @{profile.username || "admin"} · {roleLabel} workspace
            </p>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#D4A017]/40 bg-[#FFD76A]/22 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#26033D]">
              <ShieldCheck size={12} className="text-[#A66B00]" />
              {roleLabel}
            </span>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-[#3B075B]/[0.08] bg-[#FAF7FC] px-3.5 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-sky-500 text-white shadow-sm">
              <Mail size={15} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-extrabold text-[#26033D]">
                {profile.email || "Email not set"}
              </span>
              <span className="mt-0.5 block text-[10px] font-semibold text-[#7A6889]">
                Email address
              </span>
            </span>
          </div>

          <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-[#3B075B]/[0.08] bg-[#FAF7FC] px-3.5 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-500 text-white shadow-sm">
              <Phone size={15} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-extrabold text-[#26033D]">
                {profile.phone || "Phone not set"}
              </span>
              <span className="mt-0.5 block text-[10px] font-semibold text-[#7A6889]">
                Mobile number
              </span>
            </span>
          </div>

          <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-[#D4A017]/25 bg-[#FFD76A]/12 px-3.5 py-3 sm:col-span-2 lg:col-span-1">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#A66B00] to-[#FFD76A] text-[#26033D] shadow-sm">
              <CalendarDays size={15} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-extrabold text-[#26033D]">
                {memberSince}
              </span>
              <span className="mt-0.5 block text-[10px] font-semibold text-[#7A6889]">
                Member since
              </span>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveSection("personal-information")}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#3B075B]/20 bg-[#FAF7FC] px-4 py-2.5 text-xs font-extrabold text-[#3B075B] transition hover:border-[#3B075B] hover:bg-gradient-to-r hover:from-[#26033D] hover:to-[#50066F] hover:text-[#FFD76A]"
        >
          <UserRound size={15} />
          <span>Edit Profile</span>
          <ChevronRight size={14} />
        </button>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="admin-dash-panel rounded-2xl border p-4 lg:sticky lg:top-5">
          <h2 className="px-2 pb-3 text-[10px] font-black uppercase tracking-[0.18em] text-[#00877F]">
            Profile Settings
          </h2>
          <nav role="tablist" aria-label="Profile settings" className="space-y-1.5">
            {TABS.map(([id, Icon, label]) => {
              const active = activeSection === id;
              return (
                <button
                  key={id}
                  id={`profile-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`profile-panel-${id}`}
                  onClick={() => {
                    setActiveSection(id);
                    if (
                      id === "subscription" &&
                      !subscriptionLoaded &&
                      !subscriptionLoading
                    ) {
                      void loadSubscription();
                    }
                  }}
                  className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition ${
                    active
                      ? "border border-[#00A99D]/30 bg-[#00A99D]/10 text-[#062B4F]"
                      : "text-[#62748A] hover:bg-[#00A99D]/[0.06] hover:text-[#062B4F]"
                  }`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    active ? "bg-gradient-to-br from-[#00A99D] to-[#087EBD] text-white shadow-sm" : "bg-[#F3F7FA] text-[#8192A6]"
                  }`}>
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <span className="flex-1">{label}</span>
                  {active && <span className="h-2 w-2 rounded-full bg-[#00A99D]" />}
                </button>
              );
            })}
          </nav>
          <div className="mt-5 rounded-2xl border border-[#00A99D]/20 bg-[#00A99D]/[0.08] p-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#00877F] shadow-sm">
              <ShieldCheck size={17} />
            </span>
            <p className="mt-3 text-xs font-extrabold text-[#062B4F]">Keep your account secure</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#62748A]">
              Use a unique password and keep your contact details up to date.
            </p>
          </div>
        </aside>
        <div className="min-w-0 space-y-5">

      {/* ========== PERSONAL INFO / PASSWORD / NOTIFICATIONS ========== */}
      {(activeSection === "personal-information" ||
        activeSection === "change-password" ||
        activeSection === "notification-preferences") && (
        <div
          className={`grid items-start gap-5 ${
            activeSection === "personal-information"
              ? "xl:grid-cols-[1.25fr_0.75fr]"
              : "mx-auto max-w-2xl grid-cols-1"
          }`}
        >
          {activeSection === "personal-information" && (
            <form
              id="profile-panel-personal-information"
              role="tabpanel"
              aria-labelledby="profile-tab-personal-information"
              onSubmit={saveProfile}
              className="admin-dash-panel overflow-hidden rounded-2xl border"
            >
              <div className="admin-dash-panel-head flex items-center gap-3 border-b px-5 py-4 sm:px-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#26033D] to-[#50066F] text-[#FFD76A] shadow-sm">
                  <UserRound size={18} />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-[#26033D]">
                    Personal Information
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B5B78]">
                    Update your profile details and contact information.
                  </p>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className={labelClass}>Full Name *</span>
                    <input
                      className={`${inputClass} mt-1.5`}
                      value={profile.name}
                      onChange={(event) =>
                        updateField("name", event.target.value)
                      }
                      autoComplete="name"
                      required
                    />
                  </label>

                  <label className="block">
                    <span className={labelClass}>Email Address *</span>
                    <input
                      className={`${inputClass} mt-1.5`}
                      type="email"
                      value={profile.email}
                      onChange={(event) =>
                        updateField("email", event.target.value)
                      }
                      autoComplete="email"
                      required
                    />
                  </label>

                  <label className="block">
                    <span className={labelClass}>Mobile Number</span>
                    <input
                      className={`${inputClass} mt-1.5`}
                      type="tel"
                      value={profile.phone || ""}
                      onChange={(event) =>
                        updateField("phone", event.target.value)
                      }
                      autoComplete="tel"
                      placeholder="+91 98765 43210"
                    />
                  </label>

                  <label className="block">
                    <span className={labelClass}>Role</span>
                    <input
                      className={`${readOnlyInputClass} mt-1.5`}
                      value={roleLabel}
                      readOnly
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className={labelClass}>Username</span>
                    <input
                      className={`${readOnlyInputClass} mt-1.5`}
                      value={profile.username}
                      readOnly
                      autoComplete="username"
                    />
                  </label>

                  <div className="sm:col-span-2">
                    <p className={labelClass}>Profile Image</p>
                    <div className="mt-1.5 flex min-h-[76px] flex-wrap items-center gap-3 rounded-2xl border border-[#3B075B]/12 bg-[#FAF7FC] px-4 py-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#26033D] to-[#50066F] text-base font-black text-[#FFD76A] ring-2 ring-[#D4A017]/50 shadow-sm">
                        {profilePhotoUrl ? (
                          <img
                            src={profilePhotoUrl}
                            alt="Profile"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          initials
                        )}
                      </span>
                      <button
                        type="button"
                        disabled={uploadingImage}
                        onClick={() => imageInputRef.current?.click()}
                        className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#26033D] to-[#50066F] px-3.5 py-2 text-[11px] font-extrabold text-[#FFD76A] shadow-sm transition hover:brightness-110 disabled:opacity-60"
                      >
                        <Upload size={14} />
                        {uploadingImage ? "Uploading..." : "Change Image"}
                      </button>
                      {profile.profile_image && (
                        <button
                          type="button"
                          disabled={uploadingImage}
                          onClick={() => void removeProfileImage()}
                          className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-[11px] font-extrabold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      )}
                      <span className="text-[11px] font-medium text-[#7A6889]">
                        JPG, PNG or WEBP · max 2 MB
                      </span>
                    </div>
                  </div>

                  <label className="block sm:col-span-2">
                    <span className={labelClass}>Address</span>
                    <textarea
                      className={`${inputClass} mt-1.5 min-h-[88px] resize-y`}
                      value={profile.address || ""}
                      onChange={(event) =>
                        updateField("address", event.target.value)
                      }
                      placeholder="Enter your address"
                    />
                  </label>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#3B075B]/[0.08] pt-4">
                  <p className="text-[11px] font-medium text-[#7A6889]">
                    Visible only to authorized MIC Monaco staff.
                  </p>
                  <button
                    type="submit"
                    disabled={saving}
                    className="admin-dash-cta-gold inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60"
                  >
                    <Save size={15} />
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="space-y-5">
            {(activeSection === "personal-information" ||
              activeSection === "change-password") && (
              <form
                id="profile-panel-change-password"
                role="tabpanel"
                aria-labelledby="profile-tab-change-password"
                onSubmit={changePassword}
                className="admin-dash-panel overflow-hidden rounded-2xl border"
              >
                <div className="admin-dash-panel-head flex items-start gap-3 border-b px-5 py-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#A66B00] via-[#D4A017] to-[#FFD76A] text-[#26033D] shadow-sm">
                    <LockKeyhole size={17} />
                  </span>
                  <div>
                    <h2 className="text-sm font-extrabold text-[#26033D]">
                      Change Password
                    </h2>
                    <p className="mt-0.5 text-[11px] text-[#6B5B78]">
                      Use at least 8 characters to keep your account secure.
                    </p>
                  </div>
                </div>

                <div className="p-5">
                  <div className="space-y-3">
                    {[
                      ["current", "Current Password"],
                      ["next", "New Password"],
                      ["confirm", "Confirm New Password"],
                    ].map(([key, label]) => (
                      <label key={key} className="relative block">
                        <span className="sr-only">{label}</span>
                        <input
                          className={`${inputClass} pr-11`}
                          type={visiblePasswords[key] ? "text" : "password"}
                          placeholder={label}
                          value={passwords[key]}
                          onChange={(event) =>
                            setPasswords((current) => ({
                              ...current,
                              [key]: event.target.value,
                            }))
                          }
                          autoComplete={
                            key === "current"
                              ? "current-password"
                              : "new-password"
                          }
                        />
                        <button
                          type="button"
                          aria-label={
                            visiblePasswords[key]
                              ? `Hide ${label}`
                              : `Show ${label}`
                          }
                          onClick={() =>
                            setVisiblePasswords((current) => ({
                              ...current,
                              [key]: !current[key],
                            }))
                          }
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-[#7A6889] transition hover:bg-[#3B075B]/[0.06] hover:text-[#3B075B]"
                        >
                          {visiblePasswords[key] ? (
                            <EyeOff size={16} />
                          ) : (
                            <Eye size={16} />
                          )}
                        </button>
                      </label>
                    ))}
                  </div>

                  <div className="mt-4 flex justify-end">
                    <button
                      type="submit"
                      disabled={changingPassword}
                      className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#26033D] to-[#50066F] px-4 py-2.5 text-xs font-extrabold text-[#FFD76A] shadow-sm transition hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-60"
                    >
                      <LockKeyhole size={14} />
                      {changingPassword ? "Updating..." : "Update Password"}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {(activeSection === "personal-information" ||
              activeSection === "notification-preferences") && (
              <section
                id="profile-panel-notification-preferences"
                role="tabpanel"
                aria-labelledby="profile-tab-notification-preferences"
                className="admin-dash-panel overflow-hidden rounded-2xl border"
              >
                <div className="admin-dash-panel-head flex items-start gap-3 border-b px-5 py-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm">
                    <Bell size={17} />
                  </span>
                  <div>
                    <h2 className="text-sm font-extrabold text-[#26033D]">
                      Notification Preferences
                    </h2>
                    <p className="mt-0.5 text-[11px] text-[#6B5B78]">
                      Choose which updates you want to receive.
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-[#3B075B]/[0.07] px-5 py-2">
                  {[
                    [
                      "email",
                      "Email Notifications",
                      "Receive important updates via email",
                    ],
                    [
                      "orders",
                      "Order Notifications",
                      "Get notified about new orders and enquiries",
                    ],
                  ].map(([key, label, description]) => {
                    const enabled = Boolean(
                      profile.notification_preferences[key]
                    );
                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-3 py-3.5"
                      >
                        <span>
                          <span className="block text-xs font-extrabold text-[#26033D]">
                            {label}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-[#7A6889]">
                            {description}
                          </span>
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={label}
                          disabled={Boolean(savingPreferences)}
                          onClick={() => void changePreference(key)}
                          className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition disabled:opacity-60 ${
                            enabled
                              ? "bg-gradient-to-r from-[#3B075B] to-[#6A1686]"
                              : "bg-[#3B075B]/18"
                          }`}
                        >
                          <span
                            className={`absolute top-1 h-4 w-4 rounded-full shadow transition-all ${
                              enabled
                                ? "left-6 bg-[#FFD76A]"
                                : "left-1 bg-white"
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {activeSection === "personal-information" && (
              <section className="admin-dash-panel overflow-hidden rounded-2xl border">
                <div className="admin-dash-panel-head flex items-center gap-3 border-b px-5 py-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-sky-500 text-white shadow-sm">
                    <Info size={17} />
                  </span>
                  <div>
                    <h2 className="text-sm font-extrabold text-[#26033D]">
                      Account Information
                    </h2>
                    <p className="mt-0.5 text-[11px] text-[#6B5B78]">
                      Your account identifiers and access details.
                    </p>
                  </div>
                </div>

                <div className="p-5">
                  <dl className="divide-y divide-[#3B075B]/[0.07] rounded-2xl border border-[#3B075B]/10 bg-[#FAF7FC] px-4 text-xs">
                    <div className="flex justify-between gap-3 py-3">
                      <dt className="font-semibold text-[#7A6889]">User ID</dt>
                      <dd className="break-all text-right font-extrabold text-[#26033D]">
                        {profile.user_id}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 py-3">
                      <dt className="font-semibold text-[#7A6889]">Role</dt>
                      <dd className="font-extrabold text-[#26033D]">
                        {roleLabel}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 py-3">
                      <dt className="font-semibold text-[#7A6889]">Status</dt>
                      <dd>
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-700">
                          {profile.status || "Active"}
                        </span>
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 py-3">
                      <dt className="font-semibold text-[#7A6889]">
                        Member since
                      </dt>
                      <dd className="font-extrabold text-[#26033D]">
                        {memberSince}
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>
            )}
          </div>
        </div>
      )}

      {/* ========== SHOP INFORMATION ========== */}
      {activeSection === "shop-information" && (
        <section
          id="profile-panel-shop-information"
          role="tabpanel"
          aria-labelledby="profile-tab-shop-information"
          className="admin-dash-panel overflow-hidden rounded-2xl border"
        >
          <div className="admin-dash-panel-head flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#26033D] to-[#50066F] text-[#FFD76A] shadow-sm">
                <Building2 size={17} />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-[#26033D]">
                  Shop Information
                </h2>
                <p className="mt-0.5 text-xs text-[#6B5B78]">
                  Business details linked to your storefront and receipts.
                </p>
              </div>
            </div>
            <Link
              to="/admin/settings/location"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3B075B]/20 bg-white px-3.5 py-2 text-xs font-bold text-[#3B075B] transition hover:border-[#3B075B] hover:bg-[#3B075B] hover:text-[#FFD76A]"
            >
              <span>Edit Shop Location</span>
              <ChevronRight size={13} />
            </Link>
          </div>

          <div className="p-5 sm:p-6">
            {shopDetailsLoading ? (
              <div
                className="flex items-center gap-2.5 py-4 text-xs font-semibold text-[#6B5B78]"
                role="status"
              >
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#3B075B]/20 border-t-[#D4A017]" />
                Loading shop details...
              </div>
            ) : shopDetailsError ? (
              <div className="py-2" role="alert">
                <p className="text-xs font-semibold text-rose-700">
                  {shopDetailsError}
                </p>
                <button
                  type="button"
                  onClick={retryShopDetails}
                  className="mt-2 cursor-pointer text-xs font-extrabold text-[#50066F] hover:underline"
                >
                  Try again
                </button>
              </div>
            ) : (
              <dl className="divide-y divide-[#3B075B]/[0.07] rounded-2xl border border-[#3B075B]/10 bg-[#FAF7FC] px-4 text-xs sm:px-5">
                <div className="grid grid-cols-[minmax(6.5rem,0.7fr)_minmax(0,1.3fr)] items-start gap-x-6 py-3.5 sm:gap-x-10">
                  <dt className="font-semibold text-[#7A6889]">Shop name</dt>
                  <dd className="break-words font-extrabold text-[#26033D]">
                    {profile.gold_shop_name || "No linked shop"}
                  </dd>
                </div>
                <div className="grid grid-cols-[minmax(6.5rem,0.7fr)_minmax(0,1.3fr)] items-start gap-x-6 py-3.5 sm:gap-x-10">
                  <dt className="font-semibold text-[#7A6889]">Receipt logo</dt>
                  <dd>
                    {shopDetails?.logoUrl ? (
                      <img
                        src={shopDetails.logoUrl}
                        alt={`${shopDetails.shopName || "Shop"} receipt logo`}
                        className="h-16 max-w-36 rounded-xl border border-[#3B075B]/12 bg-white p-2 object-contain"
                      />
                    ) : (
                      <span className="font-medium text-[#6B5B78]">Not set</span>
                    )}
                  </dd>
                </div>
                <div className="grid grid-cols-[minmax(6.5rem,0.7fr)_minmax(0,1.3fr)] items-start gap-x-6 py-3.5 sm:gap-x-10">
                  <dt className="font-semibold text-[#7A6889]">Shop Location</dt>
                  <dd className="whitespace-pre-line break-words font-medium leading-5 text-[#3B075B]">
                    {shopDetails?.address || "Not set"}
                  </dd>
                </div>
                <div className="grid grid-cols-[minmax(6.5rem,0.7fr)_minmax(0,1.3fr)] items-start gap-x-6 py-3.5 sm:gap-x-10">
                  <dt className="font-semibold text-[#7A6889]">
                    City / State / PIN
                  </dt>
                  <dd className="break-words font-medium leading-5 text-[#3B075B]">
                    {[
                      shopDetails?.shopLocation?.city,
                      shopDetails?.shopLocation?.state,
                      shopDetails?.shopLocation?.pincode,
                    ]
                      .filter(Boolean)
                      .join(", ") || "Not set"}
                  </dd>
                </div>
                <div className="grid grid-cols-[minmax(6.5rem,0.7fr)_minmax(0,1.3fr)] items-start gap-x-6 py-3.5 sm:gap-x-10">
                  <dt className="font-semibold text-[#7A6889]">Coordinates</dt>
                  <dd className="break-words font-medium leading-5 text-[#3B075B]">
                    {shopDetails?.shopLocation?.latitude &&
                    shopDetails?.shopLocation?.longitude
                      ? `${shopDetails.shopLocation.latitude}, ${shopDetails.shopLocation.longitude}`
                      : "Not set"}
                  </dd>
                </div>
                <div className="grid grid-cols-[minmax(6.5rem,0.7fr)_minmax(0,1.3fr)] items-start gap-x-6 py-3.5 sm:gap-x-10">
                  <dt className="font-semibold text-[#7A6889]">GSTIN</dt>
                  <dd className="break-all font-bold text-[#26033D]">
                    {shopDetails?.gstNumber || "Not set"}
                  </dd>
                </div>
                <div className="grid grid-cols-[minmax(6.5rem,0.7fr)_minmax(0,1.3fr)] items-start gap-x-6 py-3.5 sm:gap-x-10">
                  <dt className="font-semibold text-[#7A6889]">Phone</dt>
                  <dd className="break-all font-bold text-[#26033D]">
                    {shopDetails?.phone || "Not set"}
                  </dd>
                </div>
                <div className="grid grid-cols-[minmax(6.5rem,0.7fr)_minmax(0,1.3fr)] items-start gap-x-6 py-3.5 sm:gap-x-10">
                  <dt className="font-semibold text-[#7A6889]">Email</dt>
                  <dd className="break-all font-bold text-[#26033D]">
                    {shopDetails?.email || "Not set"}
                  </dd>
                </div>
                <div className="grid grid-cols-[minmax(6.5rem,0.7fr)_minmax(0,1.3fr)] items-start gap-x-6 py-3.5 sm:gap-x-10">
                  <dt className="font-semibold text-[#7A6889]">
                    Receipt footer
                  </dt>
                  <dd className="whitespace-pre-line break-words font-medium leading-5 text-[#3B075B]">
                    {shopDetails?.footerMessage || "Not set"}
                  </dd>
                </div>
              </dl>
            )}
          </div>
        </section>
      )}

      {/* ========== SUBSCRIPTION ========== */}
      {activeSection === "subscription" && (
        <section
          id="profile-panel-subscription"
          role="tabpanel"
          aria-labelledby="profile-tab-subscription"
          className="admin-dash-panel overflow-hidden rounded-2xl border"
        >
          <div className="admin-dash-panel-head flex items-center gap-3 border-b px-5 py-4 sm:px-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#26033D] to-[#50066F] text-[#FFD76A] shadow-sm">
              <CreditCard size={18} />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#26033D]">
                Subscription
              </h2>
              <p className="mt-0.5 text-xs text-[#6B5B78]">
                Review your hospital plan, term, status, and payment history.
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {subscriptionLoading ? (
              <div className="flex items-center gap-2.5 py-4 text-xs font-semibold text-[#6B5B78]" role="status">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#3B075B]/20 border-t-[#D4A017]" />
                Loading subscription details...
              </div>
            ) : subscriptionError ? (
              <div className="py-2" role="alert">
                <p className="text-xs font-semibold text-rose-700">{subscriptionError}</p>
                <button
                  type="button"
                  onClick={() => {
                    void loadSubscription();
                  }}
                  className="mt-2 cursor-pointer text-xs font-extrabold text-[#50066F] hover:underline"
                >
                  Try again
                </button>
              </div>
            ) : !subscriptionData?.branch ? (
              <div className="rounded-2xl border border-dashed border-[#3B075B]/20 bg-[#FAF7FC] p-6 text-center">
                <CreditCard className="mx-auto h-8 w-8 text-[#7A6889]" />
                <p className="mt-3 text-sm font-extrabold text-[#26033D]">
                  No hospital subscription is linked to this account
                </p>
                <p className="mt-1 text-xs text-[#6B5B78]">
                  Contact your system administrator if this seems incorrect.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    ["Hospital", subscriptionData.branch.name || "—"],
                    ["Plan", subscriptionData.plan?.name || "No plan assigned"],
                    ["Status", subscriptionData.subscription?.status || "Unknown"],
                    ["Duration", subscriptionData.subscription?.duration || "—"],
                    ["Starts", dateLabel(subscriptionData.subscription?.startDate)],
                    [
                      "Expires",
                      subscriptionData.subscription?.isLifetime
                        ? "Lifetime"
                        : dateLabel(subscriptionData.subscription?.endDate),
                    ],
                    [
                      "Days remaining",
                      subscriptionData.subscription?.isLifetime
                        ? "Unlimited"
                        : subscriptionData.subscription?.daysRemaining ?? "—",
                    ],
                    ["Total paid", currencyLabel(subscriptionData.summary?.totalPaidAmount)],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-2xl border border-[#3B075B]/10 bg-[#FAF7FC] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#7A6889]">{label}</p>
                      <p className="mt-1.5 break-words text-sm font-extrabold capitalize text-[#26033D]">{value}</p>
                    </div>
                  ))}
                </div>

                {subscriptionData.plan?.features &&
                  Object.entries(subscriptionData.plan.features).some(([, enabled]) => Boolean(enabled)) && (
                    <div>
                      <h3 className="mb-2 text-xs font-extrabold uppercase tracking-[0.12em] text-[#563B65]">
                        Included features
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(subscriptionData.plan.features)
                          .filter(([, enabled]) => Boolean(enabled))
                          .map(([feature]) => (
                            <span key={feature} className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold capitalize text-emerald-800">
                              {feature.replace(/[_-]/g, " ")}
                            </span>
                          ))}
                      </div>
                    </div>
                  )}

                <div>
                  <h3 className="mb-2 text-xs font-extrabold uppercase tracking-[0.12em] text-[#563B65]">
                    Recent payments
                  </h3>
                  {(subscriptionData.recentPayments || []).length === 0 ? (
                    <p className="rounded-xl bg-[#FAF7FC] px-4 py-3 text-xs font-medium text-[#6B5B78]">
                      No payments recorded.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-2xl border border-[#3B075B]/10">
                      <table className="w-full min-w-[600px] text-left text-xs">
                        <thead className="bg-[#FAF7FC] text-[10px] uppercase tracking-wider text-[#7A6889]">
                          <tr>
                            <th className="px-4 py-3">Payment</th>
                            <th className="px-4 py-3">Date</th>
                            <th className="px-4 py-3">Amount</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Transaction</th>
                          </tr>
                        </thead>
                        <tbody>
                          {subscriptionData.recentPayments.map((payment) => (
                            <tr key={payment.id} className="border-t border-[#3B075B]/[0.07]">
                              <td className="px-4 py-3 font-bold text-[#26033D]">{payment.planName}</td>
                              <td className="px-4 py-3 text-[#6B5B78]">{dateTimeLabel(payment.date)}</td>
                              <td className="px-4 py-3 font-bold text-[#26033D]">{currencyLabel(payment.amount)}</td>
                              <td className="px-4 py-3 capitalize text-[#6B5B78]">{payment.status}</td>
                              <td className="px-4 py-3 text-[#6B5B78]">{payment.transactionId}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ========== ACTIVITY LOG ========== */}
      {activeSection === "activity-log" && (
        <section
          id="profile-panel-activity-log"
          role="tabpanel"
          aria-labelledby="profile-tab-activity-log"
          className="admin-dash-panel overflow-hidden rounded-2xl border"
        >
          <div className="admin-dash-panel-head flex items-center gap-3 border-b px-5 py-4 sm:px-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B075B] to-[#6A1686] text-[#FFD76A] shadow-sm">
              <Activity size={18} />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#26033D]">
                Activity Log
              </h2>
              <p className="mt-0.5 text-xs text-[#6B5B78]">
                Key account timeline milestones available for this profile.
              </p>
            </div>
          </div>

          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/75 to-white px-4 py-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-500 text-white shadow-sm">
                <CheckCircle2 size={18} />
              </span>
              <span>
                <span className="block text-sm font-extrabold text-[#26033D]">
                  Account created
                </span>
                <span className="mt-0.5 block text-xs font-medium text-[#6B5B78]">
                  {dateTimeLabel(profile.created_at)}
                </span>
              </span>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl border border-[#D4A017]/35 bg-gradient-to-br from-[#FFD76A]/18 to-white px-4 py-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#A66B00] to-[#FFD76A] text-[#26033D] shadow-sm">
                <Clock size={18} />
              </span>
              <span>
                <span className="block text-sm font-extrabold text-[#26033D]">
                  Profile last updated
                </span>
                <span className="mt-0.5 block text-xs font-medium text-[#6B5B78]">
                  {dateTimeLabel(profile.updated_at)}
                </span>
              </span>
            </div>
          </div>
        </section>
      )}

      {/* ========== ACCOUNT ACTIONS ========== */}
      {activeSection === "account-actions" && (
        <section
          id="profile-panel-account-actions"
          role="tabpanel"
          aria-labelledby="profile-tab-account-actions"
          className="grid gap-5 md:grid-cols-2"
        >
          <article className="admin-dash-panel flex flex-col justify-between rounded-2xl border p-6">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#26033D] to-[#50066F] text-[#FFD76A] shadow-sm">
                <LogOut size={18} />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-[#26033D]">
                  Sign out
                </h2>
                <p className="mt-1.5 text-sm leading-5 text-[#6B5B78]">
                  End your current admin session on this device.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-6 inline-flex min-h-11 w-fit cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#3B075B]/20 bg-[#FAF7FC] px-5 py-2.5 text-xs font-extrabold text-[#3B075B] transition hover:border-[#3B075B] hover:bg-gradient-to-r hover:from-[#26033D] hover:to-[#50066F] hover:text-[#FFD76A]"
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </article>

          <article className="flex flex-col justify-between rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50/70 to-white p-6 shadow-sm">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-700 to-rose-500 text-white shadow-sm">
                <Trash2 size={18} />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-rose-900">
                  Deactivate account
                </h2>
                <p className="mt-1.5 text-sm leading-5 text-rose-800/80">
                  You will be signed out and unable to sign in. Your account and
                  business data will be retained; an administrator can
                  reactivate it later.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowDeactivationDialog(true)}
              className="mt-6 inline-flex min-h-11 w-fit cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-700 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-rose-800"
            >
              <Trash2 size={15} />
              <span>Deactivate Account</span>
            </button>
          </article>
        </section>
      )}
        </div>
      </div>

      {/* ========== DEACTIVATION MODAL ========== */}
      {showDeactivationDialog && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#180226]/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={deactivateAccount}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="deactivate-account-title"
            className="w-full max-w-md overflow-hidden rounded-3xl border border-rose-200/60 bg-white shadow-[0_30px_90px_rgba(24,2,38,0.45)]"
          >
            <div className="bg-gradient-to-r from-rose-800 to-rose-600 px-6 py-5 text-white">
              <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10">
                <Trash2 size={18} />
              </span>
              <h2
                id="deactivate-account-title"
                className="text-lg font-black"
              >
                Deactivate your account?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-rose-50">
                You will be signed out immediately. Your account and business
                data will be retained, and an administrator can reactivate your
                account later.
              </p>
            </div>
            <div className="space-y-4 p-6">
              <label className="block">
                <span className={labelClass}>Current Password</span>
                <span className="relative mt-1.5 block">
                  <input
                    className={`${inputClass} pr-11`}
                    type={showDeactivationPassword ? "text" : "password"}
                    value={deactivationPassword}
                    onChange={(event) =>
                      setDeactivationPassword(event.target.value)
                    }
                    autoComplete="current-password"
                    placeholder="Enter your current password"
                    required
                  />
                  <button
                    type="button"
                    aria-label={
                      showDeactivationPassword
                        ? "Hide current password"
                        : "Show current password"
                    }
                    onClick={() =>
                      setShowDeactivationPassword((visible) => !visible)
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-[#7A6889] transition hover:bg-[#3B075B]/[0.06] hover:text-[#3B075B]"
                  >
                    {showDeactivationPassword ? (
                      <EyeOff size={16} />
                    ) : (
                      <Eye size={16} />
                    )}
                  </button>
                </span>
              </label>

              <div className="flex justify-end gap-2.5 border-t border-[#3B075B]/[0.08] pt-4">
                <button
                  type="button"
                  disabled={deactivating}
                  onClick={closeDeactivationDialog}
                  className="min-h-10 cursor-pointer rounded-xl border border-[#3B075B]/20 px-4 py-2 text-xs font-extrabold text-[#563B65] transition hover:bg-[#FAF7FC] disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deactivating}
                  className="min-h-10 cursor-pointer rounded-xl bg-rose-700 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-rose-800 disabled:cursor-wait disabled:opacity-60"
                >
                  {deactivating ? "Deactivating..." : "Confirm Deactivation"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};

export default Profile;
