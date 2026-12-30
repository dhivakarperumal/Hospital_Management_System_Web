import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Building2, Hash, RefreshCw, Save, ShieldCheck, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api";

const CODE_TYPES = [
  { key: "blood", label: "Blood Test Code", hint: "Blood sample / container IDs" },
  { key: "urine", label: "Urine Test Code", hint: "Urine sample / container IDs" },
  { key: "scan", label: "Scan Code", hint: "USG / CT / MRI study IDs" },
  { key: "xray", label: "X-Ray Code", hint: "X-ray record IDs" },
  { key: "ecg", label: "ECG Code", hint: "ECG / TMT / Holter IDs" },
];

const CATALOG_TEST_CODE_TYPES = [
  { key: "blood", label: "Blood Test" },
  { key: "urine", label: "Urine Test" },
  { key: "scan", label: "Scan" },
  { key: "xray", label: "X-Ray" },
  { key: "ecg", label: "ECG" },
];

function getPayload(settings) {
  return {
    shopPrefix: String(settings.shopPrefix || "").trim().toUpperCase(),
    separator: settings.separator || "-",
    codes: Object.fromEntries(
      CODE_TYPES.map(({ key }) => [
        key,
        {
          prefix: String(settings.codes?.[key]?.prefix || "").trim().toUpperCase(),
          digits: Number(settings.codes?.[key]?.digits) || 4,
        },
      ]),
    ),
    catalogTestCodes: Object.fromEntries(
      CATALOG_TEST_CODE_TYPES.map(({ key }) => [
        key,
        {
          prefix: String(settings.catalogTestCodes?.[key]?.prefix || "").trim().toUpperCase(),
          digits: Number(settings.catalogTestCodes?.[key]?.digits) || 4,
        },
      ]),
    ),
  };
}

function IdentityPill({ icon: Icon, label, name, uuid, tone = "blue" }) {
  const cls = tone === "teal"
    ? "border-[#00A99D]/25 bg-gradient-to-br from-[#f2fbf9] to-[#e1f6f2]/80 text-[#00877F]"
    : tone === "cyan"
      ? "border-[#087EBD]/25 bg-gradient-to-br from-[#f1f9fd] to-[#e0f1fa]/80 text-[#087EBD]"
      : "border-[#082B59]/15 bg-gradient-to-br from-[#f4f7fc] to-[#e5eefb]/80 text-[#082B59]";

  return (
    <div className={`rounded-2xl border p-3.5 ${cls}`}>
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/90 shadow-xs">
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-75">{label}</p>
          <p className="truncate text-sm font-bold text-[#082B59]">{name || "Not linked"}</p>
        </div>
      </div>
      <p className="mt-2 truncate rounded-lg bg-white/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-600">
        UUID: {uuid || "—"}
      </p>
    </div>
  );
}

export default function LabCodeSettings() {
  const [settings, setSettings] = useState(null);
  const [savedSettings, setSavedSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/lab-technician/code-settings");
      setSettings(data);
      setSavedSettings(data);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load lab code settings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    api.get("/lab-technician/code-settings")
      .then(({ data }) => {
        if (!active) return;
        setSettings(data);
        setSavedSettings(data);
      })
      .catch((error) => {
        if (active) toast.error(error.response?.data?.message || "Could not load lab code settings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const hasChanges = useMemo(() => {
    if (!settings || !savedSettings) return false;
    return JSON.stringify(getPayload(settings)) !== JSON.stringify(getPayload(savedSettings));
  }, [settings, savedSettings]);

  const handleSave = async (event) => {
    event.preventDefault();
    if (!settings || saving || !hasChanges) return;
    setSaving(true);
    try {
      const { data } = await api.put("/lab-technician/code-settings", getPayload(settings));
      setSettings(data);
      setSavedSettings(data);
      toast.success("Lab code settings saved.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save lab code settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      <header className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#082B59] via-[#085A8C] to-[#00877F] px-6 py-6 text-white shadow-[0_18px_40px_-20px_rgba(8,43,89,0.5)] sm:px-8">
        <div className="relative">
          <Link
            to="/lab-technician/settings"
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white/90 hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Settings
          </Link>
          <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.2em] text-[#7BE9DD]">
            Lab Preferences
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Code Settings (BLD / URN / SCN / XRY / ECG)</h1>
          <p className="mt-2 max-w-2xl text-sm text-white/80">
            Configure automatic sample &amp; container code prefixes used when collecting Blood, Urine, Scan, X-Ray, and ECG specimens.
          </p>
        </div>
      </header>

      <form
        onSubmit={handleSave}
        className="overflow-hidden rounded-[24px] border border-white/90 bg-white/92 shadow-[0_16px_40px_-22px_rgba(8,43,89,0.28)] ring-1 ring-[#082B59]/10"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#f4f8fc] via-white to-[#eefaf7] px-5 py-4 sm:px-7">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#082B59] to-[#00877F] text-white">
              <Hash className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#082B59]">Lab Sample Code Rules</h2>
              <p className="text-xs text-slate-500">Applied automatically when Container ID is set to AUTO.</p>
            </div>
          </div>
          {!loading && (
            <button
              type="button"
              onClick={reload}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#082B59]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#082B59] hover:border-[#00877F]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          )}
        </div>

        <div className="space-y-6 p-5 sm:p-7">
          {loading || !settings ? (
            <div className="h-56 animate-pulse rounded-2xl bg-slate-100" />
          ) : (
            <>
              <section className="grid gap-3 md:grid-cols-3">
                <IdentityPill icon={Building2} label="Hospital" name={settings.hospitalName} uuid={settings.hospitalUuid} tone="blue" />
                <IdentityPill icon={ShieldCheck} label="Admin" name={settings.adminName} uuid={settings.adminUuid} tone="cyan" />
                <IdentityPill icon={UserRound} label="Lab Technician" name={settings.labTechnicianName} uuid={settings.labTechnicianId} tone="teal" />
              </section>

              <section className="grid gap-5 sm:grid-cols-2">
                <label className="block text-xs font-bold uppercase tracking-[0.08em] text-[#082B59]">
                  Hospital / Lab Prefix
                  <input
                    value={settings.shopPrefix}
                    onChange={(e) => setSettings((s) => ({ ...s, shopPrefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") }))}
                    maxLength={10}
                    required
                    className="mt-2 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-bold uppercase text-[#082B59] outline-none focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  />
                </label>
                <label className="block text-xs font-bold uppercase tracking-[0.08em] text-[#082B59]">
                  Separator
                  <select
                    value={settings.separator}
                    onChange={(e) => setSettings((s) => ({ ...s, separator: e.target.value }))}
                    className="mt-2 block h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-[#082B59] outline-none focus:border-[#00877F]"
                  >
                    <option value="-">Hyphen (-)</option>
                    <option value="_">Underscore (_)</option>
                    <option value="/">Slash (/)</option>
                  </select>
                </label>
              </section>

              <section className="overflow-x-auto rounded-2xl border border-slate-200/80">
                <div className="min-w-[620px]">
                  <div className="grid grid-cols-[1.2fr_0.9fr_0.8fr_1.3fr] gap-3 bg-[#082B59] px-5 py-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white">
                    <span>Test Category</span>
                    <span>Prefix</span>
                    <span>Digits</span>
                    <span>Next Example</span>
                  </div>
                  <div className="divide-y divide-slate-100 bg-white">
                    {CODE_TYPES.map(({ key, label, hint }) => {
                      const config = settings.codes?.[key] || { prefix: "", digits: 4, nextNumber: 1 };
                      const nextSeq = Number(config.nextNumber) > 0 ? Number(config.nextNumber) : 1;
                      const preview = [settings.shopPrefix || "LB", config.prefix || "CD", String(nextSeq).padStart(Number(config.digits) || 4, "0")].join(settings.separator || "-");
                      return (
                        <div key={key} className="grid grid-cols-[1.2fr_0.9fr_0.8fr_1.3fr] items-center gap-3 px-5 py-3.5 hover:bg-[#f4fbfa]">
                          <div>
                            <p className="text-sm font-bold text-[#082B59]">{label}</p>
                            <p className="text-[11px] text-slate-500">{hint}</p>
                          </div>
                          <input
                            value={config.prefix}
                            maxLength={12}
                            required
                            onChange={(e) => setSettings((s) => ({
                              ...s,
                              codes: { ...s.codes, [key]: { ...s.codes[key], prefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") } },
                            }))}
                            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold uppercase text-[#082B59] outline-none focus:border-[#00877F]"
                          />
                          <input
                            type="number"
                            min="1"
                            max="8"
                            required
                            value={config.digits}
                            onChange={(e) => setSettings((s) => ({
                              ...s,
                              codes: { ...s.codes, [key]: { ...s.codes[key], digits: e.target.value } },
                            }))}
                            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-[#082B59] outline-none focus:border-[#00877F]"
                          />
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#00A99D]/25 bg-gradient-to-r from-[#eef6fd] to-[#e6f9f5] px-3 py-2 font-mono text-sm font-bold text-[#082B59]">
                            <span className="truncate"><Hash className="mr-1 inline h-3.5 w-3.5 text-[#00877F]" />{preview}</span>
                            <span className="rounded-md bg-white/90 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[#00877F]">#{nextSeq}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section className="space-y-3 rounded-2xl border border-[#00A99D]/20 bg-gradient-to-br from-[#f3fbfa] to-white p-4 sm:p-5">
                <div>
                  <h3 className="text-sm font-extrabold text-[#082B59]">Catalog Test Code Prefixes</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    These prefixes generate codes for tests added to the catalog. Sample and patient test codes keep their existing rules.
                  </p>
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white">
                  <div className="min-w-[620px]">
                    <div className="grid grid-cols-[1.2fr_0.9fr_0.8fr_1.3fr] gap-3 bg-[#082B59] px-5 py-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white">
                      <span>Test Category</span>
                      <span>Prefix</span>
                      <span>Digits</span>
                      <span>Next Example</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {CATALOG_TEST_CODE_TYPES.map(({ key, label }) => {
                        const config = settings.catalogTestCodes?.[key] || { prefix: "", digits: 4, nextNumber: 1 };
                        const nextSeq = Number(config.nextNumber) > 0 ? Number(config.nextNumber) : 1;
                        const preview = [settings.shopPrefix || "LB", config.prefix || "TEST", String(nextSeq).padStart(Number(config.digits) || 4, "0")].join(settings.separator || "-");
                        return (
                          <div key={key} className="grid grid-cols-[1.2fr_0.9fr_0.8fr_1.3fr] items-center gap-3 px-5 py-3.5">
                            <p className="text-sm font-bold text-[#082B59]">{label}</p>
                            <input
                              aria-label={`${label} catalog test code prefix`}
                              value={config.prefix}
                              maxLength={12}
                              required
                              onChange={(e) => setSettings((s) => ({
                                ...s,
                                catalogTestCodes: {
                                  ...s.catalogTestCodes,
                                  [key]: { ...(s.catalogTestCodes?.[key] || {}), prefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") },
                                },
                              }))}
                              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold uppercase text-[#082B59] outline-none focus:border-[#00877F]"
                            />
                            <input
                              aria-label={`${label} catalog test code digits`}
                              type="number"
                              min="1"
                              max="8"
                              required
                              value={config.digits}
                              onChange={(e) => setSettings((s) => ({
                                ...s,
                                catalogTestCodes: {
                                  ...s.catalogTestCodes,
                                  [key]: { ...(s.catalogTestCodes?.[key] || {}), digits: e.target.value },
                                },
                              }))}
                              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-[#082B59] outline-none focus:border-[#00877F]"
                            />
                            <div className="truncate rounded-xl border border-[#00A99D]/25 bg-gradient-to-r from-[#eef6fd] to-[#e6f9f5] px-3 py-2 font-mono text-sm font-bold text-[#082B59]">
                              {preview}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>

              <div className="flex justify-end border-t border-slate-100 pt-5">
                <button
                  type="submit"
                  disabled={saving || !hasChanges}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#082B59] to-[#00877F] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Saving…" : "Save Lab Code Settings"}
                </button>
              </div>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
