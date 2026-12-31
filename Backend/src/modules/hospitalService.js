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

function safeJsonArray(value) {
  const parsed = safeJson(value);
  return Array.isArray(parsed) ? parsed : [];
}

function parseEstablishedYear(value) {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const year = Number(value);
  const currentYear = new Date().getFullYear();
  if (!Number.isInteger(year) || year < 1800 || year > currentYear) {
    const error = new Error(`Established year must be between 1800 and ${currentYear}.`);
    error.status = 400;
    throw error;
  }
  return year;
}

function parseOptionalTime(value) {
  const time = String(value || "").trim();
  if (!time) return null;
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    const error = new Error("Opening and closing times must use a valid 24-hour time.");
    error.status = 400;
    throw error;
  }
  return `${time}:00`;
}

function createHospitalService(pool) {
  return {
    async list({ page = 1, pageSize = 10, search = "", status = "all", planId = "all", actorUserId = null }) {
      if (actorUserId) {
        await pool.execute(
          `UPDATE hospital_branches
           SET created_by = COALESCE(created_by, ?), updated_by = COALESCE(updated_by, ?)
           WHERE created_by IS NULL OR updated_by IS NULL`,
          [actorUserId, actorUserId],
        );
      }
      const safePage = Math.max(1, Math.floor(Number(page) || 1));
      const safePageSize = Math.min(Math.max(1, Math.floor(Number(pageSize) || 10)), 100);
      const clauses = [];
      const values = [];
      if (search) {
        clauses.push("(h.shop_name LIKE ? OR h.shop_code LIKE ? OR h.owner_name LIKE ? OR h.mobile LIKE ? OR h.email LIKE ?)");
        values.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
      }
      if (status !== "all") {
        clauses.push("h.status = ?");
        values.push(status);
      }
      const parsedPlanId = Number(planId);
      if (planId && planId !== "all" && Number.isSafeInteger(parsedPlanId) && parsedPlanId > 0) {
        clauses.push("h.plan_id = ?");
        values.push(parsedPlanId);
      }
      const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
      const offset = (safePage - 1) * safePageSize;
      const [shops] = await pool.execute(
        `SELECT h.*, u.username AS owner_username, u.email AS owner_email,
                p.plan_name, hp.payment_status, hp.amount AS subscription_amount
         FROM hospital_branches h
         LEFT JOIN users u ON u.id = h.owner_user_id
         LEFT JOIN subscription_plans p ON p.id = h.plan_id
         LEFT JOIN hospital_subscription_payments hp ON hp.id = (
           SELECT hp2.id FROM hospital_subscription_payments hp2
           WHERE hp2.branch_id = h.id ORDER BY hp2.created_at DESC LIMIT 1
         )
         ${where} ORDER BY h.created_at DESC LIMIT ${safePageSize} OFFSET ${offset}`,
        values,
      );
      const [[count]] = await pool.execute(
        `SELECT COUNT(*) AS total FROM hospital_branches h ${where}`,
        values,
      );
      const total = Number(count.total || 0);
      return {
        shops,
        pagination: { page: safePage, pageSize: safePageSize, total, totalPages: Math.max(1, Math.ceil(total / safePageSize)) },
        summary: await this.summary(),
      };
    },

    async employees(branchId) {
      const hospitalId = Number(branchId);
      if (!Number.isSafeInteger(hospitalId) || hospitalId < 1) return null;
      const [branches] = await pool.execute(
        "SELECT id FROM hospital_branches WHERE id = ? LIMIT 1",
        [hospitalId],
      );
      if (!branches[0]) return null;

      const [employees] = await pool.execute(
        `SELECT e.id, e.employee_code, e.first_name, e.last_name, e.department, e.designation,
                e.mobile_number, e.personal_email, e.official_email, e.employment_status,
                e.employment_type, e.joining_date, e.role, e.login_role,
                account.status AS account_status
         FROM hospital_employees e
         LEFT JOIN users creator ON creator.user_id = e.created_by
         LEFT JOIN users account ON account.id = e.user_id
         WHERE e.deleted_at IS NULL
           AND (creator.hospital_id = ? OR account.hospital_id = ?)
         ORDER BY e.created_at DESC, e.id DESC`,
        [hospitalId, hospitalId],
      );
      return employees;
    },

    async usageCounts(branchId) {
      const hospitalId = Number(branchId);
      if (!Number.isSafeInteger(hospitalId) || hospitalId < 1) return null;
      const [rows] = await pool.execute(
        `SELECT
           (SELECT COUNT(*) FROM patients WHERE hospital_id = ?) AS patientCount,
           (SELECT COUNT(*) FROM lab_sample_records WHERE hospital_id = ?) AS labTestCount,
           (SELECT COUNT(*)
            FROM pharmacy_orders orders
            INNER JOIN users pharmacist ON pharmacist.id = orders.pharmacist_id
            WHERE pharmacist.hospital_id = ?) AS pharmacyOrderCount
         FROM hospital_branches branch
         WHERE branch.id = ?
         LIMIT 1`,
        [hospitalId, hospitalId, hospitalId, hospitalId],
      );
      if (!rows[0]) return null;
      return {
        patientCount: Number(rows[0].patientCount),
        labTestCount: Number(rows[0].labTestCount),
        pharmacyOrderCount: Number(rows[0].pharmacyOrderCount),
      };
    },

    async summary() {
      const [[row]] = await pool.execute(
        `SELECT COUNT(*) AS total_shops,
          SUM(approval_status = 'pending') AS pending_shops,
          SUM(status = 'active') AS active_shops,
          SUM(status = 'inactive') AS inactive_shops,
          SUM(subscription_status = 'expired') AS expired_subscriptions
         FROM hospital_branches`,
      );
      return {
        total_shops: Number(row.total_shops || 0),
        pending_shops: Number(row.pending_shops || 0),
        active_shops: Number(row.active_shops || 0),
        inactive_shops: Number(row.inactive_shops || 0),
        expired_subscriptions: Number(row.expired_subscriptions || 0),
      };
    },

    async get(id) {
      const [rows] = await pool.execute(
        `SELECT h.*, u.username AS owner_username, u.email AS owner_email, p.plan_name
         FROM hospital_branches h
         LEFT JOIN users u ON u.id = h.owner_user_id
         LEFT JOIN subscription_plans p ON p.id = h.plan_id
         WHERE h.id = ? LIMIT 1`,
        [id],
      );
      if (!rows[0]) return null;
      const [documents] = await pool.execute(
        `SELECT id, document_type, original_name, created_at
         FROM hospital_branch_documents WHERE branch_id = ? ORDER BY created_at DESC`,
        [id],
      );
      return { ...rows[0], documents };
    },

    async getDocument(branchId, documentId) {
      const [documents] = await pool.execute(
        `SELECT id, branch_id, document_type, original_name, storage_name
         FROM hospital_branch_documents WHERE id = ? AND branch_id = ? LIMIT 1`,
        [documentId, branchId],
      );
      return documents[0] || null;
    },

    async insertDocuments(branchId, documents = [], actorUserId = null) {
      for (const document of documents) {
        await pool.execute(
          `INSERT INTO hospital_branch_documents (branch_id, document_type, original_name, storage_name, created_by)
           VALUES (?, ?, ?, ?, ?)`,
          [branchId, document.documentType, document.originalName, document.storageName, actorUserId],
        );
      }
    },

    async create(payload, profileImage = null, hospitalLogo = null, hospitalDocuments = [], actorUserId = null) {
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
         (hospital_uuid, shop_code, shop_name, hospital_type, registration_number, established_year, owner_name, owner_user_id, created_by, updated_by, pending_username, mobile, email, aadhaar_number, gst_number, address, city, district, state, pincode, departments, working_days, opening_time, closing_time, profile_image, hospital_logo, notes, status, approval_status, plan_id, subscription_duration, subscription_start_date, subscription_end_date, subscription_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending', ?, ?, ?, ?, 'pending')`,
        [
          randomUUID(),
          branchCode,
          String(payload.shopName).trim(),
          String(payload.hospitalType || "").trim() || null,
          String(payload.hospitalRegistrationNumber || "").trim() || null,
          parseEstablishedYear(payload.establishedYear),
          ownerName,
          actorUserId,
          actorUserId,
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
          JSON.stringify(Array.isArray(payload.departments) ? payload.departments : []),
          JSON.stringify(Array.isArray(payload.workingDays) ? payload.workingDays : []),
          parseOptionalTime(payload.openingTime),
          parseOptionalTime(payload.closingTime),
          profileImage,
          hospitalLogo,
          payload.notes || null,
          planId,
          subscription.duration || null,
          subscription.startDate || null,
          subscription.endDate || null,
        ],
      );
      await this.insertDocuments(result.insertId, hospitalDocuments, actorUserId);
      const shop = await this.get(result.insertId);
      if (planId) {
        const [plans] = await pool.execute("SELECT * FROM subscription_plans WHERE id = ? LIMIT 1", [planId]);
        const plan = plans[0];
        const duration = subscription.duration || "monthly";
        const amount = plan
          ? duration === "lifetime"
            ? Number(plan.lifetime_price || 0)
            : duration === "days"
              ? Number(plan.days_price || 0)
              : Number(plan[`${duration}_price`] || 0)
          : 0;
        await pool.execute(
          "INSERT INTO hospital_subscription_payments (branch_id, plan_id, subscription_duration, amount, payment_status) VALUES (?, ?, ?, ?, 'pending')",
          [result.insertId, planId, duration, amount],
        );
      }
      return { shop, credentials: null };
    },

    async nextSequence() {
      const [[row]] = await pool.execute("SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM hospital_branches");
      return row.next_id;
    },

    async update(id, payload, profileImage = null, hospitalLogo = null, hospitalDocuments = [], actorUserId = null) {
      const shop = await this.get(id);
      if (!shop) return null;
      const profileClause = profileImage ? ", profile_image = ?" : "";
      const hospitalLogoClause = hospitalLogo ? ", hospital_logo = ?" : "";
      const values = [
        payload.shopName || shop.shop_name,
        String(payload.hospitalType || shop.hospital_type || "").trim() || null,
        String(payload.hospitalRegistrationNumber || shop.registration_number || "").trim() || null,
        payload.establishedYear !== undefined
          ? parseEstablishedYear(payload.establishedYear)
          : shop.established_year,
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
        JSON.stringify(Array.isArray(payload.departments) ? payload.departments : safeJsonArray(shop.departments)),
        JSON.stringify(Array.isArray(payload.workingDays) ? payload.workingDays : safeJsonArray(shop.working_days)),
        payload.openingTime !== undefined ? parseOptionalTime(payload.openingTime) : shop.opening_time,
        payload.closingTime !== undefined ? parseOptionalTime(payload.closingTime) : shop.closing_time,
        payload.notes || shop.notes,
      ];
      if (profileImage) values.push(profileImage);
      if (hospitalLogo) values.push(hospitalLogo);
      values.push(actorUserId);
      values.push(id);
      await pool.execute(
        `UPDATE hospital_branches SET
         shop_name = ?, hospital_type = ?, registration_number = ?, established_year = ?, owner_name = ?, mobile = ?, email = ?, aadhaar_number = ?, gst_number = ?,
         address = ?, city = ?, district = ?, state = ?, pincode = ?, departments = ?, working_days = ?, opening_time = ?, closing_time = ?, notes = ?${profileClause}${hospitalLogoClause}, updated_by = ?
         WHERE id = ?`,
        values,
      );
      await this.insertDocuments(id, hospitalDocuments, actorUserId);
      if (shop.owner_user_id) {
        await pool.execute(
          "UPDATE users SET username = ?, email = ?, phone = ?, hospital_id = ?, updated_by = ? WHERE id = ?",
          [payload.ownerName || shop.owner_name, payload.email || shop.email, payload.mobile || shop.mobile, id, actorUserId, shop.owner_user_id],
        );
      }
      return this.get(id);
    },

    async setStatus(id, status, actorUserId = null) {
      const allowed = ["pending", "approved", "active", "inactive", "rejected", "suspended"];
      if (!allowed.includes(status)) return null;
      const [result] = await pool.execute("UPDATE hospital_branches SET status = ?, approval_status = CASE WHEN ? = 'rejected' THEN 'rejected' WHEN ? = 'approved' OR ? = 'active' THEN 'approved' ELSE approval_status END, updated_by = ? WHERE id = ?", [status, status, status, status, actorUserId, id]);
      return result.affectedRows ? this.get(id) : null;
    },

    async approve(id, actorUserId = null) {
      const shop = await this.get(id);
      if (!shop) return null;
      if (shop.plan_id) {
        const paymentResult = await this.getPayment(id);
        if (!paymentResult?.payment || String(paymentResult.payment.payment_status).toLowerCase() !== "paid") {
          return { error: "Payment approval is required before this hospital branch can be approved." };
        }
      }
      if (shop.owner_user_id) {
        await pool.execute(
          "UPDATE users SET status = 'active', role = 'admin', hospital_id = ?, created_by = COALESCE(created_by, ?), updated_by = ? WHERE id = ?",
          [id, actorUserId, actorUserId, shop.owner_user_id],
        );
        await pool.execute("UPDATE hospital_branches SET status = 'active', approval_status = 'approved', updated_by = ? WHERE id = ?", [actorUserId, id]);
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
      const ownerUserId = randomUUID();
      const [userResult] = await pool.execute(
        "INSERT INTO users (user_id, username, email, phone, password_hash, role, status, hospital_id, created_by, updated_by) VALUES (?, ?, ?, ?, ?, 'admin', 'active', ?, ?, ?)",
        [ownerUserId, username, shop.email, shop.mobile, passwordHash, id, actorUserId, actorUserId],
      );
      await pool.execute(
        "UPDATE hospital_branches SET owner_user_id = ?, created_by = COALESCE(created_by, ?), pending_username = NULL, status = 'active', approval_status = 'approved', updated_by = ? WHERE id = ?",
        [userResult.insertId, ownerUserId, actorUserId, id],
      );
      return { shop: await this.get(id), temporaryPassword: password };
    },

    async archive(id) {
      const [result] = await pool.execute("DELETE FROM hospital_branches WHERE id = ?", [id]);
      return result.affectedRows > 0;
    },

    async getPayment(id) {
      const shop = await this.get(id);
      if (!shop) return null;
      let [payments] = await pool.execute(
        "SELECT * FROM hospital_subscription_payments WHERE branch_id = ? ORDER BY created_at DESC LIMIT 1",
        [id],
      );
      let payment = payments[0] || null;
      if (!payment && shop.plan_id) {
        await pool.execute(
          "INSERT INTO hospital_subscription_payments (branch_id, plan_id, subscription_duration, amount, payment_status) VALUES (?, ?, ?, 0, 'pending')",
          [id, shop.plan_id, shop.subscription_duration || "monthly"],
        );
        [payments] = await pool.execute(
          "SELECT * FROM hospital_subscription_payments WHERE branch_id = ? ORDER BY created_at DESC LIMIT 1",
          [id],
        );
        payment = payments[0];
      }
      const [allPayments] = await pool.execute(
        "SELECT * FROM hospital_subscription_payments WHERE branch_id = ? ORDER BY created_at DESC",
        [id],
      );
      payment = payment ? { ...payment, subscription_id: payment.id } : null;
      return {
        shop: { ...shop, payment_status: payment?.payment_status || "pending", current_subscription_id: payment?.id || null },
        payment,
        payments: allPayments.map((item) => ({ ...item, subscription_id: item.id })),
      };
    },

    async verifyPayment(id, paymentForm, actorUserId = null) {
      const shop = await this.get(id);
      if (!shop) return null;
      const [payments] = await pool.execute(
        "SELECT * FROM hospital_subscription_payments WHERE branch_id = ? ORDER BY created_at DESC LIMIT 1",
        [id],
      );
      if (!payments[0]) return { error: "No pending subscription payment was found." };
      const transactionId = String(paymentForm.transactionId || "").trim();
      const paymentMethod = ["cash", "upi", "razorpay", "card", "bank", "other"].includes(paymentForm.paymentMethod)
        ? paymentForm.paymentMethod
        : "other";
      await pool.execute(
        `UPDATE hospital_subscription_payments
         SET payment_status = 'paid', payment_method = ?, transaction_id = ?, verification_remarks = ?, verified_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [paymentMethod, transactionId || null, String(paymentForm.verificationRemarks || "").trim() || null, payments[0].id],
      );
      await pool.execute(
        "UPDATE hospital_branches SET subscription_status = 'active', status = CASE WHEN approval_status = 'approved' THEN 'active' ELSE status END, updated_by = ? WHERE id = ?",
        [actorUserId, id],
      );
      return { shop: await this.get(id), paymentId: payments[0].id };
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
