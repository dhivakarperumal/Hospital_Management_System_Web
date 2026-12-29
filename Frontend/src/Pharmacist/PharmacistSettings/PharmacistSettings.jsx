import { ArrowRight, Hash, Printer } from "lucide-react";
import { Link } from "react-router-dom";

const SETTINGS_CARDS = [
  {
    to: "/pharmacist/settings/codes",
    title: "Code Settings",
    badge: "Auto Numbering",
    description: "Prefix, separator & code sequence rules.",
    actionLabel: "Manage Codes",
    icon: Hash,
    tone: "blue",
  },
  {
    to: "/pharmacist/settings/receipts",
    title: "Receipt Settings",
    badge: "Billing & Print",
    description: "Logo, GSTIN, DL No. & print layout.",
    actionLabel: "Manage Receipts",
    icon: Printer,
    tone: "teal",
  },
];

const toneStyles = {
  blue: {
    cardBg: "linear-gradient(135deg, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.92) 55%, rgba(212,231,255,0.58) 100%)",
    shadow: "0 16px 36px -20px rgba(8, 43, 89, 0.28), 0 4px 14px -6px rgba(8, 43, 89, 0.08), inset 0 1px 0 rgba(255,255,255,0.98)",
    ring: "ring-[#082B59]/15",
    iconWrap: "bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59]",
    badge: "bg-[#e6f0ff] text-[#082B59]",
    button: "bg-[#082B59] text-white group-hover:bg-[#087EBD]",
    waveOuter: "rgba(166, 203, 255, 0.38)",
    waveInner: "rgba(202, 224, 255, 0.55)",
  },
  teal: {
    cardBg: "linear-gradient(135deg, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.92) 55%, rgba(204,244,237,0.55) 100%)",
    shadow: "0 16px 36px -20px rgba(0, 135, 127, 0.28), 0 4px 14px -6px rgba(8, 43, 89, 0.08), inset 0 1px 0 rgba(255,255,255,0.98)",
    ring: "ring-[#00A99D]/20",
    iconWrap: "bg-gradient-to-br from-[#e2faf5] to-[#b8ece3] text-[#00877F]",
    badge: "bg-[#e2faf5] text-[#00877F]",
    button: "bg-[#00877F] text-white group-hover:bg-[#00A99D]",
    waveOuter: "rgba(153, 230, 219, 0.38)",
    waveInner: "rgba(193, 240, 232, 0.55)",
  },
};

export default function PharmacistSettings() {
  return (
    <div className="space-y-6 animate-in fade-in">
      <header className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#082B59] via-[#085A8C] to-[#00877F] px-6 py-6 text-white shadow-[0_18px_40px_-20px_rgba(8,43,89,0.5)] sm:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7BE9DD]">
            Pharmacy Configuration
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Settings</h1>
          <p className="mt-2 max-w-2xl text-sm text-white/80">
            Select a configuration section below to manage pharmacy codes and printable receipts.
          </p>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {SETTINGS_CARDS.map(({ to, title, badge, description, actionLabel, icon: Icon, tone }) => {
          const style = toneStyles[tone];
          return (
            <Link
              key={to}
              to={to}
              className={`group relative overflow-hidden rounded-[22px] border border-white/90 p-5 ring-1 ${style.ring} backdrop-blur-md transition duration-200 hover:-translate-y-1 cursor-pointer`}
              style={{ background: style.cardBg, boxShadow: style.shadow }}
            >
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 right-0 h-full w-full"
                preserveAspectRatio="none"
                viewBox="0 0 360 180"
              >
                <path
                  d="M220 180 C235 120, 285 78, 360 72 L360 180 Z"
                  fill={style.waveOuter}
                  stroke="rgba(255,255,255,0.65)"
                  strokeWidth="1.2"
                />
                <path
                  d="M255 180 C270 130, 310 98, 360 94 L360 180 Z"
                  fill={style.waveInner}
                  stroke="rgba(255,255,255,0.55)"
                  strokeWidth="1"
                />
              </svg>

              <div className="relative flex h-full flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/90 shadow-sm ${style.iconWrap}`}
                    >
                      <Icon className="h-6 w-6" strokeWidth={2} />
                    </span>
                    <span className={`rounded-full px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.1em] ${style.badge}`}>
                      {badge}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <h2 className="text-base font-extrabold tracking-tight text-[#082B59]">{title}</h2>
                    <p className="mt-1 truncate text-xs text-slate-600" title={description}>{description}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-200/60 pt-3.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold shadow-sm transition ${style.button}`}
                  >
                    {actionLabel}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
