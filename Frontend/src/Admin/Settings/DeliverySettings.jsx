import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiArrowLeft,
  FiClock,
  FiGlobe,
  FiMapPin,
  FiSave,
  FiTruck,
} from "react-icons/fi";
import { ChevronDown, LoaderCircle, LocateFixed } from "lucide-react";
import api from "../../api";
import { fetchCurrentAddressDetails } from "../../utils/geolocation";

const EMPTY_DELIVERY = {
  storeName: "",
  address: "",
  city: "",
  district: "",
  state: "",
  country: "India",
  pincode: "",
  perKmCharge: "",
  freeDeliveryMinimum: "",
  maxDeliveryDistance: "",
  latitude: "",
  longitude: "",
  deliveryArea: "Local",
  estimatedDelivery: "",
};

const inputClass =
  "superadmin-profile-input mt-2 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition disabled:cursor-not-allowed disabled:opacity-60";
const labelClass =
  "superadmin-profile-label block text-[10px] font-extrabold uppercase tracking-[0.12em]";

const formatInr = (value) =>
  `₹${(Number(value) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function DeliverySettings() {
  const [form, setForm] = useState(EMPTY_DELIVERY);
  const [receiptSettings, setReceiptSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [branchName, setBranchName] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      api.get("/receipt-settings", { signal: controller.signal }),
      api.get("/admin/dashboard", { signal: controller.signal }).catch((err) => {
        if (controller.signal.aborted) throw err;
        return null;
      }),
    ])
      .then(([receiptResponse, dashboardResponse]) => {
        if (controller.signal.aborted) return;
        const data = receiptResponse.data || {};
        const branch = dashboardResponse?.data?.data?.branch || null;
        setReceiptSettings(data);
        const resolvedName = branch?.name || data.delivery?.storeName || data.businessName || "";
        setBranchName(resolvedName);
        setForm({
          ...EMPTY_DELIVERY,
          storeName: resolvedName,
          address: data.delivery?.address || data.address || branch?.address || "",
          city: data.delivery?.city || data.shopLocation?.city || branch?.city || "",
          district: data.delivery?.district || data.shopLocation?.district || branch?.district || "",
          state: data.delivery?.state || data.shopLocation?.state || branch?.state || "",
          country: data.delivery?.country || data.shopLocation?.country || "India",
          pincode: data.delivery?.pincode || data.shopLocation?.pincode || branch?.pincode || "",
          latitude: data.delivery?.latitude ?? data.shopLocation?.latitude ?? "",
          longitude: data.delivery?.longitude ?? data.shopLocation?.longitude ?? "",
          ...(data.delivery || {}),
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        toast.error(error.response?.data?.message || "Could not load dispatch & service settings.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  const updateField = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
  };

  const useCurrentLocation = async () => {
    setGettingLocation(true);
    try {
      const details = await fetchCurrentAddressDetails();
      setForm((current) => ({
        ...current,
        latitude: String(details.latitude),
        longitude: String(details.longitude),
        address: details.address || current.address,
        city: details.city || current.city,
        district: details.district || current.district,
        state: details.state || current.state,
        country: details.country || current.country,
        pincode: details.pinCode || current.pincode,
      }));
      toast.success("Hospital dispatch coordinates and address filled.");
    } catch (error) {
      toast.error(error.message || "Unable to get your current location.");
    } finally {
      setGettingLocation(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const numericFields = ["perKmCharge", "freeDeliveryMinimum", "maxDeliveryDistance"];
    if (
      numericFields.some(
        (name) =>
          form[name] !== "" &&
          (!Number.isFinite(Number(form[name])) || Number(form[name]) < 0),
      )
    ) {
      toast.error("Service charges and distance limits must be non-negative.");
      return;
    }
    if (Number(form.maxDeliveryDistance || 0) > 20015) {
      toast.error("Maximum service distance cannot exceed 20,015 km.");
      return;
    }
    if (!form.estimatedDelivery.trim() || form.estimatedDelivery.trim().length > 100) {
      toast.error("Estimated delivery/arrival time must be 1 to 100 characters.");
      return;
    }
    if ((form.latitude === "") !== (form.longitude === "")) {
      toast.error("Enter both latitude and longitude.");
      return;
    }
    if (form.latitude !== "" && (Number(form.latitude) < -90 || Number(form.latitude) > 90)) {
      toast.error("Latitude must be between -90 and 90.");
      return;
    }
    if (form.longitude !== "" && (Number(form.longitude) < -180 || Number(form.longitude) > 180)) {
      toast.error("Longitude must be between -180 and 180.");
      return;
    }

    setSaving(true);
    try {
      const shopLocation = {
        ...(receiptSettings?.shopLocation || {}),
        city: form.city,
        district: form.district,
        state: form.state,
        country: form.country,
        pincode: form.pincode || receiptSettings?.shopLocation?.pincode || "",
        latitude: form.latitude,
        longitude: form.longitude,
      };
      const { data } = await api.put("/receipt-settings", {
        ...receiptSettings,
        businessName: form.storeName || receiptSettings?.businessName,
        address: form.address,
        shopLocation,
        delivery: form,
      });
      setReceiptSettings(data);
      toast.success("Delivery & service charge settings saved.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save delivery & service settings.");
    } finally {
      setSaving(false);
    }
  };

  const renderNumberField = (
    name,
    label,
    placeholder,
    { min = 0, step = "0.01", prefix, suffix, disabled = false } = {},
  ) => (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <div className="relative">
        {prefix && (
          <span className="superadmin-header-accent-text pointer-events-none absolute left-3.5 top-1/2 mt-1 -translate-y-1/2 text-sm font-black">
            {prefix}
          </span>
        )}
        <input
          type="number"
          min={min}
          step={step}
          disabled={disabled}
          value={form[name]}
          onChange={(event) => updateField(name, event.target.value)}
          placeholder={placeholder}
          className={`${inputClass} ${prefix ? "pl-8" : ""} ${suffix ? "pr-11" : ""}`}
        />
        {suffix && (
          <span className="superadmin-text-subtle pointer-events-none absolute right-3.5 top-1/2 mt-1 -translate-y-1/2 text-xs font-bold">
            {suffix}
          </span>
        )}
      </div>
    </label>
  );

  const hasCoords = form.latitude !== "" && form.longitude !== "";
  const rateNum = Number(form.perKmCharge || 0);
  const freeMinNum = Number(form.freeDeliveryMinimum || 0);
  const maxDistNum = Number(form.maxDeliveryDistance || 0);
  const sampleFiveKm = rateNum * 5;

  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-6 pb-10">
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-[28px] border p-6 sm:p-8">
        <div aria-hidden="true" className="superadmin-profile-hero-ring absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full border-[34px]" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-gold absolute -bottom-28 right-1/3 -z-10 h-56 w-56 rounded-full blur-3xl" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-primary absolute -left-20 -top-24 -z-10 h-64 w-64 rounded-full blur-3xl" />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/admin/settings"
                className="superadmin-hero-secondary-button inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition"
              >
                <FiArrowLeft size={12} />
                Back to Settings
              </Link>
              <span className="superadmin-profile-role-badge rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em]">
                Logistics &amp; Charges
              </span>
            </div>

            <h1 className="superadmin-profile-hero-name text-2xl font-black tracking-tight sm:text-4xl">
              Delivery &amp; <span className="superadmin-dashboard-accent">Service Charges</span>
            </h1>
            <p className="superadmin-profile-hero-email text-xs leading-relaxed sm:text-sm">
              Set pharmacy delivery and home-sample pickup rates per kilometre, free-delivery thresholds, service radius, and ETA windows.
            </p>
          </div>

          {hasCoords && (
            <div className="superadmin-settings-hero-pill flex min-w-[230px] items-center gap-3.5 rounded-2xl border px-4 py-3.5 backdrop-blur-md">
              <span className="superadmin-profile-code-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <FiGlobe size={20} />
              </span>
              <div>
                <p className="superadmin-profile-hero-meta text-[10px] font-bold uppercase tracking-[0.14em]">
                  Origin Coordinates
                </p>
                <p className="superadmin-profile-hero-name mt-0.5 font-mono text-sm font-black">
                  {Number(form.latitude).toFixed(4)}, {Number(form.longitude).toFixed(4)}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {loading ? (
        <div role="status" className="superadmin-dashboard-panel space-y-5 rounded-3xl border p-6">
          <div className="superadmin-skeleton h-48 animate-pulse rounded-2xl" />
          <div className="superadmin-skeleton h-32 animate-pulse rounded-2xl" />
          <p className="superadmin-text-muted flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest">
            <LoaderCircle size={15} className="animate-spin" />
            Loading delivery &amp; service settings...
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]"
        >
          <div className="min-w-0 space-y-5">
            <section className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6">
              <div className="superadmin-divider mb-5 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <div className="flex items-center gap-3">
                  <span className="superadmin-metric-forest flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                    <FiMapPin size={19} />
                  </span>
                  <div>
                    <h2 className="superadmin-heading text-base font-extrabold tracking-tight">
                      Hospital Dispatch Origin
                    </h2>
                    <p className="superadmin-text-muted mt-0.5 text-xs">
                      Starting address and GPS pin used for distance-based charges.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={useCurrentLocation}
                  disabled={gettingLocation || saving}
                  className="superadmin-action-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {gettingLocation ? (
                    <LoaderCircle size={14} className="animate-spin" />
                  ) : (
                    <LocateFixed size={14} />
                  )}
                  <span>{gettingLocation ? "Getting location..." : "Use Current Location"}</span>
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={labelClass}>Hospital / Branch Name</span>
                  <input
                    readOnly
                    value={branchName || form.storeName}
                    placeholder="Synced from hospital branch"
                    className="superadmin-profile-input-readonly mt-2 w-full cursor-not-allowed rounded-xl border px-3.5 py-2.5 text-sm font-semibold outline-none"
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>Street Address</span>
                  <input
                    value={form.address}
                    onChange={(event) => updateField("address", event.target.value)}
                    placeholder="Enter hospital street address"
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>City</span>
                  <input
                    value={form.city}
                    onChange={(event) => updateField("city", event.target.value)}
                    placeholder="e.g. Chennai"
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>District</span>
                  <input
                    value={form.district}
                    onChange={(event) => updateField("district", event.target.value)}
                    placeholder="e.g. Chennai"
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>State</span>
                  <input
                    value={form.state}
                    onChange={(event) => updateField("state", event.target.value)}
                    placeholder="e.g. Tamil Nadu"
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>Country</span>
                  <input
                    value={form.country}
                    onChange={(event) => updateField("country", event.target.value)}
                    placeholder="e.g. India"
                    className={inputClass}
                  />
                </label>

                {renderNumberField("latitude", "Origin Latitude", "e.g. 13.0827", {
                  min: -90,
                  step: "any",
                })}
                {renderNumberField("longitude", "Origin Longitude", "e.g. 80.2707", {
                  min: -180,
                  step: "any",
                })}
              </div>
            </section>

            <section className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6">
              <div className="superadmin-divider mb-5 flex items-center gap-3 border-b pb-4">
                <span className="superadmin-metric-slate flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                  <FiTruck size={19} />
                </span>
                <div>
                  <h2 className="superadmin-heading text-base font-extrabold tracking-tight">
                    Rates, Distance &amp; Coverage
                  </h2>
                  <p className="superadmin-text-muted mt-0.5 text-xs">
                    Control how pharmacy delivery and home-care service fees are calculated.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {renderNumberField("perKmCharge", "Rate / KM", "e.g. 15", { prefix: "₹" })}
                {renderNumberField("freeDeliveryMinimum", "Free Delivery Min", "e.g. 499 (0 disables)", {
                  prefix: "₹",
                })}
                {renderNumberField("maxDeliveryDistance", "Max Distance", "e.g. 15 (0 disables)", {
                  step: "0.1",
                  suffix: "km",
                })}

                <label className="block sm:col-span-1">
                  <span className={labelClass}>Service Area</span>
                  <div className="relative">
                    <select
                      value={form.deliveryArea}
                      onChange={(event) => updateField("deliveryArea", event.target.value)}
                      className={`${inputClass} cursor-pointer appearance-none pr-10`}
                    >
                      <option>Local</option>
                      <option>City</option>
                      <option>Custom radius</option>
                    </select>
                    <ChevronDown className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 mt-1 h-4 w-4 -translate-y-1/2" />
                  </div>
                </label>

                <label className="block sm:col-span-2">
                  <span className={labelClass}>
                    Estimated Service Window <span className="text-[var(--color-danger)]">*</span>
                  </span>
                  <input
                    value={form.estimatedDelivery}
                    onChange={(event) => updateField("estimatedDelivery", event.target.value)}
                    placeholder="e.g. 30–45 mins within city"
                    className={inputClass}
                  />
                </label>
              </div>
            </section>

            <div className="superadmin-dashboard-panel flex flex-col justify-between gap-3 rounded-3xl border p-4 sm:flex-row sm:items-center sm:px-6">
              <Link
                to="/admin/settings"
                className="superadmin-action-pill inline-flex items-center justify-center rounded-xl border px-4 py-2.5 text-xs font-bold transition"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="superadmin-profile-primary-btn inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60"
              >
                {saving ? <LoaderCircle size={14} className="animate-spin" /> : <FiSave size={15} />}
                {saving ? "Saving..." : "Save Service Settings"}
              </button>
            </div>
          </div>

          <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
            <div className="superadmin-profile-hero relative overflow-hidden rounded-3xl border p-6">
              <div aria-hidden="true" className="superadmin-profile-hero-glow-gold pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-2xl" />
              <div className="relative">
                <span className="superadmin-profile-role-badge inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em]">
                  <FiTruck size={11} /> Live Rate Summary
                </span>
                <p className="superadmin-profile-hero-name mt-3 text-3xl font-black tracking-tight tabular-nums">
                  {formatInr(rateNum)}
                  <span className="superadmin-profile-hero-email ml-1 text-sm font-semibold">/ km</span>
                </p>
                <p className="superadmin-profile-hero-email mt-1 text-xs">
                  Area: <strong className="superadmin-profile-hero-name">{form.deliveryArea}</strong>
                </p>

                <dl className="mt-5 space-y-2.5 border-t border-white/15 pt-4 text-xs">
                  <div className="flex items-center justify-between">
                    <dt className="superadmin-profile-hero-meta">Free delivery above</dt>
                    <dd className="superadmin-dashboard-accent font-extrabold tabular-nums">
                      {freeMinNum > 0 ? formatInr(freeMinNum) : "Disabled"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="superadmin-profile-hero-meta">Max radius</dt>
                    <dd className="superadmin-profile-hero-name font-bold tabular-nums">
                      {maxDistNum > 0 ? `${maxDistNum} km` : "Unlimited"}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="superadmin-dashboard-panel rounded-3xl border p-5">
              <div className="superadmin-heading flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
                <FiClock className="superadmin-header-accent-text" />
                <span>Sample 5 km Quote</span>
              </div>
              <div className="mt-3.5 space-y-2 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-xs">
                <div className="flex justify-between">
                  <span className="superadmin-text-muted">Standard (5 km)</span>
                  <span className="superadmin-heading font-extrabold tabular-nums">
                    {formatInr(sampleFiveKm)}
                  </span>
                </div>
              </div>
              <p className="superadmin-text-muted mt-3 text-[11px] font-medium">
                ETA:{" "}
                <strong className="superadmin-heading">
                  {form.estimatedDelivery.trim() || "Not specified yet"}
                </strong>
              </p>
            </div>
          </aside>
        </form>
      )}
    </main>
  );
}
