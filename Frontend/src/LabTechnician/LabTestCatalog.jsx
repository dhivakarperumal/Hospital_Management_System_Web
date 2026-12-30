import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  BadgePercent,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  FlaskConical,
  Plus,
  Search,
  UsersRound,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../api";
import FormModal from "../Pharmacist/FormModal";
import {
  CustomFilterSelect,
  GlassMetric,
  PageSizePicker,
} from "../Pharmacist/Medicine/CatalogueUI";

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
  const [hospitalId, setHospitalId] = useState("");
  const [hospitalName, setHospitalName] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [offerFilter, setOfferFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/lab-tests/catalog", { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.tests)) {
          throw new TypeError("Lab test catalog response is invalid.");
        }
        setTests(data.tests);
        setHospitalId(data.hospitalId || "");
        setHospitalName(data.hospitalName || "");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setLoadError(requestError.response?.data?.message || "Could not load your hospital's lab tests.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const filteredTests = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return tests.filter((test) => {
      const matchesQuery = !normalized || [
        test.testName,
        test.testCode,
        test.shortForm,
        test.serialNumber,
        test.testType,
        test.labTechnicianName,
        test.labTechnicianId,
      ].some((value) => String(value || "").toLowerCase().includes(normalized));
      const matchesType = typeFilter === "all" || test.testType === typeFilter;
      const hasOffer = test.offerPrice !== null && test.offerPrice !== undefined;
      const matchesOffer = offerFilter === "all"
        || (offerFilter === "offers" && hasOffer)
        || (offerFilter === "no-offer" && !hasOffer);
      return matchesQuery && matchesType && matchesOffer;
    });
  }, [offerFilter, query, tests, typeFilter]);

  const typeCount = new Set(tests.map((test) => test.testType)).size;
  const offerCount = tests.filter((test) => test.offerPrice !== null && test.offerPrice !== undefined).length;
  const technicianCount = new Set(tests.map((test) => test.labTechnicianId)).size;
  const pageCount = Math.max(1, Math.ceil(filteredTests.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageTests = filteredTests.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredTests.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredTests.length);

  const openAddModal = () => {
    setForm(EMPTY_FORM);
    setFormError("");
    setIsAddOpen(true);
  };

  const updateField = (event) => {
    const { name, value } = event.target;
    setFormError("");
    setForm((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");
    const price = Number(form.price);
    const offerPrice = form.offerPrice === "" ? null : Number(form.offerPrice);
    if (!Number.isFinite(price) || price < 0) {
      setFormError("Enter a valid test price.");
      return;
    }
    if (offerPrice !== null && (!Number.isFinite(offerPrice) || offerPrice < 0 || offerPrice > price)) {
      setFormError("Offer price must be zero or more and cannot exceed the test price.");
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
      setIsAddOpen(false);
      setCurrentPage(1);
      toast.success(data.message || "Lab test added.");
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not add the lab test.";
      setFormError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <section
        className="relative overflow-hidden rounded-[22px] border border-white/90 p-5 ring-1 ring-[#00877F]/15 sm:p-6"
        style={{
          background: "linear-gradient(125deg, #082B59 0%, #0A5273 54%, #00877F 100%)",
          boxShadow: "0 18px 40px -22px rgba(8, 43, 89, 0.42), 0 8px 20px -12px rgba(0, 135, 127, 0.3)",
        }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-48 w-72 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex items-center gap-3.5">
          <div className="flex items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-[#8FF3E7]">
              <FlaskConical className="h-6 w-6" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]">Laboratory management</p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-white sm:text-2xl">Lab Test Catalog</h2>
              <p className="mt-1 text-xs text-white/75">
                {hospitalName || "Your hospital"} · {hospitalId || "Hospital ID unavailable"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {loadError && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {loadError}
        </p>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={FlaskConical}
          label="Total Tests"
          tone="teal"
          trend="Available in this hospital"
          value={loading ? "—" : tests.length}
        />
        <GlassMetric
          icon={Activity}
          label="Test Types"
          tone="blue"
          trend="Blood, urine & diagnostics"
          value={loading ? "—" : typeCount}
        />
        <GlassMetric
          icon={BadgePercent}
          label="Offer Prices"
          tone="cyan"
          trend="Discounted tests"
          value={loading ? "—" : offerCount}
        />
        <GlassMetric
          icon={UsersRound}
          label="Lab Technicians"
          tone="navyTeal"
          trend="Contributed to this catalog"
          value={loading ? "—" : technicianCount}
        />
      </section>

      <section
        className="relative z-20 rounded-[20px] border border-white/90 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-5"
        style={{
          background: "linear-gradient(135deg, rgba(232,241,252,0.48) 0%, rgba(255,255,255,0.97) 50%, rgba(215,245,240,0.58) 100%)",
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -10px rgba(0, 135, 127, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
            <label className="flex h-10 w-full min-w-[220px] items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/95 px-4 shadow-[0_2px_8px_-4px_rgba(8,43,89,0.09)] transition focus-within:border-[#00877F] focus-within:ring-4 focus-within:ring-[#00A99D]/15 sm:w-72">
              <Search className="h-4 w-4 shrink-0 text-[#00877F]" strokeWidth={2} />
              <input
                aria-label="Search lab test catalog"
                className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search test, code, serial, technician..."
                value={query}
              />
              {query && (
                <button
                  aria-label="Clear search"
                  className="cursor-pointer text-slate-400 hover:text-[#082B59]"
                  onClick={() => {
                    setQuery("");
                    setCurrentPage(1);
                  }}
                  type="button"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
            <CustomFilterSelect
              icon={FlaskConical}
              label="Test type"
              onChange={(value) => {
                setTypeFilter(value);
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All test types" },
                ...TEST_TYPES.map((testType) => ({ value: testType, label: testType })),
              ]}
              value={typeFilter}
            />
            <CustomFilterSelect
              icon={CircleDollarSign}
              label="Pricing"
              onChange={(value) => {
                setOfferFilter(value);
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All prices" },
                { value: "offers", label: "Offer price" },
                { value: "no-offer", label: "Regular price" },
              ]}
              value={offerFilter}
            />
          </div>
          <button
            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
            onClick={openAddModal}
            type="button"
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            Add Lab Test
          </button>
        </div>
      </section>

      <section
        className="relative z-10 rounded-[20px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 backdrop-blur-md"
        style={{
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div className="flex flex-col justify-between gap-3 rounded-t-[20px] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73] shadow-[0_6px_12px_-6px_rgba(0,135,127,0.35)]">
              <FlaskConical className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Hospital Lab Tests</h3>
                <span className="text-xs font-medium text-slate-500">({filteredTests.length} tests)</span>
              </div>
              <p className="text-[11px] text-slate-500">Catalog entries created by technicians in this hospital.</p>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#087EBD]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#082B59]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#087EBD]" />
            {hospitalName || "Hospital"}
          </span>
        </div>

        <div className="px-4 pb-4 sm:px-5">
          <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] border-separate border-spacing-0 text-left">
                <thead className="bg-[#082B59]">
                  <tr>
                    {["Serial No.", "Test Code", "Test Name", "Type", "Price", "Offer Price", "Lab Technician", "Admin"].map((heading) => (
                      <th
                        className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.07em] text-white first:rounded-tl-2xl last:rounded-tr-2xl"
                        key={heading}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td className="px-5 py-12 text-center text-sm text-slate-500" colSpan={8}>
                        Loading hospital lab tests…
                      </td>
                    </tr>
                  ) : pageTests.map((test) => (
                    <tr className="group transition hover:bg-[#f2f6fb]" key={test.id}>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] font-bold text-[#00877F]">
                        {test.serialNumber}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] font-bold text-[#082B59]">
                        {test.testCode}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-3.5">
                        <p className="text-xs font-bold text-[#082B59]">{test.testName}</p>
                        <p className="mt-1 text-[10px] font-medium text-slate-500">Short form: {test.shortForm}</p>
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5">
                        <span className="rounded-full bg-[#e5f6f3] px-2.5 py-1 text-[10px] font-bold text-[#007a73]">{test.testType}</span>
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-[#082B59]">
                        {formatPrice(test.price)}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold">
                        {test.offerPrice !== null && test.offerPrice !== undefined
                          ? <span className="text-teal-700">{formatPrice(test.offerPrice)}</span>
                          : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-3.5">
                        <p className="text-xs font-semibold text-[#082B59]">{test.labTechnicianName}</p>
                        <p className="mt-1 font-mono text-[9px] text-slate-500">{test.labTechnicianId}</p>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-3.5">
                        <p className="text-xs font-semibold text-[#082B59]">{test.adminName || "—"}</p>
                        <p className="mt-1 font-mono text-[9px] text-slate-500">{test.adminUuid || "—"}</p>
                      </td>
                    </tr>
                  ))}
                  {!loading && !pageTests.length && (
                    <tr>
                      <td className="px-5 py-12 text-center text-sm text-slate-500" colSpan={8}>
                        {tests.length
                          ? "No lab tests match your search or filters."
                          : "No tests have been added for this hospital yet. Use Add Lab Test to create the first one."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="font-medium">Showing {firstRecord}–{lastRecord} of {filteredTests.length} tests</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label="Previous page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              type="button"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#00877F] to-[#00A99D] px-2.5 text-xs font-bold text-white shadow-sm">
              {safePage}
            </span>
            <span className="px-0.5 text-xs font-medium text-slate-500">of {pageCount}</span>
            <button
              aria-label="Next page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage >= pageCount}
              onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
              type="button"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <PageSizePicker
              onChange={(nextSize) => {
                setPageSize(nextSize);
                setCurrentPage(1);
              }}
              value={pageSize}
            />
          </div>
        </div>
      </section>

      {isAddOpen && (
        <FormModal
          className="max-w-3xl"
          footer={(
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-slate-200/90 bg-white px-5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                onClick={() => setIsAddOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="h-10 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={saving}
                form="lab-test-create-form"
                type="submit"
              >
                {saving ? "Adding test..." : "Save Test"}
              </button>
            </div>
          )}
          icon={FlaskConical}
          kicker="Laboratory management"
          onClose={() => setIsAddOpen(false)}
          subtitle={`Add a test for ${hospitalName || "your hospital"}.`}
          title="Add Lab Test"
        >
          <form className="space-y-4 p-5 sm:p-6" id="lab-test-create-form" onSubmit={submit}>
            {formError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
                {formError}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#082B59]">
                Test Type
                <select className={`${inputClass} mt-1.5 bg-white`} name="testType" onChange={updateField} required value={form.testType}>
                  <option value="">Select test type</option>
                  {TEST_TYPES.map((testType) => <option key={testType} value={testType}>{testType}</option>)}
                </select>
              </label>
              <label className="block text-xs font-semibold text-[#082B59]">
                Test Name
                <input className={`${inputClass} mt-1.5 bg-white`} maxLength={191} name="testName" onChange={updateField} placeholder="e.g. Hb test" required value={form.testName} />
              </label>
              <label className="block text-xs font-semibold text-[#082B59]">
                Test Code
                <input className={`${inputClass} mt-1.5 bg-white`} maxLength={64} name="testCode" onChange={updateField} placeholder="e.g. BLD-HB" required value={form.testCode} />
              </label>
              <label className="block text-xs font-semibold text-[#082B59]">
                Short Form
                <input className={`${inputClass} mt-1.5 bg-white`} maxLength={80} name="shortForm" onChange={updateField} placeholder="e.g. Hb" required value={form.shortForm} />
              </label>
              <label className="block text-xs font-semibold text-[#082B59]">
                Serial Number
                <input className={`${inputClass} mt-1.5 bg-white`} maxLength={64} name="serialNumber" onChange={updateField} placeholder="e.g. 001" required value={form.serialNumber} />
              </label>
              <label className="block text-xs font-semibold text-[#082B59]">
                Price (₹)
                <input className={`${inputClass} mt-1.5 bg-white`} min="0" name="price" onChange={updateField} required step="0.01" type="number" value={form.price} />
              </label>
              <label className="block text-xs font-semibold text-[#082B59]">
                Offer Price (₹)
                <input className={`${inputClass} mt-1.5 bg-white`} max={form.price || undefined} min="0" name="offerPrice" onChange={updateField} placeholder="Optional" step="0.01" type="number" value={form.offerPrice} />
              </label>
            </div>
          </form>
        </FormModal>
      )}
    </div>
  );
}
