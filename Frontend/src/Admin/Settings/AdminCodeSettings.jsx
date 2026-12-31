import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Building2, Hash, RefreshCw, Save, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api";

const EMPLOYEE_CODES = [
  { key: "employee_doctor", label: "Doctor" },
  { key: "employee_nurse", label: "Nurse" },
  { key: "employee_receptionist", label: "Receptionist" },
  { key: "employee_pharmacy", label: "Pharmacy" },
  { key: "employee_lab_technician", label: "Lab Technician" },
];

const RECORD_CODES = [
  { key: "attendance", label: "Attendance" },
  { key: "leave_type", label: "Leave Type" },
  { key: "leave", label: "Actual Leave" },
  { key: "patient", label: "Patient" },
  { key: "appointment", label: "Appointment" },
  { key: "fund", label: "Fund" },
  { key: "expense", label: "Expense" },
  { key: "pharmacy_order", label: "Pharmacy Order / Invoice" },
  { key: "salary", label: "Employee Salary" },
  { key: "equipment_category", label: "Equipment Category" },
  { key: "equipment", label: "Equipment" },
  { key: "equipment_request", label: "Equipment Request" },
  { key: "room", label: "Room" },
  { key: "bed", label: "Bed" },
  { key: "billing", label: "Billing" },
  { key: "medicine_category", label: "Medicine Category" },
  { key: "medicine_type", label: "Medicine Type" },
  { key: "medicine", label: "Medicine" },
  { key: "prescription", label: "Prescription" },
  { key: "lab_report", label: "Lab Report" },
];

const LAB_SAMPLE_CODES = [
  { key: "lab_sample_blood", label: "Blood Test Code", hint: "Blood sample / container IDs" },
  { key: "lab_sample_urine", label: "Urine Test Code", hint: "Urine sample / container IDs" },
  { key: "lab_sample_scan", label: "Scan Code", hint: "USG / CT / MRI study IDs" },
  { key: "lab_sample_xray", label: "X-Ray Code", hint: "X-ray record IDs" },
  { key: "lab_sample_ecg", label: "ECG Code", hint: "ECG / TMT / Holter IDs" },
];

const LAB_CATALOG_CODES = [
  { key: "lab_catalog_blood", label: "Blood Test" },
  { key: "lab_catalog_urine", label: "Urine Test" },
  { key: "lab_catalog_scan", label: "Scan" },
  { key: "lab_catalog_xray", label: "X-Ray" },
  { key: "lab_catalog_ecg", label: "ECG" },
];

function payloadFor(settings) {
  return {
    shopPrefix: String(settings?.shopPrefix || "").trim().toUpperCase(),
    separator: settings?.separator || "-",
    codes: Object.fromEntries(
      [...EMPLOYEE_CODES, ...RECORD_CODES, ...LAB_SAMPLE_CODES, ...LAB_CATALOG_CODES].map(({ key }) => [
        key,
        {
          prefix: String(settings?.codes?.[key]?.prefix || "").trim().toUpperCase(),
          digits: Number(settings?.codes?.[key]?.digits) || 4,
        },
      ]),
    ),
  };
}

function CodeRows({ types, settings, onChange }) {
  return types.map(({ key, label, hint }) => {
    const code = settings.codes?.[key] || { prefix: "", digits: 4, nextNumber: 1 };
    const nextNumber = Math.max(1, Number(code.nextNumber) || 1);
    const example = [
      settings.shopPrefix || "HM",
      code.prefix || "CODE",
      String(nextNumber).padStart(Number(code.digits) || 4, "0"),
    ].join(settings.separator || "-");
    return (
      <tr key={key} className="superadmin-table-row">
        <td className="px-5 py-3.5">
          <span className="superadmin-heading font-bold">{label}</span>
          {hint && <p className="superadmin-text-muted mt-0.5 text-[10px]">{hint}</p>}
        </td>
        <td className="px-4 py-3.5">
          <input
            aria-label={`${label} prefix`}
            value={code.prefix}
            maxLength={12}
            required
            onChange={(event) => onChange(key, "prefix", event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            className="superadmin-profile-input w-28 rounded-lg border px-3 py-2 font-mono text-sm font-bold uppercase"
          />
        </td>
        <td className="px-4 py-3.5">
          <input
            aria-label={`${label} number length`}
            type="number"
            min="1"
            max="8"
            value={code.digits}
            required
            onChange={(event) => onChange(key, "digits", event.target.value)}
            className="superadmin-profile-input w-20 rounded-lg border px-3 py-2 text-sm font-bold"
          />
        </td>
        <td className="px-5 py-3.5">
          <span className="superadmin-table-cell-accent inline-flex items-center gap-2 rounded-lg border px-3 py-2 font-mono text-xs font-bold">
            <Hash size={13} />{example}
          </span>
        </td>
      </tr>
    );
  });
}

export default function AdminCodeSettings() {
  const [settings, setSettings] = useState(null);
  const [savedSettings, setSavedSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchSettings = useCallback(async (signal) => {
    const { data } = await api.get("/admin/code-settings", signal ? { signal } : undefined);
    return data;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchSettings(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setSettings(data);
          setSavedSettings(data);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) toast.error(error.response?.data?.message || "Could not load hospital code settings.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [fetchSettings]);

  const hasChanges = useMemo(
    () => Boolean(settings && savedSettings && JSON.stringify(payloadFor(settings)) !== JSON.stringify(payloadFor(savedSettings))),
    [settings, savedSettings],
  );

  const updateCode = (key, field, value) => {
    setSettings((current) => ({
      ...current,
      codes: { ...current.codes, [key]: { ...current.codes[key], [field]: value } },
    }));
  };

  const refresh = async () => {
    setLoading(true);
    try {
      const data = await fetchSettings();
      setSettings(data);
      setSavedSettings(data);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not refresh hospital code settings.");
    } finally {
      setLoading(false);
    }
  };

  const save = async (event) => {
    event.preventDefault();
    if (!settings || saving || !hasChanges) return;
    setSaving(true);
    try {
      const { data } = await api.put("/admin/code-settings", payloadFor(settings));
      setSettings(data);
      setSavedSettings(data);
      toast.success("Hospital code settings saved.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save hospital code settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-6 pb-10">
      <section className="superadmin-profile-hero relative overflow-hidden rounded-[28px] border p-6 sm:p-8">
        <Link
          to="/admin/settings"
          className="superadmin-hero-secondary-button inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider"
        >
          <ArrowLeft size={12} /> Back to Settings
        </Link>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="superadmin-profile-role-badge inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest">
              <ShieldCheck size={12} /> Admin · Hospital scoped
            </p>
            <h1 className="superadmin-profile-hero-name mt-3 text-2xl font-black sm:text-4xl">
              Hospital Code <span className="superadmin-dashboard-accent">Settings</span>
            </h1>
            <p className="superadmin-profile-hero-email mt-2 max-w-2xl text-sm">
              Configure automatic codes for this hospital and its employees. Other hospitals’ settings and employees are not shown here.
            </p>
            {settings && (
              <p className="superadmin-profile-hero-email mt-3 flex items-center gap-2 text-xs font-bold">
                <Building2 size={14} /> {settings.hospitalName} · {settings.adminName}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="superadmin-action-pill inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </section>

      {loading || !settings ? (
        <div role="status" className="superadmin-dashboard-panel rounded-3xl border p-8 text-center">
          Loading hospital code settings...
        </div>
      ) : (
        <form onSubmit={save} className="space-y-6">
          <section className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6">
            <div className="mb-5">
              <h2 className="superadmin-heading text-base font-extrabold">Global Format</h2>
              <p className="superadmin-text-muted mt-1 text-xs">Applied to every generated code within this hospital.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="superadmin-profile-label text-[10px] font-extrabold uppercase tracking-wider">
                Hospital Prefix
                <input
                  value={settings.shopPrefix}
                  onChange={(event) => setSettings((current) => ({
                    ...current,
                    shopPrefix: event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10),
                  }))}
                  maxLength={10}
                  required
                  className="superadmin-profile-input mt-2 w-full rounded-xl border px-4 py-3 font-mono text-sm font-bold uppercase"
                />
              </label>
              <label className="superadmin-profile-label text-[10px] font-extrabold uppercase tracking-wider">
                Separator
                <select
                  value={settings.separator}
                  onChange={(event) => setSettings((current) => ({ ...current, separator: event.target.value }))}
                  className="superadmin-profile-input mt-2 w-full rounded-xl border px-4 py-3 text-sm font-bold"
                >
                  <option value="-">Hyphen (-)</option>
                  <option value="_">Underscore (_)</option>
                  <option value="/">Slash (/)</option>
                </select>
              </label>
            </div>
          </section>

          {[
            { title: "Employee Codes by Role", subtitle: "Each employee role has its own independent prefix and sequence.", types: EMPLOYEE_CODES },
            { title: "Hospital Record Codes", subtitle: "Prefixes and number lengths for the requested hospital records.", types: RECORD_CODES },
          ].map(({ title, subtitle, types }) => (
            <section key={title} className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6">
              <div className="mb-5">
                <h2 className="superadmin-heading text-base font-extrabold">{title}</h2>
                <p className="superadmin-text-muted mt-1 text-xs">{subtitle}</p>
              </div>
              <div className="superadmin-table-wrapper overflow-x-auto rounded-2xl border">
                <table className="w-full min-w-[620px] border-separate border-spacing-0 text-left text-sm">
                  <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-wider">
                    <tr>
                      <th className="px-5 py-3.5">Record Type</th>
                      <th className="px-4 py-3.5">Prefix</th>
                      <th className="px-4 py-3.5">Digits</th>
                      <th className="px-5 py-3.5">Next Example</th>
                    </tr>
                  </thead>
                  <tbody>
                    <CodeRows types={types} settings={settings} onChange={updateCode} />
                  </tbody>
                </table>
              </div>
            </section>
          ))}
          {[
            {
              title: "Lab Sample Code Rules",
              subtitle: "Category-specific prefixes and sequences for lab sample and container IDs.",
              types: LAB_SAMPLE_CODES,
            },
            {
              title: "Catalog Test Code Prefixes",
              subtitle: "Category-specific codes generated for tests added to the lab catalog.",
              types: LAB_CATALOG_CODES,
            },
          ].map(({ title, subtitle, types }) => (
            <section key={title} className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6">
              <div className="mb-5">
                <h2 className="superadmin-heading text-base font-extrabold">{title}</h2>
                <p className="superadmin-text-muted mt-1 text-xs">{subtitle}</p>
              </div>
              <div className="superadmin-table-wrapper overflow-x-auto rounded-2xl border">
                <table className="w-full min-w-[620px] border-separate border-spacing-0 text-left text-sm">
                  <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-wider">
                    <tr>
                      <th className="px-5 py-3.5">Test Category</th>
                      <th className="px-4 py-3.5">Prefix</th>
                      <th className="px-4 py-3.5">Digits</th>
                      <th className="px-5 py-3.5">Next Example</th>
                    </tr>
                  </thead>
                  <tbody>
                    <CodeRows types={types} settings={settings} onChange={updateCode} />
                  </tbody>
                </table>
              </div>
            </section>
          ))}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || !hasChanges}
              className="superadmin-profile-primary-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save size={14} /> {saving ? "Saving..." : "Save Code Settings"}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
