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
  country: "",
  perKmCharge: "",
  freeDeliveryMinimum: "",
  maxDeliveryDistance: "",
  latitude: "",
  longitude: "",
  deliveryArea: "Local",
  estimatedDelivery: "",
};

const inputClass =
  "w-full rounded-xl border border-[#3B075B]/15 bg-[#FCF9FF] px-3.5 py-2.5 text-sm font-medium text-[#26033D] outline-none transition placeholder:text-[#9684A3] hover:border-[#3B075B]/30 focus:border-[#D4A017] focus:bg-white focus:ring-4 focus:ring-[#D4A017]/15 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400";
const labelClass =
  "block text-[11px] font-bold uppercase tracking-[0.14em] text-[#563B65]";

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
    let active = true;
    Promise.all([
      api.get("/receipt-settings"),
      api.get("/users/me"),
    ])
      .then(async ([receiptResponse, meResponse]) => {
        const data = receiptResponse.data;
        if (!active) return;
        setReceiptSettings(data);
        const branchId = meResponse.data?.branch_id;
        let resolvedBranch = null;
        if (branchId) {
          try {
            const { data: branch } = await api.get(`/branches/${branchId}`);
            resolvedBranch = branch;
          } catch (error) {
            console.error("Failed to load shop branch:", error);
          }
        }
        if (!resolvedBranch) {
          try {
            const { data: branches } = await api.get("/branches");
            const list = Array.isArray(branches)
              ? branches
              : (Array.isArray(branches?.shops) ? branches.shops : (branches?.branches || []));
            resolvedBranch = list.find((item) => item.status === "active" || item.status === "Active") || list[0] || null;
          } catch (error) {
            console.error("Failed to load branch list:", error);
          }
        }
        if (!active) return;
        const resolvedBranchName =
          resolvedBranch?.shopName ||
          resolvedBranch?.shop_name ||
          meResponse.data?.shop_name ||
          data.businessName ||
          data.storeName ||
          "";
        setBranchName(resolvedBranchName);
        setForm({
          ...EMPTY_DELIVERY,
          storeName: resolvedBranchName,
          address: resolvedBranch?.address || data.address || "",
          city: resolvedBranch?.city || data.shopLocation?.city || data.city || "",
          district: resolvedBranch?.district || data.shopLocation?.district || data.district || "",
          state: resolvedBranch?.state || data.shopLocation?.state || data.state || "",
          country: resolvedBranch?.country || data.shopLocation?.country || data.country || "India",
          pincode: resolvedBranch?.pincode || resolvedBranch?.pin_code || data.shopLocation?.pincode || data.pincode || "",
          latitude: data.shopLocation?.latitude ?? data.latitude ?? "",
          longitude: data.shopLocation?.longitude ?? data.longitude ?? "",
          ...(data.delivery || {}),
        });
      })
      .catch((error) =>
        toast.error(
          error.response?.data?.message || "Could not load delivery settings."
        )
      )
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateField = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
  };

  const useCurrentLocation = async () => {
    if (!navigator.geolocation) {
      toast.error("Location is not supported by this browser.");
      return;
    }
    setGettingLocation(true);
    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 60000,
        });
      });
      const latitude = position.coords.latitude.toFixed(7);
      const longitude = position.coords.longitude.toFixed(7);
      setForm((current) => ({ ...current, latitude, longitude }));
      try {
        const details = await fetchCurrentAddressDetails();
        setForm((current) => ({
          ...current,
          address: details.address || current.address,
          city: details.city || current.city,
          district: details.district || current.district,
          state: details.state || current.state,
          country: details.country || current.country,
        }));
        toast.success("Store coordinates and address filled.");
      } catch {
        toast.success(
          "Coordinates filled. Address details can be entered manually."
        );
      }
    } catch (error) {
      const messages = {
        1: "Location permission was denied.",
        2: "Your current location is unavailable.",
        3: "Location request timed out.",
      };
      toast.error(messages[error.code] || "Unable to get your current location.");
    } finally {
      setGettingLocation(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const numericFields = [
      "perKmCharge",
      "freeDeliveryMinimum",
      "maxDeliveryDistance",
    ];
    if (
      numericFields.some(
        (name) =>
          form[name] !== "" &&
          (!Number.isFinite(Number(form[name])) || Number(form[name]) < 0)
      )
    ) {
      toast.error("Delivery charges and distance limits must be non-negative.");
      return;
    }
    if (Number(form.maxDeliveryDistance || 0) > 20015) {
      toast.error("Maximum delivery distance cannot exceed 20,015 km.");
      return;
    }
    if (
      !form.estimatedDelivery.trim() ||
      form.estimatedDelivery.trim().length > 100
    ) {
      toast.error("Estimated delivery must be 1 to 100 characters.");
      return;
    }
    if ((form.latitude === "") !== (form.longitude === "")) {
      toast.error("Enter both latitude and longitude.");
      return;
    }
    if (
      form.latitude !== "" &&
      (Number(form.latitude) < -90 || Number(form.latitude) > 90)
    ) {
      toast.error("Latitude must be between -90 and 90.");
      return;
    }
    if (
      form.longitude !== "" &&
      (Number(form.longitude) < -180 || Number(form.longitude) > 180)
    ) {
      toast.error("Longitude must be between -180 and 180.");
      return;
    }
    setSaving(true);
    try {
      const shopLocation = {
        city: form.city,
        district: form.district,
        state: form.state,
        country: form.country,
        latitude: form.latitude,
        longitude: form.longitude,
      };
      const { data } = await api.put("/receipt-settings", {
        ...receiptSettings,
        businessName: form.storeName,
        address: form.address,
        shopLocation,
        delivery: form,
      });
      setReceiptSettings(data);
      toast.success("Delivery & service charge settings saved.");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Could not save delivery settings."
      );
    } finally {
      setSaving(false);
    }
  };

  const renderNumberField = (
    name,
    label,
    placeholder,
    { min = 0, step = "0.01", prefix, suffix, disabled = false } = {}
  ) => (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <div className="relative mt-1.5">
        {prefix && (
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#6A1686]">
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
          className={`${inputClass} ${prefix ? "pl-8" : ""} ${
            suffix ? "pr-11" : ""
          }`}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#7A6889]">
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
    <div className="mx-auto max-w-[1400px] space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* ========== HERO HEADER ========== */}
      <header className="admin-dash-inventory-card relative isolate overflow-hidden rounded-3xl border px-6 py-6 text-white sm:px-8 sm:py-7">
        <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-[#FFD76A]/18 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-14 left-1/4 h-36 w-36 rounded-full bg-[#6A1686]/45 blur-3xl" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-28 h-72 w-72 rounded-full border border-[#FFD76A]/12"
        />

        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/admin/settings"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F8E7C2]/25 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F8E7C2] backdrop-blur-md transition hover:border-[#FFD76A]/55 hover:bg-white/18 hover:text-[#FFD76A]"
              >
                <FiArrowLeft size={12} /> Back to Settings
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD76A]/35 bg-[#D4A017]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFD76A]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FFD76A]" />
                Logistics &amp; Charges
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-black tracking-tight sm:text-3xl">
              Delivery &amp;{" "}
              <span className="admin-dash-gold-text">Service Charges</span>
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-[#F8E7C2]/80 sm:text-sm">
              Set delivery rates per kilometre, free-delivery thresholds,
              service radius, and estimated delivery windows.
            </p>
          </div>

          {hasCoords && (
            <div className="inline-flex items-center gap-2.5 self-start rounded-2xl border border-[#F8E7C2]/20 bg-white/10 px-4 py-2.5 backdrop-blur-md sm:self-auto">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFD76A]/20 text-[#FFD76A]">
                <FiGlobe size={16} />
              </span>
              <div className="text-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#F8E7C2]/70">
                  Origin Coordinates
                </p>
                <p className="font-mono font-bold text-white">
                  {Number(form.latitude).toFixed(4)},{" "}
                  {Number(form.longitude).toFixed(4)}
                </p>
              </div>
            </div>
          )}
        </div>
      </header>

      {loading ? (
        <div
          className="admin-dash-panel flex flex-col items-center justify-center gap-3 rounded-2xl border py-24"
          role="status"
        >
          <span className="h-10 w-10 animate-spin rounded-full border-4 border-[#3B075B]/15 border-t-[#D4A017]" />
          <p className="text-xs font-bold uppercase tracking-widest text-[#7A6889]">
            Loading delivery settings...
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]"
        >
          {/* ========== LEFT: STRUCTURED SECTIONS ========== */}
          <div className="min-w-0 space-y-5">
            {/* Section 1: Store Origin & Address */}
            <section className="admin-dash-panel overflow-hidden rounded-2xl border">
              <div className="admin-dash-panel-head flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#26033D] to-[#50066F] text-[#FFD76A] shadow-sm">
                    <FiMapPin size={18} />
                  </span>
                  <div>
                    <h2 className="text-base font-extrabold text-[#26033D]">
                      Store Dispatch Origin
                    </h2>
                    <p className="mt-0.5 text-xs text-[#6B5B78]">
                      Starting address and GPS pin used for distance pricing.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={useCurrentLocation}
                  disabled={gettingLocation || saving}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#3B075B]/20 bg-white px-3.5 py-2 text-xs font-extrabold text-[#3B075B] shadow-xs transition hover:border-[#3B075B] hover:bg-gradient-to-r hover:from-[#26033D] hover:to-[#50066F] hover:text-[#FFD76A] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {gettingLocation ? (
                    <LoaderCircle size={15} className="animate-spin" />
                  ) : (
                    <LocateFixed size={15} />
                  )}
                  <span>
                    {gettingLocation
                      ? "Getting location..."
                      : "Use Current Location"}
                  </span>
                </button>
              </div>

              <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
                <label className="block">
                  <span className={labelClass}>Shop Name</span>
                  <input
                    readOnly
                    value={branchName || form.storeName}
                    placeholder="Shop name from Ice Branch"
                    className={`${inputClass} mt-1.5 cursor-not-allowed bg-[#3B075B]/[0.04]`}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>Shop Street Address</span>
                  <input
                    value={form.address}
                    onChange={(event) =>
                      updateField("address", event.target.value)
                    }
                    placeholder="Enter shop street address"
                    className={`${inputClass} mt-1.5`}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>City</span>
                  <input
                    value={form.city}
                    onChange={(event) => updateField("city", event.target.value)}
                    placeholder="e.g. Chennai"
                    className={`${inputClass} mt-1.5`}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>District</span>
                  <input
                    value={form.district}
                    onChange={(event) =>
                      updateField("district", event.target.value)
                    }
                    placeholder="e.g. Chennai"
                    className={`${inputClass} mt-1.5`}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>State</span>
                  <input
                    value={form.state}
                    onChange={(event) =>
                      updateField("state", event.target.value)
                    }
                    placeholder="e.g. Tamil Nadu"
                    className={`${inputClass} mt-1.5`}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>Country</span>
                  <input
                    value={form.country}
                    onChange={(event) =>
                      updateField("country", event.target.value)
                    }
                    placeholder="e.g. India"
                    className={`${inputClass} mt-1.5`}
                  />
                </label>

                {renderNumberField("latitude", "Store Latitude", "e.g. 13.0827", {
                  min: -90,
                  step: "any",
                })}
                {renderNumberField(
                  "longitude",
                  "Store Longitude",
                  "e.g. 80.2707",
                  { min: -180, step: "any" }
                )}
              </div>
            </section>

            {/* Section 2: Pricing, Distance & SLA */}
            <section className="admin-dash-panel overflow-hidden rounded-2xl border">
              <div className="admin-dash-panel-head flex items-center gap-3 border-b px-5 py-4 sm:px-6">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-sky-500 text-white shadow-sm">
                  <FiTruck size={18} />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-[#26033D]">
                    Rates, Distance &amp; Coverage
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B5B78]">
                    Control how standard delivery fees and zones are computed.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3 sm:p-6">
                {renderNumberField(
                  "perKmCharge",
                  "Delivery Rate / KM",
                  "e.g. 15",
                  { prefix: "₹" }
                )}
                {renderNumberField(
                  "freeDeliveryMinimum",
                  "Free Delivery Min",
                  "e.g. 499 (0 disables)",
                  { prefix: "₹" }
                )}
                {renderNumberField(
                  "maxDeliveryDistance",
                  "Max Distance",
                  "e.g. 15 (0 disables)",
                  { step: "0.1", suffix: "km" }
                )}

                <label className="block sm:col-span-1">
                  <span className={labelClass}>Service Area</span>
                  <div className="relative mt-1.5">
                    <select
                      value={form.deliveryArea}
                      onChange={(event) =>
                        updateField("deliveryArea", event.target.value)
                      }
                      className={`${inputClass} cursor-pointer appearance-none pr-10`}
                    >
                      <option>Local</option>
                      <option>City</option>
                      <option>Custom radius</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B5B78]" />
                  </div>
                </label>

                <label className="block sm:col-span-2">
                  <span className={labelClass}>
                    Estimated Delivery Time{" "}
                    <span className="text-rose-500">*</span>
                  </span>
                  <input
                    value={form.estimatedDelivery}
                    onChange={(event) =>
                      updateField("estimatedDelivery", event.target.value)
                    }
                    placeholder="e.g. 30–45 mins within city"
                    className={`${inputClass} mt-1.5`}
                  />
                </label>
              </div>
            </section>


            {/* Bottom Action Bar */}
            <div className="admin-dash-panel flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center">
              <Link
                to="/admin/settings"
                className="inline-flex items-center justify-center rounded-xl border border-[#3B075B]/20 px-4 py-2.5 text-xs font-bold text-[#563B65] transition hover:bg-[#FAF7FC]"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="admin-dash-cta-gold inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60"
              >
                <FiSave size={15} />
                {saving ? "Saving..." : "Save Delivery Settings"}
              </button>
            </div>
          </div>

          {/* ========== RIGHT: STICKY LIVE SUMMARY ========== */}
          <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
            <div className="admin-dash-inventory-card relative overflow-hidden rounded-2xl border p-5 text-white">
              <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#FFD76A]/18 blur-2xl" />
              <div className="relative">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD76A]/35 bg-[#D4A017]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFD76A]">
                  <FiTruck size={11} /> Live Rate Summary
                </span>
                <p className="mt-3 text-3xl font-black tracking-tight tabular-nums">
                  {formatInr(rateNum)}
                  <span className="ml-1 text-sm font-semibold text-[#F8E7C2]/75">
                    / km
                  </span>
                </p>
                <p className="mt-1 text-xs text-[#F8E7C2]/80">
                  Area: <strong className="text-white">{form.deliveryArea}</strong>
                </p>

                <dl className="mt-5 space-y-2.5 border-t border-[#F8E7C2]/15 pt-4 text-xs">
                  <div className="flex items-center justify-between">
                    <dt className="text-[#F8E7C2]/70">Free delivery above</dt>
                    <dd className="font-extrabold text-[#FFD76A] tabular-nums">
                      {freeMinNum > 0 ? formatInr(freeMinNum) : "Disabled"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#F8E7C2]/70">Max radius</dt>
                    <dd className="font-bold text-white tabular-nums">
                      {maxDistNum > 0 ? `${maxDistNum} km` : "Unlimited"}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="admin-dash-panel overflow-hidden rounded-2xl border p-5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#26033D]">
                <FiClock className="text-[#A66B00]" />
                <span>Sample 5 km Quote</span>
              </div>
              <div className="mt-3.5 space-y-2 rounded-xl border border-dashed border-[#3B075B]/20 bg-[#FAF7FC] p-3.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#6B5B78]">Standard (5 km)</span>
                  <span className="font-extrabold text-[#26033D] tabular-nums">
                    {formatInr(sampleFiveKm)}
                  </span>
                </div>
              </div>
              <p className="mt-3 text-[11px] font-medium text-[#6B5B78]">
                ETA:{" "}
                <strong className="text-[#26033D]">
                  {form.estimatedDelivery.trim() || "Not specified yet"}
                </strong>
              </p>
            </div>
          </aside>
        </form>
      )}
    </div>
  );
}
