const { randomUUID } = require("node:crypto");
const bcrypt = require("bcryptjs");

function safeJson(value) {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

function createHospitalService(pool) {
  return {
    async list({ page = 1, pageSize = 10, search = "", status = "all" }) {
      const clauses = [];
      const values = [];
      if (search) {
        clauses.push("(shop_name LIKE ? OR shop_code LIKE ? OR owner_name LIKE ? OR mobile LIKE ?)");
        values.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
      }
      if (status !== "all") {
        clauses.push("status = ?");
        values.push(status);
      }
      const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
      const offset = (page - 1) * pageSize;
      const [shops] = await pool.execute(
        `SELECT h.*, u.username AS owner_username, u.email AS owner_email
         FROM hospital_branches h
         LEFT JOIN users u ON u.id = h.owner_user_id
         ${where} ORDER BY h.created_at DESC LIMIT ${pageSize} OFFSET ${offset}`,
        values,
      );
      const [[count]] = await pool.execute(
        `SELECT COUNT(*) AS total FROM hospital_branches h ${where}`,
        values,
      );
      const total = Number(count.total || 0);
      return {
        shops,
        pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
        summary: await this.summary(),
      };
    },

    async summary() {
      const [[row]] = await pool.execute(
        `SELECT COUNT(*) AS total_shops,
          SUM(approval_status = 'pending') AS pending_shops,
          SUM(status = 'active') AS active_shops,
          SUM(subscription_status = 'expired') AS expired_subscriptions
         FROM hospital_branches`,
      );
      return {
        total_shops: Number(row.total_shops || 0),
        pending_shops: Number(row.pending_shops || 0),
        active_shops: Number(row.active_shops || 0),
        expired_subscriptions: Number(row.expired_subscriptions || 0),
      };
    },

    async get(id) {
      const [rows] = await pool.execute(
        `SELECT h.*, u.username AS owner_username, u.email AS owner_email
         FROM hospital_branches h
         LEFT JOIN users u ON u.id = h.owner_user_id
         WHERE h.id = ? LIMIT 1`,
        [id],
      );
      return rows[0] || null;
    },

    async create(payload, profileImage = null) {
      const credentials = payload.credentials || {};
      const subscription = payload.subscription || {};
      const ownerName = String(payload.ownerName || "").trim();
      const mobile = String(payload.mobile || "").replace(/\D/g, "").slice(-10);
      const email = String(payload.email || "").trim().toLowerCase();
      if (!ownerName || !mobile || !email || !String(payload.shopName || "").trim()) {
        const error = new Error("Manager name, mobile number, email, and branch name are required.");
        error.status = 400;
        throw error;
      }

      const [existingUsers] = await pool.execute(
        "SELECT id FROM users WHERE email = ? OR phone = ? LIMIT 1",
        [email, mobile],
      );
      if (existingUsers[0]) {
        const error = new Error("A user account with this email or mobile number already exists.");
        error.status = 409;
        throw error;
      }

      const username = String(credentials.username || ownerName).trim();

      const [settings] = await pool.execute(
        "SELECT shop_prefix, separator_value, codes FROM code_settings WHERE scope = 'superadmin' LIMIT 1",
      );
      const codeSettings = settings[0];
      const prefix = codeSettings?.shop_prefix || "MM";
      const separator = codeSettings?.separator_value || "-";
      let branchCode;
      for (let attempt = 0; attempt < 100; attempt += 1) {
        const suffix = String(await this.nextSequence()).padStart(3, "0");
        branchCode = [prefix, "BR", suffix].join(separator);
        const [exists] = await pool.execute("SELECT id FROM hospital_branches WHERE shop_code = ?", [branchCode]);
        if (!exists[0]) break;
      }

      let planId = subscription.planId ? Number(subscription.planId) : null;
      if (planId) {
        const [plans] = await pool.execute("SELECT id FROM subscription_plans WHERE id = ? AND status = 'active' LIMIT 1", [planId]);
        if (!plans[0]) planId = null;
      }

      const [result] = await pool.execute(
        `INSERT INTO hospital_branches
         (shop_code, shop_name, owner_name, owner_user_id, pending_username, mobile, email, aadhaar_number, gst_number, address, city, district, state, pincode, profile_image, notes, status, approval_status, plan_id, subscription_duration, subscription_start_date, subscription_end_date, subscription_status)
         VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending', ?, ?, ?, ?, 'pending')`,
        [
          branchCode,
          String(payload.shopName).trim(),
          ownerName,
          username,
          mobile,
          email,
          payload.aadhaarNumber || null,
          payload.gstNumber || null,
          payload.address || null,
          payload.city || null,
          payload.district || null,
          payload.state || null,
          payload.pincode || null,
          profileImage,
          payload.notes || null,
          planId,
          subscription.duration || null,
          subscription.startDate || null,
          subscription.endDate || null,
        ],
      );
      const shop = await this.get(result.insertId);
      return { shop, credentials: null };
    },

    async nextSequence() {
      const [[row]] = await pool.execute("SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM hospital_branches");
      return row.next_id;
    },

    async update(id, payload, profileImage = null) {
      const shop = await this.get(id);
      if (!shop) return null;
      const profileClause = profileImage ? ", profile_image = ?" : "";
      const values = [
        payload.shopName || shop.shop_name,
        payload.ownerName || shop.owner_name,
        payload.mobile || shop.mobile,
        payload.email || shop.email,
        payload.aadhaarNumber || shop.aadhaar_number,
        payload.gstNumber || shop.gst_number,
        payload.address || shop.address,
        payload.city || shop.city,
        payload.district || shop.district,
        payload.state || shop.state,
        payload.pincode || shop.pincode,
        payload.notes || shop.notes,
      ];
      if (profileImage) values.push(profileImage);
      values.push(id);
      await pool.execute(
        `UPDATE hospital_branches SET
         shop_name = ?, owner_name = ?, mobile = ?, email = ?, aadhaar_number = ?, gst_number = ?,
         address = ?, city = ?, district = ?, state = ?, pincode = ?, notes = ?${profileClause}
         WHERE id = ?`,
        values,
      );
      if (shop.owner_user_id) {
        await pool.execute(
          "UPDATE users SET username = ?, email = ?, phone = ? WHERE id = ?",
          [payload.ownerName || shop.owner_name, payload.email || shop.email, payload.mobile || shop.mobile, shop.owner_user_id],
        );
      }
      return this.get(id);
    },

    async setStatus(id, status) {
      const allowed = ["pending", "approved", "active", "inactive", "rejected", "suspended"];
      if (!allowed.includes(status)) return null;
      const [result] = await pool.execute("UPDATE hospital_branches SET status = ?, approval_status = CASE WHEN ? = 'rejected' THEN 'rejected' WHEN ? = 'approved' OR ? = 'active' THEN 'approved' ELSE approval_status END WHERE id = ?", [status, status, status, status, id]);
      return result.affectedRows ? this.get(id) : null;
    },

    async approve(id) {
      const shop = await this.get(id);
      if (!shop) return null;
      if (shop.owner_user_id) {
        await pool.execute("UPDATE users SET status = 'active', role = 'admin' WHERE id = ?", [shop.owner_user_id]);
        await pool.execute("UPDATE hospital_branches SET status = 'active', approval_status = 'approved' WHERE id = ?", [id]);
        return { shop: await this.get(id), temporaryPassword: null };
      }

      const username = shop.pending_username || String(shop.owner_name || "").trim();
      const password = String(shop.mobile || "").replace(/\D/g, "");
      if (!password) {
        const error = new Error("A mobile number is required to create the hospital login password.");
        error.status = 400;
        throw error;
      }
      const passwordHash = await bcrypt.hash(password, 12);
      const [userResult] = await pool.execute(
        "INSERT INTO users (user_id, username, email, phone, password_hash, role, status) VALUES (?, ?, ?, ?, ?, 'admin', 'active')",
        [randomUUID(), username, shop.email, shop.mobile, passwordHash],
      );
      await pool.execute(
        "UPDATE hospital_branches SET owner_user_id = ?, pending_username = NULL, status = 'active', approval_status = 'approved' WHERE id = ?",
        [userResult.insertId, id],
      );
      return { shop: await this.get(id), temporaryPassword: password };
    },

    async archive(id) {
      const [result] = await pool.execute("DELETE FROM hospital_branches WHERE id = ?", [id]);
      return result.affectedRows > 0;
    },

    toPublic(shop) {
      return {
        ...shop,
        shop_uuid: shop?.shop_code,
      };
    },
  };
}

module.exports = { createHospitalService };
