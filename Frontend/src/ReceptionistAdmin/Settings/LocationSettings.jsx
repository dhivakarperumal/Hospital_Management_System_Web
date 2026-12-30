import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiArrowLeft,
  FiCrosshair,
  FiGlobe,
  FiMapPin,
  FiSave,
} from "react-icons/fi";
import { LoaderCircle } from "lucide-react";
import api from "../../api";
import { fetchCurrentAddressDetails } from "../../utils/geolocation";

const EMPTY_LOCATION = {
  city: "",
  district: "",
  state: "",
  country: "India",
  pincode: "",
  latitude: "",
  longitude: "",
  attendanceRadiusMeters: 300,
};

const inputClass =
  "superadmin-profile-input mt-2 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition";
const readOnlyInputClass =
  "superadmin-profile-input-readonly mt-2 w-full cursor-not-allowed rounded-xl border px-3.5 py-2.5 text-sm font-semibold outline-none";
const labelClass =
  "superadmin-profile-label block text-[10px] font-extrabold uppercase tracking-[0.12em]";

const LocationSettings = () => {
  const [address, setAddress] = useState("");
  const [shopLocation, setShopLocation] = useState(EMPTY_LOCATION);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fetchingLocation, setFetchingLocation] = useState(false);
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
        setSettings(data);
        setBranchName(branch?.name || data.businessName || "");
        setAddress(data.address || branch?.address || "");
        setShopLocation({
          ...EMPTY_LOCATION,
          ...(data.shopLocation || {}),
          city: data.shopLocation?.city || branch?.city || "",
          district: data.shopLocation?.district || branch?.district || "",
          state: data.shopLocation?.state || branch?.state || "",
          country: data.shopLocation?.country || "India",
          pincode: data.shopLocation?.pincode || branch?.pincode || "",
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load hospital location:", error);
        toast.error(error.response?.data?.message || "Could not load hospital location.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  const fetchLiveLocation = async () => {
    setFetchingLocation(true);
    try {
      const details = await fetchCurrentAddressDetails();
      const latitude = String(details.latitude);
      const longitude = String(details.longitude);
      const coordinateLabel = `${Number(latitude).toFixed(4)}, ${Number(longitude).toFixed(4)}`;
      const addressDetails = details.address === coordinateLabel ? "" : details.address || "";

      setAddress(addressDetails);
      setShopLocation((current) => ({
        city: details.city || "",
        district: details.district || "",
        state: details.state || "",
        country: details.country || "India",
        pincode: details.pinCode || "",
        latitude,
        longitude,
        attendanceRadiusMeters: current.attendanceRadiusMeters || 300,
      }));

      if (!addressDetails && !details.city && !details.state && !details.pinCode) {
        toast.error("Coordinates found, but address lookup failed. Enter the address manually.");
      } else if (!addressDetails || !details.city || !details.state || !details.pinCode) {
        toast.error("Location found. Review the address and fill any missing details.");
      } else {
        toast.success("Hospital address and location details fetched.");
      }
    } catch (error) {
      console.error("Failed to fetch live hospital address:", error);
      toast.error(error.message || "Could not fetch your live address.");
    } finally {
      setFetchingLocation(false);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!settings || saving) return;

    setSaving(true);
    try {
      const { data } = await api.put("/receipt-settings", {
        ...settings,
        address: address.trim(),
        shopLocation,
      });
      setSettings(data);
      setAddress(data.address || "");
      setShopLocation({ ...EMPTY_LOCATION, ...(data.shopLocation || {}) });
      toast.success("Hospital location saved.");
    } catch (error) {
      console.error("Failed to save hospital location:", error);
      toast.error(error.response?.data?.message || "Could not save hospital location.");
    } finally {
      setSaving(false);
    }
  };

  const hasCoords = Boolean(shopLocation.latitude && shopLocation.longitude);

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
                Branch Details
              </span>
            </div>

            <h1 className="superadmin-profile-hero-name text-2xl font-black tracking-tight sm:text-4xl">
              Hospital <span className="superadmin-dashboard-accent">Location</span>
            </h1>
            <p className="superadmin-profile-hero-email text-xs leading-relaxed sm:text-sm">
              Keep your hospital branch address, PIN code, and GPS coordinates up to date for patient bills and directions.
            </p>
          </div>

          {hasCoords && (
            <div className="superadmin-settings-hero-pill flex min-w-[230px] items-center gap-3.5 rounded-2xl border px-4 py-3.5 backdrop-blur-md">
              <span className="superadmin-profile-code-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <FiGlobe size={20} />
              </span>
              <div>
                <p className="superadmin-profile-hero-meta text-[10px] font-bold uppercase tracking-[0.14em]">
                  Saved Coordinates
                </p>
                <p className="superadmin-profile-hero-name mt-0.5 font-mono text-sm font-black">
                  {Number(shopLocation.latitude).toFixed(4)}, {Number(shopLocation.longitude).toFixed(4)}
                </p>
                <p className="superadmin-profile-hero-meta mt-0.5 text-[10px] font-bold">
                  Attendance radius: {shopLocation.attendanceRadiusMeters || 300}m
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="superadmin-dashboard-panel rounded-3xl border p-5 sm:p-6">
        <div className="superadmin-divider mb-5 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div className="flex items-center gap-3">
            <span className="superadmin-metric-forest flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
              <FiMapPin size={19} />
            </span>
            <div>
              <h2 className="superadmin-heading text-base font-extrabold tracking-tight">
                Current Hospital Address
              </h2>
              <p className="superadmin-text-muted mt-0.5 text-xs">
                Enter manually or detect address, city, state, PIN code, and coordinates automatically.
              </p>
            </div>
          </div>

          {settings && (
            <button
              type="button"
              onClick={fetchLiveLocation}
              disabled={fetchingLocation}
              className="superadmin-action-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold transition disabled:cursor-wait disabled:opacity-60"
            >
              <FiCrosshair size={14} className={fetchingLocation ? "animate-spin" : ""} />
              <span>{fetchingLocation ? "Fetching address..." : "Fetch Live Location"}</span>
            </button>
          )}
        </div>

        {loading ? (
          <div role="status" className="space-y-4 py-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="superadmin-skeleton h-14 animate-pulse rounded-xl" />
              <div className="superadmin-skeleton h-14 animate-pulse rounded-xl" />
            </div>
            <div className="superadmin-skeleton h-28 animate-pulse rounded-xl" />
            <p className="superadmin-text-muted flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest">
              <LoaderCircle size={15} className="animate-spin" />
              Loading hospital location...
            </p>
          </div>
        ) : settings ? (
          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className={labelClass}>Hospital / Branch Name</span>
                <input
                  readOnly
                  value={branchName || settings.businessName || "Q Techx Hospital"}
                  className={readOnlyInputClass}
                />
              </label>

              <label className="block sm:col-span-2">
                <span className={labelClass}>
                  Hospital Address <span className="text-[var(--color-danger)]">*</span>
                </span>
                <textarea
                  required
                  rows={3}
                  maxLength={400}
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  placeholder="Enter your hospital's full street address and landmark"
                  className={`${inputClass} resize-y`}
                />
              </label>

              <label className="block">
                <span className={labelClass}>City</span>
                <input
                  type="text"
                  maxLength={100}
                  value={shopLocation.city}
                  onChange={(event) =>
                    setShopLocation((current) => ({ ...current, city: event.target.value }))
                  }
                  placeholder="Enter city"
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className={labelClass}>State</span>
                <input
                  type="text"
                  maxLength={100}
                  value={shopLocation.state}
                  onChange={(event) =>
                    setShopLocation((current) => ({ ...current, state: event.target.value }))
                  }
                  placeholder="Enter state"
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className={labelClass}>District</span>
                <input
                  type="text"
                  maxLength={100}
                  value={shopLocation.district}
                  onChange={(event) =>
                    setShopLocation((current) => ({ ...current, district: event.target.value }))
                  }
                  placeholder="Enter district"
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className={labelClass}>Country</span>
                <input
                  type="text"
                  maxLength={100}
                  value={shopLocation.country}
                  onChange={(event) =>
                    setShopLocation((current) => ({ ...current, country: event.target.value }))
                  }
                  placeholder="Enter country"
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className={labelClass}>PIN Code</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  value={shopLocation.pincode}
                  onChange={(event) =>
                    setShopLocation((current) => ({ ...current, pincode: event.target.value }))
                  }
                  placeholder="Enter PIN code"
                  className={inputClass}
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={labelClass}>Latitude</span>
                  <input
                    type="number"
                    min="-90"
                    max="90"
                    step="any"
                    value={shopLocation.latitude}
                    onChange={(event) =>
                      setShopLocation((current) => ({ ...current, latitude: event.target.value }))
                    }
                    placeholder="13.0827"
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>Longitude</span>
                  <input
                    type="number"
                    min="-180"
                    max="180"
                    step="any"
                    value={shopLocation.longitude}
                    onChange={(event) =>
                      setShopLocation((current) => ({ ...current, longitude: event.target.value }))
                    }
                    placeholder="80.2707"
                    className={inputClass}
                  />
                </label>
              </div>

              <div className="block sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={labelClass}>
                    Attendance Geofence Radius (Meters)
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[200, 250, 300].map((preset) => {
                      const active = Number(shopLocation.attendanceRadiusMeters || 300) === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setShopLocation((current) => ({
                              ...current,
                              attendanceRadiusMeters: preset,
                            }))
                          }
                          className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold transition ${
                            active
                              ? "bg-[#00877F] text-white shadow-sm"
                              : "border border-slate-200 bg-white text-[#082B59] hover:border-[#00877F]/50"
                          }`}
                        >
                          {preset}m
                        </button>
                      );
                    })}
                  </div>
                </div>
                <input
                  type="number"
                  min="50"
                  max="1000"
                  step="10"
                  value={shopLocation.attendanceRadiusMeters ?? 300}
                  onChange={(event) =>
                    setShopLocation((current) => ({
                      ...current,
                      attendanceRadiusMeters: event.target.value,
                    }))
                  }
                  placeholder="300"
                  className={inputClass}
                />
                <p className="superadmin-text-muted mt-1.5 text-[11px]">
                  Employees can mark attendance only when their live GPS location is within this distance (recommended: 200m–300m) of the saved hospital coordinates.
                </p>
              </div>
            </div>

            <div className="superadmin-profile-tip-card rounded-2xl border px-4 py-3 text-xs leading-relaxed">
              Address lookup sends your current GPS coordinates to OpenStreetMap and BigDataCloud to populate nearby address details.
            </div>

            <div className="superadmin-divider flex flex-wrap items-center justify-end gap-3 border-t pt-5">
              <Link
                to="/admin/settings"
                className="superadmin-action-pill inline-flex items-center justify-center rounded-xl border px-4 py-2.5 text-xs font-bold transition"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="superadmin-profile-primary-btn inline-flex cursor-pointer items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? <LoaderCircle size={14} className="animate-spin" /> : <FiSave size={14} />}
                {saving ? "Saving..." : "Save Hospital Location"}
              </button>
            </div>
          </form>
        ) : (
          <div className="superadmin-profile-error-card rounded-2xl border py-10 text-center" role="alert">
            <p className="superadmin-profile-error-text text-sm font-bold">
              Unable to load hospital location.
            </p>
            <Link
              to="/admin/settings"
              className="superadmin-dashboard-link mt-3 inline-flex text-xs font-extrabold"
            >
              Back to Settings
            </Link>
          </div>
        )}
      </section>
    </main>
  );
};

export default LocationSettings;
