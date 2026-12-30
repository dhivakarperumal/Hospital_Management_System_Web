const { randomUUID } = require("node:crypto");

const LAB_CODE_DEFINITIONS = [
  { key: "blood", label: "Blood Test", defaultPrefix: "BLD", defaultDigits: 4 },
  { key: "urine", label: "Urine Test", defaultPrefix: "URN", defaultDigits: 4 },
  { key: "scan", label: "Scan", defaultPrefix: "SCN", defaultDigits: 4 },
  { key: "xray", label: "X-Ray", defaultPrefix: "XRY", defaultDigits: 4 },
  { key: "ecg", label: "ECG", defaultPrefix: "ECG", defaultDigits: 4 },
];

const CATALOG_TEST_CODE_DEFINITIONS = [
  { key: "blood", label: "Blood Test", defaultPrefix: "TBLD", defaultDigits: 4 },
  { key: "urine", label: "Urine Test", defaultPrefix: "TURN", defaultDigits: 4 },
  { key: "scan", label: "Scan", defaultPrefix: "TSCN", defaultDigits: 4 },
  { key: "xray", label: "X-Ray", defaultPrefix: "TXRY", defaultDigits: 4 },
  { key: "ecg", label: "ECG", defaultPrefix: "TECG", defaultDigits: 4 },
];

const VALID_SEPARATORS = new Set(["-", "_", "/"]);

function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function parseJson(value, fallback = {}) {
  if (!value) return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function cleanPrefix(value, maxLength, fallback = "") {
  const cleaned = String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, maxLength);
  return cleaned || fallback;
}

function buildDefaultShopPrefix(hospitalName) {
  const cleaned = String(hospitalName || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 2);
  return cleaned.length >= 2 ? cleaned : "LB";
}

function buildDefaultCodes() {
  return Object.fromEntries(
    LAB_CODE_DEFINITIONS.map((def) => [
      def.key,
      { prefix: def.defaultPrefix, digits: def.defaultDigits, nextNumber: 1 },
    ]),
  );
}

function buildDefaultCatalogTestCodes() {
  return Object.fromEntries(
    CATALOG_TEST_CODE_DEFINITIONS.map((def) => [
      def.key,
      { prefix: def.defaultPrefix, digits: def.defaultDigits, nextNumber: 1 },
    ]),
  );
}

function mergeCodes(existingRaw, incomingRaw = null, { strict = false } = {}) {
  const existing = parseJson(existingRaw, {});
  const defaults = buildDefaultCodes();
  const result = {};

  for (const def of LAB_CODE_DEFINITIONS) {
    const base = {
      ...defaults[def.key],
      ...(existing?.[def.key] && typeof existing[def.key] === "object" ? existing[def.key] : {}),
    };
    const nextNumberRaw = Number(base.nextNumber);
    const nextNumber = Number.isInteger(nextNumberRaw) && nextNumberRaw >= 1 ? nextNumberRaw : 1;

    if (incomingRaw && Object.prototype.hasOwnProperty.call(incomingRaw, def.key)) {
      const incoming = incomingRaw[def.key] || {};
      const prefix = cleanPrefix(incoming.prefix, 12, strict ? "" : base.prefix);
      if (!prefix) {
        throw createHttpError(400, `${def.label} code prefix is required (letters and numbers only).`);
      }
      const digitsRaw = Number(incoming.digits);
      if (!Number.isInteger(digitsRaw) || digitsRaw < 1 || digitsRaw > 8) {
        throw createHttpError(400, `${def.label} number length must be between 1 and 8.`);
      }
      result[def.key] = { prefix, digits: digitsRaw, nextNumber };
    } else {
      const digitsRaw = Number(base.digits);
      result[def.key] = {
        prefix: cleanPrefix(base.prefix, 12, def.defaultPrefix),
        digits: Number.isInteger(digitsRaw) && digitsRaw >= 1 && digitsRaw <= 8 ? digitsRaw : def.defaultDigits,
        nextNumber,
      };
    }
  }

  return result;
}

function mergeCatalogTestCodes(existingRaw, incomingRaw = null, { strict = false } = {}) {
  const existing = parseJson(existingRaw, {});
  const stored = existing?.catalogTestCodes && typeof existing.catalogTestCodes === "object"
    ? existing.catalogTestCodes
    : {};
  const defaults = buildDefaultCatalogTestCodes();
  const result = {};

  for (const def of CATALOG_TEST_CODE_DEFINITIONS) {
    const base = {
      ...defaults[def.key],
      ...(stored[def.key] && typeof stored[def.key] === "object" ? stored[def.key] : {}),
    };
    const nextNumberRaw = Number(base.nextNumber);
    const nextNumber = Number.isInteger(nextNumberRaw) && nextNumberRaw >= 1 ? nextNumberRaw : 1;

    if (incomingRaw && Object.prototype.hasOwnProperty.call(incomingRaw, def.key)) {
      const incoming = incomingRaw[def.key] || {};
      const prefix = cleanPrefix(incoming.prefix, 12, strict ? "" : base.prefix);
      if (!prefix) {
        throw createHttpError(400, `${def.label} catalog test code prefix is required (letters and numbers only).`);
      }
      const digitsRaw = Number(incoming.digits);
      if (!Number.isInteger(digitsRaw) || digitsRaw < 1 || digitsRaw > 8) {
        throw createHttpError(400, `${def.label} catalog test code length must be between 1 and 8.`);
      }
      result[def.key] = { prefix, digits: digitsRaw, nextNumber };
    } else {
      const digitsRaw = Number(base.digits);
      result[def.key] = {
        prefix: cleanPrefix(base.prefix, 12, def.defaultPrefix),
        digits: Number.isInteger(digitsRaw) && digitsRaw >= 1 && digitsRaw <= 8 ? digitsRaw : def.defaultDigits,
        nextNumber,
      };
    }
  }

  return result;
}

function sampleTypeToCodeKey(sampleType) {
  const lower = String(sampleType || "").trim().toLowerCase();
  if (lower.includes("blood")) return "blood";
  if (lower.includes("urine")) return "urine";
  if (lower.includes("scan") || lower.includes("usg") || lower.includes("mri") || lower.includes("ct")) return "scan";
  if (lower.includes("x-ray") || lower.includes("xray") || lower.includes("x ray")) return "xray";
  if (lower.includes("ecg")) return "ecg";
  return "blood";
}

function serializeRow(row) {
  const storedCodes = parseJson(row.codes, {});
  return {
    id: row.id,
    settingUuid: row.setting_uuid,
    hospitalUuid: row.hospital_uuid || null,
    hospitalName: row.hospital_name || null,
    adminUuid: row.admin_uuid || null,
    adminName: row.admin_name || null,
    labTechnicianId: row.lab_technician_id,
    labTechnicianUserId: row.lab_technician_user_id ? Number(row.lab_technician_user_id) : null,
    labTechnicianName: row.lab_technician_name || null,
    shopPrefix: row.shop_prefix || "LB",
    separator: VALID_SEPARATORS.has(row.separator_value) ? row.separator_value : "-",
    codes: mergeCodes(storedCodes),
    catalogTestCodes: mergeCatalogTestCodes(storedCodes),
    createdBy: row.created_by || null,
    updatedBy: row.updated_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function createLabCodeSettingsService(pool) {
  async function resolveContext(executor, auth) {
    const numericId = auth?.id ?? null;
    const uuidHint = String(auth?.user_id || "").trim();

    let user = null;
    if (numericId) {
      const [rows] = await executor.execute(
        "SELECT id, user_id, username, email, role, hospital_id FROM users WHERE id = ? LIMIT 1",
        [numericId],
      );
      user = rows[0] || null;
    }
    if (!user && uuidHint) {
      const [rows] = await executor.execute(
        "SELECT id, user_id, username, email, role, hospital_id FROM users WHERE BINARY user_id = BINARY ? LIMIT 1",
        [uuidHint],
      );
      user = rows[0] || null;
    }
    if (!user) throw createHttpError(401, "Signed-in account not found.");

    const labTechnicianId = String(user.user_id || uuidHint).trim();
    const labTechnicianUserId = Number(user.id);
    let labTechnicianName = user.username || null;
    let hospitalId = user.hospital_id ? Number(user.hospital_id) : null;
    let hospitalUuid = null;
    let hospitalName = null;
    let adminUuid = null;
    let adminName = null;

    if (["admin", "superadmin"].includes(String(user.role || "").toLowerCase())) {
      adminUuid = labTechnicianId;
      adminName = user.username || null;
    } else {
      let [employees] = await executor.execute(
        "SELECT first_name, last_name, created_by FROM hospital_employees WHERE user_id = ? LIMIT 1",
        [user.id],
      );
      if (!employees[0] && user.email) {
        [employees] = await executor.execute(
          "SELECT first_name, last_name, created_by FROM hospital_employees WHERE LOWER(official_email) = LOWER(?) OR LOWER(personal_email) = LOWER(?) LIMIT 1",
          [user.email, user.email],
        );
      }
      if (employees[0]) {
        const fullName = `${employees[0].first_name || ""} ${employees[0].last_name || ""}`.trim();
        if (fullName) labTechnicianName = fullName;
        if (employees[0].created_by) adminUuid = String(employees[0].created_by).trim();
      }
    }

    if (hospitalId) {
      const [branches] = await executor.execute(
        `SELECT b.id, b.hospital_uuid, b.shop_name, u.user_id AS owner_uuid, u.username AS owner_name
         FROM hospital_branches b
         LEFT JOIN users u ON u.id = b.owner_user_id
         WHERE b.id = ? LIMIT 1`,
        [hospitalId],
      );
      if (branches[0]) {
        hospitalUuid = branches[0].hospital_uuid || null;
        hospitalName = branches[0].shop_name || null;
        if (!adminUuid && branches[0].owner_uuid) {
          adminUuid = branches[0].owner_uuid;
          adminName = branches[0].owner_name || null;
        }
      }
    }

    if (adminUuid && !adminName) {
      const [admins] = await executor.execute(
        "SELECT username FROM users WHERE BINARY user_id = BINARY ? LIMIT 1",
        [adminUuid],
      );
      adminName = admins[0]?.username || null;
    }

    return {
      hospitalId,
      hospitalUuid,
      hospitalName,
      adminUuid,
      adminName,
      labTechnicianId,
      labTechnicianUserId,
      labTechnicianName,
    };
  }

  async function ensureRow(executor, context, { forUpdate = false } = {}) {
    const lockClause = forUpdate ? " FOR UPDATE" : "";
    const [existing] = await executor.execute(
      `SELECT * FROM lab_code_settings WHERE BINARY lab_technician_id = BINARY ? LIMIT 1${lockClause}`,
      [context.labTechnicianId],
    );
    if (!existing[0]) {
      await executor.execute(
        `INSERT INTO lab_code_settings (
          setting_uuid, hospital_uuid, hospital_name, admin_uuid, admin_name,
          lab_technician_id, lab_technician_user_id, lab_technician_name,
          shop_prefix, separator_value, codes, created_by, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '-', ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          hospital_uuid = COALESCE(VALUES(hospital_uuid), hospital_uuid),
          hospital_name = COALESCE(VALUES(hospital_name), hospital_name),
          admin_uuid = COALESCE(VALUES(admin_uuid), admin_uuid),
          admin_name = COALESCE(VALUES(admin_name), admin_name),
          lab_technician_name = COALESCE(VALUES(lab_technician_name), lab_technician_name)`,
        [
          randomUUID(),
          context.hospitalUuid,
          context.hospitalName,
          context.adminUuid,
          context.adminName,
          context.labTechnicianId,
          context.labTechnicianUserId,
          context.labTechnicianName,
          buildDefaultShopPrefix(context.hospitalName),
          JSON.stringify({
            ...buildDefaultCodes(),
            catalogTestCodes: buildDefaultCatalogTestCodes(),
          }),
          context.labTechnicianId,
          context.labTechnicianId,
        ],
      );
      const [created] = await executor.execute(
        `SELECT * FROM lab_code_settings WHERE BINARY lab_technician_id = BINARY ? LIMIT 1${lockClause}`,
        [context.labTechnicianId],
      );
      return created[0];
    }
    return existing[0];
  }

  return {
    resolveContext,
    sampleTypeToCodeKey,

    async getSettings(auth) {
      const context = await resolveContext(pool, auth);
      const row = await ensureRow(pool, context);
      return serializeRow(row);
    },

    async saveSettings(auth, body = {}) {
      const context = await resolveContext(pool, auth);
      const shopPrefix = cleanPrefix(body.shopPrefix, 10, "");
      if (!shopPrefix) {
        throw createHttpError(400, "Hospital / Lab prefix is required.");
      }
      if (!VALID_SEPARATORS.has(body.separator)) {
        throw createHttpError(400, "Separator must be hyphen (-), underscore (_), or slash (/).");
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const existingRow = await ensureRow(connection, context, { forUpdate: true });
        const mergedCodes = mergeCodes(existingRow.codes, body.codes || {}, { strict: true });
        const mergedCatalogTestCodes = mergeCatalogTestCodes(
          existingRow.codes,
          body.catalogTestCodes || {},
          { strict: true },
        );

        await connection.execute(
          `UPDATE lab_code_settings
           SET hospital_uuid = ?, hospital_name = ?, admin_uuid = ?, admin_name = ?,
               lab_technician_user_id = ?, lab_technician_name = ?,
               shop_prefix = ?, separator_value = ?, codes = ?, updated_by = ?
           WHERE id = ?`,
          [
            context.hospitalUuid,
            context.hospitalName,
            context.adminUuid,
            context.adminName,
            context.labTechnicianUserId,
            context.labTechnicianName,
            shopPrefix,
            body.separator,
            JSON.stringify({ ...mergedCodes, catalogTestCodes: mergedCatalogTestCodes }),
            context.labTechnicianId,
            existingRow.id,
          ],
        );

        const [updated] = await connection.execute(
          "SELECT * FROM lab_code_settings WHERE id = ? LIMIT 1",
          [existingRow.id],
        );
        await connection.commit();
        return serializeRow(updated[0]);
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async generateNextContainerCode(connection, auth, sampleType, hospitalId) {
      const context = await resolveContext(connection, auth);
      const row = await ensureRow(connection, context, { forUpdate: true });
      const storedCodes = parseJson(row.codes, {});
      const codes = mergeCodes(storedCodes);
      const key = sampleTypeToCodeKey(sampleType);
      const config = codes[key];

      const shopPrefix = cleanPrefix(row.shop_prefix, 10, buildDefaultShopPrefix(context.hospitalName));
      const separator = VALID_SEPARATORS.has(row.separator_value) ? row.separator_value : "-";
      const typePrefix = cleanPrefix(config.prefix, 12, "LAB");
      const digits = Number(config.digits) || 4;
      let sequence = Number(config.nextNumber) >= 1 ? Number(config.nextNumber) : 1;

      let candidate = "";
      for (let attempt = 0; attempt < 5000; attempt += 1) {
        candidate = [shopPrefix, typePrefix, String(sequence).padStart(digits, "0")]
          .join(separator)
          .slice(0, 64);
        const [dup] = await connection.execute(
          "SELECT 1 FROM lab_sample_records WHERE hospital_id = ? AND container_id = ? LIMIT 1",
          [hospitalId, candidate],
        );
        if (!dup[0]) break;
        sequence += 1;
      }

      codes[key] = { ...config, prefix: typePrefix, digits, nextNumber: sequence + 1 };
      await connection.execute(
        "UPDATE lab_code_settings SET codes = ?, updated_by = ? WHERE id = ?",
        [JSON.stringify({
          ...codes,
          catalogTestCodes: mergeCatalogTestCodes(storedCodes),
        }), context.labTechnicianId, row.id],
      );
      return candidate;
    },

    async generateNextCatalogTestCode(connection, auth, testType, hospitalId) {
      const context = await resolveContext(connection, auth);
      const row = await ensureRow(connection, context, { forUpdate: true });
      const storedCodes = parseJson(row.codes, {});
      const catalogTestCodes = mergeCatalogTestCodes(storedCodes);
      const key = sampleTypeToCodeKey(testType);
      const config = catalogTestCodes[key];

      const shopPrefix = cleanPrefix(row.shop_prefix, 10, buildDefaultShopPrefix(context.hospitalName));
      const separator = VALID_SEPARATORS.has(row.separator_value) ? row.separator_value : "-";
      const typePrefix = cleanPrefix(config.prefix, 12, "TEST");
      const digits = Number(config.digits) || 4;
      let sequence = Number(config.nextNumber) >= 1 ? Number(config.nextNumber) : 1;
      let candidate = "";
      let isAvailable = false;

      for (let attempt = 0; attempt < 5000; attempt += 1) {
        candidate = [shopPrefix, typePrefix, String(sequence).padStart(digits, "0")]
          .join(separator)
          .slice(0, 64);
        const [duplicates] = await connection.execute(
          "SELECT 1 FROM lab_tests WHERE hospital_id = ? AND test_code = ? LIMIT 1",
          [hospitalId, candidate],
        );
        if (!duplicates[0]) {
          isAvailable = true;
          break;
        }
        sequence += 1;
      }
      if (!isAvailable) {
        throw createHttpError(409, "Could not generate a unique catalog test code. Update the prefix in Lab Code Settings.");
      }

      catalogTestCodes[key] = { ...config, prefix: typePrefix, digits, nextNumber: sequence + 1 };
      await connection.execute(
        "UPDATE lab_code_settings SET codes = ?, updated_by = ? WHERE id = ?",
        [JSON.stringify({
          ...mergeCodes(storedCodes),
          catalogTestCodes,
        }), context.labTechnicianId, row.id],
      );
      return candidate;
    },
  };
}

module.exports = { LAB_CODE_DEFINITIONS, createLabCodeSettingsService };
