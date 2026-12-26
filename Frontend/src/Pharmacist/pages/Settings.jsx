import { useState } from "react";
import { Bell, Building2, Clock3, Save, ShieldCheck } from "lucide-react";
import { PageHeading } from "../components/SectionPage";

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

export default function Settings() {
  const [settings, setSettings] = useState(initialSettings);
  const [saved, setSaved] = useState(false);

  const updateField = (event) => {
    const { name, value, type, checked } = event.target;
    setSettings((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    setSaved(false);
  };

  return (
    <div className="animate-in fade-in">
      <PageHeading title="Settings" description="Manage pharmacy details, stock preferences, and notification settings." />
      <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <div className="mb-5 flex items-center gap-3"><span className="rounded-xl bg-teal-50 p-2.5 text-teal-700"><Building2 className="h-5 w-5" /></span><div><h3 className="text-sm font-bold text-slate-800">Pharmacy details</h3><p className="mt-1 text-xs text-slate-500">Contact information used for pharmacy operations</p></div></div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[["pharmacyName", "Pharmacy name"], ["email", "Contact email"], ["phone", "Phone number"], ["address", "Address"]].map(([name, label]) => (
              <label key={name} className={`text-xs font-semibold text-slate-600 ${name === "address" ? "sm:col-span-2" : ""}`}>{label}<input name={name} value={settings[name]} onChange={updateField} className="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs font-normal text-slate-700 outline-none focus:border-teal-500" /></label>
            ))}
          </div>
        </section>
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <div className="mb-5 flex items-center gap-3"><span className="rounded-xl bg-amber-50 p-2.5 text-amber-700"><Clock3 className="h-5 w-5" /></span><div><h3 className="text-sm font-bold text-slate-800">Stock preferences</h3><p className="mt-1 text-xs text-slate-500">Set thresholds for inventory alerts</p></div></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">Low stock threshold<input type="number" min="0" name="lowStock" value={settings.lowStock} onChange={updateField} className="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs font-normal text-slate-700 outline-none focus:border-teal-500" /></label>
            <label className="text-xs font-semibold text-slate-600">Expiry alert window (days)<input type="number" min="1" name="expiryWindow" value={settings.expiryWindow} onChange={updateField} className="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs font-normal text-slate-700 outline-none focus:border-teal-500" /></label>
          </div>
          <div className="mt-6 border-t border-slate-100 pt-5"><div className="mb-4 flex items-center gap-2"><Bell className="h-4 w-4 text-slate-500" /><h4 className="text-xs font-bold text-slate-700">Notifications</h4></div>
            {[["emailAlerts", "Email stock alerts", "Receive notifications when items fall below their reorder level."], ["expiryAlerts", "Expiry reminders", "Get a reminder before medicine batches reach their expiry date."]].map(([name, label, description]) => (
              <label key={name} className="flex cursor-pointer items-start gap-3 py-3"><input type="checkbox" name={name} checked={settings[name]} onChange={updateField} className="mt-0.5 h-4 w-4 accent-teal-600" /><span><span className="block text-xs font-semibold text-slate-700">{label}</span><span className="mt-1 block text-[11px] leading-5 text-slate-500">{description}</span></span></label>
            ))}
          </div>
        </section>
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-teal-100 bg-gradient-to-br from-white to-teal-50/60 p-5 sm:flex-row sm:items-center sm:p-6 xl:col-span-2">
          <div className="flex items-center gap-3"><span className="rounded-xl bg-white p-2.5 text-teal-700 shadow-sm"><ShieldCheck className="h-5 w-5" /></span><div><h3 className="text-sm font-bold text-slate-800">Changes are saved locally</h3><p className="mt-1 text-xs text-slate-500">This UI preview does not save settings to a database.</p></div></div>
          <button onClick={() => setSaved(true)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-700"><Save className="h-4 w-4" />{saved ? "Preview saved" : "Save changes"}</button>
        </section>
      </div>
      {saved && <p role="status" className="mt-3 text-right text-xs text-teal-700">Settings preview saved for this page session.</p>}
    </div>
  );
}
