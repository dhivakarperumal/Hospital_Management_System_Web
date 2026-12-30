import { useEffect, useState } from "react";
import { CircleDollarSign, FlaskConical, Plus, Tag } from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../api";

const TEST_TYPES = ["Blood", "Urine", "Scan", "X-Ray", "ECG"];
const EMPTY_FORM = {
  testType: "",
  testName: "",
  testCode: "",
  shortForm: "",
  serialNumber: "",
  price: "",
  offerPrice: "",
};
const inputClass = "superadmin-profile-input w-full rounded-xl border px-3 py-2.5 text-sm";

function formatPrice(value) {
  return `₹${Number(value).toFixed(2)}`;
}

export default function LabTestCatalog() {
  const [tests, setTests] = useState([]);
  const [hospitalName, setHospitalName] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get("/lab-tests/catalog", { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.tests)) {
          throw new TypeError("Lab test catalog response is invalid.");
        }
        setTests(data.tests);
        setHospitalName(data.hospitalName || "");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.response?.data?.message || "Could not load your hospital's lab tests.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    const price = Number(form.price);
    const offerPrice = form.offerPrice === "" ? null : Number(form.offerPrice);
    if (!Number.isFinite(price) || price < 0) {
      setError("Enter a valid test price.");
      return;
    }
    if (offerPrice !== null && (!Number.isFinite(offerPrice) || offerPrice < 0 || offerPrice > price)) {
      setError("Offer price must be zero or more and cannot exceed the test price.");
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.post("/lab-tests/catalog", {
        ...form,
        price,
        offerPrice,
      });
      setTests((current) => [...current, data.test].sort((left, right) =>
        left.testType.localeCompare(right.testType) || left.testName.localeCompare(right.testName)
      ));
      setForm(EMPTY_FORM);
      toast.success(data.message || "Lab test added.");
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not add the lab test.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-7">
        <div className="mb-5 flex items-start gap-3">
          <span className="superadmin-metric-forest flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
            <FlaskConical size={20} />
          </span>
          <div>
            <h2 className="superadmin-heading text-xl font-black">Add a lab test</h2>
            <p className="superadmin-text-muted mt-1 text-sm">
              Tests added here are available to doctors at {hospitalName || "your hospital"}.
            </p>
          </div>
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}

        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="block">
            <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Test type</span>
            <select className={inputClass} name="testType" onChange={updateField} required value={form.testType}>
              <option value="">Select type</option>
              {TEST_TYPES.map((testType) => <option key={testType} value={testType}>{testType}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Test name</span>
            <input
              className={inputClass}
              maxLength={191}
              name="testName"
              onChange={updateField}
              placeholder="e.g. Hb test"
              required
              value={form.testName}
            />
          </label>
          <label className="block">
            <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Test code</span>
            <input
              className={inputClass}
              maxLength={64}
              name="testCode"
              onChange={updateField}
              placeholder="e.g. BLD-HB"
              required
              value={form.testCode}
            />
          </label>
          <label className="block">
            <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Short form</span>
            <input
              className={inputClass}
              maxLength={80}
              name="shortForm"
              onChange={updateField}
              placeholder="e.g. Hb"
              required
              value={form.shortForm}
            />
          </label>
          <label className="block">
            <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Serial number</span>
            <input
              className={inputClass}
              maxLength={64}
              name="serialNumber"
              onChange={updateField}
              placeholder="e.g. 001"
              required
              value={form.serialNumber}
            />
          </label>
          <label className="block">
            <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Price (₹)</span>
            <input
              className={inputClass}
              min="0"
              name="price"
              onChange={updateField}
              required
              step="0.01"
              type="number"
              value={form.price}
            />
          </label>
          <label className="block">
            <span className="superadmin-text-subtle mb-1.5 block text-[10px] font-bold uppercase tracking-wider">Offer price (₹)</span>
            <input
              className={inputClass}
              max={form.price || undefined}
              min="0"
              name="offerPrice"
              onChange={updateField}
              placeholder="Optional"
              step="0.01"
              type="number"
              value={form.offerPrice}
            />
          </label>
          <div className="md:col-span-2 xl:col-span-4">
            <button
              className="superadmin-header-theme-button inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-5 text-sm font-bold shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
              disabled={saving}
              type="submit"
            >
              <Plus size={17} />
              {saving ? "Adding test..." : "Add test"}
            </button>
          </div>
        </form>
      </section>

      <section className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-7">
        <div className="mb-4 flex items-center gap-2">
          <Tag className="text-[var(--color-primary)]" size={18} />
          <h2 className="superadmin-heading text-base font-black">Tests for {hospitalName || "your hospital"}</h2>
        </div>
        {loading ? (
          <div role="status" aria-label="Loading lab test catalog" className="space-y-3">
            <div className="superadmin-skeleton h-16 animate-pulse rounded-xl" />
            <div className="superadmin-skeleton h-16 animate-pulse rounded-xl" />
          </div>
        ) : tests.length ? (
          <div className="space-y-3">
            {tests.map((test) => (
              <article key={test.id} className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="superadmin-heading text-sm font-bold">{test.testName}</h3>
                    <span className="rounded-full bg-teal-100 px-2.5 py-1 text-[10px] font-bold text-teal-800">{test.testType}</span>
                  </div>
                  <p className="superadmin-text-muted mt-1 text-[11px]">
                    Code: {test.testCode} · Short form: {test.shortForm} · Serial: {test.serialNumber}
                  </p>
                  <p className="superadmin-text-muted mt-2 text-[11px]">
                    Technician: {test.labTechnicianName} ({test.labTechnicianId})
                  </p>
                  <p className="superadmin-text-muted mt-1 text-[11px]">
                    Hospital: {test.hospitalName} ({test.hospitalId})
                  </p>
                  <p className="superadmin-text-subtle mt-1 text-[10px]">
                    Admin: {test.adminName || "—"} ({test.adminUuid || "—"})
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-sm font-bold">
                  <CircleDollarSign className="text-[var(--color-primary)]" size={17} />
                  {test.offerPrice !== null ? (
                    <>
                      <span className="text-teal-700">{formatPrice(test.offerPrice)}</span>
                      <span className="superadmin-text-muted text-xs font-medium line-through">{formatPrice(test.price)}</span>
                    </>
                  ) : (
                    <span className="superadmin-heading">{formatPrice(test.price)}</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="superadmin-text-muted rounded-xl bg-[var(--color-background)] p-4 text-sm">
            No custom tests have been added for this hospital yet.
          </p>
        )}
      </section>
    </div>
  );
}
