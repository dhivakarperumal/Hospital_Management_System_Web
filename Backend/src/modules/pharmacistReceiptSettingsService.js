const { randomUUID } = require("node:crypto");

const VALID_PAPER_SIZES = new Set(["A4", "THERMAL_80"]);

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

function cleanText(value, maxLength = 255) {
  return String(value ?? "").trim().slice(0, maxLength);
}

function buildDefaultSettings(context, branch = null, adminReceipt = null) {
  const addressParts = [
    branch?.address,
    branch?.city,
    branch?.district,
    branch?.state,
    branch?.pincode,
  ].filter(Boolean);
  const defaultAddress = adminReceipt?.address || addressParts.join(", ");
  const hospitalTitle = context.hospitalName || branch?.shop_name || "Q Techx Hospital";

  return {
    pharmacyName: `${hospitalTitle} Pharmacy`,
    tagline: adminReceipt?.tagline || "Quality Medicines · Trusted Care",
    phone: cleanText(adminReceipt?.phone || branch?.mobile || "", 32),
    email: cleanText(adminReceipt?.email || branch?.email || "", 191),
    website: cleanText(adminReceipt?.website || "", 191),
    gstin: cleanText(adminReceipt?.gstin || branch?.gst_number || "", 24).toUpperCase(),
    dlNumber: "",
    address: cleanText(defaultAddress, 500),
    footerNote:
      adminReceipt?.footerNote || "Thank you for visiting our pharmacy. Wishing you a speedy recovery!",
    terms: "Goods once sold will not be taken back without a valid invoice. Store medicines in a cool, dry place.",
    logoUrl: cleanText(adminReceipt?.logoUrl || "", 512),
    paperSize: "A4",
    showLogo: true,
    showGstNumber: true,
    showDlNumber: true,
    showPharmacistName: true,
    showPrescriptionId: true,
    showPaymentHistory: true,
    showUpiQr: Boolean(adminReceipt?.paymentMethods?.upiPayments && adminReceipt?.paymentMethods?.upiId),
    upiId: cleanText(adminReceipt?.paymentMethods?.upiId || "", 120),
  };
}

function normalizeSettings(defaults, incoming = {}) {
  const data = incoming && typeof incoming === "object" ? incoming : {};
  const bool = (value, fallback) => (typeof value === "boolean" ? value : fallback);
  return {
    pharmacyName: cleanText(data.pharmacyName, 191) || defaults.pharmacyName,
    tagline: data.tagline !== undefined ? cleanText(data.tagline, 191) : defaults.tagline,
    phone: data.phone !== undefined ? cleanText(data.phone, 32) : defaults.phone,
    email: data.email !== undefined ? cleanText(data.email, 191) : defaults.email,
    website: data.website !== undefined ? cleanText(data.website, 191) : defaults.website,
    gstin: data.gstin !== undefined ? cleanText(data.gstin, 24).toUpperCase() : defaults.gstin,
    dlNumber: data.dlNumber !== undefined ? cleanText(data.dlNumber, 64).toUpperCase() : defaults.dlNumber,
    address: data.address !== undefined ? cleanText(data.address, 500) : defaults.address,
    footerNote: data.footerNote !== undefined ? cleanText(data.footerNote, 500) : defaults.footerNote,
    terms: data.terms !== undefined ? cleanText(data.terms, 600) : defaults.terms,
    logoUrl: data.logoUrl !== undefined ? cleanText(data.logoUrl, 512) : defaults.logoUrl,
    paperSize: VALID_PAPER_SIZES.has(data.paperSize) ? data.paperSize : defaults.paperSize,
    showLogo: bool(data.showLogo, defaults.showLogo),
    showGstNumber: bool(data.showGstNumber, defaults.showGstNumber),
    showDlNumber: bool(data.showDlNumber, defaults.showDlNumber),
    showPharmacistName: bool(data.showPharmacistName, defaults.showPharmacistName),
    showPrescriptionId: bool(data.showPrescriptionId, defaults.showPrescriptionId),
    showPaymentHistory: bool(data.showPaymentHistory, defaults.showPaymentHistory),
    showUpiQr: bool(data.showUpiQr, defaults.showUpiQr),
    upiId: data.upiId !== undefined ? cleanText(data.upiId, 120) : defaults.upiId,
  };
}

async function resolvePharmacistContext(executor, auth) {
  const numericId = auth?.id ?? auth?.actorId ?? null;
  const userId = String(auth?.user_id || auth?.actorUserId || "").trim();
  let user = null;
  if (numericId) {
    const [rows] = await executor.execute(
      "SELECT id, user_id, username, email, role, hospital_id FROM users WHERE id = ? LIMIT 1",
      [numericId],
    );
    user = rows[0] || null;
  }
  if (!user && userId) {
    const [rows] = await executor.execute(
      "SELECT id, user_id, username, email, role, hospital_id FROM users WHERE BINARY user_id = BINARY ? LIMIT 1",
      [userId],
    );
    user = rows[0] || null;
  }
  if (!user) throw createHttpError(401, "Signed-in account not found.");

  const context = {
    hospitalUuid: null,
    hospitalName: null,
    adminUuid: null,
    adminName: null,
    pharmacistId: String(user.user_id || userId).trim(),
    pharmacistUserId: Number(user.id),
    pharmacistName: user.username || null,
  };
  const role = String(user.role || "").toLowerCase();
  let hospitalId = user.hospital_id ? Number(user.hospital_id) : null;

  if (role === "admin" || role === "superadmin") {
    context.adminUuid = context.pharmacistId;
    context.adminName = user.username || null;
  } else {
    let [employees] = await executor.execute(
      "SELECT first_name, last_name, created_by FROM hospital_employees WHERE user_id = ? LIMIT 1",
      [user.id],
    );
    if (!employees[0] && user.email) {
      [employees] = await executor.execute(
        `SELECT first_name, last_name, created_by FROM hospital_employees
         WHERE LOWER(official_email) = LOWER(?) OR LOWER(personal_email) = LOWER(?) LIMIT 1`,
        [user.email, user.email],
      );
    }
    if (employees[0]) {
      const name = `${employees[0].first_name || ""} ${employees[0].last_name || ""}`.trim();
      if (name) context.pharmacistName = name;
      context.adminUuid = employees[0].created_by ? String(employees[0].created_by).trim() : null;
    }
  }

  if (hospitalId) {
    const [branches] = await executor.execute(
      `SELECT b.hospital_uuid, b.shop_name, owner.user_id AS owner_uuid, owner.username AS owner_name
       FROM hospital_branches b
       LEFT JOIN users owner ON owner.id = b.owner_user_id
       WHERE b.id = ? LIMIT 1`,
      [hospitalId],
    );
    if (branches[0]) {
      context.hospitalUuid = branches[0].hospital_uuid || null;
      context.hospitalName = branches[0].shop_name || null;
      if (!context.adminUuid && branches[0].owner_uuid) {
        context.adminUuid = branches[0].owner_uuid;
        context.adminName = branches[0].owner_name || null;
      }
    }
  }

  if (context.adminUuid && (!context.hospitalUuid || !context.hospitalName)) {
    const [branches] = await executor.execute(
      `SELECT b.id, b.hospital_uuid, b.shop_name
       FROM hospital_branches b
       INNER JOIN users owner ON owner.id = b.owner_user_id
       WHERE BINARY owner.user_id = BINARY ?
       ORDER BY b.id ASC LIMIT 1`,
      [context.adminUuid],
    );
    if (branches[0]) {
      context.hospitalUuid = branches[0].hospital_uuid || context.hospitalUuid;
      context.hospitalName = branches[0].shop_name || context.hospitalName;
    }
  }

  if (context.adminUuid && !context.adminName) {
    const [admins] = await executor.execute(
      "SELECT username FROM users WHERE BINARY user_id = BINARY ? LIMIT 1",
      [context.adminUuid],
    );
    context.adminName = admins[0]?.username || null;
  }

  return context;
}

function createPharmacistReceiptSettingsService(pool) {
  async function loadBranchAndAdminReceipt(executor, context) {
    let branch = null;
    if (context.hospitalUuid) {
      const [branches] = await executor.execute(
        `SELECT id, hospital_uuid, shop_name, mobile, email, gst_number, address, city, district, state, pincode
         FROM hospital_branches
         WHERE hospital_uuid = ? LIMIT 1`,
        [context.hospitalUuid],
      );
      branch = branches[0] || null;
    }

    let adminReceipt = null;
    const branchKeys = [];
    if (branch?.id) branchKeys.push(`branch:${branch.id}`);
    branchKeys.push("global");
    for (const key of branchKeys) {
      const [rows] = await executor.execute(
        "SELECT settings FROM receipt_settings WHERE branch_key = ? LIMIT 1",
        [key],
      );
      if (rows[0]?.settings) {
        adminReceipt = parseJson(rows[0].settings, null);
        break;
      }
    }

    return { branch, adminReceipt };
  }

  function serializeRow(row, defaults) {
    const stored = parseJson(row.settings, {});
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
      ...normalizeSettings(defaults, stored),
      createdBy: row.created_by || null,
      updatedBy: row.updated_by || null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async function ensureRow(executor, context, defaults, { forUpdate = false } = {}) {
    const lockClause = forUpdate ? " FOR UPDATE" : "";
    const [existingRows] = await executor.execute(
      `SELECT * FROM pharmacist_receipt_settings WHERE pharmacist_id = ? LIMIT 1${lockClause}`,
      [context.pharmacistId],
    );

    if (!existingRows[0]) {
      const settingUuid = randomUUID();
      await executor.execute(
        `INSERT INTO pharmacist_receipt_settings (
          setting_uuid, hospital_uuid, hospital_name, admin_uuid, admin_name,
          pharmacist_id, pharmacist_user_id, pharmacist_name,
          settings, created_by, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
          JSON.stringify(defaults),
          context.pharmacistId,
          context.pharmacistId,
        ],
      );
      const [createdRows] = await executor.execute(
        `SELECT * FROM pharmacist_receipt_settings WHERE pharmacist_id = ? LIMIT 1${lockClause}`,
        [context.pharmacistId],
      );
      return createdRows[0];
    }

    return existingRows[0];
  }

  return {
    async getSettings(auth) {
      const context = await resolvePharmacistContext(pool, auth);
      const { branch, adminReceipt } = await loadBranchAndAdminReceipt(pool, context);
      const defaults = buildDefaultSettings(context, branch, adminReceipt);
      const row = await ensureRow(pool, context, defaults);
      return serializeRow(row, defaults);
    },

    async saveSettings(auth, body = {}) {
      const context = await resolvePharmacistContext(pool, auth);
      const { branch, adminReceipt } = await loadBranchAndAdminReceipt(pool, context);
      const defaults = buildDefaultSettings(context, branch, adminReceipt);

      const pharmacyName = cleanText(body.pharmacyName, 191);
      if (!pharmacyName) {
        throw createHttpError(400, "Pharmacy name is required.");
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const existingRow = await ensureRow(connection, context, defaults, { forUpdate: true });
        const merged = normalizeSettings(defaults, {
          ...parseJson(existingRow.settings, {}),
          ...body,
          pharmacyName,
        });

        await connection.execute(
          `UPDATE pharmacist_receipt_settings
           SET hospital_uuid = ?,
               hospital_name = ?,
               admin_uuid = ?,
               admin_name = ?,
               pharmacist_user_id = ?,
               pharmacist_name = ?,
               settings = ?,
               updated_by = ?
           WHERE id = ?`,
          [
            context.hospitalUuid,
            context.hospitalName,
            context.adminUuid,
            context.adminName,
            context.pharmacistUserId,
            context.pharmacistName,
            JSON.stringify(merged),
            context.pharmacistId,
            existingRow.id,
          ],
        );

        const [updatedRows] = await connection.execute(
          "SELECT * FROM pharmacist_receipt_settings WHERE id = ? LIMIT 1",
          [existingRow.id],
        );
        await connection.commit();
        return serializeRow(updatedRows[0], defaults);
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}

module.exports = { createPharmacistReceiptSettingsService };
