const ALLOWED_ROLES = new Set(["doctor", "pharmacist", "receptionist", "lab technician", "lab_technician", "laboratory technician"]);

function normalizeRole(value) {
  return String(value || "").trim().toLowerCase().replace(/[\s_-]+/g, " ");
}

function isAllowedRole(value) {
  const role = normalizeRole(value);
  return ALLOWED_ROLES.has(role);
}

function error(message, status = 400) {
  const value = new Error(message);
  value.status = status;
  return value;
}

function createLeaveManagementService(pool, adminCodeSettingsService = null) {
  async function resolveActor(auth) {
    const [rows] = await pool.execute(
      "SELECT id, user_id, username, role, hospital_id FROM users WHERE id = ? LIMIT 1",
      [auth.id],
    );
    if (!rows[0]) throw error("Authenticated account was not found.", 401);
    return {
      dbId: rows[0].id,
      userId: rows[0].user_id,
      name: rows[0].username,
      role: normalizeRole(rows[0].role),
      hospitalId: rows[0].hospital_id ? Number(rows[0].hospital_id) : null,
    };
  }

  async function resolveCurrentEmployee(auth) {
    const actor = await resolveActor(auth);
    const [rows] = await pool.execute(
      `SELECT e.id, e.user_id, e.employee_uuid, e.employee_code, e.first_name, e.last_name,
              e.role, e.login_role, e.designation, u.hospital_id,
              h.hospital_uuid, h.shop_name AS hospital_name,
              COALESCE(NULLIF(e.login_role,''), NULLIF(e.role,''), u.role) AS effective_role
       FROM hospital_employees e
       INNER JOIN users u ON u.id = e.user_id
       LEFT JOIN hospital_branches h ON h.id = u.hospital_id
       WHERE e.user_id = ? AND e.deleted_at IS NULL
       LIMIT 1`,
      [actor.dbId],
    );
    if (!rows[0]) throw error("Employee record was not found.", 404);
    if (!isAllowedRole(rows[0].effective_role)) throw error("Your role is not allowed to apply leave.", 403);
    return {
      id: Number(rows[0].id),
      userId: Number(rows[0].user_id),
      hospitalId: Number(rows[0].hospital_id || actor.hospitalId),
      role: normalizeRole(rows[0].effective_role),
      name: [rows[0].first_name, rows[0].last_name].filter(Boolean).join(" ").trim(),
      employeeCode: rows[0].employee_code,
      employeeUuid: rows[0].employee_uuid,
      hospitalUuid: rows[0].hospital_uuid,
      hospitalName: rows[0].hospital_name,
    };
  }

  async function getAdminData(auth, query = {}) {
    const actor = await resolveActor(auth);
    const isSuperAdmin = actor.role === "superadmin";
    const isAdmin = actor.role === "admin";
    if (!isSuperAdmin && !isAdmin) throw error("Administrator access is required.", 403);

    let hospitalId = null;
    if (isAdmin) {
      if (!actor.hospitalId) throw error("Your account is not associated with a hospital.", 403);
      hospitalId = actor.hospitalId;
    } else if (query.hospitalId) {
      hospitalId = Number(query.hospitalId);
      if (!Number.isSafeInteger(hospitalId) || hospitalId < 1) throw error("Invalid hospital.", 400);
    }

    const hospitalClause = hospitalId ? " AND u.hospital_id = ?" : "";
    const params = hospitalId ? [hospitalId] : [];
    const [employees] = await pool.execute(
      `SELECT e.id, e.employee_uuid, e.employee_code, e.first_name, e.last_name, e.role, e.login_role,
              e.designation, u.hospital_id, h.hospital_uuid, h.shop_name AS hospital_name,
              COALESCE(NULLIF(e.login_role,''), NULLIF(e.role,''), u.role) AS effective_role
       FROM hospital_employees e
       INNER JOIN users u ON u.id = e.user_id
       LEFT JOIN hospital_branches h ON h.id = u.hospital_id
       WHERE e.deleted_at IS NULL AND u.hospital_id IS NOT NULL${hospitalClause}
       AND LOWER(TRIM(COALESCE(NULLIF(e.login_role,''), NULLIF(e.role,''), u.role))) IN
       ('doctor','pharmacist','receptionist','lab technician','lab_technician','laboratory technician')
       ORDER BY h.shop_name ASC, e.first_name ASC, e.last_name ASC`,
      params,
    );

    const employeeIds = employees.map((row) => Number(row.id));
    let settings = [];
    let leaves = [];
    if (employeeIds.length) {
      const placeholders = employeeIds.map(() => "?").join(",");
      const [settingRows] = await pool.execute(
        `SELECT * FROM employee_leave_settings
         WHERE employee_id IN (${placeholders})
         ORDER BY leave_type ASC`,
        employeeIds,
      );
      settings = settingRows;
      const [leaveRows] = await pool.execute(
        `SELECT l.*, e.employee_uuid, e.employee_code, e.first_name, e.last_name,
                e.role, e.login_role, u.hospital_id, h.hospital_uuid, h.shop_name AS hospital_name
         FROM employee_leaves l
         INNER JOIN hospital_employees e ON e.id = l.employee_id
         INNER JOIN users u ON u.id = e.user_id
         LEFT JOIN hospital_branches h ON h.id = u.hospital_id
         WHERE l.employee_id IN (${placeholders})
         ORDER BY l.created_at DESC`,
        employeeIds,
      );
      leaves = leaveRows;
    }

    const [hospitals] = isSuperAdmin
      ? await pool.execute("SELECT id, shop_name AS hospital_name FROM hospital_branches ORDER BY shop_name ASC")
      : [[]];

    return {
      readOnly: isSuperAdmin,
      hospitals,
      employees,
      settings,
      leaves,
      selectedHospitalId: hospitalId,
    };
  }

  async function saveAssignments(auth, body) {
    const actor = await resolveActor(auth);
    if (actor.role !== "admin") throw error("Only a hospital admin can assign leave settings.", 403);
    if (!actor.hospitalId) throw error("Your account is not associated with a hospital.", 403);
    const employeeId = Number(body.employeeId);
    if (!Number.isSafeInteger(employeeId) || employeeId < 1) throw error("Invalid employee.", 400);
    if (!Array.isArray(body.settings)) throw error("Leave settings are required.", 400);

    const [employees] = await pool.execute(
      `SELECT e.id, e.employee_uuid, e.first_name, e.last_name, e.role, e.login_role, u.hospital_id,
              h.hospital_uuid, h.shop_name AS hospital_name,
              COALESCE(NULLIF(e.login_role,''), NULLIF(e.role,''), u.role) AS effective_role
       FROM hospital_employees e
       INNER JOIN users u ON u.id = e.user_id
       LEFT JOIN hospital_branches h ON h.id = u.hospital_id
       WHERE e.id = ? AND e.deleted_at IS NULL LIMIT 1`,
      [employeeId],
    );
    if (!employees[0]) throw error("Employee not found.", 404);
    if (Number(employees[0].hospital_id) !== actor.hospitalId) throw error("Employee belongs to another hospital.", 403);
    if (!isAllowedRole(employees[0].effective_role)) throw error("Leave is not enabled for this employee role.", 403);

    const seen = new Set();
    const employeeName = [employees[0].first_name, employees[0].last_name].filter(Boolean).join(" ").trim();
    const settings = body.settings.map((item) => {
      const leaveType = String(item.leave_type || "").trim();
      const maxDays = Number(item.max_days);
      if (!leaveType) throw error("Leave type is required.", 400);
      if (seen.has(leaveType.toLowerCase())) throw error(`Duplicate leave type: ${leaveType}`, 400);
      seen.add(leaveType.toLowerCase());
      if (!Number.isFinite(maxDays) || maxDays < 0) throw error(`Invalid maximum days for ${leaveType}.`, 400);
      return {
        leaveType,
        maxDays,
        active: Number(item.is_active) === 0 ? 0 : 1,
      };
    });

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(
        "SELECT id FROM hospital_branches WHERE id = ? LIMIT 1 FOR UPDATE",
        [actor.hospitalId],
      );
      const settingsRows = [];
      for (const setting of settings) {
        const [existingCodes] = await connection.execute(
          `SELECT leave_type_code FROM employee_leave_settings
           WHERE hospital_id = ? AND leave_type = ? AND leave_type_code IS NOT NULL
           LIMIT 1 FOR UPDATE`,
          [actor.hospitalId, setting.leaveType],
        );
        const leaveTypeCode = existingCodes[0]?.leave_type_code || (
          adminCodeSettingsService && employees[0].hospital_uuid
            ? await adminCodeSettingsService.generateNextCode(
              connection,
              employees[0].hospital_uuid,
              "leave_type",
              { table: "employee_leave_settings", column: "leave_type_code" },
            )
            : null
        );
        settingsRows.push([
          actor.hospitalId, employees[0].hospital_uuid, employees[0].hospital_name,
          actor.userId, actor.name, employeeId, employees[0].employee_uuid, employeeName,
          setting.leaveType, leaveTypeCode, setting.maxDays, setting.active, actor.userId, actor.userId,
        ]);
      }
      await connection.execute("DELETE FROM employee_leave_settings WHERE hospital_id = ? AND employee_id = ?", [actor.hospitalId, employeeId]);
      if (settingsRows.length) {
        await connection.query(
          `INSERT INTO employee_leave_settings
           (hospital_id, hospital_uuid, hospital_name, admin_uuid, admin_name,
            employee_id, employee_uuid, employee_name, leave_type, leave_type_code,
            max_days, is_active, created_by, updated_by)
           VALUES ?`,
          [settingsRows],
        );
      }
      await connection.commit();
    } catch (value) {
      await connection.rollback();
      throw value;
    } finally {
      connection.release();
    }
    return { success: true };
  }

  async function getMySettings(auth) {
    const employee = await resolveCurrentEmployee(auth);
    const [rows] = await pool.execute(
      `SELECT leave_type, max_days, is_active
       FROM employee_leave_settings
       WHERE hospital_id = ? AND employee_id = ? AND is_active = 1
       ORDER BY leave_type ASC`,
      [employee.hospitalId, employee.id],
    );
    return { employee, settings: rows };
  }

  async function getMyLeaves(auth) {
    const employee = await resolveCurrentEmployee(auth);
    const [rows] = await pool.execute(
      "SELECT * FROM employee_leaves WHERE hospital_id = ? AND employee_id = ? ORDER BY created_at DESC",
      [employee.hospitalId, employee.id],
    );
    return { employee, leaves: rows };
  }

  async function apply(auth, body) {
    const employee = await resolveCurrentEmployee(auth);
    const leaveType = String(body.leave_type || "").trim();
    const fromDate = String(body.from_date || "").trim();
    const toDate = String(body.to_date || "").trim();
    const reason = String(body.reason || "").trim();
    const dayType = body.day_type === "Half Day" ? "Half Day" : "Full Day";
    const halfDayType = body.half_day_type === "Afternoon" ? "Afternoon" : "Morning";
    if (!leaveType || !fromDate || !toDate || !reason) throw error("Missing required fields.", 400);

    const start = new Date(`${fromDate}T00:00:00`);
    const end = new Date(`${toDate}T00:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) throw error("Invalid date range.", 400);
    const actualTo = dayType === "Half Day" ? start : end;
    let noOfDays = dayType === "Half Day" ? 0.5 : Math.floor((actualTo - start) / 86400000) + 1;
    if (noOfDays <= 0) throw error("Invalid date range.", 400);

    const [settings] = await pool.execute(
      `SELECT max_days, admin_uuid, admin_name
       FROM employee_leave_settings
       WHERE hospital_id = ? AND employee_id = ? AND leave_type = ? AND is_active = 1 LIMIT 1`,
      [employee.hospitalId, employee.id, leaveType],
    );
    if (!settings[0]) throw error("This leave type is not assigned to you.", 403);

    const [pending] = await pool.execute(
      "SELECT id FROM employee_leaves WHERE hospital_id = ? AND employee_id = ? AND status = 'Pending' LIMIT 1",
      [employee.hospitalId, employee.id],
    );
    if (pending.length) throw error("You already have a pending leave request.", 409);

    const [overlap] = await pool.execute(
      `SELECT id FROM employee_leaves
       WHERE hospital_id = ? AND employee_id = ? AND status IN ('Pending','Approved')
       AND from_date <= ? AND to_date >= ? LIMIT 1`,
      [employee.hospitalId, employee.id, dayType === "Half Day" ? fromDate : toDate, fromDate],
    );
    if (overlap.length) throw error("Leave overlaps an existing pending or approved request.", 409);

    const [takenRows] = await pool.execute(
      `SELECT COALESCE(SUM(no_of_days),0) AS taken
       FROM employee_leaves
       WHERE hospital_id = ? AND employee_id = ? AND leave_type = ? AND status IN ('Pending','Approved')`,
      [employee.hospitalId, employee.id, leaveType],
    );
    const taken = Number(takenRows[0]?.taken || 0);
    const remaining = Math.max(Number(settings[0].max_days || 0) - taken, 0);
    if (noOfDays > remaining) throw error(`${leaveType} limit exceeded. Remaining days: ${remaining}.`, 400);

    const actor = await resolveActor(auth);
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const leaveCode = adminCodeSettingsService && employee.hospitalUuid
        ? await adminCodeSettingsService.generateNextCode(
          connection,
          employee.hospitalUuid,
          "leave",
          { table: "employee_leaves", column: "leave_code" },
        )
        : null;
      const [result] = await connection.execute(
        `INSERT INTO employee_leaves
         (leave_code, hospital_id, hospital_uuid, hospital_name, admin_uuid, admin_name,
          employee_id, employee_uuid, employee_name, leave_type, from_date, to_date,
          no_of_days, day_type, half_day_type, reason, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)`,
        [leaveCode, employee.hospitalId, employee.hospitalUuid, employee.hospitalName,
         settings[0].admin_uuid, settings[0].admin_name,
         employee.id, employee.employeeUuid, employee.name, leaveType, fromDate,
         dayType === "Half Day" ? fromDate : toDate, noOfDays, dayType,
         dayType === "Half Day" ? halfDayType : null, reason, actor.userId],
      );
      const [rows] = await connection.execute("SELECT * FROM employee_leaves WHERE id = ? LIMIT 1", [result.insertId]);
      await connection.commit();
      return rows[0];
    } catch (value) {
      await connection.rollback();
      throw value;
    } finally {
      connection.release();
    }
  }

  async function updateStatus(auth, leaveId, body) {
    const actor = await resolveActor(auth);
    if (actor.role !== "admin") throw error("Only a hospital admin can update leave status.", 403);
    if (!actor.hospitalId) throw error("Your account is not associated with a hospital.", 403);
    const status = String(body.status || "").trim();
    if (!["Approved", "Rejected"].includes(status)) throw error("Status must be Approved or Rejected.", 400);
    const [rows] = await pool.execute(
      "SELECT id, hospital_id FROM employee_leaves WHERE id = ? LIMIT 1",
      [leaveId],
    );
    if (!rows[0]) throw error("Leave request not found.", 404);
    if (Number(rows[0].hospital_id) !== actor.hospitalId) throw error("Leave request belongs to another hospital.", 403);
    await pool.execute(
      "UPDATE employee_leaves SET status = ?, admin_reason = ?, updated_by = ? WHERE id = ?",
      [status, String(body.admin_reason || "").trim() || null, actor.userId, leaveId],
    );
    const [updated] = await pool.execute("SELECT * FROM employee_leaves WHERE id = ? LIMIT 1", [leaveId]);
    return updated[0];
  }

  return { getAdminData, saveAssignments, getMySettings, getMyLeaves, apply, updateStatus };
}

module.exports = { createLeaveManagementService };
