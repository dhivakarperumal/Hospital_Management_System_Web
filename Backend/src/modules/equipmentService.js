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
  if (!UUID_PATTERN.test(String(body.categoryId || ""))) throw makeError("Choose a valid equipment category.");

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

  const categoryId = String(body.categoryId);
  const subcategoryId = body.subcategoryId ? String(body.subcategoryId) : null;
  if (subcategoryId && !UUID_PATTERN.test(subcategoryId)) throw makeError("Choose a valid equipment subcategory.");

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

async function ensureDefaultCategories(connection, hospitalId, actorUserId) {
  for (const name of DEFAULT_CATEGORIES) {
    await connection.execute(
      `INSERT INTO equipment_categories
       (id, hospital_id, name, status, created_by, updated_by)
       VALUES (?, ?, ?, 'active', ?, ?)
       ON DUPLICATE KEY UPDATE updated_at = updated_at`,
      [randomUUID(), hospitalId, name, actorUserId, actorUserId],
    );
  }
}

async function verifyCategory(connection, hospitalId, categoryId, subcategoryId) {
  const [categories] = await connection.execute(
    `SELECT id FROM equipment_categories
     WHERE id = ? AND hospital_id = ? AND status = 'active' AND is_deleted = FALSE LIMIT 1`,
    [categoryId, hospitalId],
  );
  if (!categories[0]) throw makeError("The selected category is unavailable for this hospital.");
  if (subcategoryId) {
    const [subcategories] = await connection.execute(
      `SELECT id FROM equipment_subcategories
       WHERE id = ? AND category_id = ? AND hospital_id = ?
         AND status = 'active' AND is_deleted = FALSE LIMIT 1`,
      [subcategoryId, categoryId, hospitalId],
    );
    if (!subcategories[0]) throw makeError("The selected subcategory does not belong to this hospital category.");
  }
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

async function insertPurchase(connection, hospitalId, equipmentId, purchase, actorUserId, current = true) {
  await connection.execute(
    `INSERT INTO equipment_purchases
     (id, hospital_id, equipment_id, purchase_date, purchase_order_number, supplier_name,
      invoice_number, purchase_price, gst_percentage, gst_amount, total_amount, payment_status,
      installation_date, is_current, created_by, updated_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      randomUUID(), hospitalId, equipmentId, purchase.purchaseDate, purchase.purchaseOrderNumber,
      purchase.supplierName, purchase.invoiceNumber, purchase.purchasePrice, purchase.gstPercentage,
      purchase.gstAmount, purchase.totalAmount, purchase.paymentStatus, purchase.installationDate,
      current, actorUserId, actorUserId,
    ],
  );
}

async function insertAllocation(connection, hospitalId, equipmentId, allocation, actorUserId, current = true) {
  const hasAllocation = Object.values(allocation).some((value) => value !== null && value !== "");
  if (!hasAllocation) return;
  await connection.execute(
    `INSERT INTO equipment_allocations
     (id, hospital_id, equipment_id, department, building_block, floor, room_number,
      assigned_employee_id, allocation_date, remarks, is_current, created_by, updated_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      randomUUID(), hospitalId, equipmentId, allocation.department, allocation.buildingBlock,
      allocation.floor, allocation.roomNumber, allocation.employeeId, allocation.allocationDate,
      allocation.remarks, current, actorUserId, actorUserId,
    ],
  );
}

async function insertWarranty(connection, hospitalId, equipmentId, warranty, actorUserId, current = true) {
  await connection.execute(
    `INSERT INTO equipment_warranties
     (id, hospital_id, equipment_id, warranty_type, warranty_period_months, warranty_start_date,
      warranty_end_date, certificate_url, is_current, created_by, updated_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      randomUUID(), hospitalId, equipmentId, warranty.warrantyType, warranty.warrantyPeriodMonths,
      warranty.warrantyStartDate, warranty.warrantyEndDate, warranty.certificateUrl, current,
      actorUserId, actorUserId,
    ],
  );
}

async function insertSchedules(connection, hospitalId, equipmentId, input, actorUserId) {
  if (input.maintenance.required) {
    await connection.execute(
      `INSERT INTO equipment_maintenance_schedule
       (id, hospital_id, equipment_id, frequency, last_maintenance_date, next_maintenance_date,
        created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        randomUUID(), hospitalId, equipmentId, input.maintenance.frequency,
        input.maintenance.lastDate, input.maintenance.nextDate, actorUserId, actorUserId,
      ],
    );
  }
  if (input.calibration.required) {
    await connection.execute(
      `INSERT INTO equipment_calibrations
       (id, hospital_id, equipment_id, frequency, last_calibration_date, next_calibration_date,
        created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        randomUUID(), hospitalId, equipmentId, input.calibration.frequency,
        input.calibration.lastDate, input.calibration.nextDate, actorUserId, actorUserId,
      ],
    );
  }
}

async function insertDocuments(connection, hospitalId, equipmentId, documents, actorUserId) {
  for (const document of documents) {
    await connection.execute(
      `INSERT INTO equipment_documents
       (id, hospital_id, equipment_id, document_type, file_name, file_url, mime_type, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        randomUUID(), hospitalId, equipmentId, document.type, document.name,
        document.url, document.mimeType, actorUserId, actorUserId,
      ],
    );
  }
}

async function writeAudit(connection, hospitalId, equipmentId, action, actorUserId, changes = null) {
  await connection.execute(
    `INSERT INTO equipment_audit_logs
     (id, hospital_id, equipment_id, action, changes, created_by, updated_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [randomUUID(), hospitalId, equipmentId, action, changes ? JSON.stringify(changes) : null, actorUserId, actorUserId],
  );
}

async function selectEquipment(connection, equipmentId, hospitalId) {
  const [rows] = await connection.execute(
    `SELECT e.*, h.shop_name AS hospital_name,
            c.name AS category_name, s.name AS subcategory_name,
            p.purchase_date, p.purchase_order_number, p.supplier_name, p.invoice_number,
            p.purchase_price, p.gst_percentage, p.gst_amount, p.total_amount, p.payment_status,
            p.installation_date,
            a.department, a.building_block, a.floor, a.room_number, a.assigned_employee_id,
            a.allocation_date, a.remarks AS allocation_remarks,
            assigned.username AS assigned_employee_name,
            w.warranty_type, w.warranty_period_months, w.warranty_start_date,
            w.warranty_end_date, w.certificate_url,
            ms.frequency AS maintenance_frequency, ms.last_maintenance_date, ms.next_maintenance_date,
            cal.frequency AS calibration_frequency, cal.last_calibration_date, cal.next_calibration_date
     FROM equipment e
     INNER JOIN hospital_branches h ON h.hospital_uuid = e.hospital_id
     LEFT JOIN equipment_categories c ON c.id = e.category_id AND c.hospital_id = e.hospital_id
     LEFT JOIN equipment_subcategories s ON s.id = e.subcategory_id AND s.hospital_id = e.hospital_id
     LEFT JOIN equipment_purchases p
       ON p.equipment_id = e.id AND p.is_current = TRUE AND p.is_deleted = FALSE
     LEFT JOIN equipment_allocations a
       ON a.equipment_id = e.id AND a.is_current = TRUE AND a.is_deleted = FALSE
     LEFT JOIN users assigned ON assigned.user_id = a.assigned_employee_id
     LEFT JOIN equipment_warranties w
       ON w.equipment_id = e.id AND w.is_current = TRUE AND w.is_deleted = FALSE
     LEFT JOIN equipment_maintenance_schedule ms
       ON ms.equipment_id = e.id AND ms.is_current = TRUE AND ms.is_deleted = FALSE
     LEFT JOIN equipment_calibrations cal
       ON cal.equipment_id = e.id AND cal.is_current = TRUE AND cal.is_deleted = FALSE
     WHERE e.id = ? AND e.hospital_id = ? AND e.is_deleted = FALSE
     LIMIT 1`,
    [equipmentId, hospitalId],
  );
  const row = rows[0];
  if (!row) return null;
  const [documents] = await connection.execute(
    `SELECT id, document_type AS type, file_name AS name, file_url AS url, mime_type AS mimeType
     FROM equipment_documents
     WHERE equipment_id = ? AND hospital_id = ? AND is_deleted = FALSE
     ORDER BY created_at`,
    [equipmentId, hospitalId],
  );
  const warrantyEnd = row.warranty_end_date ? String(row.warranty_end_date).slice(0, 10) : null;
  const warrantyStatus = !row.warranty_type || row.warranty_type === "None"
    ? "No warranty"
    : warrantyEnd && warrantyEnd < new Date().toISOString().slice(0, 10) ? "Expired" : "Active";

  return {
    id: row.id,
    hospitalId: row.hospital_id,
    hospitalName: row.hospital_name,
    equipmentCode: row.equipment_code,
    name: row.name,
    equipmentType: row.equipment_type,
    categoryId: row.category_id,
    categoryName: row.category_name,
    subcategoryId: row.subcategory_id,
    subcategoryName: row.subcategory_name,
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
      purchaseDate: row.purchase_date ? String(row.purchase_date).slice(0, 10) : "",
      purchaseOrderNumber: row.purchase_order_number || "",
      supplierName: row.supplier_name || "",
      invoiceNumber: row.invoice_number || "",
      purchasePrice: row.purchase_price == null ? "" : Number(row.purchase_price),
      gstPercentage: row.gst_percentage == null ? 0 : Number(row.gst_percentage),
      gstAmount: row.gst_amount == null ? 0 : Number(row.gst_amount),
      totalAmount: row.total_amount == null ? 0 : Number(row.total_amount),
      paymentStatus: row.payment_status || "Pending",
      installationDate: row.installation_date ? String(row.installation_date).slice(0, 10) : "",
    },
    allocation: {
      department: row.department || "",
      buildingBlock: row.building_block || "",
      floor: row.floor || "",
      roomNumber: row.room_number || "",
      employeeId: row.assigned_employee_id || "",
      employeeName: row.assigned_employee_name || "",
      allocationDate: row.allocation_date ? String(row.allocation_date).slice(0, 10) : "",
      remarks: row.allocation_remarks || "",
    },
    warranty: {
      warrantyType: row.warranty_type || "None",
      warrantyPeriodMonths: row.warranty_period_months ?? "",
      warrantyStartDate: row.warranty_start_date ? String(row.warranty_start_date).slice(0, 10) : "",
      warrantyEndDate: row.warranty_end_date ? String(row.warranty_end_date).slice(0, 10) : "",
      certificateUrl: row.certificate_url || "",
      status: warrantyStatus,
    },
    maintenance: {
      required: Boolean(row.maintenance_frequency),
      frequency: row.maintenance_frequency || "",
      lastDate: row.last_maintenance_date ? String(row.last_maintenance_date).slice(0, 10) : "",
      nextDate: row.next_maintenance_date ? String(row.next_maintenance_date).slice(0, 10) : "",
    },
    calibration: {
      required: Boolean(row.calibration_frequency),
      frequency: row.calibration_frequency || "",
      lastDate: row.last_calibration_date ? String(row.last_calibration_date).slice(0, 10) : "",
      nextDate: row.next_calibration_date ? String(row.next_calibration_date).slice(0, 10) : "",
    },
    documents,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function createEquipmentService(pool) {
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
        `SELECT DISTINCT building_block, floor, room_number
         FROM equipment_allocations
         WHERE hospital_id = ? AND is_deleted = FALSE
         ORDER BY building_block, floor, room_number`,
        [hospitalId],
      );
      return {
        buildings: [...new Set(rows.map((row) => row.building_block).filter(Boolean))],
        floors: [...new Set(rows.map((row) => row.floor).filter(Boolean))],
        rooms: [...new Set(rows.map((row) => row.room_number).filter(Boolean))],
      };
    },

    async categories(access, requestedHospitalId, includeInactive = false) {
      if (access.isSuperAdmin && !requestedHospitalId) {
        const [rows] = await pool.execute(
          `SELECT c.id, c.hospital_id AS hospitalId, h.shop_name AS hospitalName,
                  c.name, c.description, c.status
           FROM equipment_categories c
           INNER JOIN hospital_branches h ON h.hospital_uuid = c.hospital_id
           WHERE c.is_deleted = FALSE ${includeInactive ? "" : "AND c.status = 'active'"}
           ORDER BY h.shop_name, c.name`,
        );
        return { categories: rows };
      }
      const hospitalId = await getTargetHospital(pool, access, requestedHospitalId);
      await ensureDefaultCategories(pool, hospitalId, access.userId);
      const [rows] = await pool.execute(
        `SELECT id, name, description, status
         FROM equipment_categories
         WHERE hospital_id = ? AND is_deleted = FALSE ${includeInactive ? "" : "AND status = 'active'"}
         ORDER BY name`,
        [hospitalId],
      );
      return { categories: rows };
    },

    async subcategories(access, categoryId, requestedHospitalId, includeInactive = false) {
      const hospitalId = await getTargetHospital(pool, access, requestedHospitalId);
      if (!UUID_PATTERN.test(String(categoryId || ""))) throw makeError("Choose a valid category.");
      const [rows] = await pool.execute(
        `SELECT id, category_id AS categoryId, name, status
         FROM equipment_subcategories
         WHERE category_id = ? AND hospital_id = ? AND is_deleted = FALSE
           ${includeInactive ? "" : "AND status = 'active'"}
         ORDER BY name`,
        [categoryId, hospitalId],
      );
      return { subcategories: rows };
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
        where += " AND e.category_id = ?";
        values.push(filters.categoryId);
      }
      if (filters.department) {
        where += " AND a.department = ?";
        values.push(filters.department);
      }
      if (filters.status) {
        where += " AND e.equipment_status = ?";
        values.push(filters.status);
      }
      const purchaseFrom = dateValue(filters.purchaseFrom, "Purchase date");
      const purchaseTo = dateValue(filters.purchaseTo, "Purchase date");
      if (purchaseFrom) {
        where += " AND p.purchase_date >= ?";
        values.push(purchaseFrom);
      }
      if (purchaseTo) {
        where += " AND p.purchase_date <= ?";
        values.push(purchaseTo);
      }

      const sortColumns = {
        equipmentCode: "e.equipment_code",
        name: "e.name",
        category: "c.name",
        manufacturer: "e.manufacturer",
        purchaseDate: "p.purchase_date",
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
        LEFT JOIN equipment_categories c ON c.id = e.category_id AND c.hospital_id = e.hospital_id
        LEFT JOIN equipment_purchases p ON p.equipment_id = e.id AND p.is_current = TRUE AND p.is_deleted = FALSE
        LEFT JOIN equipment_allocations a ON a.equipment_id = e.id AND a.is_current = TRUE AND a.is_deleted = FALSE
        LEFT JOIN equipment_warranties w ON w.equipment_id = e.id AND w.is_current = TRUE AND w.is_deleted = FALSE`;
      const [rows] = await pool.execute(
        `SELECT e.id, e.hospital_id, h.shop_name AS hospital_name,
                e.equipment_code, e.name, e.image_url, e.manufacturer,
                e.serial_number, e.equipment_status, c.name AS category_name, a.department,
                a.building_block, a.floor, a.room_number, p.purchase_date, w.warranty_end_date,
                w.warranty_type, e.created_at
         ${joins}
         WHERE ${where}
         ORDER BY ${sortColumn} ${sortDirection}, e.created_at DESC
         LIMIT ${pageSize} OFFSET ${offset}`,
        values,
      );
      const [[count]] = await pool.execute(`SELECT COUNT(DISTINCT e.id) AS total ${joins} WHERE ${where}`, values);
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
          department: row.department || "—",
          location: [row.building_block, row.floor, row.room_number].filter(Boolean).join(" / ") || "—",
          purchaseDate: row.purchase_date ? String(row.purchase_date).slice(0, 10) : null,
          warrantyStatus: !row.warranty_type || row.warranty_type === "None"
            ? "No warranty"
            : row.warranty_end_date && String(row.warranty_end_date).slice(0, 10) < new Date().toISOString().slice(0, 10)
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
      const [rows] = await pool.execute("SELECT hospital_id FROM equipment WHERE id = ? AND is_deleted = FALSE LIMIT 1", [equipmentId]);
      return rows[0] ? selectEquipment(pool, equipmentId, rows[0].hospital_id) : null;
    },

    async create(access, body = {}) {
      const input = normalizeEquipmentInput(body);
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      await verifyCategory(pool, hospitalId, input.categoryId, input.subcategoryId);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [branches] = await connection.execute(
          "SELECT hospital_uuid FROM hospital_branches WHERE hospital_uuid = ? FOR UPDATE",
          [hospitalId],
        );
        if (!branches[0]) throw makeError("Hospital was not found.", 404);
        await verifyDepartment(connection, hospitalId, input.allocation.department);
        await verifyEmployee(connection, hospitalId, input.allocation.employeeId);
        const [lastCodeRows] = await connection.execute(
          `SELECT equipment_code FROM equipment
           WHERE hospital_id = ? AND equipment_code REGEXP '^EQP[0-9]+$'
           ORDER BY CAST(SUBSTRING(equipment_code, 4) AS UNSIGNED) DESC LIMIT 1`,
          [hospitalId],
        );
        const nextCode = Number(lastCodeRows[0]?.equipment_code?.slice(3) || 0) + 1;
        const equipmentCode = `EQP${String(nextCode).padStart(5, "0")}`;
        const equipmentId = randomUUID();
        await connection.execute(
          `INSERT INTO equipment
           (id, hospital_id, equipment_code, name, equipment_type, category_id, subcategory_id,
            manufacturer, model_number, serial_number, quantity, description, image_url,
            power_supply, power_consumption, equipment_capacity, operating_system,
            manufacturer_contact, service_provider, technical_specifications, equipment_condition,
            equipment_status, is_critical, remarks, created_by, updated_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            equipmentId, hospitalId, equipmentCode, input.name, input.equipmentType,
            input.categoryId, input.subcategoryId, input.manufacturer, input.modelNumber,
            input.serialNumber, input.quantity, input.description, input.imageUrl, input.powerSupply,
            input.powerConsumption, input.equipmentCapacity, input.operatingSystem,
            input.manufacturerContact, input.serviceProvider, input.technicalSpecifications,
            input.equipmentCondition, input.equipmentStatus, input.isCritical, input.remarks,
            access.userId, access.userId,
          ],
        );
        await insertPurchase(connection, hospitalId, equipmentId, input.purchase, access.userId);
        await insertAllocation(connection, hospitalId, equipmentId, input.allocation, access.userId);
        await insertWarranty(connection, hospitalId, equipmentId, input.warranty, access.userId);
        await insertSchedules(connection, hospitalId, equipmentId, input, access.userId);
        await insertDocuments(connection, hospitalId, equipmentId, input.documents, access.userId);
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
      await verifyCategory(pool, hospitalId, input.categoryId, input.subcategoryId);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
          `SELECT id FROM equipment
           WHERE id = ? AND hospital_id = ? AND is_deleted = FALSE
           LIMIT 1 FOR UPDATE`,
          [equipmentId, hospitalId],
        );
        if (!rows[0]) {
          await connection.rollback();
          return null;
        }
        await verifyDepartment(connection, hospitalId, input.allocation.department);
        await verifyEmployee(connection, hospitalId, input.allocation.employeeId);
        await connection.execute(
          `UPDATE equipment SET
           name = ?, equipment_type = ?, category_id = ?, subcategory_id = ?, manufacturer = ?,
           model_number = ?, serial_number = ?, quantity = ?, description = ?, image_url = ?,
           power_supply = ?, power_consumption = ?, equipment_capacity = ?, operating_system = ?,
           manufacturer_contact = ?, service_provider = ?, technical_specifications = ?,
           equipment_condition = ?, equipment_status = ?, is_critical = ?, remarks = ?, updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [
            input.name, input.equipmentType, input.categoryId, input.subcategoryId, input.manufacturer,
            input.modelNumber, input.serialNumber, input.quantity, input.description, input.imageUrl,
            input.powerSupply, input.powerConsumption, input.equipmentCapacity, input.operatingSystem,
            input.manufacturerContact, input.serviceProvider, input.technicalSpecifications,
            input.equipmentCondition, input.equipmentStatus, input.isCritical, input.remarks,
            access.userId, equipmentId, hospitalId,
          ],
        );
        await connection.execute(
          "UPDATE equipment_purchases SET is_current = FALSE, updated_by = ? WHERE equipment_id = ? AND is_current = TRUE AND is_deleted = FALSE",
          [access.userId, equipmentId],
        );
        await insertPurchase(connection, hospitalId, equipmentId, input.purchase, access.userId);
        await connection.execute(
          "UPDATE equipment_allocations SET is_current = FALSE, updated_by = ? WHERE equipment_id = ? AND is_current = TRUE AND is_deleted = FALSE",
          [access.userId, equipmentId],
        );
        await insertAllocation(connection, hospitalId, equipmentId, input.allocation, access.userId);
        await connection.execute(
          "UPDATE equipment_warranties SET is_current = FALSE, updated_by = ? WHERE equipment_id = ? AND is_current = TRUE AND is_deleted = FALSE",
          [access.userId, equipmentId],
        );
        await insertWarranty(connection, hospitalId, equipmentId, input.warranty, access.userId);
        await connection.execute(
          "UPDATE equipment_maintenance_schedule SET is_current = FALSE, updated_by = ? WHERE equipment_id = ? AND is_current = TRUE AND is_deleted = FALSE",
          [access.userId, equipmentId],
        );
        await connection.execute(
          "UPDATE equipment_calibrations SET is_current = FALSE, updated_by = ? WHERE equipment_id = ? AND is_current = TRUE AND is_deleted = FALSE",
          [access.userId, equipmentId],
        );
        await insertSchedules(connection, hospitalId, equipmentId, input, access.userId);
        const [existingDocuments] = await connection.execute(
          `SELECT id, file_url FROM equipment_documents
           WHERE equipment_id = ? AND hospital_id = ? AND is_deleted = FALSE`,
          [equipmentId, hospitalId],
        );
        const requestedDocumentUrls = new Set(input.documents.map((document) => document.url));
        for (const document of existingDocuments) {
          if (!requestedDocumentUrls.has(document.file_url)) {
            await connection.execute(
              "UPDATE equipment_documents SET is_deleted = TRUE, updated_by = ? WHERE id = ?",
              [access.userId, document.id],
            );
          }
        }
        const knownDocumentUrls = new Set(existingDocuments.map((document) => document.file_url));
        const newDocuments = input.documents.filter((document) => !knownDocumentUrls.has(document.url));
        if (newDocuments.length) await insertDocuments(connection, hospitalId, equipmentId, newDocuments, access.userId);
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
           WHERE id = ? AND is_deleted = FALSE ${hospitalId ? "AND hospital_id = ?" : ""}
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
      const hospitalId = equipment.hospitalId;
      const [auditLogs] = await pool.execute(
        `SELECT id, action, changes, created_by AS updatedBy, created_at AS updatedAt
         FROM equipment_audit_logs
         WHERE equipment_id = ? AND hospital_id = ? AND is_deleted = FALSE
         ORDER BY created_at DESC`,
        [equipmentId, hospitalId],
      );
      const [allocations] = await pool.execute(
        `SELECT id, department, building_block AS buildingBlock, floor, room_number AS roomNumber,
                assigned_employee_id AS employeeId, allocation_date AS allocationDate,
                remarks, created_by AS updatedBy, created_at AS updatedAt
         FROM equipment_allocations
         WHERE equipment_id = ? AND hospital_id = ? AND is_deleted = FALSE
         ORDER BY created_at DESC`,
        [equipmentId, hospitalId],
      );
      const [maintenance] = await pool.execute(
        `SELECT id, maintenance_type AS type, maintenance_date AS serviceDate, description,
                service_provider AS serviceProvider, cost, created_by AS updatedBy, created_at AS updatedAt
         FROM equipment_maintenance
         WHERE equipment_id = ? AND hospital_id = ? AND is_deleted = FALSE
         ORDER BY maintenance_date DESC`,
        [equipmentId, hospitalId],
      );
      const [services] = await pool.execute(
        `SELECT id, service_type AS type, service_date AS serviceDate, description,
                service_provider AS serviceProvider, cost, created_by AS updatedBy, created_at AS updatedAt
         FROM equipment_service_history
         WHERE equipment_id = ? AND hospital_id = ? AND is_deleted = FALSE
         ORDER BY service_date DESC`,
        [equipmentId, hospitalId],
      );
      return {
        auditLogs: auditLogs.map((entry) => ({
          ...entry,
          changes: parseJson(entry.changes, entry.changes),
        })),
        allocations,
        maintenance,
        services,
      };
    },

    async createCategory(access, body = {}) {
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const name = String(body.name || "").trim();
      if (!name) throw makeError("Category name is required.");
      if (name.length > 120) throw makeError("Category name must be 120 characters or fewer.");
      const id = randomUUID();
      await pool.execute(
        `INSERT INTO equipment_categories
         (id, hospital_id, name, description, status, created_by, updated_by)
         VALUES (?, ?, ?, ?, 'active', ?, ?)`,
        [id, hospitalId, name, optionalText(body.description, 5000, "Description"), access.userId, access.userId],
      );
      return { id, name, description: body.description || null, status: "active" };
    },

    async updateCategory(access, categoryId, body = {}) {
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const name = String(body.name || "").trim();
      if (!UUID_PATTERN.test(String(categoryId || "")) || !name) throw makeError("A valid category name is required.");
      if (name.length > 120) throw makeError("Category name must be 120 characters or fewer.");
      const [result] = await pool.execute(
        `UPDATE equipment_categories
         SET name = ?, description = ?, updated_by = ?
         WHERE id = ? AND hospital_id = ? AND is_deleted = FALSE`,
        [name, optionalText(body.description, 5000, "Description"), access.userId, categoryId, hospitalId],
      );
      return result.affectedRows > 0;
    },

    async setCategoryStatus(access, categoryId, body = {}) {
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const status = body.status === "active" ? "active" : "inactive";
      const [result] = await pool.execute(
        `UPDATE equipment_categories SET status = ?, updated_by = ?
         WHERE id = ? AND hospital_id = ? AND is_deleted = FALSE`,
        [status, access.userId, categoryId, hospitalId],
      );
      return result.affectedRows > 0;
    },

    async deleteCategory(access, categoryId, body = {}) {
      if (!UUID_PATTERN.test(String(categoryId || ""))) return false;
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [categories] = await connection.execute(
          `SELECT id FROM equipment_categories
           WHERE id = ? AND hospital_id = ? AND is_deleted = FALSE
           LIMIT 1 FOR UPDATE`,
          [categoryId, hospitalId],
        );
        if (!categories[0]) {
          await connection.rollback();
          return false;
        }
        await connection.execute(
          `UPDATE equipment_subcategories
           SET is_deleted = TRUE, status = 'inactive', updated_by = ?
           WHERE category_id = ? AND hospital_id = ? AND is_deleted = FALSE`,
          [access.userId, categoryId, hospitalId],
        );
        await connection.execute(
          `UPDATE equipment_categories
           SET is_deleted = TRUE, status = 'inactive', updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [access.userId, categoryId, hospitalId],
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
      const categoryId = String(body.categoryId || "");
      const name = String(body.name || "").trim();
      if (!UUID_PATTERN.test(categoryId) || !name) throw makeError("Choose a category and enter a subcategory name.");
      if (name.length > 120) throw makeError("Subcategory name must be 120 characters or fewer.");
      const [categories] = await pool.execute(
        `SELECT id FROM equipment_categories WHERE id = ? AND hospital_id = ?
         AND status = 'active' AND is_deleted = FALSE LIMIT 1`,
        [categoryId, hospitalId],
      );
      if (!categories[0]) throw makeError("The selected category is unavailable.");
      const id = randomUUID();
      await pool.execute(
        `INSERT INTO equipment_subcategories
         (id, hospital_id, category_id, name, status, created_by, updated_by)
         VALUES (?, ?, ?, ?, 'active', ?, ?)`,
        [id, hospitalId, categoryId, name, access.userId, access.userId],
      );
      return { id, categoryId, name, status: "active" };
    },

    async updateSubcategory(access, subcategoryId, body = {}) {
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const name = String(body.name || "").trim();
      if (!UUID_PATTERN.test(String(subcategoryId || "")) || !name) {
        throw makeError("A valid subcategory name is required.");
      }
      if (name.length > 120) throw makeError("Subcategory name must be 120 characters or fewer.");
      const [result] = await pool.execute(
        `UPDATE equipment_subcategories SET name = ?, updated_by = ?
         WHERE id = ? AND hospital_id = ? AND is_deleted = FALSE`,
        [name, access.userId, subcategoryId, hospitalId],
      );
      return result.affectedRows > 0;
    },

    async setSubcategoryStatus(access, subcategoryId, body = {}) {
      const hospitalId = await getTargetHospital(pool, access, body.hospitalId);
      const status = body.status === "active" ? "active" : "inactive";
      const [result] = await pool.execute(
        `UPDATE equipment_subcategories SET status = ?, updated_by = ?
         WHERE id = ? AND hospital_id = ? AND is_deleted = FALSE`,
        [status, access.userId, subcategoryId, hospitalId],
      );
      return result.affectedRows > 0;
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
