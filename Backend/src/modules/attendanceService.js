const { randomUUID } = require("node:crypto");
const {
  calculateAttendanceMetrics,
  getDistanceInMeters,
  getLocalDateString,
  getLocalTimeString,
  isValidDateString,
  parseTimeToMinutes,
} = require("../utils/attendanceUtils");

const SELF_TIME_TOLERANCE_MINUTES = 5;

function minutesDifference(a, b) {
  const diff = Math.abs(a - b);
  return Math.min(diff, 1440 - diff);
}

function normalizeTimeValue(value) {
  if (value === undefined || value === null) return "";
  const trimmed = String(value).trim();
  if (!trimmed || trimmed === "--") return "";
  const mins = parseTimeToMinutes(trimmed);
  if (mins === null) return trimmed;
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
}

const DEFAULT_ALLOWED_RADIUS_METERS = 300;
const MIN_ALLOWED_RADIUS_METERS = 50;
const MAX_ALLOWED_RADIUS_METERS = 1000;

function parseAllowedRadius(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < MIN_ALLOWED_RADIUS_METERS || num > MAX_ALLOWED_RADIUS_METERS) {
    return DEFAULT_ALLOWED_RADIUS_METERS;
  }
  return Math.round(num);
}
const VALID_STATUSES = new Set(["Present", "Absent", "Half Day", "On Leave", "Holiday"]);
const ADMIN_ROLES = new Set(["admin", "superadmin"]);
const ROLE_COLORS = ["#082B59", "#00877F", "#087EBD", "#00A99D", "#38BDF8", "#14B8A6"];

function safeJson(value, fallback = {}) {
  if (!value) return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function formatRoleLabel(role) {
  const cleaned = String(role || "Staff").trim().replace(/[_-]+/g, " ");
  return cleaned.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function serializeAttendanceRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    attendance_uuid: row.attendance_uuid,
    attendance_code: row.attendance_code || "",
    admin_id: row.admin_id,
    hospital_id: row.hospital_id ? Number(row.hospital_id) : null,
    employee_user_id: row.employee_user_id ? Number(row.employee_user_id) : null,
    employee_id: row.employee_id,
    employee_code: row.employee_code || "",
    employee_name: row.employee_name || "",
    employee_role: row.employee_role || "",
    attendance_date: row.attendance_date ? String(row.attendance_date).slice(0, 10) : "",
    month: Number(row.month || 0),
    year: Number(row.year || 0),
    check_in_time: row.check_in_time || "",
    check_out_time: row.check_out_time || "",
    break_start_time: row.break_start_time || "",
    break_end_time: row.break_end_time || "",
    working_hours: row.working_hours || "0h 0m",
    late_entry: row.late_entry || "No",
    early_exit: row.early_exit || "No",
    overtime: row.overtime || "No",
    attendance_status: row.attendance_status || "Present",
    location: row.location || "",
    notes: row.notes || "",
    created_by: row.created_by,
    updated_by: row.updated_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function createAttendanceService(pool, adminCodeSettingsService = null) {
  async function getBranchLocation(hospitalId, adminId = null) {
    const parseCoordsFromSettings = (settingsRaw) => {
      const stored = settingsRaw ? safeJson(settingsRaw, {}) : {};
      const shopLocation = stored.shopLocation || {};
      const lat =
        shopLocation.latitude !== "" && shopLocation.latitude !== undefined && shopLocation.latitude !== null
          ? Number(shopLocation.latitude)
          : NaN;
      const lng =
        shopLocation.longitude !== "" && shopLocation.longitude !== undefined && shopLocation.longitude !== null
          ? Number(shopLocation.longitude)
          : NaN;
      const hasCoords =
        Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
      return {
        hasCoords,
        lat: hasCoords ? lat : null,
        lng: hasCoords ? lng : null,
        allowedRadiusMeters: parseAllowedRadius(shopLocation.attendanceRadiusMeters),
        stored,
      };
    };

    let branch = null;
    if (hospitalId) {
      const [branchRows] = await pool.execute(
        "SELECT id, shop_name, address, city, state FROM hospital_branches WHERE id = ? LIMIT 1",
        [hospitalId],
      );
      branch = branchRows[0] || null;
    }

    // Build ordered candidate branch_keys matching adminSettingsRouter (branch:<id> then global)
    const candidateKeys = [];
    if (hospitalId) candidateKeys.push(`branch:${hospitalId}`);
    if (adminId) {
      const [ownedBranches] = await pool.execute(
        `SELECT b.id, b.shop_name, b.address, b.city, b.state
         FROM hospital_branches b
         INNER JOIN users u ON u.id = b.owner_user_id
         WHERE u.user_id = ?
         ORDER BY b.id DESC`,
        [adminId],
      );
      for (const owned of ownedBranches) {
        if (!branch) branch = owned;
        const key = `branch:${owned.id}`;
        if (!candidateKeys.includes(key)) candidateKeys.push(key);
      }
    }
    candidateKeys.push("global");

    let resolved = { hasCoords: false, lat: null, lng: null, allowedRadiusMeters: DEFAULT_ALLOWED_RADIUS_METERS, stored: {} };
    for (const key of candidateKeys) {
      const [settingsRows] = await pool.execute(
        "SELECT settings FROM receipt_settings WHERE branch_key = ? LIMIT 1",
        [key],
      );
      if (!settingsRows[0]) continue;
      const candidate = parseCoordsFromSettings(settingsRows[0].settings);
      if (candidate.hasCoords) {
        resolved = candidate;
        break;
      }
      if (!resolved.stored?.businessName) {
        resolved = candidate;
      }
    }

    return {
      geofenceConfigured: resolved.hasCoords,
      latitude: resolved.lat,
      longitude: resolved.lng,
      allowedRadiusMeters: resolved.allowedRadiusMeters,
      hospitalName: branch?.shop_name || resolved.stored?.businessName || "",
      address:
        resolved.stored?.address ||
        [branch?.address, branch?.city, branch?.state].filter(Boolean).join(", "),
    };
  }

  /**
   * Resolves the owning admin_id, hospital_id, and staff identity for ANY logged-in user.
   * Guarantees strict tenant isolation between hospital admins.
   */
  async function resolveContext(auth) {
    const role = String(auth?.role || "").toLowerCase();
    const userId = auth?.id;
    const userUuid = String(auth?.user_id || auth?.id || "").trim();

    if (!userUuid) {
      throw createHttpError(401, "Your account ID is missing. Please sign in again.");
    }

    if (role === "admin") {
      const [users] = await pool.execute(
        "SELECT id, user_id, username, email, hospital_id FROM users WHERE id = ? LIMIT 1",
        [userId],
      );
      let hospitalId = users[0]?.hospital_id ? Number(users[0].hospital_id) : null;
      if (!hospitalId) {
        const [owned] = await pool.execute(
          "SELECT id FROM hospital_branches WHERE owner_user_id = ? ORDER BY id ASC LIMIT 1",
          [userId],
        );
        hospitalId = owned[0]?.id ? Number(owned[0].id) : null;
      }
      return {
        isAdmin: true,
        adminId: users[0]?.user_id || userUuid,
        hospitalId,
        actorId: users[0]?.user_id || userUuid,
        actorUserId: users[0]?.id || userId || null,
        selfEmployee: null,
      };
    }

    if (role === "superadmin") {
      return {
        isAdmin: true,
        isSuperAdmin: true,
        adminId: userUuid,
        hospitalId: null,
        actorId: userUuid,
        actorUserId: userId || null,
        selfEmployee: null,
      };
    }

    // Staff roles: pharmacist, lab technician, doctor, nurse, receptionist, employee, manager
    const [users] = await pool.execute(
      "SELECT id, user_id, username, email, role, hospital_id FROM users WHERE id = ? LIMIT 1",
      [userId],
    );
    const user = users[0];
    if (!user) {
      throw createHttpError(401, "User account not found.");
    }

    let [employees] = await pool.execute(
      "SELECT * FROM hospital_employees WHERE user_id = ? LIMIT 1",
      [user.id],
    );
    if (!employees[0] && user.email) {
      [employees] = await pool.execute(
        "SELECT * FROM hospital_employees WHERE LOWER(official_email) = LOWER(?) OR LOWER(personal_email) = LOWER(?) LIMIT 1",
        [user.email, user.email],
      );
    }

    const employee = employees[0] || null;
    let adminId = employee?.created_by || null;
    let hospitalId = user.hospital_id ? Number(user.hospital_id) : null;

    if (!adminId && hospitalId) {
      const [branchRows] = await pool.execute(
        `SELECT u.user_id AS owner_uuid
         FROM hospital_branches b
         INNER JOIN users u ON u.id = b.owner_user_id
         WHERE b.id = ? LIMIT 1`,
        [hospitalId],
      );
      adminId = branchRows[0]?.owner_uuid || null;
    }

    if (!hospitalId && adminId) {
      const [adminBranch] = await pool.execute(
        `SELECT b.id
         FROM hospital_branches b
         INNER JOIN users u ON u.id = b.owner_user_id
         WHERE u.user_id = ? ORDER BY b.id ASC LIMIT 1`,
        [adminId],
      );
      hospitalId = adminBranch[0]?.id ? Number(adminBranch[0].id) : null;
    }

    if (!adminId) {
      throw createHttpError(403, "No hospital admin is linked to this employee account yet.");
    }

    const canonicalEmployeeId = employee ? String(employee.id) : String(user.user_id);
    const employeeName = employee
      ? `${employee.first_name || ""} ${employee.last_name || ""}`.trim() || user.username
      : user.username;

    return {
      isAdmin: false,
      adminId,
      hospitalId,
      actorId: user.user_id,
      actorUserId: user.id,
      selfEmployee: {
        employee_id: canonicalEmployeeId,
        employee_user_id: user.id,
        employee_code: employee?.employee_code || "",
        employee_name: employeeName,
        employee_role: employee?.role || employee?.login_role || user.role || "",
      },
    };
  }

  async function resolveTargetEmployee(context, requestedEmployeeId) {
    if (!context.isAdmin) {
      if (requestedEmployeeId && String(requestedEmployeeId) !== context.selfEmployee.employee_id && String(requestedEmployeeId) !== context.actorId) {
        throw createHttpError(403, "You can only access your own attendance record.");
      }
      return context.selfEmployee;
    }

    const idStr = String(requestedEmployeeId || "").trim();
    if (!idStr) {
      throw createHttpError(400, "Please select an employee.");
    }

    const [rows] = await pool.execute(
      `SELECT e.*, u.user_id AS linked_user_uuid
       FROM hospital_employees e
       LEFT JOIN users u ON u.id = e.user_id
       WHERE e.created_by = ?
         AND (CAST(e.id AS CHAR) = ? OR e.employee_code = ? OR u.user_id = ?)
       LIMIT 1`,
      [context.adminId, idStr, idStr, idStr],
    );

    if (!rows[0]) {
      throw createHttpError(404, "Employee not found under your hospital account.");
    }

    const employee = rows[0];
    return {
      employee_id: String(employee.id),
      employee_user_id: employee.user_id ? Number(employee.user_id) : null,
      employee_code: employee.employee_code || "",
      employee_name: `${employee.first_name || ""} ${employee.last_name || ""}`.trim() || employee.username || "Employee",
      employee_role: employee.role || employee.login_role || "employee",
    };
  }

  async function assertGeofence(context, payload, existing = null) {
    if (context.isAdmin) return;
    const location = await getBranchLocation(context.hospitalId, context.adminId);
    if (!location.geofenceConfigured) {
      throw createHttpError(
        400,
        "Hospital GPS location is not saved yet. Please ask the admin to save the hospital location in Settings → Location.",
      );
    }

    const hasLatLng =
      payload?.latitude !== null &&
      payload?.latitude !== undefined &&
      payload?.latitude !== "" &&
      payload?.longitude !== null &&
      payload?.longitude !== undefined &&
      payload?.longitude !== "";
    const lat = hasLatLng ? Number(payload.latitude) : NaN;
    const lng = hasLatLng ? Number(payload.longitude) : NaN;

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      // Allow subsequent same-day updates if GPS was already verified on today's check-in
      if (existing?.check_in_time && existing?.location) return;
      throw createHttpError(
        400,
        `Please fetch your GPS location to verify you are within ${location.allowedRadiusMeters}m of ${location.hospitalName || "the hospital"}.`,
      );
    }

    const distance = getDistanceInMeters(lat, lng, location.latitude, location.longitude);
    if (distance > location.allowedRadiusMeters) {
      throw createHttpError(
        403,
        `You are ${Math.round(distance)}m away from ${location.hospitalName || "the hospital"}. You must be within ${location.allowedRadiusMeters}m to mark attendance.`,
      );
    }
  }

  async function findByEmployeeDate(adminId, employeeId, attendanceDate) {
    const [rows] = await pool.execute(
      `SELECT *, DATE_FORMAT(attendance_date, '%Y-%m-%d') AS attendance_date
       FROM hospital_attendance
       WHERE admin_id = ? AND employee_id = ? AND attendance_date = ?
       LIMIT 1`,
      [adminId, String(employeeId), attendanceDate],
    );
    return rows[0] ? serializeAttendanceRow(rows[0]) : null;
  }

  async function upsertAttendanceRow(context, target, attendanceDate, data) {
    const [yearStr, monthStr] = attendanceDate.split("-");
    const year = Number.parseInt(yearStr, 10);
    const month = Number.parseInt(monthStr, 10);

    const computed = calculateAttendanceMetrics({
      check_in_time: data.check_in_time || null,
      check_out_time: data.check_out_time || null,
      break_start_time: data.break_start_time || null,
      break_end_time: data.break_end_time || null,
    });

    const finalStatus =
      data.attendance_status && VALID_STATUSES.has(data.attendance_status)
        ? data.attendance_status === "Present" && computed.attendance_status === "Half Day"
          ? "Half Day"
          : data.attendance_status
        : computed.attendance_status || "Present";

    const existing = await findByEmployeeDate(context.adminId, target.employee_id, attendanceDate);

    if (existing) {
      await pool.execute(
        `UPDATE hospital_attendance
         SET employee_code = ?, employee_name = ?, employee_role = ?,
             hospital_id = COALESCE(hospital_id, ?),
             employee_user_id = COALESCE(employee_user_id, ?),
             check_in_time = ?, check_out_time = ?, break_start_time = ?, break_end_time = ?,
             working_hours = ?, late_entry = ?, early_exit = ?, overtime = ?,
             attendance_status = ?, location = ?, notes = ?, updated_by = ?
         WHERE id = ?`,
        [
          target.employee_code || existing.employee_code || null,
          target.employee_name || existing.employee_name,
          target.employee_role || existing.employee_role || null,
          context.hospitalId,
          target.employee_user_id,
          data.check_in_time ?? null,
          data.check_out_time ?? null,
          data.break_start_time ?? null,
          data.break_end_time ?? null,
          computed.working_hours,
          computed.late_entry,
          computed.early_exit,
          computed.overtime,
          finalStatus,
          data.location !== undefined ? data.location : existing.location || null,
          data.notes !== undefined ? data.notes : existing.notes || null,
          context.actorId,
          existing.id,
        ],
      );
      return {
        isNew: false,
        attendance: await findByEmployeeDate(context.adminId, target.employee_id, attendanceDate),
      };
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [branches] = context.hospitalId
        ? await connection.execute("SELECT hospital_uuid FROM hospital_branches WHERE id = ? LIMIT 1", [context.hospitalId])
        : [[]];
      const attendanceCode = adminCodeSettingsService && branches[0]?.hospital_uuid && !context.isSuperAdmin
        ? await adminCodeSettingsService.generateNextCode(
          connection,
          branches[0].hospital_uuid,
          "attendance",
          { table: "hospital_attendance", column: "attendance_code" },
        )
        : null;
      await connection.execute(
      `INSERT INTO hospital_attendance (
         attendance_uuid, attendance_code, admin_id, hospital_id, employee_user_id,
         employee_id, employee_code, employee_name, employee_role,
         attendance_date, month, year,
         check_in_time, check_out_time, break_start_time, break_end_time,
         working_hours, late_entry, early_exit, overtime,
         attendance_status, location, notes, created_by, updated_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          attendanceCode,
          context.adminId,
          context.hospitalId,
          target.employee_user_id,
          target.employee_id,
          target.employee_code || null,
          target.employee_name,
          target.employee_role || null,
          attendanceDate,
          month,
          year,
          data.check_in_time ?? null,
          data.check_out_time ?? null,
          data.break_start_time ?? null,
          data.break_end_time ?? null,
          computed.working_hours,
          computed.late_entry,
          computed.early_exit,
          computed.overtime,
          finalStatus,
          data.location || null,
          data.notes || null,
          context.actorId,
          context.actorId,
        ],
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    return {
      isNew: true,
      attendance: await findByEmployeeDate(context.adminId, target.employee_id, attendanceDate),
    };
  }

  return {
    async getLocation(auth) {
      const context = await resolveContext(auth);
      return getBranchLocation(context.hospitalId, context.adminId);
    },

    async clockIn(auth, payload = {}) {
      const context = await resolveContext(auth);
      const target = await resolveTargetEmployee(context, payload.employee_id);
      const todayIST = getLocalDateString();
      if (!context.isAdmin && payload.date && String(payload.date).trim() !== todayIST) {
        throw createHttpError(403, "You can only mark attendance for today's date.");
      }
      const attendanceDate = context.isAdmin && isValidDateString(payload.date) ? payload.date : todayIST;
      const timeStr = context.isAdmin ? (payload.check_in_time || getLocalTimeString()) : getLocalTimeString();

      const existing = await findByEmployeeDate(context.adminId, target.employee_id, attendanceDate);
      if (existing?.check_in_time) {
        throw createHttpError(409, "Already clocked in for this date.");
      }

      await assertGeofence(context, payload, existing);

      const result = await upsertAttendanceRow(context, target, attendanceDate, {
        check_in_time: timeStr,
        check_out_time: existing?.check_out_time || null,
        break_start_time: existing?.break_start_time || null,
        break_end_time: existing?.break_end_time || null,
        attendance_status: "Present",
        location: payload.location || existing?.location || null,
        notes: payload.notes ?? existing?.notes ?? null,
      });

      return result;
    },

    async breakStart(auth, payload = {}) {
      const context = await resolveContext(auth);
      const target = await resolveTargetEmployee(context, payload.employee_id);
      const todayIST = getLocalDateString();
      if (!context.isAdmin && payload.date && String(payload.date).trim() !== todayIST) {
        throw createHttpError(403, "You can only mark attendance for today's date.");
      }
      const attendanceDate = context.isAdmin && isValidDateString(payload.date) ? payload.date : todayIST;
      const timeStr = context.isAdmin ? (payload.break_start_time || getLocalTimeString()) : getLocalTimeString();

      const existing = await findByEmployeeDate(context.adminId, target.employee_id, attendanceDate);
      if (!existing || !existing.check_in_time) {
        throw createHttpError(404, "No clock-in record found for today. Please clock in first.");
      }
      if (existing.check_out_time) {
        throw createHttpError(400, "Already clocked out for today.");
      }
      if (existing.break_start_time && !existing.break_end_time) {
        throw createHttpError(400, "Break is already in progress.");
      }

      const result = await upsertAttendanceRow(context, target, attendanceDate, {
        check_in_time: existing.check_in_time,
        check_out_time: existing.check_out_time || null,
        break_start_time: timeStr,
        break_end_time: null,
        attendance_status: existing.attendance_status,
        location: existing.location,
        notes: existing.notes,
      });

      return result;
    },

    async breakEnd(auth, payload = {}) {
      const context = await resolveContext(auth);
      const target = await resolveTargetEmployee(context, payload.employee_id);
      const todayIST = getLocalDateString();
      if (!context.isAdmin && payload.date && String(payload.date).trim() !== todayIST) {
        throw createHttpError(403, "You can only mark attendance for today's date.");
      }
      const attendanceDate = context.isAdmin && isValidDateString(payload.date) ? payload.date : todayIST;
      const timeStr = context.isAdmin ? (payload.break_end_time || getLocalTimeString()) : getLocalTimeString();

      const existing = await findByEmployeeDate(context.adminId, target.employee_id, attendanceDate);
      if (!existing) throw createHttpError(404, "No attendance record found for today.");
      if (!existing.break_start_time) throw createHttpError(400, "Break was not started.");
      if (existing.break_end_time) throw createHttpError(400, "Break already ended.");

      const result = await upsertAttendanceRow(context, target, attendanceDate, {
        check_in_time: existing.check_in_time,
        check_out_time: existing.check_out_time || null,
        break_start_time: existing.break_start_time,
        break_end_time: timeStr,
        attendance_status: existing.attendance_status,
        location: existing.location,
        notes: existing.notes,
      });

      return result;
    },

    async clockOut(auth, payload = {}) {
      const context = await resolveContext(auth);
      const target = await resolveTargetEmployee(context, payload.employee_id);
      const todayIST = getLocalDateString();
      if (!context.isAdmin && payload.date && String(payload.date).trim() !== todayIST) {
        throw createHttpError(403, "You can only mark attendance for today's date.");
      }
      const attendanceDate = context.isAdmin && isValidDateString(payload.date) ? payload.date : todayIST;
      const timeStr = context.isAdmin ? (payload.check_out_time || getLocalTimeString()) : getLocalTimeString();

      const existing = await findByEmployeeDate(context.adminId, target.employee_id, attendanceDate);
      if (!existing || !existing.check_in_time) {
        throw createHttpError(404, "No clock-in record found for today.");
      }
      if (existing.check_out_time) {
        throw createHttpError(400, "Already clocked out for today.");
      }
      if (existing.break_start_time && !existing.break_end_time) {
        throw createHttpError(400, "Please end your break before clocking out.");
      }

      const result = await upsertAttendanceRow(context, target, attendanceDate, {
        check_in_time: existing.check_in_time,
        check_out_time: timeStr,
        break_start_time: existing.break_start_time || null,
        break_end_time: existing.break_end_time || null,
        attendance_status: "Present",
        location: payload.location || existing.location || null,
        notes: payload.notes ?? existing.notes ?? null,
      });

      return result;
    },

    async saveAttendance(auth, payload = {}) {
      const context = await resolveContext(auth);
      const target = await resolveTargetEmployee(context, payload.employee_id);
      const todayIST = getLocalDateString();

      if (!context.isAdmin) {
        if (payload.date && String(payload.date).trim() !== todayIST) {
          throw createHttpError(
            403,
            "You can only mark attendance for today's date. Previous and future dates are restricted to admins.",
          );
        }
        const attendanceDate = todayIST;
        const existing = await findByEmployeeDate(context.adminId, target.employee_id, attendanceDate);
        const nowTimeStr = getLocalTimeString();
        const nowMinutes = parseTimeToMinutes(nowTimeStr);

        const timeFields = [
          ["check_in_time", "Check In Time"],
          ["check_out_time", "Check Out Time"],
          ["break_start_time", "Break Start"],
          ["break_end_time", "Break End"],
        ];

        const resolvedTimes = {};
        for (const [field, label] of timeFields) {
          const existingNormalized = normalizeTimeValue(existing?.[field]);
          const submittedNormalized = normalizeTimeValue(payload[field]);

          // Keep already recorded timestamps immutable for non-admin staff
          if (existingNormalized) {
            if (submittedNormalized && submittedNormalized !== existingNormalized) {
              throw createHttpError(403, `${label} is already recorded and cannot be modified.`);
            }
            resolvedTimes[field] = existingNormalized;
            continue;
          }

          if (!submittedNormalized) {
            resolvedTimes[field] = null;
            continue;
          }

          const submittedMinutes = parseTimeToMinutes(submittedNormalized);
          if (
            submittedMinutes === null ||
            nowMinutes === null ||
            minutesDifference(submittedMinutes, nowMinutes) > SELF_TIME_TOLERANCE_MINUTES
          ) {
            throw createHttpError(
              400,
              `Only the current time can be recorded for ${label}. Previous and future times are not allowed.`,
            );
          }

          // Store authoritative server current time to prevent minor backdating
          resolvedTimes[field] = nowTimeStr;
        }

        if (resolvedTimes.check_out_time && !resolvedTimes.check_in_time) {
          throw createHttpError(400, "Please check in before checking out.");
        }
        if (resolvedTimes.break_start_time && !resolvedTimes.check_in_time) {
          throw createHttpError(400, "Please check in before starting a break.");
        }
        if (resolvedTimes.break_end_time && !resolvedTimes.break_start_time) {
          throw createHttpError(400, "Please start a break before ending it.");
        }
        if (resolvedTimes.check_out_time && resolvedTimes.break_start_time && !resolvedTimes.break_end_time) {
          throw createHttpError(400, "Please end the break before setting a check-out time.");
        }

        if (resolvedTimes.check_in_time) {
          await assertGeofence(context, payload, existing);
        }

        return upsertAttendanceRow(context, target, attendanceDate, {
          ...resolvedTimes,
          attendance_status: existing?.attendance_status || "Present",
          location: payload.location || existing?.location || null,
          notes: payload.notes ?? existing?.notes ?? null,
        });
      }

      const attendanceDate = isValidDateString(payload.date) ? payload.date : todayIST;

      if (payload.check_out_time && payload.break_start_time && !payload.break_end_time) {
        throw createHttpError(400, "Please end the break before setting a check-out time.");
      }

      return upsertAttendanceRow(context, target, attendanceDate, {
        check_in_time: payload.check_in_time || null,
        check_out_time: payload.check_out_time || null,
        break_start_time: payload.break_start_time || null,
        break_end_time: payload.break_end_time || null,
        attendance_status: payload.attendance_status || undefined,
        location: payload.location || null,
        notes: payload.notes || null,
      });
    },

    async getByEmployeeDate(auth, query = {}) {
      const context = await resolveContext(auth);
      const target = await resolveTargetEmployee(context, query.employee_id);
      const attendanceDate = isValidDateString(query.date) ? query.date : getLocalDateString();
      const attendance = await findByEmployeeDate(context.adminId, target.employee_id, attendanceDate);
      return { attendance };
    },

    async getMyAttendance(auth, query = {}) {
      const context = await resolveContext(auth);
      if (context.isAdmin) {
        return { data: [], location: await getBranchLocation(context.hospitalId, context.adminId), startDate: "", endDate: "" };
      }
      const todayIST = getLocalDateString();
      const [yStr, mStr] = todayIST.split("-");
      const year = Number.parseInt(query.year, 10) || Number.parseInt(yStr, 10);
      const month = Number.parseInt(query.month, 10) || Number.parseInt(mStr, 10);
      const paddedMonth = String(month).padStart(2, "0");
      const daysInMonth = new Date(year, month, 0).getDate();
      const startDate = isValidDateString(query.startDate) ? query.startDate : `${year}-${paddedMonth}-01`;
      const endDate = isValidDateString(query.endDate) ? query.endDate : `${year}-${paddedMonth}-${String(daysInMonth).padStart(2, "0")}`;

      const [rows] = await pool.execute(
        `SELECT *, DATE_FORMAT(attendance_date, '%Y-%m-%d') AS attendance_date
         FROM hospital_attendance
         WHERE admin_id = ? AND employee_id = ? AND attendance_date BETWEEN ? AND ?
         ORDER BY attendance_date DESC, id DESC`,
        [context.adminId, context.selfEmployee.employee_id, startDate, endDate],
      );

      const todayRecord = await findByEmployeeDate(context.adminId, context.selfEmployee.employee_id, todayIST);
      const location = await getBranchLocation(context.hospitalId, context.adminId);

      return {
        employee: context.selfEmployee,
        data: rows.map(serializeAttendanceRow),
        todayRecord,
        location,
        startDate,
        endDate,
      };
    },

    async getEmployeeAttendance(auth, employeeId, query = {}) {
      const context = await resolveContext(auth);
      const target = await resolveTargetEmployee(context, employeeId);

      const todayIST = getLocalDateString();
      const [yStr, mStr] = todayIST.split("-");
      const year = Number.parseInt(query.year, 10) || Number.parseInt(yStr, 10);
      const month = Number.parseInt(query.month, 10) || Number.parseInt(mStr, 10);
      const paddedMonth = String(month).padStart(2, "0");
      const daysInMonth = new Date(year, month, 0).getDate();
      const startDate = isValidDateString(query.startDate) ? query.startDate : `${year}-${paddedMonth}-01`;
      const endDate = isValidDateString(query.endDate) ? query.endDate : `${year}-${paddedMonth}-${String(daysInMonth).padStart(2, "0")}`;

      const [rows] = await pool.execute(
        `SELECT *, DATE_FORMAT(attendance_date, '%Y-%m-%d') AS attendance_date
         FROM hospital_attendance
         WHERE admin_id = ? AND employee_id = ? AND attendance_date BETWEEN ? AND ?
         ORDER BY attendance_date DESC, id DESC`,
        [context.adminId, target.employee_id, startDate, endDate],
      );

      return {
        employee: target,
        data: rows.map(serializeAttendanceRow),
        startDate,
        endDate,
      };
    },

    async getSummary(auth, query = {}) {
      const context = await resolveContext(auth);
      if (!context.isAdmin) {
        throw createHttpError(403, "Admin access is required to view attendance summary.");
      }

      const todayIST = getLocalDateString();
      const startDate = isValidDateString(query.startDate) ? query.startDate : todayIST;
      const endDate = isValidDateString(query.endDate) ? query.endDate : startDate;

      const [employees] = await pool.execute(
        `SELECT id, user_id, employee_code, first_name, last_name, role, login_role, designation, account_status, employment_status
         FROM hospital_employees
         WHERE created_by = ?
         ORDER BY first_name, last_name`,
        [context.adminId],
      );

      const [records] = await pool.execute(
        `SELECT *, DATE_FORMAT(attendance_date, '%Y-%m-%d') AS attendance_date
         FROM hospital_attendance
         WHERE admin_id = ? AND attendance_date BETWEEN ? AND ?
         ORDER BY attendance_date DESC, updated_at DESC`,
        [context.adminId, startDate, endDate],
      );

      const recordsByEmp = new Map();
      for (const record of records) {
        const key = String(record.employee_id);
        if (!recordsByEmp.has(key)) recordsByEmp.set(key, []);
        recordsByEmp.get(key).push(record);
      }

      const isSingleDay = startDate === endDate;
      const summaryRows = employees.map((emp) => {
        const empId = String(emp.id);
        const empRecords = recordsByEmp.get(empId) || [];
        const presentDays = empRecords.filter((r) => r.attendance_status === "Present").length;
        const halfDays = empRecords.filter((r) => r.attendance_status === "Half Day").length;
        const absentDays = empRecords.filter((r) => r.attendance_status === "Absent").length;
        const lateDays = empRecords.filter((r) => r.late_entry && r.late_entry !== "No" && r.late_entry !== "--").length;
        const latest = empRecords[0] || null;
        const status = isSingleDay
          ? latest?.attendance_status || (startDate === todayIST ? "Pending" : "Absent")
          : presentDays > 0
            ? "Present"
            : halfDays > 0
              ? "Half Day"
              : "Absent";

        return {
          employee_id: empId,
          employee_code: emp.employee_code || "",
          employee_name: `${emp.first_name || ""} ${emp.last_name || ""}`.trim() || "Employee",
          employee_role: emp.role || emp.login_role || "employee",
          designation: emp.designation || "",
          present_days: presentDays,
          half_days: halfDays,
          absent_days: absentDays + (isSingleDay && !latest && startDate !== todayIST ? 1 : 0),
          late_days: lateDays,
          today_status: status,
          check_in_time: latest?.check_in_time || "",
          check_out_time: latest?.check_out_time || "",
          break_start_time: latest?.break_start_time || "",
          break_end_time: latest?.break_end_time || "",
          working_hours: latest?.working_hours || "0h 0m",
          late_entry: latest?.late_entry || "No",
          early_exit: latest?.early_exit || "No",
          overtime: latest?.overtime || "No",
          location: latest?.location || "",
        };
      });

      // Trend data (last 7 dates inside selected range)
      const [trendRows] = await pool.execute(
        `SELECT DATE_FORMAT(attendance_date, '%Y-%m-%d') AS attendance_date,
                SUM(CASE WHEN attendance_status IN ('Present', 'Half Day') THEN 1 ELSE 0 END) AS present_count
         FROM hospital_attendance
         WHERE admin_id = ? AND attendance_date BETWEEN ? AND ?
         GROUP BY attendance_date
         ORDER BY attendance_date ASC`,
        [context.adminId, startDate, endDate],
      );

      const trendData = (trendRows || []).slice(-7).map((entry) => {
        const [y, m, d] = String(entry.attendance_date).split("-").map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        return {
          name: Number.isNaN(dt.getTime())
            ? entry.attendance_date
            : dt.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", timeZone: "UTC" }),
          count: Number(entry.present_count || 0),
        };
      });

      // Role breakdown chart
      const roleCounts = new Map();
      for (const row of summaryRows) {
        const label = formatRoleLabel(row.employee_role);
        if (!roleCounts.has(label)) {
          roleCounts.set(label, { total: 0, present: 0 });
        }
        const entry = roleCounts.get(label);
        entry.total += 1;
        if (row.today_status === "Present" || row.today_status === "Half Day" || row.present_days > 0) {
          entry.present += 1;
        }
      }

      const departmentData = [...roleCounts.entries()].map(([name, counts], index) => ({
        name,
        value: counts.present || counts.total,
        total: counts.total,
        present: counts.present,
        color: ROLE_COLORS[index % ROLE_COLORS.length],
      }));

      const recentActivity = records.slice(0, 6).map((row) => ({
        employee_name: row.employee_name,
        employee_role: row.employee_role,
        status: row.attendance_status,
        check_in_time: row.check_in_time || null,
        updated_at: row.updated_at || row.created_at,
      }));

      const location = await getBranchLocation(context.hospitalId, context.adminId);

      return {
        admin_id: context.adminId,
        hospital_id: context.hospitalId,
        location,
        startDate,
        endDate,
        data: summaryRows,
        trendData,
        departmentData,
        recentActivity,
      };
    },
  };
}

module.exports = { createAttendanceService, ADMIN_ROLES };
