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
import api from "../../api";
import { fetchCurrentAddressDetails } from "../../utils/geolocation";

const EMPTY_LOCATION = {
  city: "",
  district: "",
  state: "",
  country: "",
  pincode: "",
  latitude: "",
  longitude: "",
};

const inputClass =
  "mt-1.5 w-full rounded-xl border border-[#3B075B]/15 bg-[#FCF9FF] px-3.5 py-2.5 text-sm font-medium text-[#26033D] outline-none transition placeholder:text-[#9684A3] hover:border-[#3B075B]/30 focus:border-[#D4A017] focus:bg-white focus:ring-4 focus:ring-[#D4A017]/15";
const readOnlyInputClass =
  "mt-1.5 w-full cursor-not-allowed rounded-xl border border-[#3B075B]/10 bg-[#3B075B]/[0.04] px-3.5 py-2.5 text-sm font-semibold text-[#6B5B78] outline-none";
const labelClass =
  "block text-[11px] font-bold uppercase tracking-[0.14em] text-[#563B65]";

const LocationSettings = () => {
  const [address, setAddress] = useState("");
  const [shopLocation, setShopLocation] = useState(EMPTY_LOCATION);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fetchingLocation, setFetchingLocation] = useState(false);
  const [branchName, setBranchName] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get("/receipt-settings"),
      api.get("/users/me"),
    ])
      .then(async ([receiptResponse, meResponse]) => {
        if (active) {
          const data = receiptResponse.data;
          setSettings(data);
          let resolvedBranch = null;
          const branchId = meResponse.data?.branch_id;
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
          const name = resolvedBranch?.shopName || resolvedBranch?.shop_name || meResponse.data?.shop_name || data.businessName || "";
          setBranchName(name);
          setAddress(resolvedBranch?.address || data.address || "");
          setShopLocation({
            ...EMPTY_LOCATION,
            ...(data.shopLocation || {}),
            city: resolvedBranch?.city || data.shopLocation?.city || data.city || "",
            district: resolvedBranch?.district || data.shopLocation?.district || data.district || "",
            state: resolvedBranch?.state || data.shopLocation?.state || data.state || "",
            country: resolvedBranch?.country || data.shopLocation?.country || data.country || "India",
            pincode: resolvedBranch?.pincode || resolvedBranch?.pin_code || data.shopLocation?.pincode || data.pincode || "",
          });
        }
      })
      .catch((error) => {
        console.error("Failed to load shop location:", error);
        toast.error(
          error.response?.data?.message || "Could not load shop location."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const fetchLiveLocation = async () => {
    setFetchingLocation(true);
    try {
      const details = await fetchCurrentAddressDetails();
      const latitude = String(details.latitude);
      const longitude = String(details.longitude);
      const coordinateLabel = `${Number(latitude).toFixed(4)}, ${Number(
        longitude
      ).toFixed(4)}`;
      const addressDetails =
        details.address === coordinateLabel ? "" : details.address || "";

      setAddress(addressDetails);
      setShopLocation({
        city: details.city || "",
        district: details.district || "",
        state: details.state || "",
        country: details.country || "",
        pincode: details.pinCode || "",
        latitude,
        longitude,
      });

      if (
        !addressDetails &&
        !details.city &&
        !details.state &&
        !details.pinCode
      ) {
        toast.error(
          "Coordinates were found, but the address lookup failed. Enter the address manually."
        );
      } else if (
        !addressDetails ||
        !details.city ||
        !details.state ||
        !details.pinCode
      ) {
        toast.error(
          "Location found. Review the address and fill any missing details."
        );
      } else {
        toast.success("Shop address and location details fetched.");
      }
    } catch (error) {
      console.error("Failed to fetch live shop address:", error);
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
      toast.success("Shop location saved.");
    } catch (error) {
      console.error("Failed to save shop location:", error);
      toast.error(
        error.response?.data?.message || "Could not save shop location."
      );
    } finally {
      setSaving(false);
    }
  };

  const hasCoords = Boolean(shopLocation.latitude && shopLocation.longitude);

  return (
    <div className="mx-auto max-w-[1360px] space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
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
                Shop Details
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-black tracking-tight sm:text-3xl">
              Shop <span className="admin-dash-gold-text">Location</span>
            </h1>
            <p className="mt-1 max-w-xl text-xs text-[#F8E7C2]/80 sm:text-sm">
              Keep your ice cream shop address, PIN code, and GPS coordinates up
              to date for receipts and customer directions.
            </p>
          </div>

          {hasCoords && (
            <div className="inline-flex items-center gap-2.5 self-start rounded-2xl border border-[#F8E7C2]/20 bg-white/10 px-4 py-2.5 backdrop-blur-md sm:self-auto">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFD76A]/20 text-[#FFD76A]">
                <FiGlobe size={16} />
              </span>
              <div className="text-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#F8E7C2]/70">
                  Saved Coordinates
                </p>
                <p className="font-mono font-bold text-white">
                  {Number(shopLocation.latitude).toFixed(4)},{" "}
                  {Number(shopLocation.longitude).toFixed(4)}
                </p>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ========== FORM CARD ========== */}
      <section className="admin-dash-panel overflow-hidden rounded-2xl border">
        <div className="admin-dash-panel-head flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#26033D] to-[#50066F] text-[#FFD76A] shadow-sm">
              <FiMapPin size={18} />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#26033D]">
                Current Shop Address
              </h2>
              <p className="mt-0.5 text-xs text-[#6B5B78]">
                Enter manually or detect address, city, state, PIN code, and
                coordinates automatically.
              </p>
            </div>
          </div>

          {settings && (
            <button
              type="button"
              onClick={fetchLiveLocation}
              disabled={fetchingLocation}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#3B075B]/20 bg-white px-3.5 py-2 text-xs font-extrabold text-[#3B075B] shadow-xs transition hover:border-[#3B075B] hover:bg-gradient-to-r hover:from-[#26033D] hover:to-[#50066F] hover:text-[#FFD76A] disabled:cursor-wait disabled:opacity-60"
            >
              <FiCrosshair
                size={14}
                className={fetchingLocation ? "animate-spin" : ""}
              />
              <span>
                {fetchingLocation ? "Fetching address..." : "Fetch Live Location"}
              </span>
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6">
          {loading ? (
            <div
              className="flex flex-col items-center justify-center gap-3 py-16 text-sm font-semibold text-[#6B5B78]"
              role="status"
            >
              <span className="h-9 w-9 animate-spin rounded-full border-4 border-[#3B075B]/15 border-t-[#D4A017]" />
              Loading shop location...
            </div>
          ) : settings ? (
            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className={labelClass}>Shop Name</span>
                  <input
                    readOnly
                    value={branchName || settings.businessName || ""}
                    className={readOnlyInputClass}
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className={labelClass}>
                    Shop Address <span className="text-rose-500">*</span>
                  </span>
                  <textarea
                    required
                    rows={3}
                    maxLength={400}
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder="Enter your shop's full street address and landmark"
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
                      setShopLocation((current) => ({
                        ...current,
                        city: event.target.value,
                      }))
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
                      setShopLocation((current) => ({
                        ...current,
                        state: event.target.value,
                      }))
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
                      setShopLocation((current) => ({
                        ...current,
                        district: event.target.value,
                      }))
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
                      setShopLocation((current) => ({
                        ...current,
                        country: event.target.value,
                      }))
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
                      setShopLocation((current) => ({
                        ...current,
                        pincode: event.target.value,
                      }))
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
                        setShopLocation((current) => ({
                          ...current,
                          latitude: event.target.value,
                        }))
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
                        setShopLocation((current) => ({
                          ...current,
                          longitude: event.target.value,
                        }))
                      }
                      placeholder="80.2707"
                      className={inputClass}
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-xl border border-[#3B075B]/[0.08] bg-[#FAF7FC] px-4 py-3 text-[11px] leading-relaxed text-[#6B5B78]">
                Address lookup sends your current GPS coordinates to
                OpenStreetMap and BigDataCloud to populate nearby address
                details.
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#3B075B]/[0.08] pt-4">
                <Link
                  to="/admin/settings"
                  className="inline-flex items-center justify-center rounded-xl border border-[#3B075B]/20 px-4 py-2.5 text-xs font-bold text-[#563B65] transition hover:bg-[#FAF7FC]"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={saving}
                  className="admin-dash-cta-gold inline-flex cursor-pointer items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <FiSave size={14} />
                  {saving ? "Saving..." : "Save Shop Location"}
                </button>
              </div>
            </form>
          ) : (
            <div className="py-10 text-center" role="alert">
              <p className="text-sm font-bold text-rose-600">
                Unable to load shop location.
              </p>
              <Link
                to="/admin/settings"
                className="mt-3 inline-flex text-xs font-extrabold text-[#50066F] hover:underline"
              >
                Back to Settings
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default LocationSettings;
