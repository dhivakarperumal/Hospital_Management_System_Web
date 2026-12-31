const { randomUUID } = require("node:crypto");

const VALID_FUND_PAYMENT_METHODS = new Set([
  "cash",
  "upi",
  "card",
  "bank_transfer",
  "cheque",
  "other",
]);
const VALID_ENTRY_TYPES = new Set(["credit", "debit"]);
const VALID_EXPENSE_SOURCES = new Set(["manual", "doctor", "pharmacist", "lab_technician", "fund"]);
const VALID_PAYMENT_STATUSES = new Set(["paid", "pending", "partial", "refunded", "cancelled"]);

function todayDateString() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function normalizeDate(value, fallback = todayDateString()) {
  const raw = String(value || "").trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw) && Number.isFinite(Date.parse(`${raw}T00:00:00.000Z`))) {
    return raw;
  }
  return fallback;
}

function parsePositiveAmount(value, label = "Amount") {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    const error = new Error(`${label} must be a positive number.`);
    error.status = 400;
    throw error;
  }
  return Number(amount.toFixed(2));
}

function buildCode(prefix) {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = randomUUID().replace(/-/g, "").slice(0, 4).toUpperCase();
  return `${prefix}-${stamp}${rand}`;
}

function mapFundRow(row) {
  return {
    id: row.id,
    fundCode: row.fund_code,
    hospitalId: Number(row.hospital_id),
    hospitalName: row.hospital_name,
    title: row.title,
    category: row.category,
    entryType: row.entry_type,
    amount: Number(row.amount || 0),
    paymentMethod: row.payment_method,
    transactionReference: row.transaction_reference || "",
    entryDate: row.entry_date ? String(row.entry_date).slice(0, 10) : "",
    description: row.description || "",
    status: row.status,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapExpenseRow(row) {
  return {
    id: row.id,
    transactionCode: row.transaction_code,
    hospitalId: Number(row.hospital_id),
    hospitalName: row.hospital_name,
    sourceModule: row.source_module,
    sourceId: row.source_id || null,
    sourceReference: row.source_reference || "",
    entryType: row.entry_type,
    category: row.category,
    title: row.title,
    partyName: row.party_name || "",
    amount: Number(row.amount || 0),
    paymentMethod: row.payment_method || "",
    paymentStatus: row.payment_status,
    transactionReference: row.transaction_reference || "",
    entryDate: row.entry_date ? String(row.entry_date).slice(0, 10) : "",
    notes: row.notes || "",
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function resolveHospitalById(executor, hospitalId) {
  if (!hospitalId) return null;
  const [rows] = await executor.execute(
    "SELECT id, hospital_uuid, shop_name FROM hospital_branches WHERE id = ? LIMIT 1",
    [hospitalId],
  );
  if (!rows[0]) return null;
  return { id: Number(rows[0].id), uuid: rows[0].hospital_uuid, name: rows[0].shop_name };
}

async function resolveHospitalForAuth(executor, auth) {
  const userId = auth?.id;
  if (userId) {
    const [users] = await executor.execute(
      "SELECT hospital_id FROM users WHERE id = ? LIMIT 1",
      [userId],
    );
    if (users[0]?.hospital_id) {
      const branch = await resolveHospitalById(executor, users[0].hospital_id);
      if (branch) return branch;
    }
    const [owned] = await executor.execute(
      "SELECT id, hospital_uuid, shop_name FROM hospital_branches WHERE owner_user_id = ? ORDER BY id ASC LIMIT 1",
      [userId],
    );
    if (owned[0]) {
      return { id: Number(owned[0].id), uuid: owned[0].hospital_uuid, name: owned[0].shop_name };
    }
  }
  const error = new Error("No hospital branch is linked to this account.");
  error.status = 403;
  throw error;
}

/**
 * Reusable ledger writer for Doctor, Pharmacist, and Lab Technician auto-posting.
 * Safe to call inside an existing MySQL transaction/connection.
 * Idempotent per (source_module, source_id).
 */
async function recordExternalLedgerEntry(executor, payload, adminCodeSettingsService = null) {
  const sourceModule = String(payload?.sourceModule || "").toLowerCase();
  if (!VALID_EXPENSE_SOURCES.has(sourceModule)) {
    throw new Error(`Invalid ledger source module: ${sourceModule}`);
  }
  const amount = Number(payload?.amount || 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  let hospital = null;
  if (payload?.hospitalId) {
    hospital = payload?.hospitalName
      ? { id: Number(payload.hospitalId), name: String(payload.hospitalName).trim() }
      : await resolveHospitalById(executor, payload.hospitalId);
  }
  if (!hospital?.id || !hospital?.name) {
    return null;
  }

  const entryType = VALID_ENTRY_TYPES.has(String(payload?.entryType || "").toLowerCase())
    ? String(payload.entryType).toLowerCase()
    : sourceModule === "manual" ? "debit" : "credit";
  const paymentStatus = VALID_PAYMENT_STATUSES.has(String(payload?.paymentStatus || "").toLowerCase())
    ? String(payload.paymentStatus).toLowerCase()
    : "paid";
  const actorId = String(payload?.actorId || payload?.actorUserId || "system").trim() || "system";
  const entryDate = normalizeDate(payload?.entryDate);
  const id = randomUUID();
  const codeHospital = adminCodeSettingsService
    ? await resolveHospitalById(executor, hospital.id)
    : null;
  const transactionCode = payload?.transactionCode || (
    adminCodeSettingsService && codeHospital?.uuid
      ? await adminCodeSettingsService.generateNextCode(
        executor,
        codeHospital.uuid,
        "expense",
        { table: "hospital_expenses", column: "transaction_code" },
      )
      : buildCode(entryType === "credit" ? "CR" : "DB")
  );

  await executor.execute(
    `INSERT INTO hospital_expenses (
       id, transaction_code, hospital_id, hospital_name,
       source_module, source_id, source_reference,
       entry_type, category, title, party_name,
       amount, payment_method, payment_status,
       transaction_reference, entry_date, notes,
       created_by, updated_by
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       amount = VALUES(amount),
       entry_type = VALUES(entry_type),
       payment_method = VALUES(payment_method),
       payment_status = VALUES(payment_status),
       transaction_reference = VALUES(transaction_reference),
       title = VALUES(title),
       party_name = VALUES(party_name),
       notes = VALUES(notes),
       updated_by = VALUES(updated_by)`,
    [
      id,
      transactionCode,
      hospital.id,
      hospital.name,
      sourceModule,
      payload?.sourceId || null,
      payload?.sourceReference ? String(payload.sourceReference).slice(0, 100) : null,
      entryType,
      String(payload?.category || "General").trim().slice(0, 100),
      String(payload?.title || "Transaction").trim().slice(0, 191),
      payload?.partyName ? String(payload.partyName).trim().slice(0, 191) : null,
      Number(amount.toFixed(2)),
      payload?.paymentMethod ? String(payload.paymentMethod).trim().slice(0, 40) : null,
      paymentStatus,
      payload?.transactionReference ? String(payload.transactionReference).trim().slice(0, 191) : null,
      entryDate,
      payload?.notes ? String(payload.notes).trim() : null,
      actorId,
      actorId,
    ],
  );

  return { hospitalId: hospital.id, hospitalName: hospital.name, transactionCode };
}

function createFinanceService(pool, adminCodeSettingsService = null) {
  return {
    recordExternalLedgerEntry: (executor, payload) => recordExternalLedgerEntry(executor || pool, payload, adminCodeSettingsService),

    async getSummary(auth, query = {}) {
      const hospital = await resolveHospitalForAuth(pool, auth);
      const conditions = ["hospital_id = ?", "payment_status <> 'cancelled'"];
      const params = [hospital.id];

      if (query.from && /^\d{4}-\d{2}-\d{2}$/.test(query.from)) {
        conditions.push("entry_date >= ?");
        params.push(query.from);
      }
      if (query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to)) {
        conditions.push("entry_date <= ?");
        params.push(query.to);
      }

      const [rows] = await pool.execute(
        `SELECT
           COALESCE(SUM(CASE WHEN entry_type = 'credit' THEN amount ELSE 0 END), 0) AS total_credit,
           COALESCE(SUM(CASE WHEN entry_type = 'debit' THEN amount ELSE 0 END), 0) AS total_debit,
           COALESCE(SUM(CASE WHEN source_module = 'fund' AND entry_type = 'credit' THEN amount ELSE 0 END), 0) AS total_funds_added,
           COALESCE(SUM(CASE WHEN source_module = 'fund' AND entry_type = 'debit' THEN amount ELSE 0 END), 0) AS total_funds_withdrawn,
           COALESCE(SUM(CASE WHEN source_module = 'doctor' AND entry_type = 'credit' THEN amount ELSE 0 END), 0) AS doctor_fees,
           COALESCE(SUM(CASE WHEN source_module = 'pharmacist' AND entry_type = 'credit' THEN amount ELSE 0 END), 0) AS pharmacy_sales,
           COALESCE(SUM(CASE WHEN source_module = 'lab_technician' AND entry_type = 'credit' THEN amount ELSE 0 END), 0) AS lab_fees,
           COALESCE(SUM(CASE WHEN source_module = 'manual' AND entry_type = 'debit' THEN amount ELSE 0 END), 0) AS operating_expenses,
           COALESCE(SUM(CASE WHEN payment_status = 'pending' THEN amount ELSE 0 END), 0) AS pending_amount,
           COUNT(*) AS total_entries
         FROM hospital_expenses
         WHERE ${conditions.join(" AND ")}`,
        params,
      );

      const stats = rows[0] || {};
      const totalCredit = Number(stats.total_credit || 0);
      const totalDebit = Number(stats.total_debit || 0);
      const totalFundsAdded = Number(stats.total_funds_added || 0);
      const totalFundsWithdrawn = Number(stats.total_funds_withdrawn || 0);

      return {
        hospitalId: hospital.id,
        hospitalName: hospital.name,
        totalCredit,
        totalDebit,
        netBalance: Number((totalCredit - totalDebit).toFixed(2)),
        totalFundsAdded,
        totalFundsWithdrawn,
        fundBalance: Number((totalFundsAdded - totalFundsWithdrawn).toFixed(2)),
        doctorFees: Number(stats.doctor_fees || 0),
        pharmacySales: Number(stats.pharmacy_sales || 0),
        labFees: Number(stats.lab_fees || 0),
        operatingExpenses: Number(stats.operating_expenses || 0),
        pendingAmount: Number(stats.pending_amount || 0),
        totalEntries: Number(stats.total_entries || 0),
      };
    },

    async listFunds(auth, query = {}) {
      const hospital = await resolveHospitalForAuth(pool, auth);
      const conditions = ["hospital_id = ?"];
      const params = [hospital.id];

      if (query.entryType && VALID_ENTRY_TYPES.has(query.entryType)) {
        conditions.push("entry_type = ?");
        params.push(query.entryType);
      }
      if (query.category && String(query.category).trim() && query.category !== "all") {
        conditions.push("category = ?");
        params.push(String(query.category).trim());
      }
      if (query.status && ["active", "cancelled"].includes(query.status)) {
        conditions.push("status = ?");
        params.push(query.status);
      }
      if (query.from && /^\d{4}-\d{2}-\d{2}$/.test(query.from)) {
        conditions.push("entry_date >= ?");
        params.push(query.from);
      }
      if (query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to)) {
        conditions.push("entry_date <= ?");
        params.push(query.to);
      }
      if (query.search && String(query.search).trim()) {
        const like = `%${String(query.search).trim()}%`;
        conditions.push("(fund_code LIKE ? OR title LIKE ? OR category LIKE ? OR transaction_reference LIKE ?)");
        params.push(like, like, like, like);
      }

      const [rows] = await pool.execute(
        `SELECT * FROM hospital_funds
         WHERE ${conditions.join(" AND ")}
         ORDER BY entry_date DESC, created_at DESC`,
        params,
      );

      const activeCredits = rows
        .filter((row) => row.status === "active" && row.entry_type === "credit")
        .reduce((sum, row) => sum + Number(row.amount || 0), 0);
      const activeDebits = rows
        .filter((row) => row.status === "active" && row.entry_type === "debit")
        .reduce((sum, row) => sum + Number(row.amount || 0), 0);

      return {
        hospitalId: hospital.id,
        hospitalName: hospital.name,
        funds: rows.map(mapFundRow),
        totals: {
          credit: Number(activeCredits.toFixed(2)),
          debit: Number(activeDebits.toFixed(2)),
          balance: Number((activeCredits - activeDebits).toFixed(2)),
        },
      };
    },

    async createFund(auth, body = {}) {
      const hospital = await resolveHospitalForAuth(pool, auth);
      const actorId = String(auth?.user_id || auth?.id || "admin");
      const title = String(body.title || "").trim();
      const category = String(body.category || "").trim() || "Capital";
      if (!title) {
        const error = new Error("Fund title is required.");
        error.status = 400;
        throw error;
      }
      const entryType = VALID_ENTRY_TYPES.has(String(body.entryType || "").toLowerCase())
        ? String(body.entryType).toLowerCase()
        : "credit";
      const amount = parsePositiveAmount(body.amount, "Fund amount");
      const paymentMethod = VALID_FUND_PAYMENT_METHODS.has(String(body.paymentMethod || "").toLowerCase())
        ? String(body.paymentMethod).toLowerCase()
        : "bank_transfer";
      const entryDate = normalizeDate(body.entryDate);
      const transactionReference = body.transactionReference ? String(body.transactionReference).trim().slice(0, 191) : null;
      const description = body.description ? String(body.description).trim() : null;
      const fundId = randomUUID();

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const fundCode = adminCodeSettingsService && hospital.uuid
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            hospital.uuid,
            "fund",
            { table: "hospital_funds", column: "fund_code" },
          )
          : buildCode("FND");
        await connection.execute(
          `INSERT INTO hospital_funds (
             id, fund_code, hospital_id, hospital_name, title, category,
             entry_type, amount, payment_method, transaction_reference,
             entry_date, description, status, created_by, updated_by
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
          [
            fundId,
            fundCode,
            hospital.id,
            hospital.name,
            title.slice(0, 191),
            category.slice(0, 100),
            entryType,
            amount,
            paymentMethod,
            transactionReference,
            entryDate,
            description,
            actorId,
            actorId,
          ],
        );

        await recordExternalLedgerEntry(connection, {
          hospitalId: hospital.id,
          hospitalName: hospital.name,
          sourceModule: "fund",
          sourceId: fundId,
          sourceReference: fundCode,
          entryType,
          category,
          title,
          partyName: hospital.name,
          amount,
          paymentMethod,
          paymentStatus: "paid",
          transactionReference,
          entryDate,
          notes: description,
          actorId,
        }, adminCodeSettingsService);

        await connection.commit();
        const [rows] = await pool.execute("SELECT * FROM hospital_funds WHERE id = ? LIMIT 1", [fundId]);
        return mapFundRow(rows[0]);
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async updateFund(auth, fundId, body = {}) {
      const hospital = await resolveHospitalForAuth(pool, auth);
      const actorId = String(auth?.user_id || auth?.id || "admin");
      const title = String(body.title || "").trim();
      const category = String(body.category || "").trim() || "Capital";
      if (!title) {
        const error = new Error("Fund title is required.");
        error.status = 400;
        throw error;
      }
      const entryType = VALID_ENTRY_TYPES.has(String(body.entryType || "").toLowerCase())
        ? String(body.entryType).toLowerCase()
        : "credit";
      const amount = parsePositiveAmount(body.amount, "Fund amount");
      const paymentMethod = VALID_FUND_PAYMENT_METHODS.has(String(body.paymentMethod || "").toLowerCase())
        ? String(body.paymentMethod).toLowerCase()
        : "bank_transfer";
      const entryDate = normalizeDate(body.entryDate);
      const transactionReference = body.transactionReference ? String(body.transactionReference).trim().slice(0, 191) : null;
      const description = body.description ? String(body.description).trim() : null;

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [existing] = await connection.execute(
          "SELECT * FROM hospital_funds WHERE id = ? AND hospital_id = ? LIMIT 1 FOR UPDATE",
          [fundId, hospital.id],
        );
        if (!existing[0]) {
          const error = new Error("Fund record not found.");
          error.status = 404;
          throw error;
        }
        if (existing[0].status === "cancelled") {
          const error = new Error("Cancelled fund records cannot be edited.");
          error.status = 409;
          throw error;
        }

        await connection.execute(
          `UPDATE hospital_funds
           SET title = ?, category = ?, entry_type = ?, amount = ?,
               payment_method = ?, transaction_reference = ?, entry_date = ?,
               description = ?, updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [
            title.slice(0, 191),
            category.slice(0, 100),
            entryType,
            amount,
            paymentMethod,
            transactionReference,
            entryDate,
            description,
            actorId,
            fundId,
            hospital.id,
          ],
        );

        await connection.execute(
          `UPDATE hospital_expenses
           SET title = ?, category = ?, entry_type = ?, amount = ?,
               payment_method = ?, transaction_reference = ?, entry_date = ?,
               notes = ?, updated_by = ?
           WHERE source_module = 'fund' AND source_id = ? AND hospital_id = ?`,
          [
            title.slice(0, 191),
            category.slice(0, 100),
            entryType,
            amount,
            paymentMethod,
            transactionReference,
            entryDate,
            description,
            actorId,
            fundId,
            hospital.id,
          ],
        );

        await connection.commit();
        const [rows] = await pool.execute("SELECT * FROM hospital_funds WHERE id = ? LIMIT 1", [fundId]);
        return mapFundRow(rows[0]);
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async cancelFund(auth, fundId) {
      const hospital = await resolveHospitalForAuth(pool, auth);
      const actorId = String(auth?.user_id || auth?.id || "admin");

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [existing] = await connection.execute(
          "SELECT * FROM hospital_funds WHERE id = ? AND hospital_id = ? LIMIT 1 FOR UPDATE",
          [fundId, hospital.id],
        );
        if (!existing[0]) {
          const error = new Error("Fund record not found.");
          error.status = 404;
          throw error;
        }
        await connection.execute(
          "UPDATE hospital_funds SET status = 'cancelled', updated_by = ? WHERE id = ? AND hospital_id = ?",
          [actorId, fundId, hospital.id],
        );
        await connection.execute(
          "UPDATE hospital_expenses SET payment_status = 'cancelled', updated_by = ? WHERE source_module = 'fund' AND source_id = ? AND hospital_id = ?",
          [actorId, fundId, hospital.id],
        );
        await connection.commit();
        const [rows] = await pool.execute("SELECT * FROM hospital_funds WHERE id = ? LIMIT 1", [fundId]);
        return mapFundRow(rows[0]);
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async listExpenses(auth, query = {}) {
      const hospital = await resolveHospitalForAuth(pool, auth);
      const conditions = ["hospital_id = ?"];
      const params = [hospital.id];

      if (query.sourceModule && VALID_EXPENSE_SOURCES.has(query.sourceModule)) {
        conditions.push("source_module = ?");
        params.push(query.sourceModule);
      }
      if (query.entryType && VALID_ENTRY_TYPES.has(query.entryType)) {
        conditions.push("entry_type = ?");
        params.push(query.entryType);
      }
      if (query.paymentStatus && VALID_PAYMENT_STATUSES.has(query.paymentStatus)) {
        conditions.push("payment_status = ?");
        params.push(query.paymentStatus);
      }
      if (query.from && /^\d{4}-\d{2}-\d{2}$/.test(query.from)) {
        conditions.push("entry_date >= ?");
        params.push(query.from);
      }
      if (query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to)) {
        conditions.push("entry_date <= ?");
        params.push(query.to);
      }
      if (query.search && String(query.search).trim()) {
        const like = `%${String(query.search).trim()}%`;
        conditions.push(
          "(transaction_code LIKE ? OR title LIKE ? OR category LIKE ? OR party_name LIKE ? OR source_reference LIKE ? OR transaction_reference LIKE ?)",
        );
        params.push(like, like, like, like, like, like);
      }

      const [rows] = await pool.execute(
        `SELECT * FROM hospital_expenses
         WHERE ${conditions.join(" AND ")}
         ORDER BY entry_date ASC, created_at ASC`,
        params,
      );

      let runningBalance = 0;
      const withRunningBalance = rows.map((row) => {
        const mapped = mapExpenseRow(row);
        if (mapped.paymentStatus !== "cancelled") {
          runningBalance = Number(
            (runningBalance + (mapped.entryType === "credit" ? mapped.amount : -mapped.amount)).toFixed(2),
          );
        }
        return { ...mapped, runningBalance };
      });

      withRunningBalance.reverse();
      return {
        hospitalId: hospital.id,
        hospitalName: hospital.name,
        expenses: withRunningBalance,
      };
    },

    async createExpense(auth, body = {}) {
      const hospital = await resolveHospitalForAuth(pool, auth);
      const actorId = String(auth?.user_id || auth?.id || "admin");
      const title = String(body.title || "").trim();
      if (!title) {
        const error = new Error("Title / description is required.");
        error.status = 400;
        throw error;
      }

      const requestedSource = String(body.sourceModule || "manual").toLowerCase();
      const sourceModule = ["manual", "lab_technician"].includes(requestedSource) ? requestedSource : "manual";
      const entryType = sourceModule === "lab_technician"
        ? "credit"
        : VALID_ENTRY_TYPES.has(String(body.entryType || "").toLowerCase())
          ? String(body.entryType).toLowerCase()
          : "debit";
      const amount = parsePositiveAmount(body.amount, "Amount");
      const paymentStatus = VALID_PAYMENT_STATUSES.has(String(body.paymentStatus || "").toLowerCase())
        ? String(body.paymentStatus).toLowerCase()
        : "paid";
      const entryDate = normalizeDate(body.entryDate);
      const id = randomUUID();
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const transactionCode = adminCodeSettingsService && hospital.uuid
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            hospital.uuid,
            "expense",
            { table: "hospital_expenses", column: "transaction_code" },
          )
          : buildCode(sourceModule === "lab_technician" ? "LAB" : "EXP");
        await connection.execute(
          `INSERT INTO hospital_expenses (
             id, transaction_code, hospital_id, hospital_name,
             source_module, source_id, source_reference,
             entry_type, category, title, party_name,
             amount, payment_method, payment_status,
             transaction_reference, entry_date, notes,
             created_by, updated_by
           ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            transactionCode,
            hospital.id,
            hospital.name,
            sourceModule,
            body.sourceReference ? String(body.sourceReference).trim().slice(0, 100) : null,
            entryType,
            String(body.category || (sourceModule === "lab_technician" ? "Lab Report Fee" : "Operating Expense")).trim().slice(0, 100),
            title.slice(0, 191),
            body.partyName ? String(body.partyName).trim().slice(0, 191) : null,
            amount,
            body.paymentMethod ? String(body.paymentMethod).trim().slice(0, 40) : null,
            paymentStatus,
            body.transactionReference ? String(body.transactionReference).trim().slice(0, 191) : null,
            entryDate,
            body.notes ? String(body.notes).trim() : null,
            actorId,
            actorId,
          ],
        );
        await connection.commit();
        const [rows] = await pool.execute("SELECT * FROM hospital_expenses WHERE id = ? LIMIT 1", [id]);
        return mapExpenseRow(rows[0]);
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async updateExpense(auth, expenseId, body = {}) {
      const hospital = await resolveHospitalForAuth(pool, auth);
      const actorId = String(auth?.user_id || auth?.id || "admin");

      const [existing] = await pool.execute(
        "SELECT * FROM hospital_expenses WHERE id = ? AND hospital_id = ? LIMIT 1",
        [expenseId, hospital.id],
      );
      if (!existing[0]) {
        const error = new Error("Transaction record not found.");
        error.status = 404;
        throw error;
      }
      if (!["manual", "lab_technician"].includes(existing[0].source_module) || existing[0].source_id) {
        const error = new Error("Auto-synced records must be updated in their source module.");
        error.status = 409;
        throw error;
      }
      if (existing[0].payment_status === "cancelled") {
        const error = new Error("Cancelled records cannot be edited.");
        error.status = 409;
        throw error;
      }

      const title = String(body.title || "").trim();
      if (!title) {
        const error = new Error("Title / description is required.");
        error.status = 400;
        throw error;
      }
      const entryType = VALID_ENTRY_TYPES.has(String(body.entryType || "").toLowerCase())
        ? String(body.entryType).toLowerCase()
        : existing[0].entry_type;
      const amount = parsePositiveAmount(body.amount, "Amount");
      const paymentStatus = VALID_PAYMENT_STATUSES.has(String(body.paymentStatus || "").toLowerCase())
        ? String(body.paymentStatus).toLowerCase()
        : existing[0].payment_status;
      const entryDate = normalizeDate(body.entryDate, String(existing[0].entry_date).slice(0, 10));

      await pool.execute(
        `UPDATE hospital_expenses
         SET entry_type = ?, category = ?, title = ?, party_name = ?,
             source_reference = ?, amount = ?, payment_method = ?,
             payment_status = ?, transaction_reference = ?, entry_date = ?,
             notes = ?, updated_by = ?
         WHERE id = ? AND hospital_id = ?`,
        [
          entryType,
          String(body.category || existing[0].category).trim().slice(0, 100),
          title.slice(0, 191),
          body.partyName ? String(body.partyName).trim().slice(0, 191) : null,
          body.sourceReference ? String(body.sourceReference).trim().slice(0, 100) : null,
          amount,
          body.paymentMethod ? String(body.paymentMethod).trim().slice(0, 40) : null,
          paymentStatus,
          body.transactionReference ? String(body.transactionReference).trim().slice(0, 191) : null,
          entryDate,
          body.notes ? String(body.notes).trim() : null,
          actorId,
          expenseId,
          hospital.id,
        ],
      );

      const [rows] = await pool.execute("SELECT * FROM hospital_expenses WHERE id = ? LIMIT 1", [expenseId]);
      return mapExpenseRow(rows[0]);
    },

    async cancelExpense(auth, expenseId) {
      const hospital = await resolveHospitalForAuth(pool, auth);
      const actorId = String(auth?.user_id || auth?.id || "admin");

      const [existing] = await pool.execute(
        "SELECT * FROM hospital_expenses WHERE id = ? AND hospital_id = ? LIMIT 1",
        [expenseId, hospital.id],
      );
      if (!existing[0]) {
        const error = new Error("Transaction record not found.");
        error.status = 404;
        throw error;
      }
      if (!["manual", "lab_technician"].includes(existing[0].source_module) || existing[0].source_id) {
        const error = new Error("Auto-synced records must be cancelled from their source module.");
        error.status = 409;
        throw error;
      }

      await pool.execute(
        "UPDATE hospital_expenses SET payment_status = 'cancelled', updated_by = ? WHERE id = ? AND hospital_id = ?",
        [actorId, expenseId, hospital.id],
      );
      const [rows] = await pool.execute("SELECT * FROM hospital_expenses WHERE id = ? LIMIT 1", [expenseId]);
      return mapExpenseRow(rows[0]);
    },
  };
}

module.exports = { createFinanceService, recordExternalLedgerEntry };
