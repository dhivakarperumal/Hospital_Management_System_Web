const { randomUUID } = require("node:crypto");

const REQUESTER_ROLES = new Set([
  "employee",
  "doctor",
  "nurse",
  "receptionist",
  "pharmacist",
  "lab technician",
  "technician",
  "manager",
]);
const PRIORITIES = new Set(["low", "normal", "high", "urgent"]);
const REASONS = new Set([
  "Patient care",
  "Replacement",
  "Additional capacity",
  "Maintenance",
  "Emergency",
  "Other",
]);
const RESERVED_STATUSES = ["approved", "partially_approved", "ready_to_issue", "partially_issued"];
const REQUEST_STATUSES = new Set([
  "pending",
  "info_requested",
  "approved",
  "partially_approved",
  "ready_to_issue",
  "partially_issued",
  "issued",
  "confirmed",
  "rejected",
  "cancelled",
]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function requestError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function isNumericRequestId(value) {
  const requestId = String(value || "");
  return /^[1-9]\d*$/.test(requestId) && Number.isSafeInteger(Number(requestId));
}

function parseJson(value, fallback) {
  if (Buffer.isBuffer(value)) value = value.toString("utf8");
  if (value && typeof value === "object") return value;
  try {
    return JSON.parse(value || "");
  } catch {
    return fallback;
  }
}

function requestJsonArray(value, field) {
  const result = parseJson(value, []);
  if (!Array.isArray(result)) {
    throw requestError(`Equipment request ${field} must contain a JSON array.`, 500);
  }
  return result;
}

function departmentNames(value) {
  const parsed = parseJson(value, []);
  const list = Array.isArray(parsed) ? parsed : Object.values(parsed || {});
  return [...new Set(list.map((item) => {
    if (typeof item === "string") return item.trim();
    return String(item?.name || item?.label || item?.department || item?.departmentName || "").trim();
  }).filter(Boolean))];
}

function positiveInteger(value, label) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1 || number > 100000) {
    throw requestError(`${label} must be a whole number between 1 and 100,000.`);
  }
  return number;
}

function normalizePayload(body = {}) {
  const department = String(body.department || "").trim();
  const priority = String(body.priority || "normal").trim().toLowerCase();
  const reason = String(body.reason || "").trim();
  const description = String(body.description || "").trim();
  const requiredDate = String(body.requiredDate || "").trim().slice(0, 10);
  const documents = Array.isArray(body.supportingDocuments) ? body.supportingDocuments : [];
  const items = Array.isArray(body.items) ? body.items : [];

  if (!department || department.length > 120) throw requestError("Select a valid department.");
  if (!PRIORITIES.has(priority)) throw requestError("Select a valid request priority.");
  if (!REASONS.has(reason)) throw requestError("Select a valid request reason.");
  if (!description || description.length > 5000) {
    throw requestError("Enter a description of 1 to 5,000 characters.");
  }
  const parsedRequiredDate = /^\d{4}-\d{2}-\d{2}$/.test(requiredDate)
    ? new Date(`${requiredDate}T00:00:00Z`)
    : null;
  if (
    !parsedRequiredDate
    || Number.isNaN(parsedRequiredDate.getTime())
    || parsedRequiredDate.toISOString().slice(0, 10) !== requiredDate
    || requiredDate < new Date().toISOString().slice(0, 10)
  ) {
    throw requestError("Choose a valid required date that is today or later.");
  }
  if (items.length < 1 || items.length > 25) {
    throw requestError("A request must contain between 1 and 25 equipment items.");
  }
  if (documents.length > 10 || documents.some((url) => (
    typeof url !== "string" || !/^\/uploads\/equipment-requests\/[\w.-]+$/.test(url)
  ))) {
    throw requestError("Supporting documents must be uploaded using the request form.");
  }

  const seenEquipment = new Set();
  const normalizedItems = items.map((item) => {
    const rawEquipmentId = String(item.equipmentId || "").trim();
    const equipmentId = rawEquipmentId || null;
    const equipmentName = String(item.equipmentName || "").trim();
    if (equipmentId && !UUID_PATTERN.test(equipmentId)) {
      throw requestError("Enter a valid equipment name.");
    }
    if (!equipmentName || equipmentName.length > 255) {
      throw requestError("Enter an equipment name of 1 to 255 characters.");
    }
    const itemKey = equipmentId
      ? `id:${equipmentId}`
      : `name:${equipmentName.toLocaleLowerCase()}`;
    if (seenEquipment.has(itemKey)) throw requestError("Each equipment item may only be added once.");
    seenEquipment.add(itemKey);
    return {
      equipmentId,
      equipmentName,
      requestedQuantity: positiveInteger(item.requestedQuantity, "Requested quantity"),
    };
  });

  return {
    department,
    priority,
    reason,
    description,
    requiredDate,
    supportingDocuments: [...new Set(documents)],
    items: normalizedItems,
  };
}

function createEquipmentRequestService(pool, adminCodeSettingsService = null) {
  const isAdmin = (access) => ["admin", "superadmin"].includes(access?.role);
  const requestJsonColumns = new Set(["request_items", "request_history", "issue_records", "request_notifications"]);

  async function readRequestJsonArray(executor, requestId, column) {
    if (!requestJsonColumns.has(column)) throw new Error("Unsupported equipment request JSON column.");
    const [rows] = await executor.execute(
      `SELECT ${column} FROM equipment_requests WHERE id = ? LIMIT 1 FOR UPDATE`,
      [requestId],
    );
    if (!rows[0]) throw requestError("Equipment request was not found.", 404);
    return requestJsonArray(rows[0][column], column);
  }

  async function writeRequestJsonArray(executor, requestId, column, records) {
    if (!requestJsonColumns.has(column)) throw new Error("Unsupported equipment request JSON column.");
    await executor.execute(
      `UPDATE equipment_requests SET ${column} = ? WHERE id = ?`,
      [JSON.stringify(records), requestId],
    );
  }

  async function appendRequestRecord(executor, requestId, column, record) {
    const records = await readRequestJsonArray(executor, requestId, column);
    records.push(record);
    await writeRequestJsonArray(executor, requestId, column, records);
  }

  async function reservedQuantities(executor, hospitalId, excludeRequestId = null) {
    const params = [hospitalId, ...RESERVED_STATUSES];
    const excludeClause = excludeRequestId ? " AND id <> ?" : "";
    if (excludeRequestId) params.push(excludeRequestId);
    const [requests] = await executor.execute(
      `SELECT request_items FROM equipment_requests
       WHERE hospital_id = ? AND status IN (?, ?, ?, ?)${excludeClause}`,
      params,
    );
    const reserved = new Map();
    for (const request of requests) {
      for (const item of requestJsonArray(request.request_items, "request_items")) {
        if (!item.equipment_id) continue;
        const remaining = Math.max(0, Number(item.approved_quantity || 0) - Number(item.issued_quantity || 0));
        if (remaining) {
          const key = String(item.equipment_id);
          reserved.set(key, (reserved.get(key) || 0) + remaining);
        }
      }
    }
    return reserved;
  }

  async function getRequester(access, executor = pool) {
    if (!REQUESTER_ROLES.has(access?.role)) {
      throw requestError("Only hospital employees can submit or manage their own equipment requests.", 403);
    }
    if (!access.hospitalId || !access.userDbId) {
      throw requestError("Your account is not associated with an authorized hospital employee record.", 403);
    }
    const [rows] = await executor.execute(
      `SELECT e.id, e.employee_code, e.department, e.first_name, e.last_name
       FROM hospital_employees e
       INNER JOIN users u ON u.id = e.user_id
       INNER JOIN hospital_branches h ON h.id = u.hospital_id
       WHERE u.id = ? AND h.hospital_uuid = ?
         AND u.status = 'active' AND e.account_status = 'active' AND e.deleted_at IS NULL
       LIMIT 1`,
      [access.userDbId, access.hospitalId],
    );
    if (!rows[0]) {
      throw requestError("An active employee record in your hospital is required to request equipment.", 403);
    }
    return rows[0];
  }

  function getHospitalScope(access, requestedHospitalId) {
    if (access.isSuperAdmin) return requestedHospitalId || null;
    if (!access.hospitalId) throw requestError("Your account is not associated with a hospital.", 403);
    if (requestedHospitalId && requestedHospitalId !== access.hospitalId) {
      throw requestError("You cannot access equipment requests from another hospital.", 403);
    }
    return access.hospitalId;
  }

  async function assertDepartment(executor, hospitalId, department, employeeDepartment = "") {
    const [rows] = await executor.execute(
      "SELECT departments FROM hospital_branches WHERE hospital_uuid = ? LIMIT 1",
      [hospitalId],
    );
    if (!rows[0]) throw requestError("The authorized hospital was not found.", 403);
    const available = departmentNames(rows[0].departments);
    if (employeeDepartment && !available.some((value) => value.toLowerCase() === employeeDepartment.toLowerCase())) {
      available.push(employeeDepartment);
    }
    if (available.length && !available.some((value) => value.toLowerCase() === department.toLowerCase())) {
      throw requestError("Select a department configured for your hospital.");
    }
  }

  async function availableStock(executor, equipmentId, hospitalId, excludeRequestId = null, lock = false) {
    const [equipmentRows] = await executor.execute(
      `SELECT quantity, equipment_status, is_deleted FROM equipment
       WHERE id = ? AND hospital_id = ? LIMIT 1${lock ? " FOR UPDATE" : ""}`,
      [equipmentId, hospitalId],
    );
    if (!equipmentRows[0]) {
      throw requestError("One of the selected equipment items is unavailable in this hospital.", 409);
    }
    if (
      equipmentRows[0].is_deleted
      || ["Out of Service", "Under Maintenance", "Under Repair"].includes(equipmentRows[0].equipment_status)
    ) return 0;
    const reserved = await reservedQuantities(executor, hospitalId, excludeRequestId);
    return Math.max(0, Number(equipmentRows[0].quantity) - Number(reserved.get(String(equipmentId)) || 0));
  }

  async function writeHistory(executor, access, request, action, oldStatus, newStatus, remarks = null, details = null) {
    await appendRequestRecord(executor, request.id, "request_history", {
      id: randomUUID(),
      request_id: request.id,
      hospital_id: request.hospital_id,
      actor_user_id: access.userDbId || null,
      actor_role: access.role,
      action,
      old_status: oldStatus,
      new_status: newStatus,
      remarks: remarks || null,
      details,
      created_at: new Date(),
    });
  }

  async function notifyUser(executor, requestId, hospitalId, recipientUserId, type, message) {
    if (!recipientUserId) return;
    await appendRequestRecord(executor, requestId, "request_notifications", {
      id: randomUUID(),
      request_id: requestId,
      hospital_id: hospitalId,
      recipient_user_id: recipientUserId,
      notification_type: type,
      message,
      read_at: null,
      created_at: new Date(),
    });
  }

  async function notifyAdmins(executor, requestId, hospitalId, type, message) {
    const [admins] = await executor.execute(
      `SELECT u.id
       FROM users u
       LEFT JOIN hospital_branches h ON h.id = u.hospital_id
       WHERE u.status = 'active'
         AND (u.role = 'superadmin' OR (u.role = 'admin' AND h.hospital_uuid = ?))`,
      [hospitalId],
    );
    for (const admin of admins) {
      await notifyUser(executor, requestId, hospitalId, admin.id, type, message);
    }
  }

  async function loadRequest(access, requestId, executor = pool) {
    if (!isNumericRequestId(requestId)) return null;
    const requester = isAdmin(access) ? null : await getRequester(access, executor);
    const scope = getHospitalScope(access, null);
    const where = ["r.id = ?"];
    const values = [requestId];
    if (scope) {
      where.push("r.hospital_id = ?");
      values.push(scope);
    }
    if (requester) {
      where.push("r.employee_id = ?");
      values.push(requester.id);
    }
    const [rows] = await executor.execute(
      `SELECT r.*, h.shop_name AS hospital_name, e.employee_code,
              CONCAT_WS(' ', e.first_name, e.last_name) AS employee_name
       FROM equipment_requests r
       INNER JOIN hospital_branches h ON h.hospital_uuid = r.hospital_id
       INNER JOIN hospital_employees e ON e.id = r.employee_id
       WHERE ${where.join(" AND ")} LIMIT 1`,
      values,
    );
    if (!rows[0]) return null;
    const row = rows[0];
    const requestItems = requestJsonArray(row.request_items, "request_items");
    const requestHistory = requestJsonArray(row.request_history, "request_history");
    const issueRecords = requestJsonArray(row.issue_records, "issue_records");
    const equipmentIds = [...new Set([
      ...requestItems.map((item) => item.equipment_id),
      ...issueRecords.map((issue) => issue.equipment_id),
    ].filter(Boolean).map(String))];
    let equipmentRows = [];
    if (equipmentIds.length) {
      [equipmentRows] = await executor.execute(
        `SELECT e.id, e.equipment_code, e.name, COALESCE(c.name, e.category_name) AS category_name,
                e.quantity
         FROM equipment e
         LEFT JOIN equipment_categories c ON c.id = e.category_id AND c.hospital_id = e.hospital_id
         WHERE e.hospital_id = ? AND e.id IN (${equipmentIds.map(() => "?").join(", ")})`,
        [row.hospital_id, ...equipmentIds],
      );
    }
    const equipmentById = new Map(equipmentRows.map((equipment) => [String(equipment.id), equipment]));
    const actorIds = [...new Set([
      ...requestHistory.map((entry) => entry.actor_user_id),
      ...issueRecords.flatMap((issue) => [issue.issued_by_user_id, issue.confirmed_by_user_id]),
    ].filter((id) => id !== null && id !== undefined).map(String))];
    let actorRows = [];
    if (actorIds.length) {
      [actorRows] = await executor.execute(
        `SELECT u.id, u.username,
                NULLIF(CONCAT_WS(' ', e.first_name, e.last_name), '') AS employee_name
         FROM users u
         LEFT JOIN hospital_employees e ON e.user_id = u.id AND e.deleted_at IS NULL
         WHERE u.id IN (${actorIds.map(() => "?").join(", ")})`,
        actorIds,
      );
    }
    const actorNames = new Map(actorRows.map((actor) => [
      String(actor.id),
      actor.employee_name || actor.username || null,
    ]));
    const items = await Promise.all(requestItems.map(async (item) => {
      const equipment = item.equipment_id ? equipmentById.get(String(item.equipment_id)) : null;
      return {
        id: item.id,
        equipmentId: item.equipment_id,
        equipmentCode: equipment?.equipment_code || null,
        equipmentName: equipment?.name || item.equipment_name,
        categoryName: equipment?.category_name || item.equipment_category ||
          (item.equipment_id ? "Uncategorized" : "Needs active master match"),
        isMasterItem: Boolean(item.equipment_id),
        requestedQuantity: Number(item.requested_quantity),
        approvedQuantity: Number(item.approved_quantity),
        issuedQuantity: Number(item.issued_quantity),
        stockQuantity: item.equipment_id ? Number(equipment?.quantity || 0) : null,
        availableStock: item.equipment_id
          ? await availableStock(executor, item.equipment_id, row.hospital_id, requestId)
          : 0,
      };
    }));
    items.sort((left, right) => left.equipmentName.localeCompare(right.equipmentName));
    const history = requestHistory
      .sort((left, right) =>
        String(right.created_at).localeCompare(String(left.created_at)) ||
        String(right.id).localeCompare(String(left.id)))
      .map((entry) => ({
        id: entry.id,
        action: entry.action,
        oldStatus: entry.old_status,
        newStatus: entry.new_status,
        remarks: entry.remarks,
        details: parseJson(entry.details, null),
        actorRole: entry.actor_role,
        actorName: actorNames.get(String(entry.actor_user_id)) || "System",
        createdAt: entry.created_at,
      }));
    const issues = issueRecords
      .sort((left, right) =>
        String(right.issued_at).localeCompare(String(left.issued_at)) ||
        String(right.id).localeCompare(String(left.id)))
      .map((issue) => ({
        id: issue.id,
        requestItemId: issue.request_item_id,
        equipmentId: issue.equipment_id,
        equipmentName: equipmentById.get(String(issue.equipment_id))?.name || issue.equipment_name || "",
        quantity: Number(issue.quantity),
        issuedAt: issue.issued_at,
        issuedByName: actorNames.get(String(issue.issued_by_user_id)) || "Admin",
        confirmedAt: issue.confirmed_at,
        confirmedByName: issue.confirmed_by_user_id
          ? actorNames.get(String(issue.confirmed_by_user_id))
          : null,
      }));
    return {
      id: row.id,
      requestCode: row.request_code || null,
      hospitalId: row.hospital_id,
      hospitalName: row.hospital_name,
      employeeId: Number(row.employee_id),
      employeeCode: row.employee_code,
      employeeName: row.employee_name,
      department: row.department,
      priority: row.priority,
      reason: row.reason,
      description: row.description,
      requiredDate: row.required_date,
      status: row.status,
      adminRemarks: row.admin_remarks,
      supportingDocuments: parseJson(row.supporting_documents, []),
      requestedByUserId: Number(row.requested_by_user_id),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      items,
      history,
      issues,
    };
  }

  async function validateItemStock(connection, hospitalId, items, excludeRequestId = null) {
    const sortedItems = items
      .filter((item) => item.equipmentId)
      .sort((a, b) => a.equipmentId.localeCompare(b.equipmentId));
    for (const item of sortedItems) {
      const stock = await availableStock(connection, item.equipmentId, hospitalId, excludeRequestId, true);
      if (item.requestedQuantity > stock) {
        throw requestError(`Only ${stock} unit(s) are currently available for the selected equipment.`, 409);
      }
    }
  }

  async function resolveItems(connection, hospitalId, items) {
    const resolved = [];
    const seenItems = new Set();
    for (const item of items) {
      const byId = Boolean(item.equipmentId);
      const [rows] = await connection.execute(
        `SELECT e.id, e.name, COALESCE(c.name, e.category_name) AS category_name
         FROM equipment e
         LEFT JOIN equipment_categories c ON c.id = e.category_id AND c.hospital_id = e.hospital_id
         WHERE e.hospital_id = ? AND e.is_deleted = FALSE
           AND e.equipment_status NOT IN ('Out of Service','Under Maintenance','Under Repair')
           AND ${byId ? "e.id = ?" : "LOWER(TRIM(e.name)) = LOWER(?)"}
         LIMIT 2`,
        [hospitalId, byId ? item.equipmentId : item.equipmentName],
      );
      if (rows.length > 1) {
        throw requestError(`More than one master item is named "${item.equipmentName}". Ask an administrator to resolve the duplicate name.`, 409);
      }
      if (byId && !rows[0]) {
        throw requestError("The selected equipment is not available in this hospital.", 409);
      }
      const resolvedItem = {
        ...item,
        equipmentId: rows[0]?.id || null,
        equipmentName: rows[0]?.name || item.equipmentName,
        equipmentCategory: rows[0]?.category_name || null,
      };
      const itemKey = resolvedItem.equipmentId
        ? `id:${resolvedItem.equipmentId}`
        : `name:${resolvedItem.equipmentName.toLocaleLowerCase()}`;
      if (seenItems.has(itemKey)) throw requestError("Each equipment item may only be added once.");
      seenItems.add(itemKey);
      resolved.push(resolvedItem);
    }
    return resolved;
  }

  async function insertItems(connection, requestId, items) {
    const now = new Date();
    await writeRequestJsonArray(
      connection,
      requestId,
      "request_items",
      items.map((item) => ({
        id: randomUUID(),
        request_id: requestId,
        equipment_id: item.equipmentId,
        equipment_name: item.equipmentName,
        equipment_category: item.equipmentCategory,
        requested_quantity: item.requestedQuantity,
        approved_quantity: 0,
        issued_quantity: 0,
        created_at: now,
        updated_at: now,
      })),
    );
  }

  async function insertAdminNotifications(connection, requestId, hospitalId, message) {
    await notifyAdmins(connection, requestId, hospitalId, "new_request", message);
  }

  return {
    async departments(access, requestedHospitalId) {
      const hospitalId = getHospitalScope(access, requestedHospitalId);
      const [rows] = await pool.execute(
        `SELECT departments FROM hospital_branches${hospitalId ? " WHERE hospital_uuid = ?" : ""}`,
        hospitalId ? [hospitalId] : [],
      );
      return [...new Set(rows.flatMap((row) => departmentNames(row.departments)))].sort();
    },

    async options(access) {
      const employee = await getRequester(access);
      const [branches] = await pool.execute(
        "SELECT departments FROM hospital_branches WHERE hospital_uuid = ? LIMIT 1",
        [access.hospitalId],
      );
      const departments = departmentNames(branches[0]?.departments);
      if (employee.department && !departments.some((department) => department.toLowerCase() === employee.department.toLowerCase())) {
        departments.push(employee.department);
      }
      const [equipmentRows] = await pool.execute(
        `SELECT e.id, e.equipment_code, e.name, COALESCE(c.name, e.category_name) AS category_name,
                e.quantity
         FROM equipment e
         LEFT JOIN equipment_categories c ON c.id = e.category_id AND c.hospital_id = e.hospital_id
         WHERE e.hospital_id = ? AND e.is_deleted = FALSE
           AND e.equipment_status NOT IN ('Out of Service','Under Maintenance','Under Repair')
         ORDER BY e.name`,
        [access.hospitalId],
      );
      const reserved = await reservedQuantities(pool, access.hospitalId);
      return {
        employee: {
          id: Number(employee.id),
          employeeCode: employee.employee_code,
          name: `${employee.first_name} ${employee.last_name || ""}`.trim(),
          department: employee.department || "",
        },
        departments,
        equipment: equipmentRows.map((row) => ({
          id: row.id,
          equipmentCode: row.equipment_code,
          name: row.name,
          categoryName: row.category_name || "Uncategorized",
          availableStock: Math.max(0, Number(row.quantity) - Number(reserved.get(String(row.id)) || 0)),
        })),
      };
    },

    async list(access, filters = {}) {
      const requester = isAdmin(access) ? null : await getRequester(access);
      const hospitalId = getHospitalScope(access, filters.hospitalId);
      const where = [];
      const values = [];
      if (hospitalId) {
        where.push("r.hospital_id = ?");
        values.push(hospitalId);
      }
      if (requester) {
        where.push("r.employee_id = ?");
        values.push(requester.id);
      }
      const search = String(filters.search || "").trim().slice(0, 100);
      if (search) {
        const pattern = `%${search}%`;
        where.push(`(
          r.id LIKE ? OR r.reason LIKE ? OR r.department LIKE ?
          OR CONCAT_WS(' ', e.first_name, e.last_name) LIKE ?
          OR JSON_SEARCH(r.request_items, 'one', ?, NULL, '$[*].equipment_name') IS NOT NULL
        )`);
        values.push(pattern, pattern, pattern, pattern, pattern);
      }
      if (filters.status) {
        const status = String(filters.status).toLowerCase();
        if (!REQUEST_STATUSES.has(status)) throw requestError("Select a valid request status.");
        where.push("r.status = ?");
        values.push(status);
      }
      if (filters.priority) {
        const priority = String(filters.priority).toLowerCase();
        if (!PRIORITIES.has(priority)) throw requestError("Select a valid request priority.");
        where.push("r.priority = ?");
        values.push(priority);
      }
      if (filters.department) {
        where.push("r.department = ?");
        values.push(String(filters.department).trim());
      }
      if (filters.dateFrom) {
        const dateFrom = String(filters.dateFrom).slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateFrom) || Number.isNaN(new Date(`${dateFrom}T00:00:00Z`).getTime())) {
          throw requestError("Enter a valid start date.");
        }
        where.push("DATE(r.created_at) >= ?");
        values.push(dateFrom);
      }
      if (filters.dateTo) {
        const dateTo = String(filters.dateTo).slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateTo) || Number.isNaN(new Date(`${dateTo}T00:00:00Z`).getTime())) {
          throw requestError("Enter a valid end date.");
        }
        if (filters.dateFrom && dateTo < String(filters.dateFrom).slice(0, 10)) {
          throw requestError("The end date must be on or after the start date.");
        }
        where.push("DATE(r.created_at) <= ?");
        values.push(dateTo);
      }
      const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
      const requestedPage = Number(filters.page);
      const requestedPageSize = Number(filters.pageSize);
      const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
      const pageSize = Number.isSafeInteger(requestedPageSize)
        ? Math.min(50, Math.max(1, requestedPageSize))
        : 10;
      const offset = (page - 1) * pageSize;
      const [rows] = await pool.execute(
        `SELECT r.id, r.request_code, r.hospital_id, h.shop_name AS hospital_name, r.department, r.priority,
                r.reason, r.required_date, r.status, r.created_at, r.request_items,
                e.employee_code, CONCAT_WS(' ', e.first_name, e.last_name) AS employee_name
         FROM equipment_requests r
         INNER JOIN hospital_branches h ON h.hospital_uuid = r.hospital_id
         INNER JOIN hospital_employees e ON e.id = r.employee_id
         ${whereSql}
         ORDER BY r.created_at DESC, r.id DESC
         LIMIT ${pageSize} OFFSET ${offset}`,
        values,
      );
      const [[count]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM equipment_requests r
         INNER JOIN hospital_employees e ON e.id = r.employee_id
         ${whereSql}`,
        values,
      );
      const [[summary]] = await pool.execute(
        `SELECT COUNT(*) AS total,
                SUM(r.status IN ('pending','info_requested')) AS pending,
                SUM(r.status IN ('approved','partially_approved','ready_to_issue','partially_issued')) AS in_progress,
                SUM(r.status IN ('issued','confirmed')) AS issued,
                SUM(r.status = 'rejected') AS rejected
         FROM equipment_requests r
         INNER JOIN hospital_employees e ON e.id = r.employee_id
         ${whereSql}`,
        values,
      );
      return {
        requests: rows.map((row) => {
          const requestItems = requestJsonArray(row.request_items, "request_items");
          return {
            id: row.id,
            requestCode: row.request_code || null,
            hospitalId: row.hospital_id,
            hospitalName: row.hospital_name,
            employeeCode: row.employee_code,
            employeeName: row.employee_name,
            department: row.department,
            priority: row.priority,
            reason: row.reason,
            requiredDate: row.required_date,
            status: row.status,
            itemCount: requestItems.length,
            totalQuantity: requestItems.reduce((total, item) => total + Number(item.requested_quantity || 0), 0),
            createdAt: row.created_at,
          };
        }),
        summary: {
          total: Number(summary?.total || 0),
          pending: Number(summary?.pending || 0),
          inProgress: Number(summary?.in_progress || 0),
          issued: Number(summary?.issued || 0),
          rejected: Number(summary?.rejected || 0),
        },
        pagination: {
          page,
          pageSize,
          total: Number(count.total),
          totalPages: Math.max(1, Math.ceil(Number(count.total) / pageSize)),
        },
      };
    },

    async get(access, requestId) {
      return loadRequest(access, requestId);
    },

    async create(access, body = {}) {
      const employee = await getRequester(access);
      const payload = normalizePayload(body);
      await assertDepartment(pool, access.hospitalId, payload.department, employee.department);
      const connection = await pool.getConnection();
      let requestId;
      try {
        await connection.beginTransaction();
        const items = await resolveItems(connection, access.hospitalId, payload.items);
        await validateItemStock(connection, access.hospitalId, items);
        const requestCode = adminCodeSettingsService && !access.isSuperAdmin
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            access.hospitalId,
            "equipment_request",
            { table: "equipment_requests", column: "request_code" },
          )
          : null;
        const [requestResult] = await connection.execute(
          `INSERT INTO equipment_requests
            (hospital_id, request_code, employee_id, requested_by_user_id, department, priority, reason,
             description, required_date, status, supporting_documents)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
          [
            access.hospitalId,
            requestCode,
            employee.id,
            access.userDbId,
            payload.department,
            payload.priority,
            payload.reason,
            payload.description,
            payload.requiredDate,
            JSON.stringify(payload.supportingDocuments),
          ],
        );
        requestId = requestResult.insertId;
        await insertItems(connection, requestId, items);
        const request = { id: requestId, hospital_id: access.hospitalId };
        await writeHistory(connection, access, request, "submitted", null, "pending");
        await insertAdminNotifications(
          connection,
          requestId,
          access.hospitalId,
          `New equipment request submitted by ${employee.first_name} ${employee.last_name || ""}`.trim(),
        );
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
      return loadRequest(access, requestId);
    },

    async update(access, requestId, body = {}) {
      const employee = await getRequester(access);
      const payload = normalizePayload(body);
      await assertDepartment(pool, access.hospitalId, payload.department, employee.department);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [requests] = await connection.execute(
          `SELECT id, hospital_id, status FROM equipment_requests
           WHERE id = ? AND hospital_id = ? AND employee_id = ? FOR UPDATE`,
          [requestId, access.hospitalId, employee.id],
        );
        if (!requests[0]) throw requestError("Equipment request was not found.", 404);
        const current = requests[0];
        if (!["pending", "info_requested"].includes(current.status)) {
          throw requestError("Only requests awaiting review can be edited.", 409);
        }
        const items = await resolveItems(connection, access.hospitalId, payload.items);
        await validateItemStock(connection, access.hospitalId, items, requestId);
        await insertItems(connection, requestId, items);
        await connection.execute(
          `UPDATE equipment_requests
           SET department = ?, priority = ?, reason = ?, description = ?, required_date = ?,
               supporting_documents = ?, status = 'pending', admin_remarks = NULL
           WHERE id = ? AND hospital_id = ?`,
          [
            payload.department,
            payload.priority,
            payload.reason,
            payload.description,
            payload.requiredDate,
            JSON.stringify(payload.supportingDocuments),
            requestId,
            access.hospitalId,
          ],
        );
        await writeHistory(
          connection,
          access,
          current,
          current.status === "info_requested" ? "information_provided" : "edited",
          current.status,
          "pending",
        );
        if (current.status === "info_requested") {
          await insertAdminNotifications(connection, requestId, access.hospitalId, "Employee provided requested information.");
        }
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
      return loadRequest(access, requestId);
    },

    async cancel(access, requestId) {
      const employee = await getRequester(access);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
          `SELECT id, hospital_id, status FROM equipment_requests
           WHERE id = ? AND hospital_id = ? AND employee_id = ? FOR UPDATE`,
          [requestId, access.hospitalId, employee.id],
        );
        if (!rows[0]) throw requestError("Equipment request was not found.", 404);
        if (!["pending", "info_requested"].includes(rows[0].status)) {
          throw requestError("Only requests awaiting review can be cancelled.", 409);
        }
        await connection.execute(
          "UPDATE equipment_requests SET status = 'cancelled' WHERE id = ? AND hospital_id = ?",
          [requestId, access.hospitalId],
        );
        await writeHistory(connection, access, rows[0], "cancelled", rows[0].status, "cancelled");
        await insertAdminNotifications(connection, requestId, access.hospitalId, "An employee cancelled an equipment request.");
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
      return loadRequest(access, requestId);
    },

    async review(access, requestId, body = {}) {
      if (!isAdmin(access)) throw requestError("Administrator access is required to review equipment requests.", 403);
      const action = String(body.action || "").trim().toLowerCase();
      if (!["approve", "reject", "request_info"].includes(action)) {
        throw requestError("Choose approve, reject, or request additional information.");
      }
      const remarks = String(body.remarks || "").trim();
      if (action !== "approve" && !remarks) {
        throw requestError("Add an admin remark for this decision.");
      }
      const scope = getHospitalScope(access, null);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const query = `SELECT id, hospital_id, status, requested_by_user_id, request_items
          FROM equipment_requests WHERE id = ?${scope ? " AND hospital_id = ?" : ""} FOR UPDATE`;
        const params = scope ? [requestId, scope] : [requestId];
        const [rows] = await connection.execute(query, params);
        if (!rows[0]) throw requestError("Equipment request was not found.", 404);
        const request = rows[0];
        if (request.status !== "pending") {
          throw requestError("This request is no longer awaiting admin review.", 409);
        }
        let nextStatus = "pending";
        let details = null;
        if (action === "request_info") nextStatus = "info_requested";
        if (action === "reject") nextStatus = "rejected";
        if (action === "approve") {
          const items = requestJsonArray(request.request_items, "request_items");
          const approvals = new Map((Array.isArray(body.items) ? body.items : []).map((item) => [
            String(item.itemId || ""),
            Number(item.approvedQuantity),
          ]));
          const proposed = items.map((item) => {
            const value = approvals.has(String(item.id))
              ? approvals.get(String(item.id))
              : Number(item.requested_quantity);
            if (!Number.isSafeInteger(value) || value < 0 || value > Number(item.requested_quantity)) {
              throw requestError("Approved quantities must be whole numbers no greater than the requested amounts.");
            }
            return { ...item, approvedQuantity: value };
          });
          if (!proposed.some((item) => item.approvedQuantity > 0)) {
            throw requestError("Approve at least one unit, or reject the request.");
          }
          for (const item of proposed
            .filter((entry) => entry.approvedQuantity > 0 && entry.equipment_id)
            .sort((a, b) => a.equipment_id.localeCompare(b.equipment_id))) {
            if (item.approvedQuantity === 0) continue;
            const available = await availableStock(connection, item.equipment_id, request.hospital_id, requestId, true);
            if (item.approvedQuantity > available) {
              const [equipment] = await connection.execute(
                "SELECT name FROM equipment WHERE id = ? LIMIT 1",
                [item.equipment_id],
              );
              throw requestError(`Only ${available} unit(s) of ${equipment[0]?.name || "this equipment"} can be approved.`, 409);
            }
          }
          await writeRequestJsonArray(
            connection,
            requestId,
            "request_items",
            proposed.map(({ approvedQuantity, ...item }) => ({
              ...item,
              approved_quantity: approvedQuantity,
              updated_at: new Date(),
            })),
          );
          nextStatus = proposed.some((item) => item.approvedQuantity !== Number(item.requested_quantity))
            ? "partially_approved"
            : "approved";
          details = { items: proposed.map((item) => ({ itemId: item.id, approvedQuantity: item.approvedQuantity })) };
        }
        await connection.execute(
          "UPDATE equipment_requests SET status = ?, admin_remarks = ? WHERE id = ?",
          [nextStatus, remarks || null, requestId],
        );
        await writeHistory(connection, access, request, action, request.status, nextStatus, remarks, details);
        const messages = {
          approve: "Your equipment request was approved.",
          reject: "Your equipment request was rejected.",
          request_info: "Admin requested additional information for your equipment request.",
        };
        await notifyUser(connection, requestId, request.hospital_id, request.requested_by_user_id, action, messages[action]);
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
      return loadRequest(access, requestId);
    },

    async linkItem(access, requestId, itemId, body = {}) {
      if (!isAdmin(access)) throw requestError("Administrator access is required to match equipment items.", 403);
      const equipmentName = String(body.equipmentName || "").trim();
      if (!equipmentName || equipmentName.length > 255) {
        throw requestError("Enter the exact name of an active Equipment Master item.");
      }
      const scope = getHospitalScope(access, null);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [requestRows] = await connection.execute(
          `SELECT id, hospital_id, status, requested_by_user_id, request_items
           FROM equipment_requests WHERE id = ?${scope ? " AND hospital_id = ?" : ""} FOR UPDATE`,
          scope ? [requestId, scope] : [requestId],
        );
        if (!requestRows[0]) throw requestError("Equipment request was not found.", 404);
        const request = requestRows[0];
        if (!["pending", "info_requested", "approved", "partially_approved"].includes(request.status)) {
          throw requestError("Equipment can only be matched before the request is ready to issue.", 409);
        }

        const items = requestJsonArray(request.request_items, "request_items");
        const itemIndex = items.findIndex((entry) => String(entry.id) === String(itemId));
        if (itemIndex < 0) throw requestError("The equipment request item was not found.", 404);
        const item = items[itemIndex];
        if (item.equipment_id) throw requestError("This request item is already linked to Equipment Master.", 409);
        if (Number(item.issued_quantity) > 0) {
          throw requestError("An issued item cannot be rematched.", 409);
        }

        const [equipmentRows] = await connection.execute(
          `SELECT e.id, e.name, COALESCE(c.name, e.category_name) AS category_name
           FROM equipment e
           LEFT JOIN equipment_categories c ON c.id = e.category_id AND c.hospital_id = e.hospital_id
           WHERE e.hospital_id = ? AND e.is_deleted = FALSE
             AND e.equipment_status NOT IN ('Out of Service','Under Maintenance','Under Repair')
             AND LOWER(TRIM(e.name)) = LOWER(?)
           LIMIT 2`,
          [request.hospital_id, equipmentName],
        );
        if (!equipmentRows.length) {
          throw requestError("No active Equipment Master item matches that name.", 404);
        }
        if (equipmentRows.length > 1) {
          throw requestError("More than one Equipment Master item has that name. Resolve the duplicate names first.", 409);
        }
        const equipment = equipmentRows[0];
        if (items.some((entry, index) =>
          index !== itemIndex && String(entry.equipment_id || "") === String(equipment.id),
        )) {
          throw requestError("This request already contains that Equipment Master item.", 409);
        }

        const approvedQuantity = Number(item.approved_quantity);
        if (approvedQuantity > 0) {
          const available = await availableStock(
            connection,
            equipment.id,
            request.hospital_id,
            requestId,
            true,
          );
          if (approvedQuantity > available) {
            throw requestError(
              `Only ${available} unit(s) are available to match to this approved request item.`,
              409,
            );
          }
        }
        items[itemIndex] = {
          ...item,
          equipment_id: equipment.id,
          equipment_name: equipment.name,
          equipment_category: equipment.category_name,
          updated_at: new Date(),
        };
        await writeRequestJsonArray(connection, requestId, "request_items", items);
        await writeHistory(
          connection,
          access,
          request,
          "item_linked",
          request.status,
          request.status,
          null,
          { itemId, equipmentId: equipment.id, equipmentName: equipment.name },
        );
        await notifyUser(
          connection,
          requestId,
          request.hospital_id,
          request.requested_by_user_id,
          "item_linked",
          `"${equipment.name}" was matched to Equipment Master.`,
        );
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
      return loadRequest(access, requestId);
    },

    async markReady(access, requestId) {
      if (!isAdmin(access)) throw requestError("Administrator access is required to prepare equipment for issuance.", 403);
      const scope = getHospitalScope(access, null);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
          `SELECT id, hospital_id, status, requested_by_user_id, request_items
           FROM equipment_requests WHERE id = ?${scope ? " AND hospital_id = ?" : ""} FOR UPDATE`,
          scope ? [requestId, scope] : [requestId],
        );
        if (!rows[0]) throw requestError("Equipment request was not found.", 404);
        const request = rows[0];
        if (!["approved", "partially_approved"].includes(request.status)) {
          throw requestError("Only approved requests can be marked ready to issue.", 409);
        }
        const unlinkedItem = requestJsonArray(request.request_items, "request_items")
          .find((item) =>
            Number(item.approved_quantity) > Number(item.issued_quantity) && !item.equipment_id,
          );
        if (unlinkedItem) {
          throw requestError(
            `Match "${unlinkedItem.equipment_name}" to Equipment Master before marking the request ready to issue.`,
            409,
          );
        }
        await connection.execute("UPDATE equipment_requests SET status = 'ready_to_issue' WHERE id = ?", [requestId]);
        await writeHistory(connection, access, request, "ready_to_issue", request.status, "ready_to_issue");
        await notifyUser(
          connection,
          requestId,
          request.hospital_id,
          request.requested_by_user_id,
          "ready_to_issue",
          "Your approved equipment request is ready to issue.",
        );
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
      return loadRequest(access, requestId);
    },

    async issue(access, requestId, body = {}) {
      if (!isAdmin(access)) throw requestError("Administrator access is required to issue equipment.", 403);
      const requestedLines = Array.isArray(body.items) ? body.items : [];
      if (!requestedLines.length) throw requestError("Enter at least one quantity to issue.");
      const scope = getHospitalScope(access, null);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [requests] = await connection.execute(
          `SELECT id, hospital_id, status, requested_by_user_id, request_items, issue_records
           FROM equipment_requests WHERE id = ?${scope ? " AND hospital_id = ?" : ""} FOR UPDATE`,
          scope ? [requestId, scope] : [requestId],
        );
        if (!requests[0]) throw requestError("Equipment request was not found.", 404);
        const request = requests[0];
        if (!["ready_to_issue", "partially_issued"].includes(request.status)) {
          throw requestError("Mark the approved request ready to issue before recording equipment issuance.", 409);
        }
        const items = requestJsonArray(request.request_items, "request_items");
        const issueRecords = requestJsonArray(request.issue_records, "issue_records");
        const itemById = new Map(items.map((item) => [String(item.id), item]));
        const issueItems = requestedLines.map((line) => {
          const item = itemById.get(String(line.itemId || ""));
          if (!item) throw requestError("An issued item does not belong to this request.");
          const quantity = positiveInteger(line.quantity, "Issued quantity");
          const remaining = Number(item.approved_quantity) - Number(item.issued_quantity);
          if (quantity > remaining) throw requestError("Issued quantity cannot exceed the approved quantity.", 409);
          return { item, quantity };
        });
        if (new Set(requestedLines.map((line) => String(line.itemId || ""))).size !== requestedLines.length) {
          throw requestError("Each request item can only be issued once per transaction.");
        }
        for (const { item } of [...issueItems].sort((a, b) => a.item.equipment_id.localeCompare(b.item.equipment_id))) {
          const stock = await availableStock(connection, item.equipment_id, request.hospital_id, requestId, true);
          const issue = issueItems.find((line) => line.item.id === item.id);
          if (issue.quantity > stock) {
            throw requestError(`Only ${stock} unit(s) are available to issue for this request.`, 409);
          }
        }
        for (const { item, quantity } of issueItems) {
          const [equipmentRows] = await connection.execute(
            "SELECT quantity FROM equipment WHERE id = ? AND hospital_id = ? FOR UPDATE",
            [item.equipment_id, request.hospital_id],
          );
          const nextStock = Number(equipmentRows[0]?.quantity || 0) - quantity;
          if (!equipmentRows[0] || nextStock < 0) throw requestError("Equipment stock changed before issuance.", 409);
          await connection.execute(
            "UPDATE equipment SET quantity = ?, updated_by = ? WHERE id = ? AND hospital_id = ?",
            [nextStock, access.userId, item.equipment_id, request.hospital_id],
          );
          item.issued_quantity = Number(item.issued_quantity) + quantity;
          item.updated_at = new Date();
          issueRecords.push({
            id: randomUUID(),
            request_id: requestId,
            request_item_id: item.id,
            equipment_id: item.equipment_id,
            hospital_id: request.hospital_id,
            quantity,
            issued_by_user_id: access.userDbId,
            confirmed_by_user_id: null,
            issued_at: new Date(),
            confirmed_at: null,
          });
        }
        const remaining = items.reduce(
          (total, item) => total + Math.max(0, Number(item.approved_quantity) - Number(item.issued_quantity)),
          0,
        );
        const nextStatus = remaining === 0 ? "issued" : "partially_issued";
        await connection.execute(
          `UPDATE equipment_requests
           SET request_items = ?, issue_records = ?, status = ?
           WHERE id = ?`,
          [JSON.stringify(items), JSON.stringify(issueRecords), nextStatus, requestId],
        );
        await writeHistory(
          connection,
          access,
          request,
          "issued",
          request.status,
          nextStatus,
          body.remarks,
          { items: issueItems.map(({ item, quantity }) => ({ itemId: item.id, quantity })) },
        );
        await notifyUser(
          connection,
          requestId,
          request.hospital_id,
          request.requested_by_user_id,
          "issued",
          nextStatus === "issued"
            ? "Equipment has been issued. Confirm receipt when received."
            : "Part of your approved equipment request has been issued.",
        );
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
      return loadRequest(access, requestId);
    },

    async confirmReceipt(access, requestId) {
      const employee = await getRequester(access);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
          `SELECT id, hospital_id, status, requested_by_user_id, issue_records
           FROM equipment_requests
           WHERE id = ? AND hospital_id = ? AND employee_id = ? FOR UPDATE`,
          [requestId, access.hospitalId, employee.id],
        );
        if (!rows[0]) throw requestError("Equipment request was not found.", 404);
        const request = rows[0];
        if (request.status !== "issued") {
          throw requestError("Receipt can be confirmed after all approved items have been issued.", 409);
        }
        const issueRecords = requestJsonArray(request.issue_records, "issue_records");
        const confirmedAt = new Date();
        for (const issue of issueRecords) {
          if (!issue.confirmed_at) {
            issue.confirmed_by_user_id = access.userDbId;
            issue.confirmed_at = confirmedAt;
          }
        }
        await writeRequestJsonArray(connection, requestId, "issue_records", issueRecords);
        await connection.execute("UPDATE equipment_requests SET status = 'confirmed' WHERE id = ?", [requestId]);
        await writeHistory(connection, access, request, "receipt_confirmed", "issued", "confirmed");
        await notifyAdmins(connection, requestId, request.hospital_id, "receipt_confirmed", "Employee confirmed receipt of issued equipment.");
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
      return loadRequest(access, requestId);
    },

    async notifications(access, filters = {}) {
      const limit = Math.min(50, Math.max(1, Math.floor(Number(filters.limit) || 10)));
      const hospitalClause = !access.isSuperAdmin && access.hospitalId ? " AND hospital_id = ?" : "";
      const params = !access.isSuperAdmin && access.hospitalId
        ? [access.hospitalId]
        : [];
      const [rows] = await pool.execute(
        `SELECT id, status, request_notifications FROM equipment_requests
         WHERE 1 = 1${hospitalClause}`,
        params,
      );
      return rows
        .flatMap((row) => requestJsonArray(row.request_notifications, "request_notifications")
          .filter((notification) => String(notification.recipient_user_id) === String(access.userDbId))
          .map((notification) => ({
            id: notification.id,
            requestId: row.id,
            type: notification.notification_type,
            message: notification.message,
            status: row.status,
            readAt: notification.read_at,
            createdAt: notification.created_at,
          })))
        .sort((left, right) =>
          String(right.createdAt).localeCompare(String(left.createdAt)) ||
          String(right.id).localeCompare(String(left.id)))
        .slice(0, limit);
    },

    async markNotificationRead(access, notificationId) {
      const hospitalClause = !access.isSuperAdmin && access.hospitalId ? " AND hospital_id = ?" : "";
      const params = [notificationId];
      if (!access.isSuperAdmin && access.hospitalId) params.push(access.hospitalId);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
          `SELECT id, request_notifications FROM equipment_requests
           WHERE JSON_SEARCH(request_notifications, 'one', ?, NULL, '$[*].id') IS NOT NULL
             ${hospitalClause}
           LIMIT 1 FOR UPDATE`,
          params,
        );
        const request = rows[0];
        const notifications = request
          ? requestJsonArray(request.request_notifications, "request_notifications")
          : [];
        const notification = notifications.find((item) =>
          String(item.id) === String(notificationId) &&
          String(item.recipient_user_id) === String(access.userDbId),
        );
        if (!request || !notification || notification.read_at) {
          throw requestError("Notification was not found or was already read.", 404);
        }
        notification.read_at = new Date();
        await writeRequestJsonArray(connection, request.id, "request_notifications", notifications);
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
      return true;
    },
  };
}

module.exports = { createEquipmentRequestService };
