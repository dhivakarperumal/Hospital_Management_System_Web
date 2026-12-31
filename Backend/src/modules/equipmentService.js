const { randomUUID } = require("node:crypto");

const DEFAULT_CATEGORIES = [
  "Diagnostic Equipment",
  "Monitoring Equipment",
  "Life Support Equipment",
  "Laboratory Equipment",
  "Surgical Equipment",
  "Hospital Furniture",
  "General Medical Equipment",
  "IT Equipment",
  "Emergency Equipment",
  "Dental Equipment",
];
const FREQUENCIES = ["Daily", "Weekly", "Monthly", "Quarterly", "Half-Yearly", "Yearly"];
const CONDITIONS = ["New", "Good", "Used", "Damaged"];
const STATUSES = ["Available", "Assigned", "In Use", "Under Maintenance", "Under Repair", "Out of Service"];
const WARRANTY_TYPES = ["Manufacturer", "Extended", "None"];
const PAYMENT_STATUSES = ["Paid", "Pending", "Partial"];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UPLOAD_URL_PATTERN = /^\/uploads\/equipment\/[0-9a-f-]+\.(?:jpg|jpeg|png|gif|webp|pdf)$/i;

function makeError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function parseJson(value, fallback = []) {
  if (!value) return fallback;
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function subcategoryList(value) {
  const parsed = parseJson(value, []);
  return Array.isArray(parsed) ? parsed : [];
}

function dateValue(value, label) {
  if (value === undefined || value === null || value === "") return null;
  const date = String(value).trim();
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(`${date}T00:00:00.000Z`)
    : null;
  if (!parsedDate || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw makeError(`${label} must be a valid date.`);
  }
  return date;
}

function optionalText(value, maxLength, label) {
  const text = value === undefined || value === null ? "" : String(value).trim();
  if (text.length > maxLength) throw makeError(`${label} must be ${maxLength} characters or fewer.`);
  return text || null;
}

function positiveIntegerId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw makeError(`${label} must be a positive numeric ID.`);
  return id;
}

function positiveNumber(value, label, { required = false, allowZero = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) throw makeError(`${label} is required.`);
    return null;
  }
  const number = Number(value);
  if (!Number.isFinite(number) || (allowZero ? number < 0 : number <= 0)) {
    throw makeError(`${label} must be a valid ${allowZero ? "non-negative" : "positive"} number.`);
  }
  return number;
}

function booleanValue(value) {
  return value === true || value === 1 || value === "1" || String(value).toLowerCase() === "true";
}

function parseDepartmentNames(value) {
  const departments = parseJson(value, []);
  if (!Array.isArray(departments)) return [];
  return [...new Set(departments.map((entry) => {
    if (typeof entry === "string") return entry.trim();
    return String(entry?.name || entry?.label || entry?.department || "").trim();
  }).filter(Boolean))];
}

function normalizeEquipmentInput(body = {}) {
  const name = String(body.name || body.equipmentName || "").trim();
  if (!name) throw makeError("Equipment name is required.");
  if (name.length > 191) throw makeError("Equipment name must be 191 characters or fewer.");
  const categoryId = positiveIntegerId(body.categoryId, "Equipment category");

  const quantity = Number(body.quantity ?? 1);
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000) {
    throw makeError("Quantity must be a whole number between 1 and 100000.");
  }
  const equipmentCondition = body.equipmentCondition || body.condition || "New";
  const equipmentStatus = body.equipmentStatus || body.status || "Available";
  if (!CONDITIONS.includes(equipmentCondition)) throw makeError("Choose a valid equipment condition.");
  if (!STATUSES.includes(equipmentStatus)) throw makeError("Choose a valid equipment status.");

  const purchase = body.purchase || {};
  const purchasePrice = positiveNumber(purchase.purchasePrice, "Purchase price", { required: true });
  const gstPercentage = positiveNumber(purchase.gstPercentage ?? 0, "GST percentage", { allowZero: true });
  if (gstPercentage > 100) throw makeError("GST percentage cannot exceed 100.");
  const gstAmount = Math.round(purchasePrice * gstPercentage) / 100;
  const purchaseDate = dateValue(purchase.purchaseDate, "Purchase date");
  if (purchaseDate && purchaseDate > new Date().toISOString().slice(0, 10)) {
    throw makeError("Purchase date cannot be in the future.");
  }
  const paymentStatus = purchase.paymentStatus || "Pending";
  if (!PAYMENT_STATUSES.includes(paymentStatus)) throw makeError("Choose a valid purchase payment status.");

  const allocation = body.allocation || {};
  const warranty = body.warranty || {};
  const warrantyType = warranty.warrantyType || "None";
  if (!WARRANTY_TYPES.includes(warrantyType)) throw makeError("Choose a valid warranty type.");
  const warrantyStartDate = dateValue(warranty.warrantyStartDate, "Warranty start date");
  const warrantyEndDate = dateValue(warranty.warrantyEndDate, "Warranty end date");
  if (warrantyStartDate && warrantyEndDate && warrantyEndDate < warrantyStartDate) {
    throw makeError("Warranty end date cannot be before its start date.");
  }
  const warrantyPeriodMonths = warranty.warrantyPeriodMonths === "" || warranty.warrantyPeriodMonths == null
    ? null
    : Number(warranty.warrantyPeriodMonths);
  if (warrantyPeriodMonths !== null && (!Number.isSafeInteger(warrantyPeriodMonths) || warrantyPeriodMonths < 0 || warrantyPeriodMonths > 1200)) {
    throw makeError("Warranty period must be a whole number between 0 and 1200 months.");
  }

  const maintenance = body.maintenance || {};
  const calibration = body.calibration || {};
  const maintenanceRequired = booleanValue(maintenance.required);
  const calibrationRequired = booleanValue(calibration.required);
  if (maintenanceRequired && !FREQUENCIES.includes(maintenance.frequency)) {
    throw makeError("Choose a maintenance frequency.");
  }
  if (calibrationRequired && !FREQUENCIES.includes(calibration.frequency)) {
    throw makeError("Choose a calibration frequency.");
  }
  const lastMaintenanceDate = dateValue(maintenance.lastDate, "Last maintenance date");
  const nextMaintenanceDate = dateValue(maintenance.nextDate, "Next maintenance date");
  const lastCalibrationDate = dateValue(calibration.lastDate, "Last calibration date");
  const nextCalibrationDate = dateValue(calibration.nextDate, "Next calibration date");
  if (lastMaintenanceDate && nextMaintenanceDate && nextMaintenanceDate < lastMaintenanceDate) {
    throw makeError("Next maintenance date cannot be before the last maintenance date.");
  }
  if (lastCalibrationDate && nextCalibrationDate && nextCalibrationDate < lastCalibrationDate) {
    throw makeError("Next calibration date cannot be before the last calibration date.");
  }

  const subcategoryId = body.subcategoryId
    ? positiveIntegerId(body.subcategoryId, "Equipment subcategory")
    : null;

  const imageUrl = body.imageUrl ? String(body.imageUrl) : null;
  if (imageUrl && (!UPLOAD_URL_PATTERN.test(imageUrl) || imageUrl.toLowerCase().endsWith(".pdf"))) {
    throw makeError("Upload a supported equipment image.");
  }
  const certificateUrl = warranty.certificateUrl ? String(warranty.certificateUrl) : null;
  if (certificateUrl && (!UPLOAD_URL_PATTERN.test(certificateUrl) || certificateUrl.toLowerCase().endsWith(".pdf") === false)) {
    throw makeError("Upload a PDF warranty certificate.");
  }
  const documents = Array.isArray(body.documents) ? body.documents : [];
  const cleanDocuments = documents.map((document) => {
    if (!document || !UPLOAD_URL_PATTERN.test(String(document.url || ""))) {
      throw makeError("One or more equipment documents are invalid.");
    }
    return {
      url: String(document.url),
      name: optionalText(document.name || "Equipment document", 255, "Document name"),
      type: optionalText(document.type || "Other", 80, "Document type") || "Other",
      mimeType: optionalText(document.mimeType, 120, "Document type"),
    };
  });
  if (cleanDocuments.length > 10) throw makeError("Upload no more than 10 equipment documents.");

  return {
    name,
    equipmentType: optionalText(body.equipmentType || body.type, 120, "Equipment type"),
    categoryId,
    subcategoryId,
    manufacturer: optionalText(body.manufacturer, 191, "Manufacturer"),
    modelNumber: optionalText(body.modelNumber, 120, "Model number"),
    serialNumber: optionalText(body.serialNumber, 120, "Serial number"),
    quantity,
    description: optionalText(body.description, 10000, "Description"),
    imageUrl,
    powerSupply: optionalText(body.powerSupply, 120, "Power supply"),
    powerConsumption: optionalText(body.powerConsumption, 120, "Power consumption"),
    equipmentCapacity: optionalText(body.equipmentCapacity, 191, "Equipment capacity"),
    operatingSystem: optionalText(body.operatingSystem, 120, "Operating system"),
    manufacturerContact: optionalText(body.manufacturerContact, 191, "Manufacturer contact"),
    serviceProvider: optionalText(body.serviceProvider, 191, "Service provider"),
    technicalSpecifications: optionalText(body.technicalSpecifications, 10000, "Technical specifications"),
    equipmentCondition,
    equipmentStatus,
    isCritical: booleanValue(body.isCritical),
    remarks: optionalText(body.remarks, 10000, "Remarks"),
    purchase: {
      purchaseDate,
      purchaseOrderNumber: optionalText(purchase.purchaseOrderNumber, 120, "Purchase order number"),
      supplierName: optionalText(purchase.supplierName, 191, "Supplier name"),
      invoiceNumber: optionalText(purchase.invoiceNumber, 120, "Invoice number"),
      purchasePrice,
      gstPercentage,
      gstAmount,
      totalAmount: Math.round((purchasePrice + gstAmount) * 100) / 100,
      paymentStatus,
      installationDate: dateValue(purchase.installationDate, "Installation date"),
    },
    allocation: {
      department: optionalText(allocation.department, 191, "Department"),
      buildingBlock: optionalText(allocation.buildingBlock, 120, "Building / block"),
      floor: optionalText(allocation.floor, 80, "Floor"),
      roomNumber: optionalText(allocation.roomNumber, 80, "Room number"),
      employeeId: allocation.employeeId ? String(allocation.employeeId) : null,
      allocationDate: dateValue(allocation.allocationDate, "Allocation date"),
      remarks: optionalText(allocation.remarks, 5000, "Allocation remarks"),
    },
    warranty: {
      warrantyType,
      warrantyPeriodMonths,
      warrantyStartDate,
      warrantyEndDate,
      certificateUrl,
    },
    maintenance: {
      required: maintenanceRequired,
      frequency: maintenanceRequired ? maintenance.frequency : null,
      lastDate: lastMaintenanceDate,
      nextDate: nextMaintenanceDate,
    },
    calibration: {
      required: calibrationRequired,
      frequency: calibrationRequired ? calibration.frequency : null,
      lastDate: lastCalibrationDate,
      nextDate: nextCalibrationDate,
    },
    documents: cleanDocuments,
  };
}

async function getTargetHospital(pool, access, requestedHospitalId, required = true) {
  if (!access.isSuperAdmin) return access.hospitalId;
  const hospitalId = String(requestedHospitalId || "").trim();
  if (!hospitalId && !required) return null;
  if (!UUID_PATTERN.test(hospitalId)) throw makeError("Select a valid hospital.", 400);
  const [rows] = await pool.execute(
    "SELECT hospital_uuid FROM hospital_branches WHERE hospital_uuid = ? LIMIT 1",
    [hospitalId],
  );
  if (!rows[0]) throw makeError("Hospital was not found.", 404);
  return rows[0].hospital_uuid;
}

async function ensureDefaultCategories(pool, hospitalId, actorUserId) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(
      "SELECT hospital_uuid FROM hospital_branches WHERE hospital_uuid = ? FOR UPDATE",
      [hospitalId],
    );
    for (const name of DEFAULT_CATEGORIES) {
      const [existing] = await connection.execute(
        `SELECT id FROM equipment_categories
         WHERE hospital_id = ? AND LOWER(name) = LOWER(?) LIMIT 1`,
        [hospitalId, name],
      );
      if (!existing[0]) {
        await connection.execute(
          `INSERT INTO equipment_categories
           (hospital_id, name, subcategories, status, created_by, updated_by)
           VALUES (?, ?, JSON_ARRAY(), 'active', ?, ?)`,
          [hospitalId, name, actorUserId, actorUserId],
        );
      }
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function verifyCategory(connection, hospitalId, categoryId, subcategoryId) {
  const [categories] = await connection.execute(
    `SELECT id, name, subcategories FROM equipment_categories
     WHERE id = ? AND hospital_id = ? AND status = 'active' AND is_deleted = FALSE LIMIT 1`,
    [categoryId, hospitalId],
  );
  if (!categories[0]) throw makeError("The selected category is unavailable for this hospital.");
  let subcategoryName = null;
  if (subcategoryId) {
    const subcategory = subcategoryList(categories[0].subcategories).find((item) =>
      Number(item.id) === subcategoryId && item.status === "active" && !item.isDeleted);
    if (!subcategory) {
      throw makeError("The selected subcategory does not belong to this hospital category.");
    }
    subcategoryName = subcategory.name;
  }
  return { categoryName: categories[0].name, subcategoryName };
}

async function verifyDepartment(connection, hospitalId, department) {
  if (!department) return;
  const [rows] = await connection.execute(
    "SELECT departments FROM hospital_branches WHERE hospital_uuid = ? LIMIT 1",
    [hospitalId],
  );
  const allowedDepartments = parseDepartmentNames(rows[0]?.departments);
  if (allowedDepartments.length && !allowedDepartments.some((name) => name.toLowerCase() === department.toLowerCase())) {
    throw makeError("Choose a department assigned to this hospital.");
  }
}

async function verifyEmployee(connection, hospitalId, employeeId) {
  if (!employeeId) return;
  const [employees] = await connection.execute(
    `SELECT u.user_id
     FROM users u
     INNER JOIN hospital_employees e ON e.user_id = u.id
     INNER JOIN hospital_branches h ON h.id = u.hospital_id
     WHERE u.user_id = ? AND h.hospital_uuid = ?
       AND u.status = 'active' AND e.account_status = 'active' AND e.deleted_at IS NULL
     LIMIT 1`,
    [employeeId, hospitalId],
  );
  if (!employees[0]) throw makeError("The selected employee is not active in this hospital.");
}

async function writeAudit(connection, hospitalId, equipmentId, action, actorUserId, changes = null) {
  const [rows] = await connection.execute(
    "SELECT audit_history FROM equipment WHERE id = ? AND hospital_id = ? LIMIT 1",
    [equipmentId, hospitalId],
  );
  const history = parseJson(rows[0]?.audit_history, []);
  const now = new Date().toISOString();
  history.unshift({
    id: randomUUID(),
    action,
    changes,
    updatedBy: actorUserId,
    createdBy: actorUserId,
    createdAt: now,
    updatedAt: now,
  });
  await connection.execute(
    "UPDATE equipment SET audit_history = ? WHERE id = ? AND hospital_id = ?",
    [JSON.stringify(history), equipmentId, hospitalId],
  );
}

async function selectEquipment(connection, equipmentId, hospitalId) {
  const [rows] = await connection.execute(
    `SELECT e.*, h.shop_name AS hospital_name,
            c.name AS master_category_name, c.subcategories AS master_subcategories,
            assigned.username AS assigned_employee_name
     FROM equipment e
     INNER JOIN hospital_branches h ON h.hospital_uuid = e.hospital_id
     LEFT JOIN equipment_categories c ON c.id = e.category_id AND c.hospital_id = e.hospital_id
     LEFT JOIN users assigned
       ON assigned.user_id = JSON_UNQUOTE(JSON_EXTRACT(e.allocation_data, '$.employeeId'))
     WHERE e.id = ? AND e.hospital_id = ? AND e.is_deleted = FALSE
     LIMIT 1`,
    [equipmentId, hospitalId],
  );
  const row = rows[0];
  if (!row) return null;
  const purchase = parseJson(row.purchase_data, {});
  const allocation = parseJson(row.allocation_data, {});
  const warranty = parseJson(row.warranty_data, {});
  const maintenance = parseJson(row.maintenance_data, {});
  const calibration = parseJson(row.calibration_data, {});
  const documents = parseJson(row.documents_json, []);
  const subcategory = subcategoryList(row.master_subcategories).find((item) =>
    Number(item.id) === Number(row.subcategory_id) && !item.isDeleted);
  const warrantyEnd = warranty.warrantyEndDate || null;
  const warrantyStatus = !warranty.warrantyType || warranty.warrantyType === "None"
    ? "No warranty"
    : warrantyEnd && warrantyEnd < new Date().toISOString().slice(0, 10) ? "Expired" : "Active";

  return {
    id: row.id,
    hospitalId: row.hospital_id,
    hospitalName: row.hospital_name,
    equipmentCode: row.equipment_code,
    name: row.name,
    equipmentType: row.equipment_type,
    categoryId: String(row.category_id),
    categoryName: row.master_category_name || row.category_name || "",
    subcategoryId: row.subcategory_id == null ? "" : String(row.subcategory_id),
    subcategoryName: subcategory?.name || row.subcategory_name || "",
    manufacturer: row.manufacturer,
    modelNumber: row.model_number,
    serialNumber: row.serial_number,
    quantity: Number(row.quantity),
    description: row.description,
    imageUrl: row.image_url,
    powerSupply: row.power_supply,
    powerConsumption: row.power_consumption,
    equipmentCapacity: row.equipment_capacity,
    operatingSystem: row.operating_system,
    manufacturerContact: row.manufacturer_contact,
    serviceProvider: row.service_provider,
    technicalSpecifications: row.technical_specifications,
    equipmentCondition: row.equipment_condition,
    equipmentStatus: row.equipment_status,
    isCritical: Boolean(row.is_critical),
    remarks: row.remarks,
    purchase: {
      ...purchase,
      purchasePrice: purchase.purchasePrice ?? "",
      gstPercentage: purchase.gstPercentage ?? 0,
    },
    allocation: {
      ...allocation,
      department: allocation.department || "",
      buildingBlock: allocation.buildingBlock || "",
      floor: allocation.floor || "",
      roomNumber: allocation.roomNumber || "",
      employeeId: allocation.employeeId || "",
      employeeName: row.assigned_employee_name || "",
      allocationDate: allocation.allocationDate || "",
      remarks: allocation.remarks || "",
    },
    warranty: {
      ...warranty,
      warrantyType: warranty.warrantyType || "None",
      warrantyPeriodMonths: warranty.warrantyPeriodMonths ?? "",
      warrantyStartDate: warranty.warrantyStartDate || "",
      warrantyEndDate: warranty.warrantyEndDate || "",
      certificateUrl: warranty.certificateUrl || "",
      status: warrantyStatus,
    },
    maintenance: {
      ...maintenance,
      required: Boolean(maintenance.required),
      frequency: maintenance.frequency || "",
      lastDate: maintenance.lastDate || "",
      nextDate: maintenance.nextDate || "",
    },
    calibration: {
      ...calibration,
      required: Boolean(calibration.required),
      frequency: calibration.frequency || "",
      lastDate: calibration.lastDate || "",
      nextDate: calibration.nextDate || "",
    },
    documents: Array.isArray(documents) ? documents.filter((document) => !document.isDeleted) : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function createEquipmentService(pool, adminCodeSettingsService = null) {
  return {
    async hospitals(access) {
      if (access.isSuperAdmin) {
        const [rows] = await pool.execute(
          "SELECT hospital_uuid AS id, shop_name AS name FROM hospital_branches ORDER BY shop_name",
        );
        return rows;
      }
      return [{ id: access.hospitalId, name: access.hospitalName }];
    },

    async nextCode(access, requestedHospitalId) {
      const hospitalId = await getTargetHospital(pool, access, requestedHospitalId);
      const [rows] = await pool.execute(
        `SELECT equipment_code
         FROM equipment
         WHERE hospital_id = ? AND equipment_code REGEXP '^EQP[0-9]+$'
         ORDER BY CAST(SUBSTRING(equipment_code, 4) AS UNSIGNED) DESC
         LIMIT 1`,
        [hospitalId],
      );
      const next = Number(rows[0]?.equipment_code?.slice(3) || 0) + 1;
      return { equipmentCode: `EQP${String(next).padStart(5, "0")}` };
    },

    async departments(access, requestedHospitalId) {
      const hospitalId = await getTargetHospital(pool, access, requestedHospitalId);
      const [rows] = await pool.execute(
        "SELECT departments FROM hospital_branches WHERE hospital_uuid = ? LIMIT 1",
        [hospitalId],
      );
      return { departments: parseDepartmentNames(rows[0]?.departments) };
    },

    async employees(access, requestedHospitalId) {
      const hospitalId = await getTargetHospital(pool, access, requestedHospitalId);
      const [rows] = await pool.execute(
        `SELECT u.user_id AS id, e.employee_code AS employeeCode,
                CONCAT_WS(' ', e.first_name, e.last_name) AS name,
                e.department
         FROM hospital_employees e
         INNER JOIN users u ON u.id = e.user_id
         INNER JOIN hospital_branches h ON h.id = u.hospital_id
         WHERE h.hospital_uuid = ? AND e.deleted_at IS NULL
           AND e.account_status = 'active' AND u.status = 'active'
         ORDER BY e.first_name, e.last_name`,
        [hospitalId],
      );
      return { employees: rows };
    },

    async locations(access, requestedHospitalId) {
      const hospitalId = await getTargetHospital(pool, access, requestedHospitalId);
      const [rows] = await pool.execute(
        `SELECT allocation_data FROM equipment
         WHERE hospital_id = ? AND is_deleted = FALSE`,
        [hospitalId],
      );
      const allocations = rows.map((row) => parseJson(row.allocation_data, {}));
      return {
        buildings: [...new Set(allocations.map((row) => row.buildingBlock).filter(Boolean))],
        floors: [...new Set(allocations.map((row) => row.floor).filter(Boolean))],
        rooms: [...new Set(allocations.map((row) => row.roomNumber).filter(Boolean))],
      };
    },

    async categories(access, requestedHospitalId, includeInactive = false) {
      if (access.isSuperAdmin && !requestedHospitalId) {
        const [rows] = await pool.execute(
          `SELECT c.id, c.hospital_id AS hospitalId, h.shop_name AS hospitalName,
                  c.name, c.description, c.status
           FROM equipment_categories c
           INNER JOIN hospital_branches h ON h.hospital_uuid = c.hospital_id
           WHERE c.is_deleted = FALSE
             ${includeInactive ? "" : "AND c.status = 'active'"}
           ORDER BY h.shop_name, c.name`,
        );
        return { categories: rows.map((row) => ({ ...row, id: String(row.id) })) };
      }
      const hospitalId = await getTargetHospital(pool, access, requestedHospitalId);
      await ensureDefaultCategories(pool, hospitalId, access.userId);
      const [rows] = await pool.execute(
        `SELECT id, category_code AS categoryCode, name, description, status
         FROM equipment_categories
         WHERE hospital_id = ? AND is_deleted = FALSE
           ${includeInactive ? "" : "AND status = 'active'"}
         ORDER BY name`,
        [hospitalId],
      );
      return { categories: rows.map((row) => ({ ...row, id: String(row.id) })) };
    },

    async subcategories(access, categoryId, requestedHospitalId, includeInactive = false) {
      const hospitalId = await getTargetHospital(pool, access, requestedHospitalId);
      const numericCategoryId = positiveIntegerId(categoryId, "Category");
      const [rows] = await pool.execute(
        `SELECT subcategories
         FROM equipment_categories
         WHERE id = ? AND hospital_id = ? AND is_deleted = FALSE
         LIMIT 1`,
        [numericCategoryId, hospitalId],
      );
      return {
        subcategories: subcategoryList(rows[0]?.subcategories)
          .filter((item) => !item.isDeleted && (includeInactive || item.status === "active"))
          .map((item) => ({
            ...item,
            id: String(item.id),
            categoryId: String(numericCategoryId),
          })),
      };
    },

    async list(access, filters = {}) {
      const requestedHospital = await getTargetHospital(pool, access, filters.hospitalId, false);
      let where = "e.is_deleted = FALSE";
      const values = [];
      if (requestedHospital) {
        where += " AND e.hospital_id = ?";
        values.push(requestedHospital);
      }
      if (filters.search) {
        where += " AND (e.equipment_code LIKE ? OR e.name LIKE ? OR e.serial_number LIKE ? OR e.manufacturer LIKE ?)";
        const search = `%${String(filters.search).trim()}%`;
        values.push(search, search, search, search);
      }
      if (filters.categoryId) {
        where += " AND c.id = ?";
        values.push(positiveIntegerId(filters.categoryId, "Category"));
      }
      if (filters.department) {
        where += " AND JSON_UNQUOTE(JSON_EXTRACT(e.allocation_data, '$.department')) = ?";
        values.push(filters.department);
      }
      if (filters.status) {
        where += " AND e.equipment_status = ?";
        values.push(filters.status);
      }
      const purchaseFrom = dateValue(filters.purchaseFrom, "Purchase date");
      const purchaseTo = dateValue(filters.purchaseTo, "Purchase date");
      if (purchaseFrom) {
        where += " AND JSON_UNQUOTE(JSON_EXTRACT(e.purchase_data, '$.purchaseDate')) >= ?";
        values.push(purchaseFrom);
      }
      if (purchaseTo) {
        where += " AND JSON_UNQUOTE(JSON_EXTRACT(e.purchase_data, '$.purchaseDate')) <= ?";
        values.push(purchaseTo);
      }

      const sortColumns = {
        equipmentCode: "e.equipment_code",
        name: "e.name",
        category: "COALESCE(c.name, e.category_name)",
        manufacturer: "e.manufacturer",
        purchaseDate: "JSON_UNQUOTE(JSON_EXTRACT(e.purchase_data, '$.purchaseDate'))",
        status: "e.equipment_status",
      };
      const sortColumn = sortColumns[filters.sortBy] || "e.created_at";
      const sortDirection = String(filters.sortOrder).toLowerCase() === "asc" ? "ASC" : "DESC";
      const page = Math.max(1, Math.floor(Number(filters.page) || 1));
      const pageSize = Math.min(100, Math.max(1, Math.floor(Number(filters.pageSize) || 10)));
      const offset = (page - 1) * pageSize;
      const joins = `
        FROM equipment e
        INNER JOIN hospital_branches h ON h.hospital_uuid = e.hospital_id
        LEFT JOIN equipment_categories c ON c.id = e.category_id AND c.hospital_id = e.hospital_id`;
      const [rows] = await pool.execute(
        `SELECT e.id, e.hospital_id, h.shop_name AS hospital_name,
                e.equipment_code, e.name, e.image_url, e.manufacturer,
                e.serial_number, e.equipment_status,
                COALESCE(c.name, e.category_name) AS category_name,
                e.subcategory_name, e.purchase_data, e.allocation_data, e.warranty_data, e.created_at
         ${joins}
         WHERE ${where}
         ORDER BY ${sortColumn} ${sortDirection}, e.created_at DESC
         LIMIT ${pageSize} OFFSET ${offset}`,
        values,
      );
      const [[count]] = await pool.execute(`SELECT COUNT(*) AS total ${joins} WHERE ${where}`, values);
      return {
        equipment: rows.map((row) => ({
          id: row.id,
          hospitalId: row.hospital_id,
          hospitalName: row.hospital_name,
          equipmentCode: row.equipment_code,
          name: row.name,
          imageUrl: row.image_url,
          category: row.category_name || "—",
          manufacturer: row.manufacturer || "—",
          serialNumber: row.serial_number || "—",
          department: parseJson(row.allocation_data, {}).department || "—",
          location: [
            parseJson(row.allocation_data, {}).buildingBlock,
            parseJson(row.allocation_data, {}).floor,
            parseJson(row.allocation_data, {}).roomNumber,
          ].filter(Boolean).join(" / ") || "—",
          purchaseDate: parseJson(row.purchase_data, {}).purchaseDate || null,
          warrantyStatus: !parseJson(row.warranty_data, {}).warrantyType
            || parseJson(row.warranty_data, {}).warrantyType === "None"
            ? "No warranty"
            : parseJson(row.warranty_data, {}).warrantyEndDate
              && parseJson(row.warranty_data, {}).warrantyEndDate < new Date().toISOString().slice(0, 10)
              ? "Expired"
              : "Active",
          status: row.equipment_status,
        })),
        pagination: {
          page,
          pageSize,
          total: Number(count.total || 0),
          totalPages: Math.max(1, Math.ceil(Number(count.total || 0) / pageSize)),
        },
      };
    },

    async get(access, equipmentId) {
      if (!UUID_PATTERN.test(String(equipmentId || ""))) return null;
      const hospitalId = access.isSuperAdmin ? null : access.hospitalId;
      if (hospitalId) return selectEquipment(pool, equipmentId, hospitalId);
      const [rows] = await pool.execute(
        "SELECT hospital_id FROM equipment WHERE id = ? AND is_deleted = FALSE LIMIT 1",
        [equipmentId],
      );
      return rows[0] ? selectEquipment(pool, equipmentId, rows[0].hospital_id) : null;
    },

    async create(access, body = {}) {
      const input = normalizeEquipmentInput(body);
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [branches] = await connection.execute(
          "SELECT hospital_uuid FROM hospital_branches WHERE hospital_uuid = ? FOR UPDATE",
          [hospitalId],
        );
        if (!branches[0]) throw makeError("Hospital was not found.", 404);
        const category = await verifyCategory(connection, hospitalId, input.categoryId, input.subcategoryId);
        await verifyDepartment(connection, hospitalId, input.allocation.department);
        await verifyEmployee(connection, hospitalId, input.allocation.employeeId);
        let lastCodeRows = [];
        if (!adminCodeSettingsService || access.isSuperAdmin) {
          [lastCodeRows] = await connection.execute(
            `SELECT equipment_code FROM equipment
             WHERE hospital_id = ? AND equipment_code REGEXP '^EQP[0-9]+$'
             ORDER BY CAST(SUBSTRING(equipment_code, 4) AS UNSIGNED) DESC LIMIT 1`,
            [hospitalId],
          );
        }
        const equipmentCode = adminCodeSettingsService && !access.isSuperAdmin
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            hospitalId,
            "equipment",
            { table: "equipment", column: "equipment_code" },
          )
          : `EQP${String(Number(lastCodeRows[0]?.equipment_code?.slice(3) || 0) + 1).padStart(5, "0")}`;
        const equipmentId = randomUUID();
        const now = new Date().toISOString();
        const version = (value) => ({
          ...value,
          id: randomUUID(),
          createdBy: access.userId,
          updatedBy: access.userId,
          createdAt: now,
          updatedAt: now,
          isCurrent: true,
          isDeleted: false,
        });
        const purchase = version(input.purchase);
        const allocation = version(input.allocation);
        const warranty = version(input.warranty);
        const maintenanceSchedule = input.maintenance.required ? version(input.maintenance) : null;
        const calibrationSchedule = input.calibration.required ? version(input.calibration) : null;
        const documents = input.documents.map((document) => ({
          ...document,
          id: randomUUID(),
          createdBy: access.userId,
          updatedBy: access.userId,
          createdAt: now,
          updatedAt: now,
          isDeleted: false,
        }));
        const columns = [
          "id", "hospital_id", "equipment_code", "name", "equipment_type",
          "category_id", "category_name", "subcategory_id", "subcategory_name", "manufacturer", "model_number",
          "serial_number", "quantity", "description", "image_url", "power_supply",
          "power_consumption", "equipment_capacity", "operating_system", "manufacturer_contact",
          "service_provider", "technical_specifications", "equipment_condition", "equipment_status",
          "is_critical", "remarks", "purchase_data", "purchase_history", "allocation_data",
          "allocation_history", "warranty_data", "warranty_history", "maintenance_data",
          "maintenance_schedule_history", "calibration_data", "calibration_history",
          "documents_json", "documents_history", "maintenance_history", "service_history",
          "audit_history", "created_by", "updated_by",
        ];
        const values = [
          equipmentId, hospitalId, equipmentCode, input.name, input.equipmentType,
          input.categoryId, category.categoryName, input.subcategoryId, category.subcategoryName, input.manufacturer,
          input.modelNumber, input.serialNumber, input.quantity, input.description, input.imageUrl,
          input.powerSupply, input.powerConsumption, input.equipmentCapacity, input.operatingSystem,
          input.manufacturerContact, input.serviceProvider, input.technicalSpecifications,
          input.equipmentCondition, input.equipmentStatus, input.isCritical, input.remarks,
          JSON.stringify(purchase), JSON.stringify([purchase]), JSON.stringify(allocation),
          JSON.stringify([allocation]), JSON.stringify(warranty), JSON.stringify([warranty]),
          JSON.stringify(input.maintenance), JSON.stringify(maintenanceSchedule ? [maintenanceSchedule] : []),
          JSON.stringify(input.calibration), JSON.stringify(calibrationSchedule ? [calibrationSchedule] : []),
          JSON.stringify(documents), JSON.stringify(documents), JSON.stringify([]), JSON.stringify([]),
          JSON.stringify([]), access.userId, access.userId,
        ];
        await connection.execute(
          `INSERT INTO equipment (${columns.join(", ")})
           VALUES (${columns.map(() => "?").join(", ")})`,
          values,
        );
        await writeAudit(connection, hospitalId, equipmentId, "created", access.userId, { equipmentCode });
        const equipment = await selectEquipment(connection, equipmentId, hospitalId);
        await connection.commit();
        return equipment;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async update(access, equipmentId, body = {}) {
      if (!UUID_PATTERN.test(String(equipmentId || ""))) return null;
      const input = normalizeEquipmentInput(body);
      const hospitalId = access.isSuperAdmin
        ? await getTargetHospital(pool, access, body.hospitalId)
        : access.hospitalId;
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
          `SELECT * FROM equipment
           WHERE id = ? AND hospital_id = ? AND is_deleted = FALSE
           LIMIT 1 FOR UPDATE`,
          [equipmentId, hospitalId],
        );
        if (!rows[0]) {
          await connection.rollback();
          return null;
        }
        const previous = rows[0];
        const category = await verifyCategory(connection, hospitalId, input.categoryId, input.subcategoryId);
        await verifyDepartment(connection, hospitalId, input.allocation.department);
        await verifyEmployee(connection, hospitalId, input.allocation.employeeId);
        const now = new Date().toISOString();
        const version = (value) => ({
          ...value,
          id: randomUUID(),
          createdBy: access.userId,
          updatedBy: access.userId,
          createdAt: now,
          updatedAt: now,
          isCurrent: true,
          isDeleted: false,
        });
        const purchase = version(input.purchase);
        const allocation = version(input.allocation);
        const warranty = version(input.warranty);
        const maintenanceSchedule = input.maintenance.required ? version(input.maintenance) : null;
        const calibrationSchedule = input.calibration.required ? version(input.calibration) : null;
        const purchaseHistory = parseJson(previous.purchase_history, []);
        const currentPurchase = parseJson(previous.purchase_data, null);
        if (currentPurchase) {
          purchaseHistory.forEach((item) => {
            if (item.id === currentPurchase.id) item.isCurrent = false;
          });
        }
        purchaseHistory.push(purchase);
        const allocationHistory = parseJson(previous.allocation_history, []);
        const currentAllocation = parseJson(previous.allocation_data, null);
        if (currentAllocation) {
          allocationHistory.forEach((item) => {
            if (item.id === currentAllocation.id) item.isCurrent = false;
          });
        }
        allocationHistory.push(allocation);
        const warrantyHistory = parseJson(previous.warranty_history, []);
        const currentWarranty = parseJson(previous.warranty_data, null);
        if (currentWarranty) {
          warrantyHistory.forEach((item) => {
            if (item.id === currentWarranty.id) item.isCurrent = false;
          });
        }
        warrantyHistory.push(warranty);
        const scheduleHistory = parseJson(previous.maintenance_schedule_history, []);
        scheduleHistory.forEach((item) => {
          if (item.isCurrent) item.isCurrent = false;
        });
        if (maintenanceSchedule) scheduleHistory.push(maintenanceSchedule);
        const calibrationHistory = parseJson(previous.calibration_history, []);
        calibrationHistory.forEach((item) => {
          if (item.isCurrent) item.isCurrent = false;
        });
        if (calibrationSchedule) calibrationHistory.push(calibrationSchedule);
        const oldDocuments = parseJson(previous.documents_json, []);
        const documentsHistory = parseJson(previous.documents_history, []);
        const documents = input.documents.map((document) => {
          const existing = oldDocuments.find((item) => item.url === document.url);
          if (existing) return { ...existing, ...document, isDeleted: false, updatedAt: now, updatedBy: access.userId };
          const created = {
            ...document,
            id: randomUUID(),
            createdBy: access.userId,
            updatedBy: access.userId,
            createdAt: now,
            updatedAt: now,
            isDeleted: false,
          };
          documentsHistory.push(created);
          return created;
        });
        const requestedUrls = new Set(documents.map((document) => document.url));
        for (const document of oldDocuments) {
          if (!requestedUrls.has(document.url)) {
            documentsHistory.push({
              ...document,
              isDeleted: true,
              updatedAt: now,
              updatedBy: access.userId,
            });
          }
        }
        await connection.execute(
          `UPDATE equipment SET
           name = ?, equipment_type = ?, category_id = ?, category_name = ?, subcategory_id = ?,
           subcategory_name = ?, manufacturer = ?,
           model_number = ?, serial_number = ?, quantity = ?, description = ?, image_url = ?,
           power_supply = ?, power_consumption = ?, equipment_capacity = ?, operating_system = ?,
           manufacturer_contact = ?, service_provider = ?, technical_specifications = ?,
           equipment_condition = ?, equipment_status = ?, is_critical = ?, remarks = ?,
           purchase_data = ?, purchase_history = ?, allocation_data = ?, allocation_history = ?,
           warranty_data = ?, warranty_history = ?, maintenance_data = ?, maintenance_schedule_history = ?,
           calibration_data = ?, calibration_history = ?, documents_json = ?, documents_history = ?,
           updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [
            input.name, input.equipmentType, input.categoryId, category.categoryName,
            input.subcategoryId, category.subcategoryName, input.manufacturer, input.modelNumber, input.serialNumber,
            input.quantity, input.description, input.imageUrl, input.powerSupply, input.powerConsumption,
            input.equipmentCapacity, input.operatingSystem, input.manufacturerContact, input.serviceProvider,
            input.technicalSpecifications, input.equipmentCondition, input.equipmentStatus, input.isCritical,
            input.remarks, JSON.stringify(purchase), JSON.stringify(purchaseHistory),
            JSON.stringify(allocation), JSON.stringify(allocationHistory), JSON.stringify(warranty),
            JSON.stringify(warrantyHistory), JSON.stringify(input.maintenance), JSON.stringify(scheduleHistory),
            JSON.stringify(input.calibration), JSON.stringify(calibrationHistory),
            JSON.stringify(documents), JSON.stringify(documentsHistory), access.userId, equipmentId, hospitalId,
          ],
        );
        await writeAudit(connection, hospitalId, equipmentId, "updated", access.userId, {
          name: input.name,
          equipmentStatus: input.equipmentStatus,
        });
        const equipment = await selectEquipment(connection, equipmentId, hospitalId);
        await connection.commit();
        return equipment;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async remove(access, equipmentId) {
      if (!UUID_PATTERN.test(String(equipmentId || ""))) return false;
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const hospitalId = access.isSuperAdmin
          ? null
          : access.hospitalId;
        const [rows] = await connection.execute(
          `SELECT id, hospital_id FROM equipment
           WHERE id = ? AND is_deleted = FALSE
             ${hospitalId ? "AND hospital_id = ?" : ""}
           LIMIT 1 FOR UPDATE`,
          hospitalId ? [equipmentId, hospitalId] : [equipmentId],
        );
        if (!rows[0]) {
          await connection.rollback();
          return false;
        }
        await connection.execute(
          "UPDATE equipment SET is_deleted = TRUE, updated_by = ? WHERE id = ?",
          [access.userId, equipmentId],
        );
        await writeAudit(connection, rows[0].hospital_id, equipmentId, "deleted", access.userId);
        await connection.commit();
        return true;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async history(access, equipmentId) {
      if (!UUID_PATTERN.test(String(equipmentId || ""))) return null;
      const equipment = await this.get(access, equipmentId);
      if (!equipment) return null;
      const [rows] = await pool.execute(
        `SELECT audit_history, allocation_history, maintenance_history, service_history,
                maintenance_schedule_history, calibration_history
         FROM equipment WHERE id = ? AND hospital_id = ?`,
        [equipmentId, equipment.hospitalId],
      );
      const row = rows[0] || {};
      const visible = (field) => parseJson(row[field], []).filter((item) => !item.isDeleted);
      return {
        auditLogs: visible("audit_history"),
        allocations: visible("allocation_history"),
        maintenance: visible("maintenance_history"),
        services: visible("service_history"),
        maintenanceSchedules: visible("maintenance_schedule_history"),
        calibrations: visible("calibration_history"),
      };
    },

    async createCategory(access, body = {}) {
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const name = String(body.name || "").trim();
      if (!name) throw makeError("Category name is required.");
      if (name.length > 120) throw makeError("Category name must be 120 characters or fewer.");
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        await connection.execute(
          "SELECT hospital_uuid FROM hospital_branches WHERE hospital_uuid = ? FOR UPDATE",
          [hospitalId],
        );
        const [duplicates] = await connection.execute(
          `SELECT id FROM equipment_categories
           WHERE hospital_id = ? AND LOWER(name) = LOWER(?) LIMIT 1`,
          [hospitalId, name],
        );
        if (duplicates[0]) throw makeError("That equipment category already exists.", 409);
        const description = optionalText(body.description, 5000, "Description");
        const categoryCode = adminCodeSettingsService && !access.isSuperAdmin
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            hospitalId,
            "equipment_category",
            { table: "equipment_categories", column: "category_code" },
          )
          : null;
        const [result] = await connection.execute(
          `INSERT INTO equipment_categories
           (id, hospital_id, category_code, name, description, subcategories, status, created_by, updated_by)
           VALUES (NULL, ?, ?, ?, ?, JSON_ARRAY(), 'active', ?, ?)`,
          [hospitalId, categoryCode, name, description, access.userId, access.userId],
        );
        await connection.commit();
        return { id: String(result.insertId), categoryCode, name, description, status: "active" };
      } catch (error) {
        await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") {
          throw makeError("That equipment category already exists.", 409);
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async updateCategory(access, categoryId, body = {}) {
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const name = String(body.name || "").trim();
      const numericCategoryId = positiveIntegerId(categoryId, "Category");
      if (!name) throw makeError("A valid category name is required.");
      if (name.length > 120) throw makeError("Category name must be 120 characters or fewer.");
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        await connection.execute(
          "SELECT hospital_uuid FROM hospital_branches WHERE hospital_uuid = ? FOR UPDATE",
          [hospitalId],
        );
        const [categories] = await connection.execute(
          `SELECT id, name FROM equipment_categories
           WHERE id = ? AND hospital_id = ? AND is_deleted = FALSE LIMIT 1`,
          [numericCategoryId, hospitalId],
        );
        const category = categories[0];
        if (!category) {
          await connection.rollback();
          return false;
        }
        if (category.name.toLowerCase() !== name.toLowerCase()) {
          const [duplicates] = await connection.execute(
            `SELECT id FROM equipment_categories
             WHERE hospital_id = ? AND LOWER(name) = LOWER(?) AND id <> ? LIMIT 1`,
            [hospitalId, name, numericCategoryId],
          );
          if (duplicates[0]) throw makeError("That equipment category already exists.", 409);
        }
        const description = optionalText(body.description, 5000, "Description");
        const [result] = await connection.execute(
          `UPDATE equipment_categories
           SET name = ?, description = ?, updated_by = ?
           WHERE id = ? AND hospital_id = ? AND is_deleted = FALSE`,
          [
            name, description, access.userId, numericCategoryId, hospitalId,
          ],
        );
        if (result.affectedRows) {
          await connection.execute(
            `UPDATE equipment SET category_name = ?, updated_by = ?
             WHERE hospital_id = ? AND category_id = ?`,
            [name, access.userId, hospitalId, numericCategoryId],
          );
        }
        await connection.commit();
        return result.affectedRows > 0;
      } catch (error) {
        await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") {
          throw makeError("That equipment category already exists.", 409);
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async setCategoryStatus(access, categoryId, body = {}) {
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const numericCategoryId = positiveIntegerId(categoryId, "Category");
      const status = body.status === "active" ? "active" : "inactive";
      const [result] = await pool.execute(
        `UPDATE equipment_categories SET status = ?, updated_by = ?
         WHERE id = ? AND hospital_id = ? AND is_deleted = FALSE`,
        [status, access.userId, numericCategoryId, hospitalId],
      );
      return result.affectedRows > 0;
    },

    async deleteCategory(access, categoryId, body = {}) {
      const numericCategoryId = positiveIntegerId(categoryId, "Category");
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [categories] = await connection.execute(
          `SELECT id, subcategories FROM equipment_categories
           WHERE id = ? AND hospital_id = ? AND is_deleted = FALSE
           LIMIT 1 FOR UPDATE`,
          [numericCategoryId, hospitalId],
        );
        if (!categories[0]) {
          await connection.rollback();
          return false;
        }
        const subcategories = subcategoryList(categories[0].subcategories).map((item) => ({
          ...item,
          status: "inactive",
          isDeleted: true,
          updatedBy: access.userId,
          updatedAt: new Date().toISOString(),
        }));
        await connection.execute(
          `UPDATE equipment_categories
           SET subcategories = ?, is_deleted = TRUE, status = 'inactive', updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [JSON.stringify(subcategories), access.userId, numericCategoryId, hospitalId],
        );
        await connection.commit();
        return true;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async createSubcategory(access, body = {}) {
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const categoryId = positiveIntegerId(body.categoryId, "Category");
      const name = String(body.name || "").trim();
      if (!name) throw makeError("Choose a category and enter a subcategory name.");
      if (name.length > 120) throw makeError("Subcategory name must be 120 characters or fewer.");
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        await connection.execute(
          "SELECT hospital_uuid FROM hospital_branches WHERE hospital_uuid = ? FOR UPDATE",
          [hospitalId],
        );
        const [categories] = await connection.execute(
          `SELECT id, subcategories, status, is_deleted FROM equipment_categories
           WHERE hospital_id = ? FOR UPDATE`,
          [hospitalId],
        );
        const category = categories.find((row) => Number(row.id) === categoryId);
        if (!category || category.status !== "active" || category.is_deleted) {
          throw makeError("The selected category is unavailable.");
        }
        const subcategories = subcategoryList(category.subcategories);
        if (subcategories.some((item) => String(item.name).toLowerCase() === name.toLowerCase())) {
          throw makeError("That subcategory already exists in this category.", 409);
        }
        const highestId = categories.reduce((max, row) =>
          subcategoryList(row.subcategories).reduce((subcategoryMax, item) =>
            Math.max(subcategoryMax, Number(item.id) || 0), max), 0);
        const id = highestId + 1;
        if (!Number.isSafeInteger(id)) throw makeError("No numeric subcategory IDs are available.", 409);
        const now = new Date().toISOString();
        subcategories.push({
          id,
          name,
          status: "active",
          isDeleted: false,
          createdBy: access.userId,
          updatedBy: access.userId,
          createdAt: now,
          updatedAt: now,
        });
        await connection.execute(
          `UPDATE equipment_categories SET subcategories = ?, updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [JSON.stringify(subcategories), access.userId, categoryId, hospitalId],
        );
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
      return { id: String(id), categoryId: String(categoryId), name, status: "active" };
    },

    async updateSubcategory(access, subcategoryId, body = {}) {
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const numericSubcategoryId = positiveIntegerId(subcategoryId, "Subcategory");
      const name = String(body.name || "").trim();
      if (!name) throw makeError("A valid subcategory name is required.");
      if (name.length > 120) throw makeError("Subcategory name must be 120 characters or fewer.");
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [categories] = await connection.execute(
          `SELECT id, subcategories FROM equipment_categories
           WHERE hospital_id = ? AND is_deleted = FALSE
           FOR UPDATE`,
          [hospitalId],
        );
        const category = categories.find((row) =>
          subcategoryList(row.subcategories).some((item) =>
            Number(item.id) === numericSubcategoryId && !item.isDeleted));
        if (!category) {
          await connection.rollback();
          return false;
        }
        const subcategories = subcategoryList(category.subcategories);
        if (subcategories.some((item) =>
          Number(item.id) !== numericSubcategoryId && String(item.name).toLowerCase() === name.toLowerCase())) {
          throw makeError("That subcategory already exists in this category.", 409);
        }
        const now = new Date().toISOString();
        const updatedSubcategories = subcategories.map((item) => Number(item.id) === numericSubcategoryId
          ? { ...item, name, updatedBy: access.userId, updatedAt: now }
          : item);
        await connection.execute(
          "UPDATE equipment_categories SET subcategories = ?, updated_by = ? WHERE id = ? AND hospital_id = ?",
          [JSON.stringify(updatedSubcategories), access.userId, category.id, hospitalId],
        );
        await connection.execute(
          "UPDATE equipment SET subcategory_name = ?, updated_by = ? WHERE hospital_id = ? AND category_id = ? AND subcategory_id = ?",
          [name, access.userId, hospitalId, category.id, numericSubcategoryId],
        );
        await connection.commit();
        return true;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async setSubcategoryStatus(access, subcategoryId, body = {}) {
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const numericSubcategoryId = positiveIntegerId(subcategoryId, "Subcategory");
      const status = body.status === "active" ? "active" : "inactive";
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [categories] = await connection.execute(
          `SELECT id, subcategories FROM equipment_categories
           WHERE hospital_id = ? AND is_deleted = FALSE
           FOR UPDATE`,
          [hospitalId],
        );
        const category = categories.find((row) =>
          subcategoryList(row.subcategories).some((item) =>
            Number(item.id) === numericSubcategoryId && !item.isDeleted));
        if (!category) {
          await connection.rollback();
          return false;
        }
        const now = new Date().toISOString();
        const updatedSubcategories = subcategoryList(category.subcategories).map((item) =>
          Number(item.id) === numericSubcategoryId
            ? { ...item, status, updatedBy: access.userId, updatedAt: now }
            : item);
        await connection.execute(
          "UPDATE equipment_categories SET subcategories = ?, updated_by = ? WHERE id = ? AND hospital_id = ?",
          [JSON.stringify(updatedSubcategories), access.userId, category.id, hospitalId],
        );
        await connection.commit();
        return true;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}

module.exports = {
  createEquipmentService,
  DEFAULT_CATEGORIES,
  FREQUENCIES,
  CONDITIONS,
  STATUSES,
};
