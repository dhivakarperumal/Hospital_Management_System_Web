import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";

const EXEMPT_ROLES = new Set(["admin", "superadmin"]);

function getLocalDateStr(date = new Date()) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
}

function getLocalTimeStr(date = new Date()) {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
  } catch {
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }
}

function getDistanceInMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dPhi = ((lat2 - lat1) * Math.PI) / 180;
  const dLam = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLam / 2) * Math.sin(dLam / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function formatRoleLabel(role) {
  const cleaned = String(role || "Employee").trim().replace(/[_-]+/g, " ");
  return cleaned.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function AttendanceGate({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const normalizedRole = String(user?.role || "").trim().toLowerCase();
  const isExempt = !user || EXEMPT_ROLES.has(normalizedRole);

  const [status, setStatus] = useState(isExempt ? "allowed" : "checking"); // checking | required | allowed | error
  const [checkError, setCheckError] = useState("");
  const [hospitalLocation, setHospitalLocation] = useState(null);
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const [geoState, setGeoState] = useState({
    loading: false,
    latitude: null,
    longitude: null,
    address: "",
    error: "",
  });

  const userKey = user?.user_id || user?.id || "";

  useEffect(() => {
    if (status !== "required") return undefined;
    const timer = window.setInterval(() => setCurrentTime(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  const fetchLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoState((current) => ({
        ...current,
        loading: false,
        error: "Geolocation is not supported in this browser.",
      }));
      return;
    }
    setGeoState((current) => ({ ...current, loading: true, error: "" }));
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        let addressText = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
          );
          const data = await response.json();
          if (data?.display_name) {
            addressText = `${data.display_name} (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`;
          }
        } catch {
          // Keep coordinate fallback
        }
        setGeoState({
          loading: false,
          latitude,
          longitude,
          address: addressText,
          error: "",
        });
      },
      () => {
        setGeoState((current) => ({
          ...current,
          loading: false,
          error: "Unable to get GPS location. Please allow location access in your browser and try again.",
        }));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }, []);

  const verifyAttendance = useCallback(async () => {
    if (isExempt) {
      setStatus("allowed");
      return;
    }
    setStatus("checking");
    setCheckError("");
    try {
      const { data } = await api.get("/attendance/me");
      setHospitalLocation(data?.location || null);
      if (data?.todayRecord?.check_in_time) {
        setStatus("allowed");
      } else {
        setStatus("required");
      }
    } catch (err) {
      setCheckError(
        err.response?.data?.message ||
          "Could not verify today's attendance. Please check your connection and retry.",
      );
      setStatus("error");
    }
  }, [isExempt]);

  useEffect(() => {
    if (isExempt) {
      setStatus("allowed");
      return;
    }
    verifyAttendance();
  }, [isExempt, userKey, verifyAttendance]);

  useEffect(() => {
    if (status === "required" && geoState.latitude === null && !geoState.loading && !geoState.error) {
      fetchLocation();
    }
  }, [status, geoState.latitude, geoState.loading, geoState.error, fetchLocation]);

  const allowedRadius = Number(hospitalLocation?.allowedRadiusMeters || 300);
  const geofenceConfigured = Boolean(hospitalLocation?.geofenceConfigured);

  const computedDistance = useMemo(() => {
    if (geoState.latitude === null || geoState.longitude === null) return null;
    if (!geofenceConfigured) return null;
    return getDistanceInMeters(
      geoState.latitude,
      geoState.longitude,
      Number(hospitalLocation.latitude),
      Number(hospitalLocation.longitude),
    );
  }, [geoState.latitude, geoState.longitude, geofenceConfigured, hospitalLocation]);

  const hasLiveGps = geoState.latitude !== null && geoState.longitude !== null;
  const isWithinAllowedRadius = Boolean(
    geofenceConfigured && computedDistance !== null && computedDistance <= allowedRadius,
  );
  const isGeoVerified = hasLiveGps && isWithinAllowedRadius;

  const liveGeoError =
    geoState.error && !hasLiveGps
      ? geoState.error
      : !geofenceConfigured
        ? "Hospital GPS location is not saved yet. Please ask the admin to save it in Settings → Location."
        : hasLiveGps && !isWithinAllowedRadius
          ? `You are ${Math.round(computedDistance)}m away from ${hospitalLocation?.hospitalName || "the hospital"}. You must be within ${allowedRadius}m to mark attendance.`
          : "";

  const handleMarkAttendance = async (event) => {
    event.preventDefault();
    if (!isGeoVerified) {
      setSubmitError(
        liveGeoError ||
          `Please fetch your GPS location (within ${allowedRadius}m of the hospital) to continue.`,
      );
      return;
    }
    setIsSubmitting(true);
    setSubmitError("");
    try {
      const liveToday = getLocalDateStr();
      const { data } = await api.post("/attendance/clock-in", {
        date: liveToday,
        latitude: geoState.latitude,
        longitude: geoState.longitude,
        location: geoState.address || "",
        notes: notes.trim() || null,
      });
      toast.success(data?.message || "Attendance marked! Welcome.");
      setStatus("allowed");
    } catch (err) {
      setSubmitError(err.response?.data?.message || "Could not mark attendance. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  if (status === "allowed") {
    return children;
  }

  const todayStr = getLocalDateStr(currentTime);
  const liveTimeStr = getLocalTimeStr(currentTime);
  const displayName = user?.username || user?.name || "Employee";
  const roleLabel = formatRoleLabel(user?.role);

  return (
    <div
      className="fixed inset-0 z-[1200] flex min-h-screen w-screen items-center justify-center overflow-y-auto p-4 sm:p-6"
      style={{
        background:
          "radial-gradient(circle at 15% 20%, rgba(0, 169, 157, 0.28), transparent 45%), radial-gradient(circle at 85% 80%, rgba(8, 126, 189, 0.30), transparent 48%), linear-gradient(135deg, #041730 0%, #082B59 52%, #064D57 100%)",
      }}
    >
      {status === "checking" && (
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-white/25 bg-white/10 px-10 py-10 text-center text-white shadow-2xl backdrop-blur-xl">
          <Loader2 className="h-9 w-9 animate-spin text-[#5FE3D4]" />
          <div>
            <h2 className="text-lg font-bold tracking-tight">Checking Today&apos;s Attendance</h2>
            <p className="mt-1 text-xs text-white/75">Please wait while we verify your check-in status…</p>
          </div>
        </div>
      )}

      {status === "error" && (
        <section
          aria-modal="true"
          className="w-full max-w-md overflow-hidden rounded-[24px] border border-white/80 bg-white/95 p-6 text-center shadow-2xl backdrop-blur-xl"
          role="dialog"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-extrabold text-[#082B59]">Attendance Verification Failed</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">{checkError}</p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              onClick={handleLogout}
              type="button"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
            <button
              className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-4 text-xs font-bold text-white shadow-md transition hover:from-[#00736C] hover:to-[#009389]"
              onClick={verifyAttendance}
              type="button"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        </section>
      )}

      {status === "required" && (
        <section
          aria-labelledby="attendance-gate-title"
          aria-modal="true"
          className="flex max-h-[calc(100vh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-[26px] border border-white/80 bg-white/95 shadow-[0_30px_80px_-20px_rgba(2,12,28,0.65)] ring-1 ring-white/40 backdrop-blur-xl"
          role="dialog"
        >
          {/* Header */}
          <header
            className="relative shrink-0 overflow-hidden px-6 py-5 text-white"
            style={{
              background: "linear-gradient(125deg, #082B59 0%, #0A5273 54%, #00877F 100%)",
            }}
          >
            <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-32 w-48 rounded-full bg-white/10 blur-xl" />
            <div className="relative flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/30 bg-white p-1 shadow-md">
                <img alt="Hospital logo" className="h-full w-full object-contain" src="/images/tab.png" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Daily Check-In Required
                </p>
                <h2 className="mt-0.5 truncate text-xl font-extrabold tracking-tight" id="attendance-gate-title">
                  Mark Today&apos;s Attendance
                </h2>
                <p className="mt-0.5 truncate text-xs text-white/80">
                  {displayName} · {roleLabel}
                </p>
              </div>
            </div>
          </header>

          {/* Body */}
          <form
            className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-gradient-to-br from-[#f2f7fd]/80 via-white/95 to-[#ebf9f6]/80 p-5 sm:p-6"
            id="attendance-gate-form"
            onSubmit={handleMarkAttendance}
          >
            <div className="rounded-2xl border border-[#082B59]/10 bg-white p-3.5 text-center shadow-xs">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                Today&apos;s Date &amp; Live Time
              </p>
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-3">
                <span className="rounded-full bg-[#eaf1fa] px-3 py-1 font-mono text-xs font-bold text-[#082B59]">
                  {todayStr}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e5f6f3] px-3 py-1 font-mono text-sm font-extrabold text-[#007a73] tabular-nums">
                  <Clock3 className="h-3.5 w-3.5" />
                  {currentTime.toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </span>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Mark your check-in attendance to unlock the <strong>{roleLabel}</strong> workspace.
              </p>
            </div>

            {submitError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#082B59]">
                Date <span className="font-normal text-slate-500">(Today only)</span>
                <input
                  className="mt-1.5 h-10 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-semibold text-slate-600 outline-none"
                  disabled
                  readOnly
                  type="date"
                  value={todayStr}
                />
              </label>
              <label className="block text-xs font-semibold text-[#082B59]">
                Check In Time <span className="font-normal text-slate-500">(Now only)</span>
                <input
                  className="mt-1.5 h-10 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-semibold tabular-nums text-slate-600 outline-none"
                  disabled
                  readOnly
                  type="time"
                  value={liveTimeStr}
                />
              </label>
            </div>

            {/* GPS Verification Box */}
            <div className="rounded-2xl border border-[#082B59]/10 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#082B59]">
                  <MapPin className="h-4 w-4 text-[#00877F]" />
                  Hospital GPS Verification <span className="text-[#00877F]">*</span>
                </span>
                <button
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#087EBD]/30 bg-[#e3f5fc] px-3 text-[11px] font-bold text-[#087EBD] transition hover:bg-[#087EBD] hover:text-white disabled:opacity-60"
                  disabled={geoState.loading}
                  onClick={fetchLocation}
                  type="button"
                >
                  {geoState.loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MapPin className="h-3.5 w-3.5" />}
                  {geoState.loading ? "Fetching…" : hasLiveGps ? "Refresh GPS" : "Fetch Location"}
                </button>
              </div>

              <div className="mt-2.5">
                {geoState.loading ? (
                  <p className="flex items-center gap-2 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00877F]" />
                    Detecting your current GPS location…
                  </p>
                ) : liveGeoError ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {liveGeoError}
                    {computedDistance !== null && (
                      <span className="mt-1 block font-bold">
                        Distance: {Math.round(computedDistance)}m / Allowed: {allowedRadius}m
                      </span>
                    )}
                  </div>
                ) : isGeoVerified ? (
                  <div className="rounded-xl border border-[#00877F]/25 bg-[#e5f6f3] px-3 py-2 text-xs text-[#006660]">
                    <p className="inline-flex items-center gap-1.5 font-bold">
                      <CheckCircle2 className="h-4 w-4 text-[#00877F]" />
                      Location Matched ({Math.round(computedDistance)}m / {allowedRadius}m)
                    </p>
                    {geoState.address && (
                      <p className="mt-1 line-clamp-2 text-[11px] text-[#006660]/85">{geoState.address}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Stay within <strong>{allowedRadius}m</strong> of {hospitalLocation?.hospitalName || "the hospital"} and click <strong>Fetch Location</strong>.
                  </p>
                )}
              </div>
            </div>

            <label className="block text-xs font-semibold text-[#082B59]">
              Notes <span className="font-normal text-slate-400">(optional)</span>
              <textarea
                className="mt-1.5 min-h-16 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs outline-none focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Optional check-in remark"
                value={notes}
              />
            </label>
          </form>

          {/* Footer */}
          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-[#082B59]/10 bg-white px-5 py-4 sm:px-6">
            <button
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600 transition hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600"
              disabled={isSubmitting}
              onClick={handleLogout}
              type="button"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>

            <button
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-[0_10px_22px_-10px_rgba(0,135,127,0.65)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-55"
              disabled={!isGeoVerified || isSubmitting}
              form="attendance-gate-form"
              type="submit"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              {isSubmitting ? "Marking…" : "Mark Attendance & Enter"}
            </button>
          </footer>
        </section>
      )}
    </div>
  );
}
