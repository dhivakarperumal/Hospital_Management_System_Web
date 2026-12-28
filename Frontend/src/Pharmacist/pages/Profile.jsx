import { useEffect, useState } from "react";
import { Mail, MapPin, Phone, ShieldCheck, UserRound } from "lucide-react";
import api from "../../api";
import { PageHeading } from "../components/SectionPage";
import { getPharmacistIdentity } from "../utils/identity";

function ProfileDetail({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-teal-700 shadow-sm"><Icon className="h-4 w-4" /></span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <p className="mt-1 break-words text-sm font-medium text-slate-800">{value || "Not provided"}</p>
      </div>
    </div>
  );
}

export default function Profile() {
  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const { name, email, initials, avatarUrl } = getPharmacistIdentity(profile);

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

  return (
    <div className="animate-in fade-in">
      <PageHeading title="Profile" description="View your pharmacy account details." />
      {error && <p className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">{error}</p>}
      {isLoading ? (
        <p className="rounded-2xl border border-slate-200 bg-white px-5 py-14 text-center text-sm text-slate-500">Loading profile…</p>
      ) : profile && (
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
          <div className="flex items-center gap-4 border-b border-slate-100 bg-gradient-to-r from-teal-50 to-white p-5 sm:p-7">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-teal-100 text-lg font-bold text-teal-800">
              {avatarUrl ? <img alt="" className="h-full w-full object-cover" src={avatarUrl} /> : initials}
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-lg font-bold text-slate-900">{name}</h3>
              <p className="mt-1 truncate text-sm text-slate-500">{email || "No email address"}</p>
            </div>
          </div>
          <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-7">
            <ProfileDetail icon={UserRound} label="Name" value={name} />
            <ProfileDetail icon={Mail} label="Email" value={email} />
            <ProfileDetail icon={Phone} label="Phone" value={profile.phone} />
            <ProfileDetail icon={ShieldCheck} label="Role" value={profile.role} />
            <div className="sm:col-span-2">
              <ProfileDetail icon={MapPin} label="Address" value={profile.address} />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
