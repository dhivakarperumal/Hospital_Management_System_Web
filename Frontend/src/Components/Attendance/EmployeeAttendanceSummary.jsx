import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Clock3,
  Coffee,
  LayoutGrid,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Plus,
  Table2,
  Timer,
  X,
} from "lucide-react";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import FormModal from "../../Pharmacist/FormModal";
import {
  GlassMetric,
  PageSizePicker,
} from "../../Pharmacist/Medicine/CatalogueUI";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const glassCardStyle = {
  boxShadow:
    "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
};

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

function parseTimeToMinutes(value) {
  if (!value) return null;
  const normalized = String(value).trim();
  if (!normalized || normalized === "--") return null;
  const [hours, minutes] = normalized.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  return hours * 60 + minutes;
}

function formatMinutes(totalMinutes) {
  const safe = Math.max(0, Math.round(totalMinutes));
  return `${Math.floor(safe / 60)}h ${safe % 60}m`;
}

function computePreviewMetrics({ check_in_time, check_out_time, break_start_time, break_end_time }) {
  const shiftStart = 9 * 60 + 30;
  const shiftEnd = 18 * 60;
  const inMin = parseTimeToMinutes(check_in_time);
  const outMin = parseTimeToMinutes(check_out_time);
  const bStart = parseTimeToMinutes(break_start_time);
  const bEnd = parseTimeToMinutes(break_end_time);

  let late_entry = "No";
  let early_exit = "No";
  let overtime = "No";
  let working_hours = "0h 0m";

  if (inMin !== null && inMin > shiftStart) {
    late_entry = formatMinutes(inMin - shiftStart);
  }
  if (inMin !== null && outMin !== null) {
    if (outMin < shiftEnd) early_exit = formatMinutes(shiftEnd - outMin);
    let breakDuration = 0;
    if (bStart !== null && bEnd !== null) breakDuration = Math.max(0, bEnd - bStart);
    else if (bStart !== null) breakDuration = Math.max(0, outMin - bStart);
    else if (inMin <= 14 * 60 && outMin >= 15 * 60) breakDuration = 60;
    const net = Math.max(0, outMin - inMin - breakDuration);
    working_hours = formatMinutes(net);
    if (outMin > shiftEnd) overtime = formatMinutes(outMin - shiftEnd);
  }
  return { working_hours, late_entry, early_exit, overtime };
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

function parseHoursToMinutes(hoursStr) {
  const match = String(hoursStr || "").match(/(\d+)h\s*(\d+)m/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

function StatusBadge({ status }) {
  const normalized = String(status || "Pending");
  const styles =
    normalized === "Present"
      ? "bg-[#e0f7ee] text-[#0f7a4f] border-[#00A99D]/20"
      : normalized === "Half Day" || normalized === "On Leave"
        ? "bg-[#e3f5fc] text-[#087EBD] border-[#087EBD]/20"
        : normalized === "Holiday"
          ? "bg-[#e6f0ff] text-[#082B59] border-[#082B59]/15"
          : "bg-[#eaf1fa] text-[#082B59] border-[#082B59]/15";
  const dot =
    normalized === "Present"
      ? "bg-[#00A99D]"
      : normalized === "Half Day" || normalized === "On Leave"
        ? "bg-[#087EBD]"
        : "bg-[#082B59]";

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-[11px] font-semibold ${styles}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {normalized}
    </span>
  );
}

export default function EmployeeAttendanceSummary() {
  const { user } = useAuth();
  const todayStr = getLocalDateStr();
  const nowInitial = new Date();

  const [selectedMonth, setSelectedMonth] = useState(nowInitial.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(nowInitial.getFullYear());
  const [viewMode, setViewMode] = useState("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [records, setRecords] = useState([]);
  const [todayRecord, setTodayRecord] = useState(null);
  const [hospitalLocation, setHospitalLocation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isActing, setIsActing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [currentTime, setCurrentTime] = useState(() => new Date());

  // GPS Geofence state
  const [geoState, setGeoState] = useState({
    loading: false,
    latitude: null,
    longitude: null,
    distance: null,
    withinRadius: false,
    address: "",
    error: "",
  });

  // Self-entry modal
  const [isSelfModalOpen, setIsSelfModalOpen] = useState(false);
  const [isSubmittingSelf, setIsSubmittingSelf] = useState(false);
  const [selfError, setSelfError] = useState("");
  const [selfForm, setSelfForm] = useState({
    date: todayStr,
    check_in_time: "",
    check_out_time: "",
    break_start_time: "",
    break_end_time: "",
    location: "",
    notes: "",
  });

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadAttendance = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    setError("");
    try {
      const { data } = await api.get(`/attendance/me?month=${selectedMonth}&year=${selectedYear}`);
      setRecords(Array.isArray(data.data) ? data.data : []);
      setTodayRecord(data.todayRecord || null);
      setHospitalLocation(data.location || null);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load attendance records.");
    } finally {
      setIsLoading(false);
    }
  }, [selectedMonth, selectedYear, user]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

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
    geoState.error && geoState.latitude === null
      ? geoState.error
      : !geofenceConfigured
        ? "Hospital GPS location is not saved yet. Please ask the admin to save it in Settings → Location."
        : hasLiveGps && !isWithinAllowedRadius
          ? `You are ${Math.round(computedDistance)}m away from ${hospitalLocation?.hospitalName || "the hospital"}. You must be within ${allowedRadius}m to mark attendance.`
          : "";
  const hasSavedTodayLocation = Boolean(todayRecord?.check_in_time && todayRecord?.location);
  const canSubmitWithLocation = isGeoVerified || hasSavedTodayLocation;

  const fetchLocation = () => {
    if (!navigator.geolocation) {
      setGeoState((current) => ({ ...current, error: "Geolocation is not supported in this browser." }));
      return;
    }
    setGeoState((current) => ({ ...current, loading: true, error: "" }));
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        let distance = null;
        let withinRadius = false;

        if (hospitalLocation?.geofenceConfigured) {
          distance = getDistanceInMeters(
            latitude,
            longitude,
            Number(hospitalLocation.latitude),
            Number(hospitalLocation.longitude),
          );
          withinRadius = distance <= Number(hospitalLocation.allowedRadiusMeters || 300);
        }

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
          distance,
          withinRadius,
          address: addressText,
          error: "",
        });
        setSelfForm((current) => ({ ...current, location: addressText }));
      },
      () => {
        setGeoState((current) => ({
          ...current,
          loading: false,
          error: "Unable to get GPS location. Please enable location access in your browser.",
        }));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const runLiveAction = async (endpoint, method = "put") => {
    const liveToday = getLocalDateStr();
    if (endpoint === "/attendance/clock-in") {
      if (!geofenceConfigured) {
        setError("Hospital GPS location is not saved yet. Please ask the admin to save it in Settings → Location.");
        return;
      }
      if (!hasLiveGps) {
        setError("Please click Verify GPS Location before clocking in.");
        return;
      }
      if (!isWithinAllowedRadius) {
        setError(liveGeoError || `You must be within ${allowedRadius}m of the hospital to clock in.`);
        return;
      }
    }

    setIsActing(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        date: liveToday,
        latitude: geoState.latitude,
        longitude: geoState.longitude,
        location: geoState.address || "",
      };
      const { data } = await api({ method, url: endpoint, data: payload });
      setNotice(data.message || "Attendance updated.");
      await loadAttendance();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update attendance.");
    } finally {
      setIsActing(false);
    }
  };

  const openSelfModal = () => {
    const liveToday = getLocalDateStr();
    setSelfForm({
      date: liveToday,
      check_in_time: todayRecord?.check_in_time || "",
      check_out_time: todayRecord?.check_out_time || "",
      break_start_time: todayRecord?.break_start_time || "",
      break_end_time: todayRecord?.break_end_time || "",
      location: geoState.address || todayRecord?.location || "",
      notes: todayRecord?.notes || "",
    });
    setSelfError("");
    setIsSelfModalOpen(true);
    // Auto-fetch GPS when opening the modal if not yet verified (matching QTECHX UX)
    if (!isGeoVerified && !hasSavedTodayLocation && !geoState.loading) {
      fetchLocation();
    }
  };

  const stampCurrentTime = (field) => {
    const lockedByRecord = Boolean(todayRecord?.[field]);
    if (lockedByRecord) return;
    setSelfError("");
    setSelfForm((current) => ({ ...current, [field]: getLocalTimeStr() }));
  };

  const handleSelfSubmit = async (event) => {
    event.preventDefault();
    const liveToday = getLocalDateStr();
    if (selfForm.date !== liveToday) {
      setSelfError("You can only mark attendance for today's date.");
      return;
    }
    if (selfForm.check_out_time && selfForm.break_start_time && !selfForm.break_end_time) {
      setSelfError("Please end your break before checking out.");
      return;
    }
    if (!canSubmitWithLocation) {
      setSelfError(
        liveGeoError ||
          `Please fetch your GPS location (within ${allowedRadius}m of the hospital) before marking attendance.`,
      );
      return;
    }
    setIsSubmittingSelf(true);
    setSelfError("");
    setNotice("");
    try {
      const { data } = await api.post("/attendance", {
        ...selfForm,
        date: liveToday,
        latitude: geoState.latitude,
        longitude: geoState.longitude,
        location: selfForm.location || geoState.address || "",
      });
      setIsSelfModalOpen(false);
      setNotice(data.message || "Attendance saved.");
      await loadAttendance();
    } catch (requestError) {
      setSelfError(requestError.response?.data?.message || "Could not save attendance.");
    } finally {
      setIsSubmittingSelf(false);
    }
  };

  const stats = useMemo(() => {
    const present = records.filter((item) => item.attendance_status === "Present").length;
    const halfDay = records.filter((item) => item.attendance_status === "Half Day").length;
    const late = records.filter((item) => item.late_entry && item.late_entry !== "No" && item.late_entry !== "--").length;
    const totalMins = records.reduce((sum, item) => sum + parseHoursToMinutes(item.working_hours), 0);
    return { present, halfDay, late, totalHours: formatMinutes(totalMins) };
  }, [records]);

  const liveDuration = useMemo(() => {
    if (!todayRecord?.check_in_time) return "00h 00m 00s";
    const [h, m] = String(todayRecord.check_in_time).split(":").map(Number);
    const start = new Date(currentTime);
    start.setHours(h || 0, m || 0, 0, 0);

    let end = currentTime;
    if (todayRecord.check_out_time) {
      const [eh, em] = String(todayRecord.check_out_time).split(":").map(Number);
      end = new Date(currentTime);
      end.setHours(eh || 0, em || 0, 0, 0);
    }

    let diffSec = Math.max(0, Math.floor((end - start) / 1000));
    if (todayRecord.break_start_time) {
      const [bsh, bsm] = String(todayRecord.break_start_time).split(":").map(Number);
      const bStart = new Date(currentTime);
      bStart.setHours(bsh || 0, bsm || 0, 0, 0);
      let bEnd = end;
      if (todayRecord.break_end_time) {
        const [beh, bem] = String(todayRecord.break_end_time).split(":").map(Number);
        bEnd = new Date(currentTime);
        bEnd.setHours(beh || 0, bem || 0, 0, 0);
      }
      diffSec = Math.max(0, diffSec - Math.max(0, Math.floor((bEnd - bStart) / 1000)));
    }
    const hrs = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    return `${String(hrs).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  }, [currentTime, todayRecord]);

  const previewMetrics = useMemo(() => computePreviewMetrics(selfForm), [selfForm]);

  const todayStateLabel = !todayRecord?.check_in_time
    ? "Not Clocked In"
    : todayRecord.check_out_time
      ? todayRecord.attendance_status || "Completed"
      : todayRecord.break_start_time && !todayRecord.break_end_time
        ? "On Break"
        : "Working";

  const onBreak = Boolean(todayRecord?.break_start_time && !todayRecord?.break_end_time);
  const canClockIn = !todayRecord?.check_in_time;
  const canBreakStart = Boolean(todayRecord?.check_in_time && !todayRecord?.check_out_time && !onBreak);
  const canBreakEnd = Boolean(onBreak && !todayRecord?.check_out_time);
  const canClockOut = Boolean(todayRecord?.check_in_time && !todayRecord?.check_out_time && !onBreak);

  const pageCount = Math.max(1, Math.ceil(records.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageRecords = records.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = records.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, records.length);
  const yearOptions = [nowInitial.getFullYear() - 1, nowInitial.getFullYear(), nowInitial.getFullYear() + 1];

  return (
    <div className="animate-in fade-in space-y-5">
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700" role="alert">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button aria-label="Dismiss error" className="cursor-pointer" onClick={() => setError("")} type="button">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#00877F]/25 bg-[#e5f6f3] px-4 py-3 text-xs font-medium text-[#006660]" role="status">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00877F]" />
            {notice}
          </span>
          <button aria-label="Dismiss notice" className="cursor-pointer" onClick={() => setNotice("")} type="button">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Live Attendance Hero Card */}
      <section
        className="relative overflow-hidden rounded-[24px] border border-white/90 text-white ring-1 ring-[#00877F]/15"
        style={{
          background: "linear-gradient(125deg, #082B59 0%, #0A5273 54%, #00877F 100%)",
          boxShadow: "0 18px 40px -22px rgba(8, 43, 89, 0.45), 0 8px 20px -12px rgba(0, 135, 127, 0.3)",
        }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-48 w-72 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 right-24 h-40 w-64 rounded-full bg-[#5FE3D4]/20 blur-2xl" />

        <div className="relative flex flex-col gap-5 p-5 sm:p-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]">
                Daily Attendance · {todayStr}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                <h2 className="text-2xl font-extrabold tracking-tight text-white tabular-nums sm:text-3xl">
                  {currentTime.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
                  <span className={`h-2 w-2 rounded-full ${todayStateLabel === "Working" ? "bg-[#5FE3D4]" : "bg-white/70"}`} />
                  {todayStateLabel}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-white/80">
                Active duration: <span className="font-bold text-[#8FF3E7] tabular-nums">{liveDuration}</span>
                {todayRecord?.check_in_time && ` · In: ${todayRecord.check_in_time}`}
                {todayRecord?.check_out_time && ` · Out: ${todayRecord.check_out_time}`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/25 disabled:opacity-60"
                disabled={geoState.loading}
                onClick={fetchLocation}
                type="button"
              >
                {geoState.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4 text-[#8FF3E7]" />}
                {geoState.loading ? "Checking GPS…" : geoState.latitude !== null ? "Refresh GPS" : "Verify GPS Location"}
              </button>
              <button
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-[#082B59] shadow-md transition hover:bg-[#e5f6f3] hover:text-[#007a73]"
                onClick={openSelfModal}
                type="button"
              >
                <Plus className="h-4 w-4" />
                Mark Attendance
              </button>
            </div>
          </div>

          {/* Geofence status bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-xs backdrop-blur-md">
            <div className="flex min-w-0 items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-[#8FF3E7]" />
              <span className="truncate text-white/90">
                {liveGeoError
                  ? liveGeoError
                  : geoState.address && isGeoVerified
                    ? `GPS matched (${Math.round(computedDistance)}m away · within ${allowedRadius}m): ${geoState.address}`
                    : `Geofence active (${allowedRadius}m radius around ${hospitalLocation?.hospitalName || "hospital"}). Fetch GPS to mark attendance.`}
              </span>
            </div>
            {computedDistance !== null && (
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                  isWithinAllowedRadius ? "bg-[#00A99D]/30 text-[#8FF3E7]" : "bg-rose-500/30 text-rose-100"
                }`}
              >
                {Math.round(computedDistance)}m / {allowedRadius}m
              </span>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#00A99D] px-5 text-xs font-bold text-white shadow-md transition hover:bg-[#00877F] disabled:cursor-not-allowed disabled:opacity-45"
              disabled={!canClockIn || !isGeoVerified || isActing}
              onClick={() => runLiveAction("/attendance/clock-in", "post")}
              title={!isGeoVerified ? "Fetch GPS location first to clock in" : undefined}
              type="button"
            >
              <LogIn className="h-4 w-4" />
              Clock In
            </button>
            <button
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/30 bg-white/15 px-5 text-xs font-semibold text-white transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!canBreakStart || isActing}
              onClick={() => runLiveAction("/attendance/break-start", "put")}
              type="button"
            >
              <Coffee className="h-4 w-4" />
              Start Break
            </button>
            <button
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/30 bg-white/15 px-5 text-xs font-semibold text-white transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!canBreakEnd || isActing}
              onClick={() => runLiveAction("/attendance/break-end", "put")}
              type="button"
            >
              <Timer className="h-4 w-4" />
              End Break
            </button>
            <button
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-5 text-xs font-bold text-[#082B59] shadow-md transition hover:bg-[#eaf1fa] disabled:cursor-not-allowed disabled:opacity-45"
              disabled={!canClockOut || isActing}
              onClick={() => runLiveAction("/attendance/clock-out", "put")}
              type="button"
            >
              <LogOut className="h-4 w-4" />
              Clock Out
            </button>
          </div>
        </div>
      </section>

      {/* 4 Monthly KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={CheckCircle2}
          label="Present Days"
          tone="teal"
          trend={`${MONTHS[selectedMonth - 1]} ${selectedYear}`}
          value={stats.present}
        />
        <GlassMetric
          direction={stats.late > 0 ? "down" : "up"}
          icon={Clock3}
          label="Late Entries"
          tone="blue"
          trend="After 09:30 AM shift start"
          value={stats.late}
        />
        <GlassMetric
          icon={CalendarDays}
          label="Half Days"
          tone="cyan"
          trend="≤ 4h 30m worked"
          value={stats.halfDay}
        />
        <GlassMetric
          icon={Timer}
          label="Total Hours"
          tone="navyTeal"
          trend="Net working duration"
          value={stats.totalHours}
        />
      </section>

      {/* Attendance Summary Table / Cards */}
      <section
        className="rounded-[20px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 backdrop-blur-md"
        style={glassCardStyle}
      >
        <div className="flex flex-col justify-between gap-3 rounded-t-[20px] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73]">
              <CalendarDays className="h-5 w-5" strokeWidth={2} />
            </span>
            <div>
              <h3 className="text-[15px] font-bold text-[#082B59]">Attendance Summary</h3>
              <p className="text-xs text-slate-500">
                {MONTHS[selectedMonth - 1]} {selectedYear} · {records.length} recorded days
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="relative">
              <select
                aria-label="Select month"
                className="h-9 cursor-pointer appearance-none rounded-full border border-slate-200/90 bg-white pl-3.5 pr-8 text-xs font-semibold text-[#082B59] outline-none transition focus:border-[#00877F]"
                onChange={(event) => {
                  setSelectedMonth(Number(event.target.value));
                  setCurrentPage(1);
                }}
                value={selectedMonth}
              >
                {MONTHS.map((label, index) => (
                  <option key={label} value={index + 1}>{label}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#082B59]/70" />
            </span>

            <span className="relative">
              <select
                aria-label="Select year"
                className="h-9 cursor-pointer appearance-none rounded-full border border-slate-200/90 bg-white pl-3.5 pr-8 text-xs font-semibold text-[#082B59] outline-none transition focus:border-[#00877F]"
                onChange={(event) => {
                  setSelectedYear(Number(event.target.value));
                  setCurrentPage(1);
                }}
                value={selectedYear}
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#082B59]/70" />
            </span>

            <div className="flex h-9 items-center gap-1 rounded-full border border-slate-200/80 bg-white p-1">
              <button
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                className={`flex h-7 w-8 cursor-pointer items-center justify-center rounded-full transition ${
                  viewMode === "table" ? "bg-gradient-to-r from-[#00877F] to-[#00A99D] text-white" : "text-slate-500 hover:text-[#082B59]"
                }`}
                onClick={() => setViewMode("table")}
                type="button"
              >
                <Table2 className="h-3.5 w-3.5" />
              </button>
              <button
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                className={`flex h-7 w-8 cursor-pointer items-center justify-center rounded-full transition ${
                  viewMode === "grid" ? "bg-gradient-to-r from-[#00877F] to-[#00A99D] text-white" : "text-slate-500 hover:text-[#082B59]"
                }`}
                onClick={() => setViewMode("grid")}
                type="button"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {isLoading ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading attendance…</p>
        ) : viewMode === "table" ? (
          <div className="px-4 pb-4 sm:px-5">
            <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-separate border-spacing-0 text-left">
                  <thead className="bg-[#082B59]">
                    <tr>
                      {[
                        { label: "Date", sortable: true },
                        { label: "Check In", sortable: false },
                        { label: "Break", sortable: false },
                        { label: "Check Out", sortable: false },
                        { label: "Working Hours", sortable: false },
                        { label: "Late / OT", sortable: false },
                        { label: "Status", sortable: false },
                      ].map(({ label, sortable }) => (
                        <th
                          className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.07em] text-white first:rounded-tl-2xl last:rounded-tr-2xl sm:px-5"
                          key={label}
                        >
                          <span className="inline-flex items-center gap-1">
                            {label}
                            {sortable && <ChevronsUpDown className="h-3 w-3 text-[#5FE3D4]" />}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pageRecords.map((row) => (
                      <tr className="group transition hover:bg-[#f2f6fb]" key={row.id || row.attendance_date}>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-xs font-bold text-[#082B59] group-last:border-b-0 sm:px-5">
                          {row.attendance_date}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-[#00877F] group-last:border-b-0 sm:px-5">
                          {row.check_in_time || "—"}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600 group-last:border-b-0 sm:px-5">
                          {row.break_start_time ? `${row.break_start_time} – ${row.break_end_time || "Active"}` : "—"}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-[#082B59] group-last:border-b-0 sm:px-5">
                          {row.check_out_time || "—"}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-bold text-[#082B59] group-last:border-b-0 sm:px-5">
                          {row.working_hours || "0h 0m"}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-[11px] group-last:border-b-0 sm:px-5">
                          <div className="flex flex-wrap gap-1.5">
                            {row.late_entry && row.late_entry !== "No" && (
                              <span className="rounded-full bg-[#e3f5fc] px-2.5 py-0.5 font-semibold text-[#087EBD]">
                                Late {row.late_entry}
                              </span>
                            )}
                            {row.overtime && row.overtime !== "No" && (
                              <span className="rounded-full bg-[#e0f7ee] px-2.5 py-0.5 font-semibold text-[#0f7a4f]">
                                OT {row.overtime}
                              </span>
                            )}
                            {(!row.late_entry || row.late_entry === "No") && (!row.overtime || row.overtime === "No") && (
                              <span className="text-slate-400">—</span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <StatusBadge status={row.attendance_status} />
                        </td>
                      </tr>
                    ))}
                    {!pageRecords.length && (
                      <tr>
                        <td className="px-5 py-14 text-center text-sm text-slate-500" colSpan={7}>
                          No attendance records for {MONTHS[selectedMonth - 1]} {selectedYear}.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid gap-3.5 px-4 pb-4 sm:grid-cols-2 sm:px-5 xl:grid-cols-3">
            {pageRecords.map((row) => (
              <article
                className="rounded-2xl border border-[#082B59]/10 bg-gradient-to-br from-white via-white to-[#f0fbf8]/60 p-4 shadow-xs"
                key={row.id || row.attendance_date}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#082B59]">{row.attendance_date}</span>
                  <StatusBadge status={row.attendance_status} />
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">In</p>
                    <p className="mt-0.5 font-semibold text-[#00877F]">{row.check_in_time || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">Out</p>
                    <p className="mt-0.5 font-semibold text-[#082B59]">{row.check_out_time || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">Hours</p>
                    <p className="mt-0.5 font-bold text-[#082B59]">{row.working_hours || "0h 0m"}</p>
                  </div>
                </div>
              </article>
            ))}
            {!pageRecords.length && (
              <p className="col-span-full py-12 text-center text-sm text-slate-500">
                No attendance records for {MONTHS[selectedMonth - 1]} {selectedYear}.
              </p>
            )}
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="font-medium">
            Showing {firstRecord}–{lastRecord} of {records.length} records
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label="Previous page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:opacity-40"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              type="button"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#00877F] to-[#00A99D] px-2.5 text-xs font-bold text-white">
              {safePage}
            </span>
            <span className="px-0.5">of {pageCount}</span>
            <button
              aria-label="Next page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:opacity-40"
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

      {/* Self-Entry Modal (Today & Current Time Only) */}
      {isSelfModalOpen && (
        <FormModal
          className="max-w-2xl"
          footer={(
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-slate-200/90 bg-white px-5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                disabled={isSubmittingSelf}
                onClick={() => setIsSelfModalOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="h-10 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSubmittingSelf || Boolean(todayRecord?.check_out_time) || !canSubmitWithLocation}
                form="self-attendance-form"
                title={!canSubmitWithLocation ? "Fetch GPS location first to mark attendance" : undefined}
                type="submit"
              >
                {isSubmittingSelf ? "Saving…" : todayRecord?.check_out_time ? "Completed" : "Save Attendance"}
              </button>
            </div>
          )}
          icon={Clock3}
          kicker="Today's Attendance Only"
          onClose={() => {
            if (!isSubmittingSelf) setIsSelfModalOpen(false);
          }}
          subtitle="Live current time only · Previous and future dates/times are locked"
          title="Mark Attendance"
        >
          <form className="space-y-4 p-5 sm:p-6" id="self-attendance-form" onSubmit={handleSelfSubmit}>
            {selfError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
                {selfError}
              </p>
            )}

            <label className="block text-xs font-semibold text-[#082B59]">
              Date <span className="font-normal text-slate-500">(Today only)</span>
              <input
                className="mt-1.5 h-10 w-full cursor-not-allowed select-none rounded-xl border border-slate-200 bg-slate-100 px-3.5 text-sm font-semibold text-slate-600 outline-none"
                disabled
                readOnly
                type="date"
                value={selfForm.date}
              />
            </label>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {[
                {
                  field: "check_in_time",
                  label: "Check In Time",
                  btnLabel: "Check In",
                  disabled: Boolean(todayRecord?.check_in_time) || Boolean(todayRecord?.check_out_time),
                },
                {
                  field: "break_start_time",
                  label: "Break Start",
                  btnLabel: "Start Break",
                  disabled:
                    Boolean(todayRecord?.break_start_time) ||
                    Boolean(todayRecord?.check_out_time) ||
                    !selfForm.check_in_time,
                },
                {
                  field: "break_end_time",
                  label: "Break End",
                  btnLabel: "End Break",
                  disabled:
                    Boolean(todayRecord?.break_end_time) ||
                    Boolean(todayRecord?.check_out_time) ||
                    !selfForm.break_start_time,
                },
                {
                  field: "check_out_time",
                  label: "Check Out Time",
                  btnLabel: "Check Out",
                  disabled:
                    Boolean(todayRecord?.check_out_time) ||
                    !selfForm.check_in_time ||
                    Boolean(selfForm.break_start_time && !selfForm.break_end_time),
                },
              ].map(({ field, label, btnLabel, disabled }) => {
                const isLocked = Boolean(todayRecord?.[field]);
                return (
                  <div key={field}>
                    <span className="block text-xs font-semibold text-[#082B59]">{label}</span>
                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        aria-label={label}
                        className="h-10 min-w-0 flex-1 cursor-not-allowed select-none rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-semibold tabular-nums text-slate-600 outline-none"
                        disabled
                        onKeyDown={(event) => event.preventDefault()}
                        readOnly
                        tabIndex={-1}
                        type="time"
                        value={selfForm[field]}
                      />
                      <button
                        className="h-10 shrink-0 cursor-pointer rounded-xl border border-[#00877F]/30 bg-[#e5f6f3] px-3 text-xs font-bold text-[#007a73] transition hover:bg-[#00877F] hover:text-white disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                        disabled={disabled}
                        onClick={() => stampCurrentTime(field)}
                        type="button"
                      >
                        {isLocked ? "Saved" : btnLabel}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-4 gap-2 rounded-2xl border border-[#00877F]/15 bg-[#e9f7f4]/60 p-3 text-center text-[11px]">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-500">Hours</p>
                <p className="mt-0.5 font-extrabold text-[#082B59]">{previewMetrics.working_hours}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-500">Late</p>
                <p className="mt-0.5 font-bold text-[#087EBD]">{previewMetrics.late_entry}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-500">Early</p>
                <p className="mt-0.5 font-bold text-[#082B59]">{previewMetrics.early_exit}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-500">OT</p>
                <p className="mt-0.5 font-bold text-[#00877F]">{previewMetrics.overtime}</p>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#082B59]">
                Hospital Location Verification <span className="text-[#00877F]">*</span>
              </span>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <input
                  className="h-10 min-w-0 flex-1 cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 text-sm text-slate-600 outline-none"
                  disabled
                  placeholder="Click Fetch Location to verify GPS before marking attendance"
                  readOnly
                  value={selfForm.location}
                />
                <button
                  className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#087EBD]/30 bg-[#e3f5fc] px-3.5 text-xs font-bold text-[#087EBD] transition hover:bg-[#087EBD] hover:text-white disabled:opacity-60"
                  disabled={geoState.loading}
                  onClick={fetchLocation}
                  type="button"
                >
                  {geoState.loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MapPin className="h-3.5 w-3.5" />}
                  {geoState.loading ? "Fetching…" : "Fetch Location"}
                </button>
              </div>
              {liveGeoError ? (
                <p className="mt-1.5 text-[11px] font-medium text-rose-600">{liveGeoError}</p>
              ) : isGeoVerified ? (
                <p className="mt-1.5 text-[11px] font-medium text-[#00877F]">
                  GPS location matched ({Math.round(computedDistance)}m from {hospitalLocation?.hospitalName || "hospital"} · allowed within {allowedRadius}m). You can now mark attendance.
                </p>
              ) : !canSubmitWithLocation ? (
                <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                  Fetch your GPS location (must be within {allowedRadius}m of the hospital) to enable Save Attendance.
                </p>
              ) : null}
            </div>

            <label className="block text-xs font-semibold text-[#082B59]">
              Notes
              <textarea
                className="mt-1.5 min-h-20 w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                onChange={(event) => setSelfForm((current) => ({ ...current, notes: event.target.value }))}
                placeholder="Optional remarks"
                value={selfForm.notes}
              />
            </label>
          </form>
        </FormModal>
      )}
    </div>
  );
}
