const { randomUUID } = require("node:crypto");

const ADMIN_CODE_DEFINITIONS = [
  { key: "employee_doctor", label: "Doctor Employee Code", prefix: "DOC" },
  { key: "employee_nurse", label: "Nurse Employee Code", prefix: "NUR" },
  { key: "employee_receptionist", label: "Receptionist Employee Code", prefix: "REC" },
  { key: "employee_pharmacy", label: "Pharmacy Employee Code", prefix: "PHR" },
  { key: "employee_lab_technician", label: "Lab Technician Employee Code", prefix: "LAB" },
  { key: "attendance", label: "Attendance", prefix: "ATT" },
  { key: "leave_type", label: "Leave Type", prefix: "LVT" },
  { key: "leave", label: "Actual Leave", prefix: "LVE" },
  { key: "patient", label: "Patient", prefix: "PAT" },
  { key: "appointment", label: "Appointment", prefix: "APT" },
  { key: "fund", label: "Fund", prefix: "FND" },
  { key: "expense", label: "Expense", prefix: "EXP" },
  { key: "salary", label: "Employee Salary", prefix: "SAL" },
  { key: "equipment_category", label: "Equipment Category", prefix: "EQC" },
  { key: "equipment", label: "Equipment", prefix: "EQP" },
  { key: "equipment_request", label: "Equipment Request", prefix: "EQR" },
  { key: "room", label: "Room", prefix: "ROM" },
  { key: "bed", label: "Bed", prefix: "BED" },
  { key: "billing", label: "Billing", prefix: "INV" },
  { key: "medicine_category", label: "Medicine Category", prefix: "MCT" },
  { key: "medicine_type", label: "Medicine Type", prefix: "MTY" },
  { key: "medicine", label: "Medicine", prefix: "MED" },
  { key: "prescription", label: "Prescription", prefix: "RX" },
  { key: "lab_test_catalog", label: "Lab Test Catalog", prefix: "LTC" },
  { key: "lab_test", label: "Lab Test", prefix: "LBT" },
  { key: "lab_sample_blood", label: "Blood Test Code", prefix: "BLD" },
  { key: "lab_sample_urine", label: "Urine Test Code", prefix: "URN" },
  { key: "lab_sample_scan", label: "Scan Code", prefix: "SCN" },
  { key: "lab_sample_xray", label: "X-Ray Code", prefix: "XRY" },
  { key: "lab_sample_ecg", label: "ECG Code", prefix: "ECG" },
  { key: "lab_catalog_blood", label: "Blood Catalog Test Code", prefix: "TBLD" },
  { key: "lab_catalog_urine", label: "Urine Catalog Test Code", prefix: "TURN" },
  { key: "lab_catalog_scan", label: "Scan Catalog Test Code", prefix: "TSCN" },
  { key: "lab_catalog_xray", label: "X-Ray Catalog Test Code", prefix: "TXRY" },
  { key: "lab_catalog_ecg", label: "ECG Catalog Test Code", prefix: "TECG" },
  { key: "lab_report", label: "Lab Report", prefix: "LBR" },
];

const VALID_SEPARATORS = new Set(["-", "_", "/"]);

function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function cleanPrefix(value, maxLength = 12) {
  return String(value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, maxLength);
}

function defaultCodes() {
  return Object.fromEntries(ADMIN_CODE_DEFINITIONS.map(({ key, prefix }) => [
    key,
    { prefix, digits: 4, nextNumber: 1 },
  ]));
}

function mergeCodes(stored, incoming, strict = false) {
  let existing = stored || {};
  if (typeof existing === "string") {
    try {
      existing = JSON.parse(existing);
    } catch {
      existing = {};
    }
  }

  const merged = {};
  for (const definition of ADMIN_CODE_DEFINITIONS) {
    const current = existing?.[definition.key] || {};
    const nextNumber = Number(current.nextNumber);
    const base = {
      prefix: cleanPrefix(current.prefix) || definition.prefix,
      digits: Number.isInteger(Number(current.digits)) && Number(current.digits) >= 1 && Number(current.digits) <= 8
        ? Number(current.digits)
        : 4,
      nextNumber: Number.isInteger(nextNumber) && nextNumber >= 1 ? nextNumber : 1,
    };
    const submitted = incoming?.[definition.key];
    if (!submitted) {
      merged[definition.key] = base;
      continue;
    }
    const prefix = cleanPrefix(submitted.prefix);
    const digits = Number(submitted.digits);
    if (strict && !prefix) {
      throw createHttpError(400, `${definition.label} prefix is required (letters and numbers only).`);
    }
    if (strict && (!Number.isInteger(digits) || digits < 1 || digits > 8)) {
      throw createHttpError(400, `${definition.label} number length must be between 1 and 8.`);
    }
    merged[definition.key] = {
      prefix: prefix || base.prefix,
      digits: Number.isInteger(digits) && digits >= 1 && digits <= 8 ? digits : base.digits,
      nextNumber: base.nextNumber,
    };
  }
  return merged;
}

function buildDefaultShopPrefix(hospitalName) {
  const prefix = cleanPrefix(hospitalName, 10).slice(0, 2);
  return prefix.length >= 2 ? prefix : "HM";
}

function labCategoryCodeKey(testType) {
  const category = String(testType || "").trim().toLowerCase().replace(/[^a-z]/g, "");
  if (category.includes("urine")) return "urine";
  if (category.includes("scan") || category.includes("usg") || category.includes("mri") || category === "ct" || category.startsWith("ctscan")) return "scan";
  if (category.includes("xray")) return "xray";
  if (category.includes("ecg")) return "ecg";
  return "blood";
}

function createAdminCodeSettingsService(pool) {
  async function resolveContext(executor, auth) {
    const numericId = auth?.id ?? null;
    const userId = String(auth?.user_id || "").trim();
    let user;
    if (numericId) {
      const [rows] = await executor.execute(
        "SELECT id, user_id, username, role, hospital_id FROM users WHERE id = ? LIMIT 1",
        [numericId],
      );
      user = rows[0];
    }
    if (!user && userId) {
      const [rows] = await executor.execute(
        "SELECT id, user_id, username, role, hospital_id FROM users WHERE BINARY user_id = BINARY ? LIMIT 1",
        [userId],
      );
      user = rows[0];
    }
    if (!user) throw createHttpError(401, "Signed-in account not found.");
    if (String(user.role).toLowerCase() !== "admin") {
      throw createHttpError(403, "Only the hospital admin can manage admin code settings.");
    }
    if (!user.hospital_id) {
      throw createHttpError(403, "Your admin account is not associated with a hospital.");
    }

    const [branches] = await executor.execute(
      "SELECT hospital_uuid, shop_name FROM hospital_branches WHERE id = ? LIMIT 1",
      [user.hospital_id],
    );
    if (!branches[0]?.hospital_uuid) {
      throw createHttpError(403, "The hospital associated with this admin account could not be found.");
    }
    return {
      adminUuid: user.user_id,
      adminName: user.username,
      hospitalId: Number(user.hospital_id),
      hospitalUuid: branches[0].hospital_uuid,
      hospitalName: branches[0].shop_name,
    };
  }

  async function ensureRow(executor, context, forUpdate = false) {
    const lock = forUpdate ? " FOR UPDATE" : "";
    let [rows] = await executor.execute(
      `SELECT * FROM admin_code_settings WHERE hospital_uuid = ? LIMIT 1${lock}`,
      [context.hospitalUuid],
    );
    if (rows[0]) return rows[0];

    await executor.execute(
      `INSERT INTO admin_code_settings (
         setting_uuid, hospital_uuid, hospital_name, admin_uuid, admin_name,
         shop_prefix, separator_value, codes, created_by, updated_by
       ) VALUES (?, ?, ?, ?, ?, ?, '-', ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         hospital_name = VALUES(hospital_name),
         admin_uuid = VALUES(admin_uuid),
         admin_name = VALUES(admin_name)`,
      [
        randomUUID(),
        context.hospitalUuid,
        context.hospitalName,
        context.adminUuid,
        context.adminName,
        buildDefaultShopPrefix(context.hospitalName),
        JSON.stringify(defaultCodes()),
        context.adminUuid,
        context.adminUuid,
      ],
    );
    [rows] = await executor.execute(
      `SELECT * FROM admin_code_settings WHERE hospital_uuid = ? LIMIT 1${lock}`,
      [context.hospitalUuid],
    );
    return rows[0];
  }

  function serialize(row) {
    return {
      hospitalUuid: row.hospital_uuid,
      hospitalName: row.hospital_name,
      adminUuid: row.admin_uuid,
      adminName: row.admin_name,
      shopPrefix: row.shop_prefix,
      separator: VALID_SEPARATORS.has(row.separator_value) ? row.separator_value : "-",
      codes: mergeCodes(row.codes),
      updatedAt: row.updated_at,
    };
  }

  return {
    async getSettings(auth) {
      const context = await resolveContext(pool, auth);
      return serialize(await ensureRow(pool, context));
    },

    async saveSettings(auth, body = {}) {
      const context = await resolveContext(pool, auth);
      const shopPrefix = cleanPrefix(body.shopPrefix, 10);
      if (!shopPrefix) throw createHttpError(400, "Hospital prefix is required.");
      if (!VALID_SEPARATORS.has(body.separator)) {
        throw createHttpError(400, "Separator must be hyphen (-), underscore (_), or slash (/).");
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const row = await ensureRow(connection, context, true);
        const codes = mergeCodes(row.codes, body.codes || {}, true);
        await connection.execute(
          `UPDATE admin_code_settings
           SET hospital_name = ?, admin_uuid = ?, admin_name = ?,
               shop_prefix = ?, separator_value = ?, codes = ?, updated_by = ?
           WHERE id = ?`,
          [
            context.hospitalName,
            context.adminUuid,
            context.adminName,
            shopPrefix,
            body.separator,
            JSON.stringify(codes),
            context.adminUuid,
            row.id,
          ],
        );
        const [updated] = await connection.execute(
          "SELECT * FROM admin_code_settings WHERE id = ? LIMIT 1",
          [row.id],
        );
        await connection.commit();
        return serialize(updated[0]);
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async generateNextCode(connection, hospitalUuid, codeType, target) {
      const definition = ADMIN_CODE_DEFINITIONS.find(({ key }) => key === codeType);
      if (!definition) throw createHttpError(400, "Unknown code type.");
      if (!/^[a-z_]+$/.test(target?.table || "") || !/^[a-z_]+$/.test(target?.column || "")) {
        throw createHttpError(400, "Invalid code generation target.");
      }
      let [rows] = await connection.execute(
        "SELECT * FROM admin_code_settings WHERE hospital_uuid = ? LIMIT 1 FOR UPDATE",
        [hospitalUuid],
      );
      if (!rows[0]) {
        const [branches] = await connection.execute(
          `SELECT b.shop_name, u.user_id, u.username
           FROM hospital_branches b
           LEFT JOIN users u ON u.id = b.owner_user_id
           WHERE b.hospital_uuid = ? LIMIT 1`,
          [hospitalUuid],
        );
        if (!branches[0]) throw createHttpError(404, "The hospital for this code could not be found.");
        const actorUuid = branches[0].user_id || "system";
        await connection.execute(
          `INSERT INTO admin_code_settings (
             setting_uuid, hospital_uuid, hospital_name, admin_uuid, admin_name,
             shop_prefix, separator_value, codes, created_by, updated_by
           ) VALUES (?, ?, ?, ?, ?, ?, '-', ?, ?, ?)
           ON DUPLICATE KEY UPDATE hospital_uuid = VALUES(hospital_uuid)`,
          [
            randomUUID(),
            hospitalUuid,
            branches[0].shop_name,
            actorUuid,
            branches[0].username || null,
            buildDefaultShopPrefix(branches[0].shop_name),
            JSON.stringify(defaultCodes()),
            actorUuid,
            actorUuid,
          ],
        );
        [rows] = await connection.execute(
          "SELECT * FROM admin_code_settings WHERE hospital_uuid = ? LIMIT 1 FOR UPDATE",
          [hospitalUuid],
        );
      }

      const codes = mergeCodes(rows[0].codes);
      const config = codes[codeType];
      let sequence = config.nextNumber;
      let candidate = "";
      let available = false;
      for (let attempt = 0; attempt < 5000; attempt += 1) {
        candidate = [cleanPrefix(rows[0].shop_prefix) || "HM", config.prefix, String(sequence).padStart(config.digits, "0")]
          .join(VALID_SEPARATORS.has(rows[0].separator_value) ? rows[0].separator_value : "-")
          .slice(0, 64);
        const [duplicates] = await connection.execute(
          `SELECT 1 FROM \`${target.table}\` WHERE \`${target.column}\` = ? LIMIT 1`,
          [candidate],
        );
        if (!duplicates[0]) {
          available = true;
          break;
        }
        sequence += 1;
      }
      if (!available) throw createHttpError(409, `Could not generate a unique ${definition.label.toLowerCase()} code.`);
      codes[codeType] = { ...config, nextNumber: sequence + 1 };
      await connection.execute(
        "UPDATE admin_code_settings SET codes = ? WHERE hospital_uuid = ?",
        [JSON.stringify(codes), hospitalUuid],
      );
      return candidate;
    },
  };
}

module.exports = { ADMIN_CODE_DEFINITIONS, createAdminCodeSettingsService, labCategoryCodeKey };
