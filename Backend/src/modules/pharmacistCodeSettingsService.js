const { randomUUID } = require("node:crypto");

const CODE_DEFINITIONS = [
  { key: "category", label: "Category", defaultPrefix: "CAT", defaultDigits: 3 },
  { key: "medicineType", label: "Medicine Type", defaultPrefix: "MT", defaultDigits: 3 },
  { key: "medicine", label: "Medicine", defaultPrefix: "MED", defaultDigits: 4 },
  { key: "prescription", label: "Prescription", defaultPrefix: "RX", defaultDigits: 4 },
  { key: "billing", label: "Billing / Invoice", defaultPrefix: "INV", defaultDigits: 4 },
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
  return cleaned.length >= 2 ? cleaned : "PH";
}

function buildDefaultCodes() {
  return Object.fromEntries(
    CODE_DEFINITIONS.map((def) => [
      def.key,
      {
        prefix: def.defaultPrefix,
        digits: def.defaultDigits,
        nextNumber: 1,
      },
    ]),
  );
}

function mergeCodes(existingRaw, incomingRaw = null, { strict = false } = {}) {
  const existing = parseJson(existingRaw, {});
  const defaults = buildDefaultCodes();
  const result = {};

  for (const def of CODE_DEFINITIONS) {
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
        throw createHttpError(400, `${def.label} type code is required (letters and numbers only).`);
      }
      const digitsRaw = Number(incoming.digits);
      if (!Number.isInteger(digitsRaw) || digitsRaw < 1 || digitsRaw > 8) {
        throw createHttpError(400, `${def.label} number length must be between 1 and 8.`);
      }
      result[def.key] = {
        prefix,
        digits: digitsRaw,
        nextNumber,
      };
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

function serializeSettingsRow(row) {
  const codes = mergeCodes(row.codes);
  return {
    id: row.id,
    settingUuid: row.setting_uuid,
    hospitalUuid: row.hospital_uuid || null,
    hospitalName: row.hospital_name || null,
    adminUuid: row.admin_uuid || null,
    adminName: row.admin_name || null,
    pharmacistId: row.pharmacist_id,
    pharmacistUserId: row.pharmacist_user_id ? Number(row.pharmacist_user_id) : null,
    pharmacistName: row.pharmacist_name || null,
    shopPrefix: row.shop_prefix || "PH",
    separator: VALID_SEPARATORS.has(row.separator_value) ? row.separator_value : "-",
    codes,
    createdBy: row.created_by || null,
    updatedBy: row.updated_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function createPharmacistCodeSettingsService(pool) {
  async function resolvePharmacistContext(executor, auth) {
    const numericId = auth?.id ?? auth?.actorId ?? null;
    const uuidHint = String(auth?.user_id || auth?.actorUserId || "").trim();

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
        "SELECT id, user_id, username, email, role, hospital_id FROM users WHERE user_id = ? LIMIT 1",
        [uuidHint],
      );
      user = rows[0] || null;
    }
    if (!user) {
      throw createHttpError(401, "Signed-in account not found.");
    }

    const pharmacistId = String(user.user_id || uuidHint).trim();
    const pharmacistUserId = Number(user.id);
    let pharmacistName = user.username || null;
    let hospitalId = user.hospital_id ? Number(user.hospital_id) : null;
    let hospitalUuid = null;
    let hospitalName = null;
    let adminUuid = null;
    let adminName = null;

    if (String(user.role || "").toLowerCase() === "admin") {
      adminUuid = pharmacistId;
      adminName = user.username || null;
      if (!hospitalId) {
        const [owned] = await executor.execute(
          "SELECT id, hospital_uuid, shop_name FROM hospital_branches WHERE owner_user_id = ? ORDER BY id ASC LIMIT 1",
          [user.id],
        );
        if (owned[0]) {
          hospitalId = Number(owned[0].id);
          hospitalUuid = owned[0].hospital_uuid || null;
          hospitalName = owned[0].shop_name || null;
        }
      }
    } else if (String(user.role || "").toLowerCase() === "superadmin") {
      adminUuid = pharmacistId;
      adminName = user.username || null;
    } else {
      // Employee/pharmacist: look up linked hospital_employees row for name and owning admin UUID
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
      const employee = employees[0] || null;
      if (employee) {
        const fullName = `${employee.first_name || ""} ${employee.last_name || ""}`.trim();
        if (fullName) pharmacistName = fullName;
        if (employee.created_by) adminUuid = String(employee.created_by).trim();
      }
    }

    if (hospitalId && (!hospitalUuid || !hospitalName)) {
      const [branches] = await executor.execute(
        `SELECT b.id, b.hospital_uuid, b.shop_name, u.user_id AS owner_uuid, u.username AS owner_name
         FROM hospital_branches b
         LEFT JOIN users u ON u.id = b.owner_user_id
         WHERE b.id = ? LIMIT 1`,
        [hospitalId],
      );
      if (branches[0]) {
        hospitalUuid = branches[0].hospital_uuid || hospitalUuid;
        hospitalName = branches[0].shop_name || hospitalName;
        if (!adminUuid && branches[0].owner_uuid) {
          adminUuid = branches[0].owner_uuid;
          adminName = branches[0].owner_name || adminName;
        }
      }
    }

    if (adminUuid && (!hospitalUuid || !hospitalName)) {
      const [adminBranches] = await executor.execute(
        `SELECT b.id, b.hospital_uuid, b.shop_name
         FROM hospital_branches b
         INNER JOIN users u ON u.id = b.owner_user_id
         WHERE BINARY u.user_id = BINARY ?
         ORDER BY b.id ASC LIMIT 1`,
        [adminUuid],
      );
      if (adminBranches[0]) {
        hospitalId = Number(adminBranches[0].id);
        hospitalUuid = adminBranches[0].hospital_uuid || hospitalUuid;
        hospitalName = adminBranches[0].shop_name || hospitalName;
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
      hospitalUuid,
      hospitalName,
      adminUuid,
      adminName,
      pharmacistId,
      pharmacistUserId,
      pharmacistName,
    };
  }

  async function ensureRow(executor, context, { forUpdate = false } = {}) {
    const lockClause = forUpdate ? " FOR UPDATE" : "";
    const [existingRows] = await executor.execute(
      `SELECT * FROM pharmacist_code_settings WHERE pharmacist_id = ? LIMIT 1${lockClause}`,
      [context.pharmacistId],
    );

    if (!existingRows[0]) {
      const settingUuid = randomUUID();
      const defaultShopPrefix = buildDefaultShopPrefix(context.hospitalName);
      const defaultCodes = buildDefaultCodes();
      await executor.execute(
        `INSERT INTO pharmacist_code_settings (
          setting_uuid, hospital_uuid, hospital_name, admin_uuid, admin_name,
          pharmacist_id, pharmacist_user_id, pharmacist_name,
          shop_prefix, separator_value, codes, created_by, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '-', ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          hospital_uuid = COALESCE(VALUES(hospital_uuid), hospital_uuid),
          hospital_name = COALESCE(VALUES(hospital_name), hospital_name),
          admin_uuid = COALESCE(VALUES(admin_uuid), admin_uuid),
          admin_name = COALESCE(VALUES(admin_name), admin_name),
          pharmacist_user_id = COALESCE(VALUES(pharmacist_user_id), pharmacist_user_id),
          pharmacist_name = COALESCE(VALUES(pharmacist_name), pharmacist_name)`,
        [
          settingUuid,
          context.hospitalUuid,
          context.hospitalName,
          context.adminUuid,
          context.adminName,
          context.pharmacistId,
          context.pharmacistUserId,
          context.pharmacistName,
          defaultShopPrefix,
          JSON.stringify(defaultCodes),
          context.pharmacistId,
          context.pharmacistId,
        ],
      );
      const [createdRows] = await executor.execute(
        `SELECT * FROM pharmacist_code_settings WHERE pharmacist_id = ? LIMIT 1${lockClause}`,
        [context.pharmacistId],
      );
      return createdRows[0];
    }

    const row = existingRows[0];
    const needsIdentitySync =
      (context.hospitalUuid && row.hospital_uuid !== context.hospitalUuid) ||
      (context.hospitalName && row.hospital_name !== context.hospitalName) ||
      (context.adminUuid && row.admin_uuid !== context.adminUuid) ||
      (context.adminName && row.admin_name !== context.adminName) ||
      (context.pharmacistName && row.pharmacist_name !== context.pharmacistName) ||
      (context.pharmacistUserId && Number(row.pharmacist_user_id || 0) !== context.pharmacistUserId);

    if (needsIdentitySync) {
      await executor.execute(
        `UPDATE pharmacist_code_settings
         SET hospital_uuid = COALESCE(?, hospital_uuid),
             hospital_name = COALESCE(?, hospital_name),
             admin_uuid = COALESCE(?, admin_uuid),
             admin_name = COALESCE(?, admin_name),
             pharmacist_user_id = COALESCE(?, pharmacist_user_id),
             pharmacist_name = COALESCE(?, pharmacist_name)
         WHERE id = ?`,
        [
          context.hospitalUuid,
          context.hospitalName,
          context.adminUuid,
          context.adminName,
          context.pharmacistUserId,
          context.pharmacistName,
          row.id,
        ],
      );
      row.hospital_uuid = context.hospitalUuid || row.hospital_uuid;
      row.hospital_name = context.hospitalName || row.hospital_name;
      row.admin_uuid = context.adminUuid || row.admin_uuid;
      row.admin_name = context.adminName || row.admin_name;
      row.pharmacist_user_id = context.pharmacistUserId || row.pharmacist_user_id;
      row.pharmacist_name = context.pharmacistName || row.pharmacist_name;
    }

    return row;
  }

  return {
    resolvePharmacistContext,

    async getSettings(auth) {
      const context = await resolvePharmacistContext(pool, auth);
      const row = await ensureRow(pool, context);
      return serializeSettingsRow(row);
    },

    async saveSettings(auth, body = {}) {
      const context = await resolvePharmacistContext(pool, auth);
      const shopPrefix = cleanPrefix(body.shopPrefix, 10, "");
      if (!shopPrefix) {
        throw createHttpError(400, "Hospital / Pharmacy prefix is required (letters and numbers only).");
      }
      if (!VALID_SEPARATORS.has(body.separator)) {
        throw createHttpError(400, "Separator must be hyphen (-), underscore (_), or slash (/).");
      }
      if (!body.codes || typeof body.codes !== "object") {
        throw createHttpError(400, "Code configuration is required.");
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const existingRow = await ensureRow(connection, context, { forUpdate: true });
        const mergedCodes = mergeCodes(existingRow.codes, body.codes, { strict: true });

        await connection.execute(
          `UPDATE pharmacist_code_settings
           SET hospital_uuid = ?,
               hospital_name = ?,
               admin_uuid = ?,
               admin_name = ?,
               pharmacist_user_id = ?,
               pharmacist_name = ?,
               shop_prefix = ?,
               separator_value = ?,
               codes = ?,
               updated_by = ?
           WHERE id = ?`,
          [
            context.hospitalUuid,
            context.hospitalName,
            context.adminUuid,
            context.adminName,
            context.pharmacistUserId,
            context.pharmacistName,
            shopPrefix,
            body.separator,
            JSON.stringify(mergedCodes),
            context.pharmacistId,
            existingRow.id,
          ],
        );

        const [updatedRows] = await connection.execute(
          "SELECT * FROM pharmacist_code_settings WHERE id = ? LIMIT 1",
          [existingRow.id],
        );
        await connection.commit();
        return serializeSettingsRow(updatedRows[0]);
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async generateNextCode(connection, auth, key, { table, column }) {
      const context = await resolvePharmacistContext(connection, auth);
      const row = await ensureRow(connection, context, { forUpdate: true });
      const codes = mergeCodes(row.codes);
      const config = codes[key];
      if (!config) {
        throw createHttpError(400, `Unknown code type: ${key}`);
      }

      const shopPrefix = cleanPrefix(row.shop_prefix, 10, buildDefaultShopPrefix(context.hospitalName));
      const separator = VALID_SEPARATORS.has(row.separator_value) ? row.separator_value : "-";
      const typePrefix = cleanPrefix(config.prefix, 12, "CD");
      const digits = Number.isInteger(Number(config.digits)) ? Number(config.digits) : 3;
      let sequence = Number.isInteger(Number(config.nextNumber)) && Number(config.nextNumber) >= 1
        ? Number(config.nextNumber)
        : 1;

      let candidate = "";
      let found = false;
      for (let attempt = 0; attempt < 5000; attempt += 1) {
        candidate = [shopPrefix, typePrefix, String(sequence).padStart(digits, "0")]
          .join(separator)
          .slice(0, 64);
        const [existing] = await connection.execute(
          `SELECT 1 FROM \`${table}\` WHERE \`${column}\` = ? LIMIT 1`,
          [candidate],
        );
        if (!existing[0]) {
          found = true;
          break;
        }
        sequence += 1;
      }

      if (!found) {
        throw createHttpError(409, "Could not generate a unique code. Increase the number length in Code Settings.");
      }

      codes[key] = {
        ...config,
        prefix: typePrefix,
        digits,
        nextNumber: sequence + 1,
      };

      await connection.execute(
        `UPDATE pharmacist_code_settings
         SET codes = ?, updated_by = ?
         WHERE id = ?`,
        [JSON.stringify(codes), context.pharmacistId, row.id],
      );

      return candidate;
    },
  };
}

module.exports = {
  CODE_DEFINITIONS,
  createPharmacistCodeSettingsService,
};
