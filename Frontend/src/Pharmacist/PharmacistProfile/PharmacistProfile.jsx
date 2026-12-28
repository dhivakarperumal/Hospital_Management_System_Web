import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Building2,
  CalendarDays,
  Camera,
  Check,
  Clock3,
  Eye,
  EyeOff,
  Hash,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Settings,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import FormModal from "../FormModal";
import { formatRecordDate } from "../Medicine/CatalogueUI";
import { getPharmacistIdentity } from "../Utils/identity";

const glassCardStyle = {
  boxShadow:
    "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
};

function DetailTile({ icon: Icon, label, value, tone = "teal", mono = false, full = false }) {
  const iconTone =
    tone === "blue"
      ? "bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59]"
      : tone === "cyan"
        ? "bg-gradient-to-br from-[#e3f5fc] to-[#bce4f5] text-[#087EBD]"
        : "bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#00877F]";

  return (
    <div
      className={`flex items-start gap-3.5 rounded-2xl border border-[#082B59]/8 bg-gradient-to-br from-white via-white to-[#f3f9fc]/70 p-4 transition hover:border-[#00877F]/25 ${
        full ? "sm:col-span-2" : ""
      }`}
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/90 shadow-xs ${iconTone}`}>
        <Icon className="h-4.5 w-4.5" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-slate-400">{label}</p>
        <p className={`mt-1 break-words text-sm font-semibold text-[#082B59] ${mono ? "font-mono text-xs" : ""}`}>
          {value || <span className="font-normal text-slate-400">Not provided</span>}
        </p>
      </div>
    </div>
  );
}

function ModalInput({ label, value, onChange, type = "text", required = false, placeholder, autoComplete }) {
  return (
    <label className="block text-xs font-semibold text-[#082B59]">
      {label}
      {required && <span className="ml-1 text-[#00877F]">*</span>}
      <input
        autoComplete={autoComplete}
        className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-[#00877F]/50 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        type={type}
        value={value}
      />
    </label>
  );
}

function PasswordInput({ label, value, onChange, visible, onToggle, required = false, placeholder, autoComplete }) {
  return (
    <label className="block text-xs font-semibold text-[#082B59]">
      {label}
      {required && <span className="ml-1 text-[#00877F]">*</span>}
      <span className="relative mt-1.5 block">
        <input
          autoComplete={autoComplete}
          className="h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 pl-3.5 pr-10 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-[#00877F]/50 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          type={visible ? "text" : "password"}
          value={value}
        />
        <button
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-[#eef4fb] hover:text-[#082B59]"
          onClick={onToggle}
          type="button"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </span>
    </label>
  );
}

export default function PharmacistProfile() {
  const { updateUser } = useAuth();
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ name: "", email: "", phone: "", address: "" });
  const [editError, setEditError] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [showPasswords, setShowPasswords] = useState({ current: false, next: false, confirm: false });
  const [passwordError, setPasswordError] = useState("");
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const { name, email, roleLabel, initials, avatarUrl } = getPharmacistIdentity(profile);
  const isActive = String(profile?.status || "active").toLowerCase() === "active";

  useEffect(() => {
    let cancelled = false;

    api.get("/users/me")
      .then(({ data }) => {
        if (!cancelled) setProfile(data.user || data);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.response?.data?.message || "Could not load your profile.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const syncProfile = (nextUser) => {
    if (!nextUser) return;
    setProfile(nextUser);
    updateUser?.(nextUser);
  };

  const openEditModal = () => {
    setEditForm({
      name: profile?.name || profile?.username || name,
      email: profile?.email || email || "",
      phone: profile?.phone || "",
      address: profile?.address || "",
    });
    setEditError("");
    setIsEditOpen(true);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setIsSavingEdit(true);
    setEditError("");
    setNotice("");
    try {
      const { data } = await api.put("/users/me", {
        name: editForm.name.trim(),
        username: editForm.name.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone.trim(),
        address: editForm.address.trim(),
      });
      syncProfile(data.user);
      setIsEditOpen(false);
      setNotice(data.message || "Profile updated successfully.");
    } catch (requestError) {
      setEditError(requestError.response?.data?.message || "Could not update your profile.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handlePhotoUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setIsUploadingPhoto(true);
    setError("");
    setNotice("");
    try {
      const formData = new FormData();
      formData.append("image", file);
      const { data } = await api.post("/uploads/profile-image", formData);
      syncProfile(data.user);
      setNotice("Profile photo updated.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not upload profile photo.");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handlePhotoRemove = async () => {
    setIsUploadingPhoto(true);
    setError("");
    setNotice("");
    try {
      const { data } = await api.delete("/users/me/photo");
      syncProfile(data.user);
      setNotice(data.message || "Profile photo removed.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not remove profile photo.");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const openPasswordModal = () => {
    setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    setShowPasswords({ current: false, next: false, confirm: false });
    setPasswordError("");
    setIsPasswordOpen(true);
  };

  const savePassword = async (event) => {
    event.preventDefault();
    if (passwordForm.newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }
    setIsSavingPassword(true);
    setPasswordError("");
    setNotice("");
    try {
      const { data } = await api.put("/users/me/password", {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setIsPasswordOpen(false);
      setNotice(data.message || "Password updated successfully.");
    } catch (requestError) {
      setPasswordError(requestError.response?.data?.message || "Could not update password.");
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className="animate-in fade-in space-y-5">
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700" role="alert">
          <span>{error}</span>
          <button aria-label="Dismiss error" className="cursor-pointer" onClick={() => setError("")} type="button">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#00877F]/25 bg-[#e5f6f3] px-4 py-3 text-xs font-medium text-[#006660]" role="status">
          <span className="inline-flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-[#00877F]" strokeWidth={2.5} />
            {notice}
          </span>
          <button aria-label="Dismiss notice" className="cursor-pointer" onClick={() => setNotice("")} type="button">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {isLoading ? (
        <section
          className="rounded-[20px] border border-white/90 bg-white/95 px-5 py-16 text-center text-sm text-slate-500 ring-1 ring-[#00877F]/15 backdrop-blur-md"
          style={glassCardStyle}
        >
          Loading profile…
        </section>
      ) : profile && (
        <>
          {/* Hero Profile Banner */}
          <section
            className="relative overflow-hidden rounded-[24px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 backdrop-blur-md"
            style={glassCardStyle}
          >
            <div
              className="relative overflow-hidden px-5 pb-6 pt-6 text-white sm:px-7 sm:pb-7 sm:pt-7"
              style={{ background: "linear-gradient(125deg, #082B59 0%, #0A5273 54%, #00877F 100%)" }}
            >
              <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-48 w-72 rounded-full bg-white/10 blur-2xl" />
              <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 right-24 h-40 w-64 rounded-full bg-[#5FE3D4]/20 blur-2xl" />

              <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="relative shrink-0">
                    <span className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border-2 border-white/40 bg-white/15 text-2xl font-extrabold text-white shadow-lg backdrop-blur-md sm:h-24 sm:w-24">
                      {avatarUrl ? (
                        <img alt={name} className="h-full w-full object-cover" src={avatarUrl} />
                      ) : (
                        initials
                      )}
                    </span>
                    <input
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="sr-only"
                      onChange={handlePhotoUpload}
                      ref={fileInputRef}
                      type="file"
                    />
                    <button
                      aria-label="Upload profile photo"
                      className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#00A99D] text-white shadow-md transition hover:bg-[#00877F] disabled:cursor-not-allowed disabled:opacity-60"
                      disabled={isUploadingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      title="Upload profile photo"
                      type="button"
                    >
                      <Camera className="h-3.5 w-3.5" strokeWidth={2.2} />
                    </button>
                  </div>

                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]">
                      Pharmacy Account
                    </p>
                    <h2 className="mt-1 truncate text-2xl font-extrabold tracking-tight text-white">
                      {name}
                    </h2>
                    <p className="mt-0.5 truncate text-sm text-white/80">
                      {email || "No email address provided"}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#8FF3E7]" />
                        {roleLabel}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                        <span className={`h-2 w-2 rounded-full ${isActive ? "bg-[#5FE3D4]" : "bg-slate-300"}`} />
                        {isActive ? "Active Account" : "Inactive Account"}
                      </span>
                      {avatarUrl && (
                        <button
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/90 transition hover:bg-white/20 disabled:opacity-50"
                          disabled={isUploadingPhoto}
                          onClick={handlePhotoRemove}
                          type="button"
                        >
                          <Trash2 className="h-3 w-3" />
                          Remove photo
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/25"
                    onClick={openPasswordModal}
                    type="button"
                  >
                    <KeyRound className="h-4 w-4" strokeWidth={2} />
                    Change Password
                  </button>
                  <button
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-5 text-xs font-bold text-[#082B59] shadow-md transition hover:bg-[#e5f6f3] hover:text-[#007a73]"
                    onClick={openEditModal}
                    type="button"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={2.2} />
                    Edit Profile
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Main 2-Column Details Layout */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Left: Personal Info + Audit Info */}
            <div className="space-y-5 lg:col-span-2">
              <section
                className="rounded-[20px] border border-white/90 bg-white/95 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
                style={glassCardStyle}
              >
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#00877F]">
                      <UserRound className="h-5 w-5" strokeWidth={2} />
                    </span>
                    <div>
                      <h3 className="text-[15px] font-bold text-[#082B59]">Personal & Contact Details</h3>
                      <p className="text-xs text-slate-500">Your verified pharmacist profile information.</p>
                    </div>
                  </div>
                  <button
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#00877F] bg-white px-3.5 text-[11px] font-semibold text-[#00877F] transition hover:bg-[#00877F] hover:text-white"
                    onClick={openEditModal}
                    type="button"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <DetailTile icon={UserRound} label="Full Name" tone="teal" value={name} />
                  <DetailTile icon={Mail} label="Email Address" tone="blue" value={email} />
                  <DetailTile icon={Phone} label="Phone Number" tone="cyan" value={profile.phone} />
                  <DetailTile icon={ShieldCheck} label="Assigned Role" tone="blue" value={roleLabel} />
                  <DetailTile icon={Building2} label="Hospital ID" mono tone="teal" value={profile.hospital_id} />
                  <DetailTile icon={Activity} label="Account Status" tone="cyan" value={isActive ? "Active" : "Inactive"} />
                  <DetailTile full icon={MapPin} label="Address" tone="teal" value={profile.address} />
                </div>
              </section>

              <section
                className="rounded-[20px] border border-white/90 bg-white/95 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
                style={glassCardStyle}
              >
                <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59]">
                    <Clock3 className="h-5 w-5" strokeWidth={2} />
                  </span>
                  <div>
                    <h3 className="text-[15px] font-bold text-[#082B59]">Account & Audit Information</h3>
                    <p className="text-xs text-slate-500">System identifiers and record timestamps for your account.</p>
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-3">
                  <DetailTile icon={Hash} label="Record ID" mono tone="cyan" value={profile.id ? String(profile.id) : ""} />
                  <DetailTile icon={CalendarDays} label="Member Since" tone="teal" value={formatRecordDate(profile.created_at)} />
                  <DetailTile icon={Clock3} label="Last Updated" tone="blue" value={formatRecordDate(profile.updated_at)} />
                </div>
              </section>
            </div>

            {/* Right: Security Card */}
            <div className="space-y-5">
              <section
                className="rounded-[20px] border border-white/90 bg-white/95 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
                style={glassCardStyle}
              >
                <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59]">
                    <Lock className="h-5 w-5" strokeWidth={2} />
                  </span>
                  <div>
                    <h3 className="text-[15px] font-bold text-[#082B59]">Security & Access</h3>
                    <p className="text-xs text-slate-500">Keep your pharmacist login protected.</p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#00877F]/15 bg-[#e9f7f4]/70 p-4 text-xs text-[#082B59]">
                  <p className="font-bold">Authenticated Session</p>
                  <p className="mt-1 leading-5 text-slate-600">
                    Signed in with <span className="font-semibold text-[#00877F]">{roleLabel}</span> permissions for medicines, prescriptions, inventory, expiry tracking, and billing.
                  </p>
                </div>

                <div className="mt-4 space-y-2.5">
                  <button
                    className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-4 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.55)] transition hover:from-[#00736C] hover:to-[#009389]"
                    onClick={openPasswordModal}
                    type="button"
                  >
                    <KeyRound className="h-4 w-4" />
                    Update Password
                  </button>
                  <Link
                    className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#082B59]/25 bg-white px-4 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
                    to="/pharmacist/settings"
                  >
                    <Settings className="h-4 w-4 text-[#087EBD]" />
                    Workspace Settings
                  </Link>
                </div>
              </section>
            </div>
          </div>
        </>
      )}

      {/* Edit Profile Modal */}
      {isEditOpen && (
        <FormModal
          className="max-w-xl"
          footer={(
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-slate-200/90 bg-white px-5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                disabled={isSavingEdit}
                onClick={() => setIsEditOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="h-10 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSavingEdit}
                form="edit-profile-form"
                type="submit"
              >
                {isSavingEdit ? "Saving…" : "Save Changes"}
              </button>
            </div>
          )}
          icon={Pencil}
          kicker="Profile Update"
          onClose={() => {
            if (!isSavingEdit) setIsEditOpen(false);
          }}
          subtitle="Changes update your sidebar and header account display immediately."
          title="Edit Profile"
        >
          <form className="space-y-4 p-5 sm:p-6" id="edit-profile-form" onSubmit={saveProfile}>
            {editError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
                {editError}
              </p>
            )}
            <ModalInput
              label="Full Name"
              onChange={(event) => setEditForm((current) => ({ ...current, name: event.target.value }))}
              placeholder="Enter your full name"
              required
              value={editForm.name}
            />
            <ModalInput
              label="Email Address"
              onChange={(event) => setEditForm((current) => ({ ...current, email: event.target.value }))}
              placeholder="Enter your email address"
              required
              type="email"
              value={editForm.email}
            />
            <ModalInput
              label="Phone Number"
              onChange={(event) => setEditForm((current) => ({ ...current, phone: event.target.value }))}
              placeholder="Enter phone number"
              type="tel"
              value={editForm.phone}
            />
            <label className="block text-xs font-semibold text-[#082B59]">
              Address
              <textarea
                className="mt-1.5 min-h-24 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-[#00877F]/50 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                onChange={(event) => setEditForm((current) => ({ ...current, address: event.target.value }))}
                placeholder="Enter your address"
                value={editForm.address}
              />
            </label>
          </form>
        </FormModal>
      )}

      {/* Change Password Modal */}
      {isPasswordOpen && (
        <FormModal
          className="max-w-md"
          footer={(
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-slate-200/90 bg-white px-5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                disabled={isSavingPassword}
                onClick={() => setIsPasswordOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="h-10 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSavingPassword}
                form="change-password-form"
                type="submit"
              >
                {isSavingPassword ? "Updating…" : "Update Password"}
              </button>
            </div>
          )}
          icon={KeyRound}
          kicker="Account Security"
          onClose={() => {
            if (!isSavingPassword) setIsPasswordOpen(false);
          }}
          subtitle="Use at least 8 characters for your new password."
          title="Change Password"
        >
          <form className="space-y-4 p-5 sm:p-6" id="change-password-form" onSubmit={savePassword}>
            {passwordError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
                {passwordError}
              </p>
            )}
            <PasswordInput
              autoComplete="current-password"
              label="Current Password"
              onChange={(event) => setPasswordForm((current) => ({ ...current, currentPassword: event.target.value }))}
              onToggle={() => setShowPasswords((current) => ({ ...current, current: !current.current }))}
              placeholder="Enter current password"
              required
              value={passwordForm.currentPassword}
              visible={showPasswords.current}
            />
            <PasswordInput
              autoComplete="new-password"
              label="New Password"
              onChange={(event) => setPasswordForm((current) => ({ ...current, newPassword: event.target.value }))}
              onToggle={() => setShowPasswords((current) => ({ ...current, next: !current.next }))}
              placeholder="Minimum 8 characters"
              required
              value={passwordForm.newPassword}
              visible={showPasswords.next}
            />
            <PasswordInput
              autoComplete="new-password"
              label="Confirm New Password"
              onChange={(event) => setPasswordForm((current) => ({ ...current, confirmPassword: event.target.value }))}
              onToggle={() => setShowPasswords((current) => ({ ...current, confirm: !current.confirm }))}
              placeholder="Re-enter new password"
              required
              value={passwordForm.confirmPassword}
              visible={showPasswords.confirm}
            />
          </form>
        </FormModal>
      )}
    </div>
  );
}
