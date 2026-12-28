import { Mail, Phone, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { getLabTechnicianIdentity } from "../Utils/identity";

const glassCardStyle = {
  boxShadow:
    "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
};

export default function LabTechnicianProfile() {
  const { user } = useAuth();
  const { name, email, roleLabel, initials, avatarUrl } = getLabTechnicianIdentity(user);

  const details = [
    { label: "Full Name", value: name, icon: UserRound },
    { label: "Email Address", value: email || "Not provided", icon: Mail },
    { label: "Phone Number", value: user?.phone || "Not provided", icon: Phone },
    { label: "Assigned Role", value: roleLabel, icon: ShieldCheck },
  ];

  return (
    <div className="animate-in fade-in space-y-5">
      <section
        className="overflow-hidden rounded-[24px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 backdrop-blur-md"
        style={glassCardStyle}
      >
        <div
          className="relative overflow-hidden px-5 py-6 text-white sm:px-7"
          style={{ background: "linear-gradient(125deg, #082B59 0%, #0A5273 54%, #00877F 100%)" }}
        >
          <div className="relative flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-white/40 bg-white/15 text-xl font-extrabold text-white backdrop-blur-md">
              {avatarUrl ? <img alt={name} className="h-full w-full object-cover" src={avatarUrl} /> : initials}
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]">Lab Technician Account</p>
              <h2 className="mt-0.5 truncate text-xl font-extrabold">{name}</h2>
              <p className="truncate text-xs text-white/80">{email || roleLabel}</p>
            </div>
          </div>
        </div>
        <div className="grid gap-3.5 p-5 sm:grid-cols-2 sm:p-6">
          {details.map(({ label, value, icon: Icon }) => (
            <div
              className="flex items-start gap-3 rounded-2xl border border-[#082B59]/8 bg-gradient-to-br from-white via-white to-[#f3f9fc]/70 p-4"
              key={label}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#00877F]">
                <Icon className="h-4.5 w-4.5" strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                <p className="mt-1 break-words text-sm font-semibold text-[#082B59]">{value}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
