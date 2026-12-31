import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
import CustomSelect from "../CustomSelect.jsx";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import FormModal from "../../Pharmacist/FormModal";
import { PageSizePicker } from "../../Pharmacist/Medicine/CatalogueUI";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const STAT_THEMES = {
  teal: {
    card: "superadmin-stat-card-purple",
    icon: "superadmin-metric-forest",
    note: "superadmin-stat-note-purple",
    dot: "superadmin-metric-dot-forest",
    glow: "superadmin-metric-glow-forest",
    bar: "superadmin-stat-bar-purple",
  },
  emerald: {
    card: "superadmin-stat-card-emerald",
    icon: "superadmin-metric-gold",
    note: "superadmin-stat-note-emerald",
    dot: "superadmin-metric-dot-gold",
    glow: "superadmin-metric-glow-gold",
    bar: "superadmin-stat-bar-emerald",
  },
  amber: {
    card: "superadmin-stat-card-amber",
    icon: "superadmin-metric-blue",
    note: "superadmin-stat-note-amber",
    dot: "superadmin-metric-dot-blue",
    glow: "superadmin-metric-glow-blue",
    bar: "superadmin-stat-bar-amber",
  },
  blue: {
    card: "border-[color-mix(in_srgb,var(--color-metric-blue)_26%,transparent)] bg-gradient-to-br from-[var(--color-surface)] to-[var(--color-light-blue)]",
    icon: "superadmin-metric-slate",
    note: "border-[color-mix(in_srgb,var(--color-metric-blue)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-metric-blue)_10%,transparent)] text-[var(--color-accent-dark)]",
    dot: "superadmin-metric-dot-slate",
    glow: "superadmin-metric-glow-slate",
    bar: "bg-[var(--color-metric-blue)]",
  },
};

function StatCard({ label, value, note, icon: Icon, theme }) {
  const colors = STAT_THEMES[theme] || STAT_THEMES.teal;
  return (
    <article
      className={`group relative isolate flex min-h-32 flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl ${colors.card}`}
    >
      <span
        aria-hidden="true"
        className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`}
      />
      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="superadmin-text-subtle truncate text-[11px] font-extrabold uppercase tracking-[0.12em]">
            {label}
          </p>
          <p className="superadmin-heading mt-2 truncate text-3xl font-black leading-none tracking-tight tabular-nums">
            {value}
          </p>
        </div>
        <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
          <Icon size={21} strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
      <div className="relative mt-4 flex items-center justify-between gap-2">
        <p className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[11px] font-bold ${colors.note}`}>
          <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${colors.dot}`} />
          <span className="truncate">{note}</span>
        </p>
        <span className="flex shrink-0 items-end gap-0.5 opacity-65" aria-hidden="true">
          <span className={`h-2 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-3.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-2.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-4 w-1 rounded-full ${colors.bar}`} />
        </span>
      </div>
    </article>
  );
}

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
      ? "superadmin-badge-success"
      : normalized === "Half Day" || normalized === "On Leave"
        ? "superadmin-dashboard-badge-accent"
        : normalized === "Holiday"
          ? "border-indigo-200 bg-indigo-50 text-indigo-700"
          : "superadmin-badge-muted";

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${styles}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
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

  useEffect(() => {
    if (!isSelfModalOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isSubmittingSelf) setIsSelfModalOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isSelfModalOpen, isSubmittingSelf]);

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
    <div className="space-y-5 pb-8">
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700" role="alert">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button aria-label="Dismiss error" className="cursor-pointer rounded-md p-1 transition hover:bg-rose-100" onClick={() => setError("")} type="button">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800" role="status">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            {notice}
          </span>
          <button aria-label="Dismiss notice" className="cursor-pointer rounded-md p-1 transition hover:bg-emerald-100" onClick={() => setNotice("")} type="button">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Live Attendance Hero Card */}
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-3xl border p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="superadmin-profile-hero-ring absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[28px]"
        />
        <div
          aria-hidden="true"
          className="superadmin-profile-hero-glow-gold absolute -right-2 -top-14 -z-10 h-44 w-44 rounded-full blur-2xl"
        />

        <div className="relative flex flex-col gap-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <span className="superadmin-profile-code-icon mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner">
                <Clock3 size={22} aria-hidden="true" />
              </span>
              <div>
                <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                  Daily Attendance · {todayStr}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <h2 className="superadmin-profile-hero-name text-2xl font-black tracking-tight tabular-nums sm:text-3xl">
                    {currentTime.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold backdrop-blur-md ${
                      todayStateLabel === "Working"
                        ? "superadmin-dashboard-accent-soft"
                        : todayStateLabel === "On Break"
                          ? "border-amber-300/40 bg-amber-400/20 text-amber-100"
                          : "superadmin-hero-chip"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full ${
                        todayStateLabel === "Working"
                          ? "superadmin-dashboard-accent-bg animate-pulse"
                          : todayStateLabel === "On Break"
                            ? "bg-amber-300 animate-pulse"
                            : "bg-white/75"
                      }`}
                    />
                    {todayStateLabel}
                  </span>
                </div>
                <p className="superadmin-profile-hero-email mt-1.5 text-xs">
                  Active duration: <span className="font-extrabold text-[#8FF3E7] tabular-nums">{liveDuration}</span>
                  {todayRecord?.check_in_time && ` · In: ${todayRecord.check_in_time}`}
                  {todayRecord?.check_out_time && ` · Out: ${todayRecord.check_out_time}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                className="superadmin-hero-secondary-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 text-xs font-bold backdrop-blur-md transition disabled:cursor-not-allowed disabled:opacity-55"
                disabled={geoState.loading}
                onClick={fetchLocation}
                type="button"
              >
                {geoState.loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <MapPin className="h-4 w-4 text-[#8FF3E7]" aria-hidden="true" />}
                {geoState.loading ? "Checking GPS…" : geoState.latitude !== null ? "Refresh GPS" : "Verify GPS Location"}
              </button>
              <button
                className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-extrabold transition hover:-translate-y-0.5"
                onClick={openSelfModal}
                type="button"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Mark Attendance
              </button>
            </div>
          </div>

          {/* Geofence status bar */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs backdrop-blur-md ${
              liveGeoError
                ? "border-amber-300/35 bg-amber-400/15 text-amber-50"
                : isGeoVerified
                  ? "border-emerald-300/35 bg-emerald-400/15 text-emerald-50"
                  : "border-white/20 bg-white/10 text-white/90"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <MapPin
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 ${
                  liveGeoError ? "text-amber-200" : isGeoVerified ? "text-emerald-200" : "text-[#8FF3E7]"
                }`}
              />
              <span className="truncate font-medium">
                {liveGeoError
                  ? liveGeoError
                  : geoState.address && isGeoVerified
                    ? `GPS matched (${Math.round(computedDistance)}m away · within ${allowedRadius}m): ${geoState.address}`
                    : `Geofence active (${allowedRadius}m radius around ${hospitalLocation?.hospitalName || "hospital"}). Verify GPS to mark attendance.`}
              </span>
            </div>
            {computedDistance !== null && (
              <span
                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold tabular-nums ${
                  isWithinAllowedRadius
                    ? "border-emerald-300/40 bg-emerald-500/25 text-emerald-50"
                    : "border-rose-300/40 bg-rose-500/30 text-rose-50"
                }`}
              >
                {Math.round(computedDistance)}m / {allowedRadius}m
              </span>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-5 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-45"
              disabled={!canClockIn || !isGeoVerified || isActing}
              onClick={() => runLiveAction("/attendance/clock-in", "post")}
              title={!isGeoVerified ? "Fetch GPS location first to clock in" : undefined}
              type="button"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Clock In
            </button>
            <button
              className="superadmin-hero-secondary-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!canBreakStart || isActing}
              onClick={() => runLiveAction("/attendance/break-start", "put")}
              type="button"
            >
              <Coffee className="h-4 w-4" aria-hidden="true" />
              Start Break
            </button>
            <button
              className="superadmin-hero-secondary-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!canBreakEnd || isActing}
              onClick={() => runLiveAction("/attendance/break-end", "put")}
              type="button"
            >
              <Timer className="h-4 w-4" aria-hidden="true" />
              End Break
            </button>
            <button
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-white px-5 text-xs font-extrabold text-[#082B59] shadow-md transition hover:bg-[#eaf1fa] disabled:cursor-not-allowed disabled:opacity-45"
              disabled={!canClockOut || isActing}
              onClick={() => runLiveAction("/attendance/clock-out", "put")}
              type="button"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Clock Out
            </button>
          </div>
        </div>
      </section>

      {/* 4 Monthly KPI Cards */}
      <section aria-label="Monthly attendance summary">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" role="status" aria-label="Loading monthly summary">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="superadmin-skeleton h-32 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={CheckCircle2}
              label="Present Days"
              note={`${MONTHS[selectedMonth - 1]} ${selectedYear}`}
              theme="emerald"
              value={stats.present.toLocaleString("en-IN")}
            />
            <StatCard
              icon={Clock3}
              label="Late Entries"
              note="After 09:30 AM start"
              theme="amber"
              value={stats.late.toLocaleString("en-IN")}
            />
            <StatCard
              icon={CalendarDays}
              label="Half Days"
              note="≤ 4h 30m worked"
              theme="blue"
              value={stats.halfDay.toLocaleString("en-IN")}
            />
            <StatCard
              icon={Timer}
              label="Total Hours"
              note="Net working duration"
              theme="teal"
              value={stats.totalHours}
            />
          </div>
        )}
      </section>

      {/* Attendance Summary Table / Cards */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
        <header className="superadmin-divider flex flex-col justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 p-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
              <CalendarDays size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                Attendance Summary
              </h3>
              <p className="superadmin-text-muted truncate text-xs font-medium">
                {MONTHS[selectedMonth - 1]} {selectedYear} · {records.length} recorded day{records.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="relative">
              <CustomSelect
                aria-label="Select month"
                className="superadmin-profile-input min-h-10 min-w-[132px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                onChange={(event) => {
                  setSelectedMonth(Number(event.target.value));
                  setCurrentPage(1);
                }}
                value={selectedMonth}
              >
                {MONTHS.map((label, index) => (
                  <option key={label} value={index + 1}>{label}</option>
                ))}
              </CustomSelect>
              <ChevronDown aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
            </span>

            <span className="relative">
              <CustomSelect
                aria-label="Select year"
                className="superadmin-profile-input min-h-10 min-w-[92px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                onChange={(event) => {
                  setSelectedYear(Number(event.target.value));
                  setCurrentPage(1);
                }}
                value={selectedYear}
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </CustomSelect>
              <ChevronDown aria-hidden="true" className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
            </span>

            <div className="superadmin-shop-view-shell inline-flex rounded-xl border p-1">
              <button
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                title="Table view"
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition ${
                  viewMode === "table"
                    ? "superadmin-shop-view-active"
                    : "superadmin-text-subtle hover:text-[var(--color-primary)]"
                }`}
                onClick={() => setViewMode("table")}
                type="button"
              >
                <Table2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                title="Grid view"
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition ${
                  viewMode === "grid"
                    ? "superadmin-shop-view-active"
                    : "superadmin-text-subtle hover:text-[var(--color-primary)]"
                }`}
                onClick={() => setViewMode("grid")}
                type="button"
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        {isLoading ? (
          viewMode === "table" ? (
            <div className="space-y-3 p-5" role="status" aria-label="Loading attendance">
              {[1, 2, 3, 4].map((item) => (
                <div key={item} className="superadmin-skeleton h-12 animate-pulse rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3.5 p-5 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading attendance">
              {[1, 2, 3].map((item) => (
                <div key={item} className="superadmin-skeleton h-28 animate-pulse rounded-2xl" />
              ))}
            </div>
          )
        ) : viewMode === "table" ? (
          pageRecords.length > 0 ? (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[820px] table-auto border-separate border-spacing-0 text-left text-sm">
                <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                  <tr>
                    <th className="whitespace-nowrap border-b border-white/10 px-5 py-4">Date</th>
                    <th className="whitespace-nowrap border-b border-white/10 px-4 py-4">Check In</th>
                    <th className="whitespace-nowrap border-b border-white/10 px-4 py-4">Break</th>
                    <th className="whitespace-nowrap border-b border-white/10 px-4 py-4">Check Out</th>
                    <th className="whitespace-nowrap border-b border-white/10 px-4 py-4 text-right">Working Hours</th>
                    <th className="whitespace-nowrap border-b border-white/10 px-4 py-4">Late / OT</th>
                    <th className="whitespace-nowrap border-b border-white/10 px-5 py-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRecords.map((row) => (
                    <tr className="superadmin-table-row group/row transition-colors" key={row.id || row.attendance_date}>
                      <td className="superadmin-heading whitespace-nowrap border-b border-[var(--color-border)] px-5 py-3.5 font-mono text-xs font-extrabold tabular-nums group-last/row:border-b-0">
                        {row.attendance_date}
                      </td>
                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 text-xs font-bold text-[var(--color-primary-dark)] tabular-nums group-last/row:border-b-0">
                        {row.check_in_time || "—"}
                      </td>
                      <td className="superadmin-text-muted whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 text-xs font-medium tabular-nums group-last/row:border-b-0">
                        {row.break_start_time ? `${row.break_start_time} – ${row.break_end_time || "Active"}` : "—"}
                      </td>
                      <td className="superadmin-heading whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 text-xs font-bold tabular-nums group-last/row:border-b-0">
                        {row.check_out_time || "—"}
                      </td>
                      <td className="superadmin-heading whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 text-right text-xs font-black tabular-nums group-last/row:border-b-0">
                        {row.working_hours || "0h 0m"}
                      </td>
                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 text-[11px] group-last/row:border-b-0">
                        <div className="flex flex-wrap gap-1.5">
                          {row.late_entry && row.late_entry !== "No" && (
                            <span className="superadmin-badge-warning inline-flex rounded-full border px-2.5 py-0.5 font-bold tabular-nums">
                              Late {row.late_entry}
                            </span>
                          )}
                          {row.overtime && row.overtime !== "No" && (
                            <span className="superadmin-badge-success inline-flex rounded-full border px-2.5 py-0.5 font-bold tabular-nums">
                              OT {row.overtime}
                            </span>
                          )}
                          {(!row.late_entry || row.late_entry === "No") && (!row.overtime || row.overtime === "No") && (
                            <span className="superadmin-text-subtle">—</span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap border-b border-[var(--color-border)] px-5 py-3.5 group-last/row:border-b-0">
                        <StatusBadge status={row.attendance_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex min-h-56 flex-col items-center justify-center px-5 py-12 text-center">
              <span className="superadmin-empty-icon flex h-12 w-12 items-center justify-center rounded-2xl">
                <CalendarDays size={22} aria-hidden="true" />
              </span>
              <p className="superadmin-heading mt-3 text-sm font-extrabold">No attendance records</p>
              <p className="superadmin-text-muted mt-1 text-xs">
                No entries recorded for {MONTHS[selectedMonth - 1]} {selectedYear}.
              </p>
            </div>
          )
        ) : pageRecords.length > 0 ? (
          <div className="grid gap-3.5 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
            {pageRecords.map((row) => (
              <article
                className="superadmin-shop-grid-card flex flex-col justify-between rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5"
                key={row.id || row.attendance_date}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="superadmin-table-cell-accent rounded-md border px-2 py-0.5 font-mono text-[11px] font-black tabular-nums">
                    {row.attendance_date}
                  </span>
                  <StatusBadge status={row.attendance_status} />
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-bold uppercase">In</p>
                    <p className="mt-0.5 font-bold text-[var(--color-primary-dark)] tabular-nums">{row.check_in_time || "—"}</p>
                  </div>
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-bold uppercase">Out</p>
                    <p className="superadmin-heading mt-0.5 font-bold tabular-nums">{row.check_out_time || "—"}</p>
                  </div>
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-bold uppercase">Hours</p>
                    <p className="superadmin-heading mt-0.5 font-black tabular-nums">{row.working_hours || "0h 0m"}</p>
                  </div>
                </div>
                <div className="superadmin-divider mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[11px]">
                  <span className="superadmin-text-muted tabular-nums">
                    Break: {row.break_start_time ? `${row.break_start_time} – ${row.break_end_time || "Active"}` : "—"}
                  </span>
                  <div className="flex gap-1.5">
                    {row.late_entry && row.late_entry !== "No" && (
                      <span className="superadmin-badge-warning rounded-full border px-2 py-0.5 text-[10px] font-bold">
                        Late {row.late_entry}
                      </span>
                    )}
                    {row.overtime && row.overtime !== "No" && (
                      <span className="superadmin-badge-success rounded-full border px-2 py-0.5 text-[10px] font-bold">
                        OT {row.overtime}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="flex min-h-56 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-12 w-12 items-center justify-center rounded-2xl">
              <CalendarDays size={22} aria-hidden="true" />
            </span>
            <p className="superadmin-heading mt-3 text-sm font-extrabold">No attendance records</p>
            <p className="superadmin-text-muted mt-1 text-xs">
              No entries recorded for {MONTHS[selectedMonth - 1]} {selectedYear}.
            </p>
          </div>
        )}

        <footer className="superadmin-table-toolbar flex flex-col gap-3 border-t px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="superadmin-text-muted">
            Showing <span className="superadmin-heading font-bold tabular-nums">{firstRecord}–{lastRecord}</span> of{" "}
            <span className="superadmin-heading font-bold tabular-nums">{records.length}</span> record{records.length === 1 ? "" : "s"}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <PageSizePicker
              onChange={(nextSize) => {
                setPageSize(nextSize);
                setCurrentPage(1);
              }}
              value={pageSize}
            />
            <span className="superadmin-text-muted mx-1 font-semibold tabular-nums">
              Page {safePage} of {pageCount}
            </span>
            <button
              aria-label="Previous page"
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              type="button"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              aria-label="Next page"
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage >= pageCount}
              onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
              type="button"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </footer>
      </section>

      {/* Self-Entry Modal (Today & Current Time Only) */}
      {isSelfModalOpen && (
        <FormModal
          className="max-w-2xl"
          footer={(
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                className="superadmin-action-pill min-h-10 cursor-pointer rounded-xl border px-5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isSubmittingSelf}
                onClick={() => setIsSelfModalOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl px-6 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isSubmittingSelf || Boolean(todayRecord?.check_out_time) || !canSubmitWithLocation}
                form="self-attendance-form"
                title={!canSubmitWithLocation ? "Fetch GPS location first to mark attendance" : undefined}
                type="submit"
              >
                {isSubmittingSelf && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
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
