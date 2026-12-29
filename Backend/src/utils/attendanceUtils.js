function getLocalDateString(date = new Date()) {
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

function getLocalTimeString(date = new Date()) {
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

function isValidDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function parseTimeToMinutes(value) {
  if (!value) return null;
  const normalized = String(value).trim();
  if (!normalized || normalized === "--") return null;

  if (normalized.includes(" ")) {
    const [time, modifier] = normalized.split(" ");
    const [hoursStr, minutesStr] = time.split(":");
    let hours = Number.parseInt(hoursStr, 10);
    const minutes = Number.parseInt(minutesStr, 10);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
    if (modifier.toUpperCase() === "PM" && hours !== 12) hours += 12;
    if (modifier.toUpperCase() === "AM" && hours === 12) hours = 0;
    return hours * 60 + minutes;
  }

  const [hours, minutes] = normalized.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  return hours * 60 + minutes;
}

function formatMinutesToDuration(totalMinutes) {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;
  return `${hours}h ${minutes}m`;
}

function calculateAttendanceMetrics({
  check_in_time,
  check_out_time,
  break_start_time,
  break_end_time,
}) {
  const shiftStart = parseTimeToMinutes("09:30");
  const shiftEnd = parseTimeToMinutes("18:00");
  const autoBreakStart = parseTimeToMinutes("14:00");
  const autoBreakEnd = parseTimeToMinutes("15:00");

  const checkInMinutes = parseTimeToMinutes(check_in_time);
  const checkOutMinutes = parseTimeToMinutes(check_out_time);
  const breakStartMinutes = parseTimeToMinutes(break_start_time);
  const breakEndMinutes = parseTimeToMinutes(break_end_time);

  let lateEntry = "No";
  let earlyExit = "No";
  let overtime = "No";
  let workingHours = "0h 0m";
  let attendanceStatus = "Absent";

  if (checkInMinutes !== null) {
    const lateBy = checkInMinutes - shiftStart;
    if (lateBy > 0) {
      lateEntry = formatMinutesToDuration(lateBy);
    }
    attendanceStatus = "Present";
  }

  if (checkInMinutes !== null && checkOutMinutes !== null) {
    const exitBefore = shiftEnd - checkOutMinutes;
    if (exitBefore > 0) {
      earlyExit = formatMinutesToDuration(exitBefore);
    }

    let durationMinutes = Math.max(0, checkOutMinutes - checkInMinutes);
    let breakDuration = 0;

    if (breakStartMinutes !== null && breakEndMinutes !== null) {
      breakDuration = Math.max(0, breakEndMinutes - breakStartMinutes);
    } else if (breakStartMinutes !== null && breakEndMinutes === null) {
      breakDuration = Math.max(0, checkOutMinutes - breakStartMinutes);
    } else if (checkInMinutes <= autoBreakStart && checkOutMinutes >= autoBreakEnd) {
      breakDuration = 60;
    }

    durationMinutes = Math.max(0, durationMinutes - breakDuration);
    workingHours = formatMinutesToDuration(durationMinutes);

    const overtimeMinutes = Math.max(0, checkOutMinutes - shiftEnd);
    if (overtimeMinutes > 0) {
      overtime = formatMinutesToDuration(overtimeMinutes);
    }

    if (durationMinutes > 0 && durationMinutes <= 270) {
      attendanceStatus = "Half Day";
    }
  }

  return {
    late_entry: lateEntry,
    early_exit: earlyExit,
    overtime,
    working_hours: workingHours,
    attendance_status: attendanceStatus,
  };
}

function getDistanceInMeters(lat1, lon1, lat2, lon2) {
  const earthRadius = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadius * c;
}

module.exports = {
  getLocalDateString,
  getLocalTimeString,
  isValidDateString,
  parseTimeToMinutes,
  calculateAttendanceMetrics,
  getDistanceInMeters,
};
