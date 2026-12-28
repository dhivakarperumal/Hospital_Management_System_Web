import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  CalendarDays,
  Check,
  CircleAlert,
  Eye,
  EyeOff,
  Hash,
  Home,
  KeyRound,
  LoaderCircle,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserRound
} from "lucide-react";
import { toast } from "react-hot-toast";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../PrivateRouter/AuthContext";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

const EMPTY_PROFILE = {
  user_id: "",
  username: "",
  name: "",
  email: "",
  phone: "",
  address: "",
  profile_image: "",
  role: "",
  status: "",
  created_at: "",
  updated_at: "",
  notification_preferences: { email: true, orders: true }
};

const TABS = [
  { id: "personal", label: "Personal information", icon: UserRound },
  { id: "security", label: "Security", icon: KeyRound },
  { id: "notifications", label: "Notifications", icon: Bell }
];

function formatRole(value) {
  const role = String(value || "").toLowerCase().replace(/[\s_-]/g, "");
  if (role === "superadmin") return "Super Admin";
  if (role === "admin") return "Branch Admin";
  if (!role) return "Admin";
  return role.replace(/^\w/, (letter) => letter.toUpperCase());
}

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not available"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function SuperProfile({
  homeTo = "/superadmin",
  codeSettingsTo = "/superadmin/code-settings",
}) {
  const { user, updateUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingPreference, setSavingPreference] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const photoInputRef = useRef(null);
  const requestedTab = searchParams.get("tab");
  const activeTab = TABS.some(({ id }) => id === requestedTab) ? requestedTab : "personal";

  const fetchProfile = useCallback(async (signal) => {
    const { data } = await api.get("/users/me", signal ? { signal } : undefined);
    const userData = data?.user || data;
    if (!userData?.user_id && !userData?.id) {
      throw new Error("Profile response is missing user details");
    }
    return {
      ...EMPTY_PROFILE,
      ...userData,
      name: userData.name || userData.username || "",
      username: userData.username || userData.name || "",
      notification_preferences: {
        ...EMPTY_PROFILE.notification_preferences,
        ...(userData.notification_preferences || {})
      }
    };
  }, []);

  const retryProfileLoad = async () => {
    setLoadError("");
    setLoading(true);
    try {
      setProfile(await fetchProfile());
    } catch (error) {
      console.error("Failed to load profile:", error);
      setLoadError(error.response?.data?.message || "Unable to load your profile.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchProfile(controller.signal)
      .then(setProfile)
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load profile:", error);
        setLoadError(error.response?.data?.message || "Unable to load your profile.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [fetchProfile]);

  const effectiveRole = String(profile.role || user?.role || "").toLowerCase().replace(/[\s_-]/g, "");
  const isSuperAdmin = effectiveRole === "superadmin";
  const roleLabel = formatRole(profile.role || user?.role);

  const initials = useMemo(() => (profile.name || profile.username || (isSuperAdmin ? "SA" : "AD"))
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join(""), [profile.name, profile.username, isSuperAdmin]);

  const updateField = (field, value) => {
    setProfile((current) => ({ ...current, [field]: value }));
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    const trimmedName = (profile.name || profile.username || "").trim();
    const trimmedEmail = (profile.email || "").trim();
    if (!trimmedName || !trimmedEmail) {
      toast.error("Name and email address are required.");
      return;
    }

    setSavingProfile(true);
    try {
      const { data } = await api.put("/users/me", {
        username: trimmedName,
        name: trimmedName,
        email: trimmedEmail,
        phone: profile.phone,
        address: profile.address
      });
      const updatedUser = data.user || data;
      setProfile((current) => ({
        ...current,
        ...updatedUser,
        name: updatedUser.name || updatedUser.username || trimmedName,
        username: updatedUser.username || updatedUser.name || trimmedName,
      }));
      updateUser({ ...user, ...updatedUser });
      toast.success(data.message || "Profile updated.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to save your profile.");
    } finally {
      setSavingProfile(false);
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

    setSavingPassword(true);
    try {
      const { data } = await api.put("/users/me/password", {
        currentPassword: passwords.current,
        newPassword: passwords.next
      });
      setPasswords({ current: "", next: "", confirm: "" });
      toast.success(data.message || "Password updated.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to update your password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const uploadPhoto = async (event) => {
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
    setUploadingPhoto(true);
    try {
      const { data } = await api.post("/uploads/profile-image", formData);
      if (data?.user) {
        setProfile((current) => ({ ...current, ...data.user }));
        updateUser({ ...user, ...data.user });
      }
      toast.success(data.message || "Profile photo updated.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to upload your photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const removePhoto = async () => {
    if (!window.confirm("Remove your profile photo?")) return;
    setUploadingPhoto(true);
    try {
      const { data } = await api.delete("/users/me/photo");
      if (data?.user) {
        setProfile((current) => ({ ...current, ...data.user }));
        updateUser({ ...user, ...data.user });
      }
      toast.success(data.message || "Profile photo removed.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to remove your photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const togglePreference = async (key) => {
    if (savingPreference) return;
    const previous = profile.notification_preferences;
    const next = { ...previous, [key]: !previous[key] };
    setProfile((current) => ({ ...current, notification_preferences: next }));
    setSavingPreference(key);
    try {
      const { data } = await api.put("/users/me/notifications", next);
      setProfile((current) => ({
        ...current,
        notification_preferences: data.user.notification_preferences
      }));
      toast.success("Notification preference saved.");
    } catch (error) {
      setProfile((current) => ({ ...current, notification_preferences: previous }));
      toast.error(error.response?.data?.message || "Unable to save notification preference.");
    } finally {
      setSavingPreference("");
    }
  };

  const inputBaseClass = "superadmin-profile-input w-full rounded-xl border px-4 py-3 text-sm font-medium outline-none transition";
  const inputClass = `mt-2 ${inputBaseClass}`;
  const labelClass = "superadmin-profile-label block text-[10px] font-extrabold uppercase tracking-[0.12em]";

  if (loading) {
    return (
      <div role="status" aria-label="Loading profile" className="mx-auto w-full max-w-[1400px] space-y-5 pb-8">
        <div className="superadmin-profile-skeleton-hero h-48 animate-pulse rounded-[28px]" />
        <div className="grid gap-5 lg:grid-cols-[276px_minmax(0,1fr)]">
          <div className="superadmin-profile-skeleton-card h-72 animate-pulse rounded-3xl" />
          <div className="superadmin-profile-skeleton-card h-96 animate-pulse rounded-3xl" />
        </div>
        <p className="superadmin-text-muted flex items-center justify-center gap-2 text-sm font-semibold">
          <LoaderCircle className="h-4 w-4 animate-spin" /> Loading your profile...
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <section role="alert" className="superadmin-profile-error-card mx-auto max-w-xl rounded-3xl border p-8 text-center">
        <span className="superadmin-profile-error-icon mx-auto flex h-12 w-12 items-center justify-center rounded-2xl">
          <CircleAlert size={22} />
        </span>
        <h2 className="superadmin-heading mt-4 text-lg font-extrabold">Your profile could not load</h2>
        <p className="superadmin-profile-error-text mt-1 text-sm">{loadError}</p>
        <button type="button" onClick={retryProfileLoad} className="superadmin-profile-primary-btn mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5">
          <RefreshCw size={15} />
          Try again
        </button>
      </section>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-6 pb-8">
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-[28px] border p-6 sm:p-8">
        <div aria-hidden="true" className="superadmin-profile-hero-ring absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full border-[34px]" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-gold absolute -bottom-28 right-1/3 -z-10 h-56 w-56 rounded-full blur-3xl" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-primary absolute -left-20 -top-24 -z-10 h-64 w-64 rounded-full blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-center">
            <div className="superadmin-profile-avatar-frame relative h-24 w-24 shrink-0 rounded-[26px] p-1">
              <div className="superadmin-profile-avatar-inner flex h-full w-full items-center justify-center overflow-hidden rounded-[22px] text-2xl font-black">
                {profile.profile_image
                  ? <img src={resolveMediaUrl(profile.profile_image)} alt={`${profile.name || roleLabel} profile`} className="h-full w-full object-cover" />
                  : initials}
              </div>
              <span className="superadmin-profile-avatar-badge absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border-[3px]">
                <Check size={15} strokeWidth={3} />
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="superadmin-profile-role-badge rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.15em]">{roleLabel}</span>
                <span className="superadmin-profile-status-badge inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold capitalize">
                  <span aria-hidden="true" className="superadmin-profile-status-dot h-1.5 w-1.5 animate-pulse rounded-full" />
                  {profile.status || "Active"}
                </span>
              </div>
              <h2 className="superadmin-profile-hero-name mt-2.5 truncate text-2xl font-black tracking-tight sm:text-3xl">{profile.name || profile.username}</h2>
              <p className="superadmin-profile-hero-email mt-1 truncate text-sm font-medium">{profile.email}</p>
              <div className="superadmin-profile-hero-meta mt-3 flex flex-wrap gap-2 text-xs font-medium">
                {profile.phone && (
                  <span className="superadmin-profile-hero-meta-chip inline-flex items-center gap-1.5 rounded-full border px-3 py-1 backdrop-blur-sm">
                    <Phone size={12} />{profile.phone}
                  </span>
                )}
                <span className="superadmin-profile-hero-meta-chip inline-flex items-center gap-1.5 rounded-full border px-3 py-1 backdrop-blur-sm">
                  <CalendarDays size={12} />Joined {formatDate(profile.created_at)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
            <Link to={homeTo} className="superadmin-hero-secondary-button inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold backdrop-blur-md transition">
              <Home size={15} /> Dashboard
            </Link>
            <input ref={photoInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={uploadPhoto} />
            <button type="button" disabled={uploadingPhoto} onClick={() => photoInputRef.current?.click()} className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:opacity-60">
              {uploadingPhoto ? <LoaderCircle size={15} className="animate-spin" /> : <Upload size={15} />}
              {uploadingPhoto ? "Updating..." : "Change photo"}
            </button>
            {profile.profile_image && (
              <button type="button" disabled={uploadingPhoto} onClick={() => void removePhoto()} className="superadmin-profile-hero-remove inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition disabled:opacity-60">
                <Trash2 size={14} /> Remove
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[276px_minmax(0,1fr)]">
        <nav aria-label="Profile sections" className="superadmin-profile-surface rounded-3xl border p-3.5 lg:sticky lg:top-6">
          <p className="superadmin-profile-rail-kicker px-3 pb-3 pt-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em]">Profile settings</p>
          <div role="tablist" aria-label="Profile settings" className="superadmin-divider flex gap-1.5 overflow-x-auto border-t pt-2.5 lg:flex-col">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`super-profile-tab-${id}`}
                aria-selected={activeTab === id}
                aria-controls={`super-profile-panel-${id}`}
                onClick={() => setSearchParams(id === "personal" ? {} : { tab: id })}
                className={`inline-flex min-w-max items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-semibold transition-all duration-200 lg:w-full ${activeTab === id ? "superadmin-profile-tab-active" : "superadmin-profile-tab-idle"}`}
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${activeTab === id ? "superadmin-profile-tab-icon-active shadow-sm" : "superadmin-profile-tab-icon-idle"}`}><Icon size={17} /></span>
                <span>{label}</span>
                {activeTab === id && <span className="superadmin-profile-tab-dot ml-auto hidden h-2 w-2 rounded-full lg:block" />}
              </button>
            ))}
          </div>
          <div className="superadmin-profile-tip-card mt-4 hidden rounded-2xl border p-4 lg:block">
            <span className="superadmin-profile-tip-icon flex h-9 w-9 items-center justify-center rounded-xl shadow-sm">
              <Sparkles size={17} />
            </span>
            <p className="superadmin-heading mt-3 text-xs font-extrabold">Keep your account secure</p>
            <p className="superadmin-text-muted mt-1 text-[11px] leading-5">Use a unique password and keep your contact details up to date.</p>
          </div>
        </nav>

        <section
          role="tabpanel"
          id={`super-profile-panel-${activeTab}`}
          aria-labelledby={`super-profile-tab-${activeTab}`}
          className="superadmin-profile-surface min-w-0 rounded-3xl border p-5 sm:p-7"
        >
          {activeTab === "personal" && (
            <div className="space-y-6">
              <div className="superadmin-divider flex items-center gap-3.5 border-b pb-5">
                <span className="superadmin-metric-forest flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
                  <UserRound size={21} />
                </span>
                <div>
                  <h2 className="superadmin-heading text-xl font-extrabold tracking-tight">Personal information</h2>
                  <p className="superadmin-text-muted mt-0.5 text-sm">Update the details associated with your {roleLabel} account.</p>
                </div>
              </div>
              <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(250px,0.65fr)]">
                <form onSubmit={saveProfile} className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={labelClass}>Full name *
                      <input className={inputClass} value={profile.name} onChange={(event) => updateField("name", event.target.value)} autoComplete="name" required maxLength={150} />
                    </label>
                    <label className={labelClass}>Email address *
                      <input className={inputClass} type="email" value={profile.email} onChange={(event) => updateField("email", event.target.value)} autoComplete="email" required maxLength={255} />
                    </label>
                    <label className={labelClass}>Mobile number
                      <input className={inputClass} type="tel" value={profile.phone || ""} onChange={(event) => updateField("phone", event.target.value)} autoComplete="tel" maxLength={20} />
                    </label>
                    <label className={labelClass}>Username
                      <input className={`${inputClass} superadmin-profile-input-readonly cursor-not-allowed`} value={profile.username} readOnly autoComplete="username" />
                    </label>
                    <label className={`${labelClass} sm:col-span-2`}>Address
                      <textarea className={`${inputClass} min-h-28 resize-y`} value={profile.address || ""} onChange={(event) => updateField("address", event.target.value)} placeholder="Add your address" maxLength={5000} />
                    </label>
                  </div>
                  <div className="superadmin-divider flex justify-end border-t pt-5">
                    <button type="submit" disabled={savingProfile} className="superadmin-profile-primary-btn inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60">
                      {savingProfile ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}
                      {savingProfile ? "Saving..." : "Save changes"}
                    </button>
                  </div>
                </form>

                <aside className="superadmin-profile-aside h-fit rounded-2xl border p-5 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="superadmin-profile-aside-icon flex h-9 w-9 items-center justify-center rounded-xl shadow-sm">
                      <ShieldCheck size={17} />
                    </span>
                    <div>
                      <p className="superadmin-profile-aside-kicker text-[9px] font-extrabold uppercase tracking-[0.14em]">Profile summary</p>
                      <h3 className="superadmin-heading text-sm font-extrabold">Account overview</h3>
                    </div>
                  </div>
                  <dl className="mt-4 space-y-2.5 text-xs">
                    <div className="flex justify-between gap-3 rounded-xl bg-[var(--color-background)] px-3.5 py-2.5"><dt className="superadmin-text-muted">Role</dt><dd className="superadmin-heading font-bold">{roleLabel}</dd></div>
                    <div className="flex justify-between gap-3 rounded-xl bg-[var(--color-background)] px-3.5 py-2.5"><dt className="superadmin-text-muted">Account status</dt><dd className="superadmin-profile-aside-status font-bold capitalize">{profile.status || "Active"}</dd></div>
                    <div className="flex justify-between gap-3 rounded-xl bg-[var(--color-background)] px-3.5 py-2.5"><dt className="superadmin-text-muted">Member since</dt><dd className="superadmin-heading text-right font-semibold">{formatDate(profile.created_at)}</dd></div>
                    <div className="flex justify-between gap-3 rounded-xl bg-[var(--color-background)] px-3.5 py-2.5"><dt className="superadmin-text-muted">Last updated</dt><dd className="superadmin-heading text-right font-semibold">{formatDate(profile.updated_at)}</dd></div>
                  </dl>
                </aside>
              </div>
            </div>
          )}

          {activeTab === "security" && (
            <div className="space-y-6">
              <div className="superadmin-divider flex items-center gap-3.5 border-b pb-5">
                <span className="superadmin-metric-blue flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
                  <KeyRound size={21} />
                </span>
                <div>
                  <h2 className="superadmin-heading text-xl font-extrabold tracking-tight">Account security</h2>
                  <p className="superadmin-text-muted mt-0.5 text-sm">Change your password to help protect your administrator access.</p>
                </div>
              </div>
              <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(250px,0.8fr)]">
                <form onSubmit={changePassword} className="superadmin-profile-security-form space-y-5 rounded-2xl border p-4 sm:p-5">
                  <div className="superadmin-profile-security-note rounded-xl border p-4 text-sm font-medium leading-6">
                    Choose a strong password that you do not use for other accounts. Your password is never shown here.
                  </div>
                  <div className="space-y-4">
                    {[
                      ["current", "Current password", "current-password"],
                      ["next", "New password", "new-password"],
                      ["confirm", "Confirm new password", "new-password"]
                    ].map(([key, label, autoComplete]) => (
                      <label key={key} className={labelClass}>
                        {label}
                        <div className="relative mt-2">
                          <input
                            className={`${inputBaseClass} pr-12`}
                            type={showPasswords ? "text" : "password"}
                            value={passwords[key]}
                            onChange={(event) => setPasswords((current) => ({ ...current, [key]: event.target.value }))}
                            autoComplete={autoComplete}
                            required
                          />
                          {key !== "confirm" && (
                            <button type="button" aria-label={showPasswords ? "Hide passwords" : "Show passwords"} onClick={() => setShowPasswords((visible) => !visible)} className="superadmin-profile-eye-btn absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 transition">
                              {showPasswords ? <EyeOff size={17} /> : <Eye size={17} />}
                            </button>
                          )}
                        </div>
                      </label>
                    ))}
                  </div>
                  <div className="superadmin-divider flex justify-end border-t pt-4">
                    <button type="submit" disabled={savingPassword} className="superadmin-profile-primary-btn inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60">
                      {savingPassword ? <LoaderCircle size={16} className="animate-spin" /> : <KeyRound size={16} />}
                      {savingPassword ? "Updating..." : "Update password"}
                    </button>
                  </div>
                </form>

                <aside className="superadmin-profile-aside h-fit rounded-2xl border p-5 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="superadmin-profile-aside-icon flex h-9 w-9 items-center justify-center rounded-xl shadow-sm">
                      <ShieldCheck size={17} />
                    </span>
                    <div>
                      <p className="superadmin-profile-aside-kicker text-[9px] font-extrabold uppercase tracking-[0.14em]">Security checklist</p>
                      <h3 className="superadmin-heading text-sm font-extrabold">Before you save</h3>
                    </div>
                  </div>
                  <ul className="superadmin-text-muted mt-4 space-y-3 text-xs leading-5">
                    <li className="flex items-start gap-2.5">
                      <Check size={15} className="superadmin-profile-check-icon mt-0.5 shrink-0" />
                      Use at least 8 characters for your new password.
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check size={15} className="superadmin-profile-check-icon mt-0.5 shrink-0" />
                      Enter your current password to confirm the change.
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check size={15} className="superadmin-profile-check-icon mt-0.5 shrink-0" />
                      Make sure both new password fields match.
                    </li>
                  </ul>
                </aside>
              </div>
              <Link
                to={codeSettingsTo}
                className="superadmin-profile-code-banner group flex flex-col gap-4 rounded-2xl border p-5 transition hover:-translate-y-0.5 hover:shadow-xl sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="flex items-start gap-3.5">
                  <span className="superadmin-profile-code-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm">
                    <Hash size={20} />
                  </span>
                  <span>
                    <span className="superadmin-heading block text-sm font-extrabold">Code Generation</span>
                    <span className="superadmin-profile-code-text mt-1 block max-w-2xl text-xs leading-5">
                      Manage hospital prefixes, record type codes, separators, and sequence length for new records.
                    </span>
                  </span>
                </span>
                <span className="superadmin-dashboard-accent-button inline-flex items-center justify-center self-start whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-extrabold transition group-hover:brightness-110 sm:self-auto">
                  Open code settings
                </span>
              </Link>
            </div>
          )}

          {activeTab === "notifications" && (
            <div className="space-y-6">
              <div className="superadmin-divider flex items-center gap-3.5 border-b pb-5">
                <span className="superadmin-metric-slate flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
                  <Bell size={21} />
                </span>
                <div>
                  <h2 className="superadmin-heading text-xl font-extrabold tracking-tight">Notification preferences</h2>
                  <p className="superadmin-text-muted mt-0.5 text-sm">Choose which account updates you would like to receive.</p>
                </div>
              </div>
              <div className="space-y-3.5">
                {[
                  [
                    "email",
                    "Email notifications",
                    isSuperAdmin
                      ? "Receive important account and hospital platform updates by email."
                      : "Receive subscription reminders, approvals, and account security emails.",
                    "superadmin-metric-indigo",
                  ],
                  [
                    "orders",
                    isSuperAdmin ? "Hospital & platform alerts" : "Operational alerts",
                    isSuperAdmin
                      ? "Receive updates about new hospital registrations, billing, and enquiries."
                      : "Get notified about hospital branch status updates and billing changes.",
                    "superadmin-metric-burgundy",
                  ],
                ].map(([key, label, description, iconTone]) => (
                  <div key={key} className="superadmin-profile-pref-card flex items-center justify-between gap-5 rounded-2xl border p-4 transition-all duration-200 sm:p-5">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span className={`${iconTone} flex h-11 w-11 shrink-0 items-center justify-center rounded-xl`}>
                        <Bell size={18} />
                      </span>
                      <div>
                        <h3 className="superadmin-heading text-sm font-extrabold">{label}</h3>
                        <p className="superadmin-text-muted mt-1 text-xs leading-5">{description}</p>
                        <span className={`mt-2.5 inline-flex rounded-full px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${profile.notification_preferences[key] ? "superadmin-profile-pref-on" : "superadmin-profile-pref-off"}`}>
                          {profile.notification_preferences[key] ? "Enabled" : "Disabled"}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(profile.notification_preferences[key])}
                      aria-label={label}
                      disabled={Boolean(savingPreference)}
                      onClick={() => void togglePreference(key)}
                      className={`superadmin-profile-switch relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-60 ${profile.notification_preferences[key] ? "superadmin-profile-switch-on" : "superadmin-profile-switch-off"}`}
                    >
                      {savingPreference === key && <LoaderCircle size={13} className="absolute left-1 top-1 animate-spin text-white" />}
                      <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all ${profile.notification_preferences[key] ? "left-6" : "left-1"}`} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}