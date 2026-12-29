import { useState } from "react";
import { ArrowRight, Bell, Building2, Clock3, Hash, Printer, Save, Settings, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import PharmacistCodeSettings from "./PharmacistCodeSettings";
import PharmacistReceiptSettings from "./PharmacistReceiptSettings";

const initialSettings = {
  pharmacyName: "Q Techx Hospital Pharmacy",
  email: "pharmacy@qtechxhospital.com",
  phone: "+91 44 4567 8900",
  address: "18, Health Avenue, Chennai, Tamil Nadu",
  lowStock: "20",
  expiryWindow: "90",
  emailAlerts: true,
  expiryAlerts: true,
};

export default function PharmacistSettings() {
  const [activeTab, setActiveTab] = useState("codes");
  const [settings, setSettings] = useState(initialSettings);
  const [saved, setSaved] = useState(false);

  const updateField = (event) => {
    const { name, value, type, checked } = event.target;
    setSettings((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    setSaved(false);
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      <header className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#082B59] via-[#085A8C] to-[#00877F] px-6 py-6 text-white shadow-[0_18px_40px_-20px_rgba(8,43,89,0.5)] sm:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7BE9DD]">
              Pharmacy Configuration
            </p>
            <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Settings</h1>
            <p className="mt-2 max-w-2xl text-sm text-white/80">
              Manage code generation sequences, pharmacy receipt print settings, and stock alert preferences.
            </p>
          </div>
          <Link
            to={activeTab === "receipts" ? "/pharmacist/settings/receipts" : "/pharmacist/settings/codes"}
            className="inline-flex cursor-pointer items-center gap-2 self-start rounded-full border border-white/25 bg-white/12 px-4 py-2 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/22 sm:self-auto"
          >
            {activeTab === "receipts" ? <Printer className="h-3.5 w-3.5" /> : <Hash className="h-3.5 w-3.5" />}
            {activeTab === "receipts" ? "Open Full Receipt Settings" : "Open Full Code Settings"}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <div className="inline-flex flex-wrap gap-2 rounded-2xl border border-white/90 bg-white/85 p-1.5 shadow-[0_10px_26px_-18px_rgba(8,43,89,0.28)] ring-1 ring-[#082B59]/10 backdrop-blur-md">
        {[
          { id: "codes", label: "Code Settings", icon: Hash },
          { id: "receipts", label: "Receipt Settings", icon: Printer },
          { id: "general", label: "Pharmacy & Alerts", icon: Settings },
        ].map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                active
                  ? "bg-gradient-to-r from-[#082B59] to-[#00877F] text-white shadow-sm"
                  : "text-[#082B59] hover:bg-[#eef7f6]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </div>

      {activeTab === "codes" ? (
        <PharmacistCodeSettings embedded />
      ) : activeTab === "receipts" ? (
        <PharmacistReceiptSettings embedded />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
          <section className="rounded-[24px] border border-white/90 bg-white/90 p-5 shadow-[0_16px_38px_-22px_rgba(8,43,89,0.24)] ring-1 ring-[#082B59]/10 backdrop-blur-md sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e2faf5] to-[#b8ece3] text-[#00877F]">
                <Building2 className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-[#082B59]">Pharmacy details</h3>
                <p className="mt-0.5 text-xs text-slate-500">Contact information used for pharmacy operations</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[["pharmacyName", "Pharmacy name"], ["email", "Contact email"], ["phone", "Phone number"], ["address", "Address"]].map(([name, label]) => (
                <label key={name} className={`text-xs font-semibold text-[#082B59] ${name === "address" ? "sm:col-span-2" : ""}`}>
                  {label}
                  <input
                    name={name}
                    value={settings[name]}
                    onChange={updateField}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-xs font-normal text-slate-700 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="rounded-[24px] border border-white/90 bg-white/90 p-5 shadow-[0_16px_38px_-22px_rgba(8,43,89,0.24)] ring-1 ring-[#082B59]/10 backdrop-blur-md sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59]">
                <Clock3 className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-[#082B59]">Stock preferences</h3>
                <p className="mt-0.5 text-xs text-slate-500">Set thresholds for inventory alerts</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold text-[#082B59]">
                Low stock threshold
                <input
                  type="number"
                  min="0"
                  name="lowStock"
                  value={settings.lowStock}
                  onChange={updateField}
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-xs font-normal text-slate-700 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                />
              </label>
              <label className="text-xs font-semibold text-[#082B59]">
                Expiry alert window (days)
                <input
                  type="number"
                  min="1"
                  name="expiryWindow"
                  value={settings.expiryWindow}
                  onChange={updateField}
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-xs font-normal text-slate-700 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                />
              </label>
            </div>
            <div className="mt-6 border-t border-slate-100 pt-5">
              <div className="mb-3 flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#00877F]" />
                <h4 className="text-xs font-bold text-[#082B59]">Notifications</h4>
              </div>
              {[["emailAlerts", "Email stock alerts", "Receive notifications when items fall below their reorder level."], ["expiryAlerts", "Expiry reminders", "Get a reminder before medicine batches reach their expiry date."]].map(([name, label, description]) => (
                <label key={name} className="flex cursor-pointer items-start gap-3 py-2.5">
                  <input type="checkbox" name={name} checked={settings[name]} onChange={updateField} className="mt-0.5 h-4 w-4 accent-[#00877F]" />
                  <span>
                    <span className="block text-xs font-semibold text-[#082B59]">{label}</span>
                    <span className="mt-0.5 block text-[11px] leading-5 text-slate-500">{description}</span>
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section className="flex flex-col justify-between gap-4 rounded-[24px] border border-[#00A99D]/20 bg-gradient-to-br from-white via-[#f7fbfd] to-[#e9f8f5] p-5 sm:flex-row sm:items-center sm:p-6 xl:col-span-2">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-white p-2.5 text-[#00877F] shadow-sm">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#082B59]">General preview preferences</h3>
                <p className="mt-0.5 text-xs text-slate-500">These pharmacy contact &amp; alert toggles are stored locally for this session.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSaved(true)}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#082B59] to-[#00877F] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:opacity-95"
            >
              <Save className="h-4 w-4" />
              {saved ? "Preview saved" : "Save changes"}
            </button>
          </section>
        </div>
      )}
      {activeTab === "general" && saved && (
        <p role="status" className="text-right text-xs font-semibold text-[#00877F]">
          Settings preview saved for this page session.
        </p>
      )}
    </div>
  );
}
