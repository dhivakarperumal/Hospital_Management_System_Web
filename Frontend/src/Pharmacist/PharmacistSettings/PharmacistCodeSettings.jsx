import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronDown,
  Hash,
  RefreshCw,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api";

const CODE_TYPES = [
  { key: "category", label: "Category Code", hint: "Medicine categories" },
  { key: "medicineType", label: "Medicine Type Code", hint: "Tablet, syrup, drops, etc." },
  { key: "medicine", label: "Medicine Code", hint: "Catalogue medicine records" },
  { key: "prescription", label: "Prescription Code", hint: "Patient prescriptions" },
  { key: "billing", label: "Billing Code", hint: "Pharmacy invoices & bills" },
];

const SEPARATOR_OPTIONS = [
  { value: "-", label: "Hyphen (-)" },
  { value: "_", label: "Underscore (_)" },
  { value: "/", label: "Slash (/)" },
];

function getSettingsPayload(settings) {
  return {
    shopPrefix: String(settings.shopPrefix || "").trim().toUpperCase(),
    separator: settings.separator || "-",
    codes: Object.fromEntries(
      CODE_TYPES.map(({ key }) => [
        key,
        {
          prefix: String(settings.codes?.[key]?.prefix || "").trim().toUpperCase(),
          digits: Number(settings.codes?.[key]?.digits) || 1,
        },
      ]),
    ),
  };
}

function CustomSeparatorSelect({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = SEPARATOR_OPTIONS.find((item) => item.value === value) || SEPARATOR_OPTIONS[0];

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (event) => {
      if (!ref.current?.contains(event.target)) setOpen(false);
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div className="relative mt-2" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-medium text-[#082B59] shadow-[0_2px_6px_-4px_rgba(8,43,89,0.08)] outline-none transition hover:border-[#00877F]/50 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
      >
        <span>{current.label}</span>
        <ChevronDown className={`h-4 w-4 text-[#00877F] transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-xl border border-white/90 bg-white/98 p-1.5 shadow-[0_18px_40px_-14px_rgba(8,43,89,0.28)] backdrop-blur-md">
          {SEPARATOR_OPTIONS.map((option) => {
            const active = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition ${
                  active
                    ? "bg-gradient-to-r from-[#082B59] to-[#00877F] text-white"
                    : "text-[#082B59] hover:bg-[#e8f8f5]"
                }`}
              >
                <span>{option.label}</span>
                {active && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function IdentityPill({ icon: Icon, label, name, uuid, tone = "blue" }) {
  const toneClasses = tone === "teal"
    ? "border-[#00A99D]/25 bg-gradient-to-br from-[#f2fbf9] to-[#e1f6f2]/80 text-[#00877F]"
    : tone === "cyan"
      ? "border-[#087EBD]/25 bg-gradient-to-br from-[#f1f9fd] to-[#e0f1fa]/80 text-[#087EBD]"
      : "border-[#082B59]/15 bg-gradient-to-br from-[#f4f7fc] to-[#e5eefb]/80 text-[#082B59]";

  return (
    <div className={`rounded-2xl border p-3.5 shadow-[0_8px_20px_-16px_rgba(8,43,89,0.35)] ${toneClasses}`}>
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/90 shadow-xs">
          <Icon className="h-4 w-4" strokeWidth={2.1} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-75">{label}</p>
          <p className="truncate text-sm font-bold text-[#082B59]">{name || "Not linked"}</p>
        </div>
      </div>
      <p
        className="mt-2 truncate rounded-lg bg-white/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-600"
        title={uuid || "—"}
      >
        UUID: {uuid || "—"}
      </p>
    </div>
  );
}

export default function PharmacistCodeSettings({ embedded = false }) {
  const [settings, setSettings] = useState(null);
  const [savedSettings, setSavedSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");

  const loadSettings = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const { data } = await api.get("/pharmacist/code-settings");
      setSettings(data);
      setSavedSettings(data);
    } catch (error) {
      const message = error.response?.data?.message || "Could not load pharmacist code settings.";
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    api.get("/pharmacist/code-settings")
      .then(({ data }) => {
        if (!active) return;
        setSettings(data);
        setSavedSettings(data);
      })
      .catch((error) => {
        if (!active) return;
        const message = error.response?.data?.message || "Could not load pharmacist code settings.";
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateSetting = (field, value) => {
    setSettings((current) => ({ ...current, [field]: value }));
  };

  const updateCode = (key, field, value) => {
    setSettings((current) => ({
      ...current,
      codes: {
        ...current.codes,
        [key]: { ...current.codes[key], [field]: value },
      },
    }));
  };

  const hasChanges = useMemo(() => {
    if (!settings || !savedSettings) return false;
    return JSON.stringify(getSettingsPayload(settings)) !== JSON.stringify(getSettingsPayload(savedSettings));
  }, [settings, savedSettings]);

  const handleSave = async (event) => {
    event.preventDefault();
    if (!settings || saving || !hasChanges) return;
    setSaving(true);
    try {
      const payload = getSettingsPayload(settings);
      const { data } = await api.put("/pharmacist/code-settings", payload);
      setSettings(data);
      setSavedSettings(data);
      toast.success("Pharmacist code settings updated successfully.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save code settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetChanges = () => {
    if (savedSettings) setSettings(savedSettings);
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      {!embedded && (
        <header className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#082B59] via-[#085A8C] to-[#00877F] px-6 py-6 text-white shadow-[0_18px_40px_-20px_rgba(8,43,89,0.5)] sm:px-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10 blur-2xl"
          />
          <div className="relative">
            <Link
              to="/pharmacist/settings"
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white/90 backdrop-blur-sm transition hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Settings
            </Link>
            <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.2em] text-[#7BE9DD]">
              Pharmacist Preferences
            </p>
            <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Code Generation Settings</h1>
            <p className="mt-2 max-w-2xl text-sm text-white/80">
              Customize automatic codes for categories, medicine types, medicines, prescriptions, and billing.
              Saved separately for this pharmacist account with hospital and admin references.
            </p>
          </div>
        </header>
      )}

      <form
        onSubmit={handleSave}
        className="overflow-hidden rounded-[24px] border border-white/90 bg-white/90 shadow-[0_16px_40px_-22px_rgba(8,43,89,0.28)] ring-1 ring-[#082B59]/10 backdrop-blur-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#f4f8fc] via-white to-[#eefaf7] px-5 py-4 sm:px-7">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#082B59] to-[#00877F] text-white shadow-sm">
              <Hash className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#082B59]">Code Generation Rules</h2>
              <p className="text-xs text-slate-500">
                New categories, types, medicines, prescriptions, and bills automatically follow these prefixes.
              </p>
            </div>
          </div>
          {!loading && (
            <button
              type="button"
              onClick={loadSettings}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#082B59]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#082B59] transition hover:border-[#00877F] hover:text-[#00877F]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          )}
        </div>

        <div className="space-y-6 p-5 sm:p-7">
          {loading ? (
            <div className="space-y-4 py-6">
              <div className="grid gap-4 md:grid-cols-3">
                {[0, 1, 2].map((index) => (
                  <div key={index} className="h-24 animate-pulse rounded-2xl bg-slate-100" />
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
                <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
              </div>
              <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
            </div>
          ) : settings ? (
            <>
              <section className="grid gap-3 md:grid-cols-3">
                <IdentityPill
                  icon={Building2}
                  label="Hospital"
                  name={settings.hospitalName}
                  uuid={settings.hospitalUuid}
                  tone="blue"
                />
                <IdentityPill
                  icon={ShieldCheck}
                  label="Admin"
                  name={settings.adminName}
                  uuid={settings.adminUuid}
                  tone="cyan"
                />
                <IdentityPill
                  icon={UserRound}
                  label="Pharmacist"
                  name={settings.pharmacistName}
                  uuid={settings.pharmacistId}
                  tone="teal"
                />
              </section>

              <section className="grid gap-5 sm:grid-cols-2">
                <label className="block text-xs font-bold uppercase tracking-[0.08em] text-[#082B59]">
                  Hospital / Pharmacy Prefix
                  <input
                    value={settings.shopPrefix}
                    onChange={(event) => updateSetting("shopPrefix", event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                    maxLength={10}
                    required
                    placeholder="e.g. PH"
                    className="mt-2 block h-11 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-semibold uppercase tracking-wide text-[#082B59] shadow-[0_2px_6px_-4px_rgba(8,43,89,0.08)] outline-none transition placeholder:text-slate-400 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  />
                  <span className="mt-1.5 block text-[11px] font-normal normal-case tracking-normal text-slate-500">
                    Defaults to the first two letters of your hospital name (letters &amp; numbers only).
                  </span>
                </label>

                <div className="block text-xs font-bold uppercase tracking-[0.08em] text-[#082B59]">
                  <span>Separator</span>
                  <CustomSeparatorSelect
                    value={settings.separator}
                    onChange={(val) => updateSetting("separator", val)}
                  />
                  <span className="mt-1.5 block text-[11px] font-normal normal-case tracking-normal text-slate-500">
                    Character inserted between prefix, type code, and sequence number.
                  </span>
                </div>
              </section>

              <section className="overflow-x-auto rounded-2xl border border-slate-200/80 shadow-[0_10px_26px_-18px_rgba(8,43,89,0.22)]">
                <div className="min-w-[640px]">
                  <div className="grid grid-cols-[minmax(160px,1.2fr)_minmax(110px,0.9fr)_minmax(100px,0.8fr)_minmax(170px,1.3fr)] gap-3 bg-[#082B59] px-5 py-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white">
                    <span>Record Type</span>
                    <span>Type Code</span>
                    <span>Digits</span>
                    <span>Next Example</span>
                  </div>

                  <div className="divide-y divide-slate-100 bg-white">
                    {CODE_TYPES.map(({ key, label, hint }) => {
                      const config = settings.codes?.[key] || { prefix: "", digits: 3, nextNumber: 1 };
                      const nextSeq = Number(config.nextNumber) > 0 ? Number(config.nextNumber) : 1;
                      const preview = [
                        settings.shopPrefix || "PH",
                        config.prefix || "CD",
                        String(nextSeq).padStart(Number(config.digits) || 3, "0"),
                      ].join(settings.separator || "-");

                      return (
                        <div
                          key={key}
                          className="grid grid-cols-[minmax(160px,1.2fr)_minmax(110px,0.9fr)_minmax(100px,0.8fr)_minmax(170px,1.3fr)] items-center gap-3 px-5 py-3.5 transition hover:bg-[#f4fbfa]"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#082B59]">{label}</p>
                            <p className="truncate text-[11px] text-slate-500">{hint}</p>
                          </div>

                          <input
                            aria-label={`${label} type code`}
                            value={config.prefix}
                            onChange={(event) =>
                              updateCode(key, "prefix", event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                            }
                            maxLength={12}
                            required
                            className="h-10 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold uppercase text-[#082B59] outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                          />

                          <input
                            aria-label={`${label} number length`}
                            type="number"
                            min="1"
                            max="8"
                            value={config.digits}
                            onChange={(event) => updateCode(key, "digits", event.target.value)}
                            required
                            className="h-10 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-[#082B59] outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                          />

                          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#00A99D]/25 bg-gradient-to-r from-[#eef6fd] to-[#e6f9f5] px-3 py-2 font-mono text-sm font-bold text-[#082B59]">
                            <span className="flex min-w-0 items-center gap-1.5 truncate">
                              <Hash className="h-3.5 w-3.5 shrink-0 text-[#00877F]" />
                              <span className="truncate">{preview}</span>
                            </span>
                            <span className="shrink-0 rounded-md bg-white/85 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[#00877F]">
                              #{nextSeq}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-slate-500">
                  {hasChanges
                    ? "You have unsaved changes."
                    : "Changes are saved to your pharmacist code settings table in the database."}
                </p>
                <div className="flex items-center gap-3">
                  {hasChanges && (
                    <button
                      type="button"
                      onClick={handleResetChanges}
                      disabled={saving}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Discard
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving || !hasChanges}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#082B59] to-[#00877F] px-5 py-2.5 text-xs font-bold text-white shadow-[0_10px_22px_-10px_rgba(0,135,127,0.55)] transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {saving ? "Saving..." : "Save Code Settings"}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-5 text-sm text-rose-700">
              {loadError || "Code settings could not be loaded."}
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
