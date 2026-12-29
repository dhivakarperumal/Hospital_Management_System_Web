const { randomUUID } = require("node:crypto");

const PAYMENT_METHODS = ["cash", "upi", "card", "bank_transfer", "insurance"];
const BILLING_CATEGORIES = ["consultation", "lab", "pharmacy", "radiology", "procedure", "room", "other"];
const BILLING_TYPES = ["OP", "IP"];
const MAX_ITEMS = 100;
const MAX_MONEY_CENTS = 10000000000;

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function moneyToCents(value, label) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000000) {
    throw httpError(400, `${label} must be a valid non-negative amount.`);
  }
  return Math.round(amount * 100);
}

function roundPercent(value, label) {
  const percent = Number(value ?? 0);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw httpError(400, `${label} must be between 0 and 100.`);
  }
  return Math.round(percent * 1000) / 1000;
}

function normalizeItems(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_ITEMS) {
    throw httpError(400, `Add between 1 and ${MAX_ITEMS} billing items.`);
  }
  return items.map((item, index) => {
    const category = String(item?.category || "other").trim().toLowerCase();
    if (!BILLING_CATEGORIES.includes(category)) {
      throw httpError(400, `Billing item ${index + 1} has an invalid category.`);
    }
    const serviceName = String(item?.serviceName || "").trim().slice(0, 191);
    if (!serviceName) throw httpError(400, `Billing item ${index + 1} needs a service name.`);

    const quantityValue = Number(item?.quantity);
    if (!Number.isFinite(quantityValue) || quantityValue <= 0 || quantityValue > 1000000) {
      throw httpError(400, `Billing item ${index + 1} needs a valid quantity.`);
    }
    const quantityMilli = Math.round(quantityValue * 1000);
    const unitPriceCents = moneyToCents(item?.unitPrice, `Billing item ${index + 1} unit price`);
    const discountPercent = roundPercent(item?.discountPercent, `Billing item ${index + 1} discount`);
    const taxPercent = roundPercent(item?.taxPercent, `Billing item ${index + 1} tax`);
    const subtotalCents = Math.round((quantityMilli * unitPriceCents) / 1000);
    const discountCents = Math.round((subtotalCents * discountPercent) / 100);
    const taxCents = Math.round(((subtotalCents - discountCents) * taxPercent) / 100);
    if (![subtotalCents, discountCents, taxCents].every(Number.isSafeInteger) ||
      subtotalCents > MAX_MONEY_CENTS || discountCents > MAX_MONEY_CENTS || taxCents > MAX_MONEY_CENTS) {
      throw httpError(400, `Billing item ${index + 1} exceeds the maximum billable amount.`);
    }
    const sourceType = String(item?.sourceType || "manual").trim().toLowerCase();
    const sourceId = item?.sourceId === null || item?.sourceId === undefined
      ? null
      : String(item.sourceId).trim().slice(0, 64) || null;
    if (!["manual", "appointment", "lab", "pharmacy"].includes(sourceType)) {
      throw httpError(400, `Billing item ${index + 1} has an unsupported source.`);
    }
    if (sourceType !== "manual" && !sourceId) {
      throw httpError(400, `Billing item ${index + 1} is missing its source reference.`);
    }
    return {
      category,
      serviceName,
      quantity: quantityMilli / 1000,
      unitPrice: unitPriceCents / 100,
      discountPercent,
      taxPercent,
      subtotalCents,
      discountCents,
      taxCents,
      totalCents: subtotalCents - discountCents + taxCents,
      sourceType,
      sourceId,
      allowDuplicate: item?.allowDuplicate === true,
    };
  });
}

function totalItems(items) {
  const totals = items.reduce((sum, item) => ({
    subtotalCents: sum.subtotalCents + item.subtotalCents,
    discountCents: sum.discountCents + item.discountCents,
    taxCents: sum.taxCents + item.taxCents,
    totalCents: sum.totalCents + item.totalCents,
  }), { subtotalCents: 0, discountCents: 0, taxCents: 0, totalCents: 0 });
  if (Object.values(totals).some((value) => !Number.isSafeInteger(value) || value > MAX_MONEY_CENTS)) {
    throw httpError(400, "The bill total exceeds the maximum billable amount.");
  }
  return totals;
}

function amount(cents) {
  return (cents / 100).toFixed(2);
}

function scopeFor(actor, alias = "b") {
  if (actor.role === "superadmin") {
    if (!actor.branchId) return { sql: "1 = 1", values: [] };
    if (alias === "p" || alias === "u") {
      return { sql: `${alias}.hospital_id = ?`, values: [actor.branchId] };
    }
    return {
      sql: `${alias}.hospital_id = ? AND ${alias}.branch_id = ?`,
      values: [actor.branchId, actor.branchId],
    };
  }
  const branchId = Number(actor.branchId || actor.hospitalId);
  if (!Number.isSafeInteger(branchId) || branchId < 1) {
    throw httpError(403, "Your account is not associated with an authorized hospital branch.");
  }
  if (alias === "p" || alias === "u") {
    return { sql: `${alias}.hospital_id = ?`, values: [branchId] };
  }
  return {
    sql: `${alias}.hospital_id = ? AND ${alias}.branch_id = ?`,
    values: [branchId, branchId],
  };
}

function writeScope(actor, requestedBranchId) {
  const branchId = actor.role === "superadmin"
    ? Number(requestedBranchId || actor.branchId)
    : Number(actor.branchId || actor.hospitalId);
  if (!Number.isSafeInteger(branchId) || branchId < 1) {
    throw httpError(400, "Select an authorized hospital branch.");
  }
  if (actor.role !== "superadmin" && branchId !== Number(actor.branchId || actor.hospitalId)) {
    throw httpError(403, "You cannot create bills for another hospital branch.");
  }
  return branchId;
}

async function addAudit(executor, actor, branchId, patientId, entityType, entityId, action, details) {
  await executor.execute(
    `INSERT INTO billing_audit_logs
      (hospital_id, branch_id, patient_id, entity_type, entity_id, action, actor_user_id, actor_role, details)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      branchId,
      branchId,
      patientId || null,
      entityType,
      String(entityId),
      action,
      actor.userId,
      actor.role,
      details ? JSON.stringify(details) : null,
    ],
  );
}

async function readBill(executor, actor, billId) {
  const scope = scopeFor(actor, "b");
  const [rows] = await executor.execute(
    `SELECT b.*, h.shop_name AS branch_name, u.username AS doctor_name
     FROM billing_bills b
     INNER JOIN hospital_branches h ON h.id = b.branch_id
     LEFT JOIN users u ON u.user_id = b.doctor_id AND u.hospital_id = b.hospital_id
     WHERE b.id = ? AND ${scope.sql} LIMIT 1`,
    [billId, ...scope.values],
  );
  if (!rows[0]) return null;
  const bill = rows[0];
  if (actor.role === "doctor" && bill.doctor_id !== actor.userId) return null;
  const [items] = await executor.execute(
    `SELECT id, source_type, source_id, category, service_name, quantity, unit_price,
            discount_percent, tax_percent, line_subtotal, discount_amount, tax_amount, line_total
     FROM billing_items WHERE bill_id = ? AND hospital_id = ? ORDER BY created_at, id`,
    [bill.id, bill.hospital_id],
  );
  const [payments] = await executor.execute(
    `SELECT id, amount, payment_method, transaction_reference, status, received_by, created_at
     FROM billing_payments WHERE bill_id = ? AND hospital_id = ? ORDER BY created_at, id`,
    [bill.id, bill.hospital_id],
  );
  const [refunds] = await executor.execute(
    `SELECT id, payment_id, amount, reason, status, requested_by, reviewed_by,
            reviewed_at, review_notes, created_at, processed_at
     FROM billing_refunds WHERE bill_id = ? AND hospital_id = ? ORDER BY created_at DESC`,
    [bill.id, bill.hospital_id],
  );
  return {
    id: bill.id,
    invoiceNumber: bill.invoice_number,
    hospitalId: Number(bill.hospital_id),
    branchId: Number(bill.branch_id),
    branchName: bill.branch_name,
    patientId: bill.patient_id,
    patientCode: bill.patient_code,
    patientName: bill.patient_name,
    doctorId: bill.doctor_id,
    doctorName: bill.doctor_name,
    department: bill.department,
    billingType: bill.billing_type,
    admissionNumber: bill.admission_number,
    subtotal: bill.subtotal,
    discountTotal: bill.discount_total,
    taxTotal: bill.tax_total,
    totalAmount: bill.total_amount,
    amountPaid: bill.amount_paid,
    balanceDue: bill.balance_due,
    status: bill.status,
    isFinalInvoice: Boolean(bill.is_final_invoice),
    finalizedAt: bill.finalized_at,
    createdAt: bill.created_at,
    createdBy: bill.created_by,
    items: items.map((item) => ({
      id: item.id,
      sourceType: item.source_type,
      sourceId: item.source_id,
      category: item.category,
      serviceName: item.service_name,
      quantity: item.quantity,
      unitPrice: item.unit_price,
      discountPercent: item.discount_percent,
      taxPercent: item.tax_percent,
      subtotal: item.line_subtotal,
      discountAmount: item.discount_amount,
      taxAmount: item.tax_amount,
      total: item.line_total,
    })),
    payments: payments.map((payment) => ({
      id: payment.id,
      amount: payment.amount,
      method: payment.payment_method,
      reference: payment.transaction_reference,
      status: payment.status,
      receivedBy: payment.received_by,
      createdAt: payment.created_at,
    })),
    refunds: refunds.map((refund) => ({
      id: refund.id,
      paymentId: refund.payment_id,
      amount: refund.amount,
      reason: refund.reason,
      status: refund.status,
      requestedBy: refund.requested_by,
      reviewedBy: refund.reviewed_by,
      reviewedAt: refund.reviewed_at,
      reviewNotes: refund.review_notes,
      createdAt: refund.created_at,
      processedAt: refund.processed_at,
    })),
  };
}

function paymentStatus(totalCents, paidCents) {
  if (paidCents >= totalCents) return "paid";
  return paidCents > 0 ? "partial" : "unpaid";
}

function readDateRange(filters) {
  const parse = (value, label) => {
    if (value === undefined || value === null || value === "") return "";
    const date = String(value).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(Date.parse(`${date}T00:00:00Z`)) ||
      new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) {
      throw httpError(400, `${label} must be a valid date in YYYY-MM-DD format.`);
    }
    return date;
  };
  const from = parse(filters.from, "Start date");
  const to = parse(filters.to, "End date");
  if (from && to && from > to) throw httpError(400, "Start date cannot be after end date.");
  return { from, to };
}

function normalizePayment(payment, maxCents) {
  const amountCents = moneyToCents(payment?.amount, "Payment amount");
  if (!amountCents || amountCents > maxCents) {
    throw httpError(400, "Payment amount must be greater than zero and no more than the outstanding balance.");
  }
  const method = String(payment?.method || "").trim().toLowerCase();
  if (!PAYMENT_METHODS.includes(method)) {
    throw httpError(400, "Choose a valid payment method.");
  }
  return {
    amountCents,
    method,
    reference: String(payment?.reference || "").trim().slice(0, 191) || null,
  };
}

function createBillingService(pool) {
  async function getPatient(executor, branchId, patientId, forUpdate = false) {
    const [rows] = await executor.execute(
      `SELECT id, patient_uuid, patient_code, receipt_number, hospital_id, patient_type,
              first_name, last_name, mobile_number, email, patient_data
       FROM patients WHERE patient_uuid = ? AND hospital_id = ? LIMIT 1${forUpdate ? " FOR UPDATE" : ""}`,
      [patientId, branchId],
    );
    if (!rows[0]) throw httpError(404, "Patient was not found in this hospital branch.");
    return rows[0];
  }

  async function assertDoctorPatientAccess(executor, actor, patient) {
    if (actor.role !== "doctor") return;
    const [rows] = await executor.execute(
      `SELECT p.patient_uuid FROM patients p
       WHERE p.patient_uuid = ? AND p.hospital_id = ?
         AND (
           JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.doctorId')) = ?
           OR EXISTS (SELECT 1 FROM appointments a WHERE a.hospital_id = p.hospital_id
             AND a.patient_id = p.patient_uuid AND a.doctor_id = ?)
         )
       LIMIT 1`,
      [patient.patient_uuid, patient.hospital_id, actor.userId, actor.userId],
    );
    if (!rows[0]) throw httpError(404, "Patient was not found in your assigned caseload.");
  }

  async function validateSource(executor, branchId, patient, item) {
    if (!item.sourceId || item.sourceType === "manual") return;
    let query;
    let values;
    if (item.sourceType === "lab") {
      query = `SELECT i.id FROM lab_test_assignment_items i
               INNER JOIN lab_test_assignments a ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
               WHERE i.id = ? AND i.hospital_id = ? AND a.patient_id = ? LIMIT 1 FOR UPDATE`;
      values = [item.sourceId, branchId, patient.patient_uuid];
    } else if (item.sourceType === "appointment") {
      query = `SELECT id FROM appointments
               WHERE id = ? AND hospital_id = ? AND branch_id = ? AND patient_id = ? LIMIT 1 FOR UPDATE`;
      values = [item.sourceId, branchId, branchId, patient.patient_uuid];
    } else {
      const patientReferences = [patient.patient_uuid, patient.patient_code, patient.receipt_number]
        .filter(Boolean);
      query = `SELECT oi.id FROM pharmacy_order_items oi
               INNER JOIN pharmacy_orders o ON o.id = oi.pharmacy_order_id
               INNER JOIN prescriptions p ON p.id = o.prescription_id
               INNER JOIN users u ON u.id = o.pharmacist_id
               WHERE o.id = ? AND u.hospital_id = ? AND o.billing_bill_id IS NULL
                 AND o.order_status IN ('confirmed','dispensed') AND o.balance_due > 0
                 AND p.patient_id IN (${patientReferences.map(() => "?").join(",")})
               LIMIT 1 FOR UPDATE`;
      values = [item.sourceId, branchId, ...patientReferences];
    }
    const [sources] = await executor.execute(query, values);
    if (!sources[0]) throw httpError(404, "The linked service was not found for this patient and hospital.");
    if (!item.allowDuplicate) {
      const [existing] = await executor.execute(
        `SELECT id FROM billing_items
         WHERE hospital_id = ? AND source_type = ? AND source_id = ?
           AND EXISTS (SELECT 1 FROM billing_bills b WHERE b.id = billing_items.bill_id
             AND b.hospital_id = billing_items.hospital_id AND b.status <> 'cancelled')
         LIMIT 1 FOR UPDATE`,
        [branchId, item.sourceType, item.sourceId],
      );
      if (existing[0]) {
        throw httpError(409, "This service has already been billed. Allow duplicate billing only when authorized.");
      }
    }
  }

  async function insertItems(executor, actor, branchId, patient, billId, items) {
    const seen = new Set();
    for (const item of items) {
      const sourceKey = item.sourceId ? `${item.sourceType}:${item.sourceId}` : "";
      const manualKey = item.sourceType === "manual"
        ? `manual:${item.category}:${item.serviceName.toLowerCase()}`
        : "";
      const duplicateKey = sourceKey || manualKey;
      if (duplicateKey && seen.has(duplicateKey) && !item.allowDuplicate) {
        throw httpError(409, "The same service appears more than once in this bill.");
      }
      if (duplicateKey) seen.add(duplicateKey);
      await validateSource(executor, branchId, patient, item);
      if (manualKey && !item.allowDuplicate) {
        const [existingService] = await executor.execute(
          `SELECT bi.id FROM billing_items bi
           INNER JOIN billing_bills b ON b.id = bi.bill_id AND b.hospital_id = bi.hospital_id
           WHERE bi.hospital_id = ? AND bi.patient_id = ? AND bi.category = ?
             AND LOWER(bi.service_name) = ? AND b.status <> 'cancelled'
           LIMIT 1 FOR UPDATE`,
          [branchId, patient.patient_uuid, item.category, item.serviceName.toLowerCase()],
        );
        if (existingService[0]) {
          throw httpError(409, "This service was already billed for the patient. Allow duplicate billing only when authorized.");
        }
      }
      await executor.execute(
        `INSERT INTO billing_items
          (id, bill_id, hospital_id, branch_id, patient_id, source_type, source_id, duplicate_allowed,
           category, service_name, quantity, unit_price, discount_percent, tax_percent,
           line_subtotal, discount_amount, tax_amount, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(), billId, branchId, branchId, patient.patient_uuid, item.sourceType,
          item.sourceId, item.allowDuplicate, item.category, item.serviceName, item.quantity,
          item.unitPrice, item.discountPercent, item.taxPercent, amount(item.subtotalCents),
          amount(item.discountCents), amount(item.taxCents), amount(item.totalCents),
        ],
      );
      if (item.sourceType === "pharmacy") {
        const [linkResult] = await executor.execute(
          `UPDATE pharmacy_orders
           SET billing_bill_id = ?, balance_due = 0, payment_status = 'billed', updated_by = ?
           WHERE id = ? AND billing_bill_id IS NULL`,
          [billId, actor.userId, item.sourceId],
        );
        if (linkResult.affectedRows !== 1) {
          throw httpError(409, "This pharmacy order is already linked to a bill.");
        }
      }
    }
    await addAudit(executor, actor, branchId, patient.patient_uuid, "bill", billId, "items_added", {
      itemCount: items.length,
      categories: [...new Set(items.map((item) => item.category))],
    });
  }

  async function allocateInvoiceNumber(executor, branchId) {
    const year = new Date().getFullYear();
    await executor.execute(
      `INSERT INTO billing_sequences (hospital_id, branch_id, sequence_year, last_number)
       VALUES (?, ?, ?, 0)
       ON DUPLICATE KEY UPDATE last_number = last_number`,
      [branchId, branchId, year],
    );
    const [rows] = await executor.execute(
      `SELECT last_number FROM billing_sequences
       WHERE hospital_id = ? AND branch_id = ? AND sequence_year = ? FOR UPDATE`,
      [branchId, branchId, year],
    );
    const nextNumber = Number(rows[0].last_number) + 1;
    await executor.execute(
      `UPDATE billing_sequences SET last_number = ?
       WHERE hospital_id = ? AND branch_id = ? AND sequence_year = ?`,
      [nextNumber, branchId, branchId, year],
    );
    return `INV-${year}-${String(branchId).padStart(3, "0")}-${String(nextNumber).padStart(6, "0")}`;
  }

  async function maybeInsertInitialPayment(executor, actor, bill, payment) {
    if (!payment) return 0;
    if (moneyToCents(payment.amount, "Payment amount") === 0) return 0;
    const totalCents = moneyToCents(bill.total_amount, "Bill total");
    const normalized = normalizePayment(payment, totalCents);
    const paymentId = randomUUID();
    await executor.execute(
      `INSERT INTO billing_payments
        (id, bill_id, hospital_id, branch_id, patient_id, amount, payment_method,
         transaction_reference, received_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        paymentId, bill.id, bill.hospital_id, bill.branch_id, bill.patient_id,
        amount(normalized.amountCents), normalized.method, normalized.reference, actor.userId,
      ],
    );
    await addAudit(executor, actor, Number(bill.branch_id), bill.patient_id, "payment", paymentId, "collected", {
      billId: bill.id,
      amount: amount(normalized.amountCents),
      method: normalized.method,
      reference: normalized.reference,
    });
    return normalized.amountCents;
  }

  async function updateBillTotals(executor, billId, branchId, patientId, totals, paidCents, finalizedAt) {
    const balanceCents = Math.max(0, totals.totalCents - paidCents);
    await executor.execute(
      `UPDATE billing_bills
       SET subtotal = ?, discount_total = ?, tax_total = ?, total_amount = ?,
           amount_paid = ?, balance_due = ?, status = ?, finalized_at = COALESCE(?, finalized_at)
       WHERE id = ? AND hospital_id = ? AND patient_id = ?`,
      [
        amount(totals.subtotalCents), amount(totals.discountCents), amount(totals.taxCents),
        amount(totals.totalCents), amount(paidCents), amount(balanceCents),
        paymentStatus(totals.totalCents, paidCents), finalizedAt || null, billId, branchId, patientId,
      ],
    );
  }

  return {
    async searchPatients(actor, search) {
      const scope = scopeFor(actor, "p");
      const query = String(search || "").trim().slice(0, 100);
      if (query.length < 2) return { patients: [] };
      const pattern = `%${query}%`;
      const doctorFilter = actor.role === "doctor"
        ? ` AND (
            JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.doctorId')) = ?
            OR EXISTS (SELECT 1 FROM appointments a WHERE a.hospital_id = p.hospital_id
              AND a.patient_id = p.patient_uuid AND a.doctor_id = ?)
          )`
        : "";
      const values = [pattern, pattern, pattern, pattern, ...scope.values];
      if (doctorFilter) values.push(actor.userId, actor.userId);
      const [rows] = await pool.execute(
        `SELECT p.patient_uuid, p.patient_code, p.receipt_number, p.first_name, p.last_name,
                p.mobile_number, p.email, p.patient_type, p.clinical_status,
                p.patient_data, p.hospital_id
         FROM patients p
         WHERE (p.patient_uuid LIKE ? OR p.patient_code LIKE ? OR p.receipt_number LIKE ? OR p.mobile_number LIKE ?
            OR CONCAT_WS(' ', p.first_name, p.last_name) LIKE ?)
           AND ${scope.sql}${doctorFilter}
         ORDER BY p.updated_at DESC LIMIT 15`,
        [pattern, ...values],
      );
      return {
        patients: rows.map((patient) => ({
          id: patient.patient_uuid,
          patientCode: patient.patient_code,
          receiptNumber: patient.receipt_number,
          firstName: patient.first_name,
          lastName: patient.last_name,
          name: `${patient.first_name} ${patient.last_name}`.trim(),
          mobileNumber: patient.mobile_number,
          email: patient.email,
          patientType: patient.patient_type,
          status: patient.clinical_status,
          hospitalId: Number(patient.hospital_id),
        })),
      };
    },

    async options(actor) {
      if (!actor.branchId && actor.role === "superadmin") {
        throw httpError(400, "Select a hospital branch to load billing options.");
      }
      const scope = scopeFor(actor, "u");
      const [doctors] = await pool.execute(
        `SELECT u.user_id AS id, COALESCE(NULLIF(CONCAT_WS(' ', e.first_name, e.last_name), ''), u.username) AS name,
                e.department
         FROM users u
         LEFT JOIN hospital_employees e ON e.user_id = u.id AND e.deleted_at IS NULL
         WHERE u.status = 'active' AND (LOWER(u.role) = 'doctor' OR LOWER(e.login_role) = 'doctor')
           AND (e.id IS NULL OR (e.account_status = 'active' AND e.employment_status = 'Active'))
           AND ${scope.sql}
         ORDER BY name`,
        scope.values,
      );
      const [departments] = await pool.execute(
        `SELECT DISTINCT department FROM hospital_employees
         WHERE user_id IN (SELECT id FROM users WHERE hospital_id = ?)
           AND deleted_at IS NULL AND department IS NOT NULL AND TRIM(department) <> ''
         ORDER BY department`,
        [actor.branchId || actor.hospitalId],
      );
      return {
        doctors,
        departments: departments.map((row) => row.department),
        billingTypes: BILLING_TYPES,
        categories: BILLING_CATEGORIES,
        paymentMethods: PAYMENT_METHODS,
      };
    },

    async integrations(actor, patientId) {
      const scope = scopeFor(actor, "p");
      const branchId = Number(actor.branchId || actor.hospitalId);
      if (scope.sql === "1 = 1" && !branchId) throw httpError(400, "Select a hospital branch first.");
      const patient = await getPatient(pool, branchId, patientId);
      await assertDoctorPatientAccess(pool, actor, patient);
      const [labItems] = await pool.execute(
        `SELECT i.id, t.test_name, d.name AS department, i.sample_type, i.status, i.required_date
         FROM lab_test_assignment_items i
         INNER JOIN lab_test_assignments a ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
         INNER JOIN lab_test_catalog t ON t.id = i.lab_test_id AND t.hospital_id = i.hospital_id
         INNER JOIN lab_test_departments d ON d.id = i.lab_department_id AND d.hospital_id = i.hospital_id
         WHERE i.hospital_id = ? AND a.patient_id = ?
           AND NOT EXISTS (SELECT 1 FROM billing_items bi
             INNER JOIN billing_bills bb ON bb.id = bi.bill_id AND bb.hospital_id = bi.hospital_id
             WHERE bi.hospital_id = i.hospital_id AND bi.source_type = 'lab'
               AND bi.source_id = CAST(i.id AS CHAR) AND bb.status <> 'cancelled')
         ORDER BY i.created_at DESC LIMIT 100`,
        [branchId, patient.patient_uuid],
      );
      const patientRefs = [patient.patient_uuid, patient.patient_code, patient.receipt_number].filter(Boolean);
      let pharmacyOrders = [];
      if (patientRefs.length) {
        const [orders] = await pool.execute(
          `SELECT o.id, o.invoice_number, o.order_date, o.total_amount, o.amount_paid, o.balance_due,
                  o.payment_status, o.order_status
           FROM pharmacy_orders o
           INNER JOIN prescriptions pr ON pr.id = o.prescription_id
           INNER JOIN users u ON u.id = o.pharmacist_id
           WHERE u.hospital_id = ? AND pr.patient_id IN (${patientRefs.map(() => "?").join(",")})
             AND o.order_status IN ('confirmed','dispensed') AND o.balance_due > 0
             AND o.billing_bill_id IS NULL
             AND NOT EXISTS (SELECT 1 FROM billing_items bi
               INNER JOIN billing_bills bb ON bb.id = bi.bill_id AND bb.hospital_id = bi.hospital_id
               WHERE bi.hospital_id = u.hospital_id AND bi.source_type = 'pharmacy'
                 AND bi.source_id = o.id AND bb.status <> 'cancelled')
           ORDER BY o.order_date DESC LIMIT 100`,
          [branchId, ...patientRefs],
        );
        pharmacyOrders = orders.map((order) => ({
          id: order.id,
          invoiceNumber: order.invoice_number,
          orderDate: order.order_date,
          totalAmount: order.total_amount,
          amountPaid: order.amount_paid,
          balanceDue: order.balance_due,
          paymentStatus: order.payment_status,
          orderStatus: order.order_status,
        }));
      }
      const [appointments] = await pool.execute(
        `SELECT a.id, a.appointment_code, a.department_id, a.consultation_fee, a.total_amount,
                a.payment_status, a.appointment_date
         FROM appointments a
         WHERE a.hospital_id = ? AND a.branch_id = ? AND a.patient_id = ?
           AND a.payment_status = 'Pending'
           AND NOT EXISTS (SELECT 1 FROM billing_items bi
             INNER JOIN billing_bills bb ON bb.id = bi.bill_id AND bb.hospital_id = bi.hospital_id
             WHERE bi.hospital_id = a.hospital_id AND bi.source_type = 'appointment'
               AND bi.source_id = a.id AND bb.status <> 'cancelled')
         ORDER BY a.appointment_date DESC LIMIT 100`,
        [branchId, branchId, patient.patient_uuid],
      );
      return {
        labItems: labItems.map((item) => ({
          id: String(item.id),
          serviceName: item.test_name,
          department: item.department,
          sampleType: item.sample_type,
          status: item.status,
          dueDate: item.required_date,
          unitPrice: 0,
        })),
        pharmacyOrders,
        appointments: appointments.map((item) => ({
          id: item.id,
          serviceName: `Consultation ${item.appointment_code}`,
          department: item.department_id,
          date: item.appointment_date,
          unitPrice: item.total_amount || item.consultation_fee || 0,
        })),
      };
    },

    async create(actor, body = {}) {
      const branchId = writeScope(actor, body.branchId);
      const patientId = String(body.patientId || "").trim();
      if (!patientId) throw httpError(400, "Select a patient.");
      const billingType = String(body.billingType || "OP").toUpperCase();
      if (!BILLING_TYPES.includes(billingType)) throw httpError(400, "Choose OP or IP billing.");
      const admissionNumber = String(body.admissionNumber || "").trim().slice(0, 64) || null;
      if (billingType === "IP" && !admissionNumber) {
        throw httpError(400, "An admission number is required for inpatient billing.");
      }
      const items = normalizeItems(body.items);
      const totals = totalItems(items);
      if (totals.totalCents <= 0) throw httpError(400, "The bill total must be greater than zero.");
      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const patient = await getPatient(connection, branchId, patientId, true);
        const doctorId = String(body.doctorId || "").trim().slice(0, 255) || null;
        if (doctorId) {
          const [doctors] = await connection.execute(
            `SELECT u.user_id FROM users u
             WHERE u.user_id = ? AND u.hospital_id = ? AND u.status = 'active'
               AND (LOWER(u.role) = 'doctor' OR EXISTS (
                 SELECT 1 FROM hospital_employees e
                 WHERE e.user_id = u.id AND e.deleted_at IS NULL
                   AND e.account_status = 'active' AND e.employment_status = 'Active'
                   AND LOWER(e.login_role) = 'doctor'
               ))
             LIMIT 1`,
            [doctorId, branchId],
          );
          if (!doctors[0]) throw httpError(400, "Select a doctor from this hospital branch.");
        }
        if (billingType === "IP") {
          const [existing] = await connection.execute(
            `SELECT id FROM billing_bills WHERE hospital_id = ? AND branch_id = ?
             AND patient_id = ? AND billing_type = 'IP' AND admission_number = ? AND status <> 'cancelled'
             LIMIT 1 FOR UPDATE`,
            [branchId, branchId, patient.patient_uuid, admissionNumber],
          );
          if (existing[0]) {
            throw httpError(409, "This admission already has an active bill. Add charges to that ongoing bill.");
          }
        }
        const invoiceNumber = await allocateInvoiceNumber(connection, branchId);
        const [billResult] = await connection.execute(
          `INSERT INTO billing_bills
            (invoice_number, hospital_id, branch_id, patient_id, patient_code, patient_name,
             doctor_id, department, billing_type, admission_number, subtotal, discount_total,
             tax_total, total_amount, balance_due, status, is_final_invoice, finalized_at, created_by, updated_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unpaid', ?, ?, ?, ?)`,
          [
            invoiceNumber, branchId, branchId, patient.patient_uuid, patient.patient_code,
            `${patient.first_name} ${patient.last_name}`.trim(), doctorId,
            String(body.department || "").trim().slice(0, 191) || null, billingType, admissionNumber,
            amount(totals.subtotalCents), amount(totals.discountCents), amount(totals.taxCents),
            amount(totals.totalCents), amount(totals.totalCents), billingType === "OP",
            billingType === "OP" ? new Date() : null, actor.userId, actor.userId,
          ],
        );
        const billId = billResult.insertId;
        await insertItems(connection, actor, branchId, patient, billId, items);
        const billHeader = {
          id: billId,
          hospital_id: branchId,
          branch_id: branchId,
          patient_id: patient.patient_uuid,
          total_amount: amount(totals.totalCents),
        };
        const paidCents = await maybeInsertInitialPayment(connection, actor, billHeader, body.initialPayment);
        await updateBillTotals(connection, billId, branchId, patient.patient_uuid, totals, paidCents, null);
        await addAudit(connection, actor, branchId, patient.patient_uuid, "bill", billId, "created", {
          invoiceNumber,
          billingType,
          itemCount: items.length,
          totalAmount: amount(totals.totalCents),
        });
        await connection.commit();
        transactionStarted = false;
        return await readBill(pool, actor, billId);
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") {
          throw httpError(409, "An active inpatient bill already exists for this admission.");
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async appendItems(actor, billId, body = {}) {
      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const scope = scopeFor(actor, "b");
        const [rows] = await connection.execute(
          `SELECT b.*, p.patient_code, p.receipt_number FROM billing_bills b
           INNER JOIN patients p ON p.patient_uuid = b.patient_id AND p.hospital_id = b.hospital_id
           WHERE b.id = ? AND ${scope.sql} LIMIT 1 FOR UPDATE`,
          [billId, ...scope.values],
        );
        const bill = rows[0];
        if (!bill) throw httpError(404, "Bill was not found.");
        if (bill.billing_type !== "IP" || bill.is_final_invoice || bill.status === "cancelled") {
          throw httpError(409, "Only an active inpatient bill can receive additional charges.");
        }
        const items = normalizeItems(body.items);
        const patient = {
          patient_uuid: bill.patient_id,
          patient_code: bill.patient_code,
          receipt_number: bill.receipt_number,
        };
        await insertItems(connection, actor, Number(bill.branch_id), patient, bill.id, items);
        const [allItems] = await connection.execute(
          `SELECT line_subtotal, discount_amount, tax_amount, line_total FROM billing_items
           WHERE bill_id = ? AND hospital_id = ?`,
          [bill.id, bill.hospital_id],
        );
        const totals = allItems.reduce((sum, item) => ({
          subtotalCents: sum.subtotalCents + moneyToCents(item.line_subtotal, "Subtotal"),
          discountCents: sum.discountCents + moneyToCents(item.discount_amount, "Discount"),
          taxCents: sum.taxCents + moneyToCents(item.tax_amount, "Tax"),
          totalCents: sum.totalCents + moneyToCents(item.line_total, "Line total"),
        }), { subtotalCents: 0, discountCents: 0, taxCents: 0, totalCents: 0 });
        if (Object.values(totals).some((value) => !Number.isSafeInteger(value) || value > MAX_MONEY_CENTS)) {
          throw httpError(400, "The bill total exceeds the maximum billable amount.");
        }
        await updateBillTotals(
          connection,
          bill.id,
          Number(bill.branch_id),
          bill.patient_id,
          totals,
          moneyToCents(bill.amount_paid, "Amount paid"),
          null,
        );
        await connection.commit();
        transactionStarted = false;
        return await readBill(pool, actor, bill.id);
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async get(actor, billId) {
      return readBill(pool, actor, billId);
    },

    async list(actor, filters = {}) {
      const page = Math.max(1, Math.min(1000000, Number.parseInt(filters.page, 10) || 1));
      const pageSize = Math.max(1, Math.min(100, Number.parseInt(filters.pageSize, 10) || 20));
      const { from, to } = readDateRange(filters);
      const scope = scopeFor(actor, "b");
      const clauses = [scope.sql];
      const values = [...scope.values];
      const search = String(filters.search || "").trim().slice(0, 100);
      if (search) {
        clauses.push("(b.invoice_number LIKE ? OR b.patient_name LIKE ? OR b.patient_code LIKE ? OR b.admission_number LIKE ?)");
        values.push(...Array(4).fill(`%${search}%`));
      }
      const status = String(filters.status || "").toLowerCase();
      if (["unpaid", "partial", "paid", "cancelled"].includes(status)) {
        clauses.push("b.status = ?");
        values.push(status);
      }
      const billingType = String(filters.billingType || "").toUpperCase();
      if (BILLING_TYPES.includes(billingType)) {
        clauses.push("b.billing_type = ?");
        values.push(billingType);
      }
      if (from) {
        clauses.push("DATE(b.created_at) >= ?");
        values.push(from);
      }
      if (to) {
        clauses.push("DATE(b.created_at) <= ?");
        values.push(to);
      }
      if (actor.role === "doctor") {
        clauses.push("b.doctor_id = ?");
        values.push(actor.userId);
      }
      const where = clauses.join(" AND ");
      const [counts] = await pool.execute(
        `SELECT COUNT(*) AS total FROM billing_bills b WHERE ${where}`,
        values,
      );
      const offset = (page - 1) * pageSize;
      const [rows] = await pool.execute(
        `SELECT b.id, b.invoice_number, b.patient_id, b.patient_code, b.patient_name,
                b.billing_type, b.admission_number, b.department, b.total_amount, b.amount_paid,
                b.balance_due, b.status, b.is_final_invoice, b.created_at, h.shop_name AS branch_name
         FROM billing_bills b
         INNER JOIN hospital_branches h ON h.id = b.branch_id
         WHERE ${where} ORDER BY b.created_at DESC, b.invoice_number DESC LIMIT ? OFFSET ?`,
        [...values, pageSize, offset],
      );
      const total = Number(counts[0].total);
      return {
        bills: rows.map((row) => ({
          id: row.id,
          invoiceNumber: row.invoice_number,
          patientId: row.patient_id,
          patientCode: row.patient_code,
          patientName: row.patient_name,
          billingType: row.billing_type,
          admissionNumber: row.admission_number,
          department: row.department,
          totalAmount: row.total_amount,
          amountPaid: row.amount_paid,
          balanceDue: row.balance_due,
          status: row.status,
          isFinalInvoice: Boolean(row.is_final_invoice),
          createdAt: row.created_at,
          branchName: row.branch_name,
        })),
        pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      };
    },

    async dashboard(actor, filters = {}) {
      const { from, to } = readDateRange(filters);
      const scope = scopeFor(actor, "b");
      const billClauses = [scope.sql, "b.status <> 'cancelled'"];
      const billValues = [...scope.values];
      if (from) {
        billClauses.push("DATE(b.created_at) >= ?");
        billValues.push(from);
      }
      if (to) {
        billClauses.push("DATE(b.created_at) <= ?");
        billValues.push(to);
      }
      if (actor.role === "doctor") {
        billClauses.push("b.doctor_id = ?");
        billValues.push(actor.userId);
      }
      const billWhere = billClauses.join(" AND ");
      const [bills] = await pool.execute(
        `SELECT COALESCE(SUM(b.total_amount), 0) AS total_revenue,
                COALESCE(SUM(CASE WHEN b.status IN ('unpaid','partial') THEN b.balance_due ELSE 0 END), 0) AS pending_amount,
                SUM(CASE WHEN b.status = 'paid' THEN 1 ELSE 0 END) AS paid_bills,
                SUM(CASE WHEN b.status IN ('unpaid','partial') THEN 1 ELSE 0 END) AS unpaid_bills,
                COALESCE(SUM(CASE WHEN b.billing_type = 'OP' THEN b.total_amount ELSE 0 END), 0) AS op_revenue,
                COALESCE(SUM(CASE WHEN b.billing_type = 'IP' THEN b.total_amount ELSE 0 END), 0) AS ip_revenue
         FROM billing_bills b WHERE ${billWhere}`,
        billValues,
      );
      const paymentScope = scopeFor(actor, "p");
      const paymentClauses = [paymentScope.sql, "p.status IN ('completed','partially_refunded','refunded')", "DATE(p.created_at) = CURRENT_DATE"];
      const paymentValues = [...paymentScope.values];
      if (actor.role === "doctor") {
        paymentClauses.push("EXISTS (SELECT 1 FROM billing_bills b WHERE b.id = p.bill_id AND b.hospital_id = p.hospital_id AND b.doctor_id = ?)");
        paymentValues.push(actor.userId);
      }
      const [todayPayments] = await pool.execute(
        `SELECT COALESCE(SUM(p.amount), 0) AS collection
         FROM billing_payments p WHERE ${paymentClauses.join(" AND ")}`,
        paymentValues,
      );
      const refundScope = scopeFor(actor, "r");
      const refundClauses = [refundScope.sql, "r.status = 'processed'", "DATE(r.processed_at) = CURRENT_DATE"];
      const refundValues = [...refundScope.values];
      if (actor.role === "doctor") {
        refundClauses.push("EXISTS (SELECT 1 FROM billing_bills b WHERE b.id = r.bill_id AND b.hospital_id = r.hospital_id AND b.doctor_id = ?)");
        refundValues.push(actor.userId);
      }
      const [todayRefunds] = await pool.execute(
        `SELECT COALESCE(SUM(r.amount), 0) AS refunds
         FROM billing_refunds r WHERE ${refundClauses.join(" AND ")}`,
        refundValues,
      );
      const summary = bills[0];
      return {
        totalRevenue: summary.total_revenue,
        todayCollection: Math.max(0, Number(todayPayments[0].collection) - Number(todayRefunds[0].refunds)),
        pendingAmount: summary.pending_amount,
        paidBills: Number(summary.paid_bills || 0),
        unpaidBills: Number(summary.unpaid_bills || 0),
        opRevenue: summary.op_revenue,
        ipRevenue: summary.ip_revenue,
      };
    },

    async collectPayment(actor, billId, body = {}) {
      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const scope = scopeFor(actor, "b");
        const [rows] = await connection.execute(
          `SELECT * FROM billing_bills b WHERE b.id = ? AND ${scope.sql} LIMIT 1 FOR UPDATE`,
          [billId, ...scope.values],
        );
        const bill = rows[0];
        if (!bill) throw httpError(404, "Bill was not found.");
        if (bill.status === "cancelled") throw httpError(409, "Cancelled bills cannot accept payments.");
        const normalized = normalizePayment(body, moneyToCents(bill.balance_due, "Outstanding balance"));
        const paymentId = randomUUID();
        await connection.execute(
          `INSERT INTO billing_payments
            (id, bill_id, hospital_id, branch_id, patient_id, amount, payment_method,
             transaction_reference, received_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            paymentId, bill.id, bill.hospital_id, bill.branch_id, bill.patient_id,
            amount(normalized.amountCents), normalized.method, normalized.reference, actor.userId,
          ],
        );
        const totalCents = moneyToCents(bill.total_amount, "Bill total");
        const paidCents = moneyToCents(bill.amount_paid, "Amount paid") + normalized.amountCents;
        const balanceCents = Math.max(0, totalCents - paidCents);
        await connection.execute(
          `UPDATE billing_bills SET amount_paid = ?, balance_due = ?, status = ?, updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [
            amount(paidCents), amount(balanceCents), paymentStatus(totalCents, paidCents),
            actor.userId, bill.id, bill.hospital_id,
          ],
        );
        await addAudit(connection, actor, Number(bill.branch_id), bill.patient_id, "payment", paymentId, "collected", {
          billId,
          amount: amount(normalized.amountCents),
          method: normalized.method,
          reference: normalized.reference,
        });
        await connection.commit();
        transactionStarted = false;
        return await readBill(pool, actor, billId);
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async cancel(actor, billId, body = {}) {
      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const scope = scopeFor(actor, "b");
        const [rows] = await connection.execute(
          `SELECT * FROM billing_bills b WHERE b.id = ? AND ${scope.sql} LIMIT 1 FOR UPDATE`,
          [billId, ...scope.values],
        );
        const bill = rows[0];
        if (!bill) throw httpError(404, "Bill was not found.");
        if (bill.status === "cancelled") throw httpError(409, "This bill is already cancelled.");
        if (Number(bill.amount_paid) > 0) {
          throw httpError(409, "A bill with collected payments must be refunded before it can be cancelled.");
        }
        const reason = String(body.reason || "").trim().slice(0, 500);
        if (!reason) throw httpError(400, "Provide a reason to cancel this bill.");
        await connection.execute(
          `UPDATE billing_bills SET status = 'cancelled', updated_by = ? WHERE id = ? AND hospital_id = ?`,
          [actor.userId, bill.id, bill.hospital_id],
        );
        await connection.execute(
          `UPDATE pharmacy_orders
           SET billing_bill_id = NULL,
               balance_due = GREATEST(total_amount - amount_paid, 0),
               payment_status = CASE
                 WHEN total_amount <= amount_paid THEN 'paid'
                 WHEN amount_paid > 0 THEN 'partial'
                 ELSE 'unpaid'
               END,
               updated_by = ?
           WHERE billing_bill_id = ?`,
          [actor.userId, bill.id],
        );
        await addAudit(connection, actor, Number(bill.branch_id), bill.patient_id, "bill", bill.id, "cancelled", { reason });
        await connection.commit();
        transactionStarted = false;
        return await readBill(pool, actor, billId);
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async finalizeAdmission(actor, body = {}) {
      const branchId = writeScope(actor, body.branchId);
      const patientId = String(body.patientId || "").trim();
      const admissionNumber = String(body.admissionNumber || "").trim().slice(0, 64);
      if (!patientId || !admissionNumber) throw httpError(400, "Select a patient and admission number.");
      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        await getPatient(connection, branchId, patientId, true);
        const [rows] = await connection.execute(
          `SELECT * FROM billing_bills
           WHERE hospital_id = ? AND branch_id = ? AND patient_id = ?
             AND billing_type = 'IP' AND admission_number = ? AND status <> 'cancelled'
           LIMIT 1 FOR UPDATE`,
          [branchId, branchId, patientId, admissionNumber],
        );
        if (!rows[0]) throw httpError(404, "No active inpatient bill exists for this admission.");
        if (rows[0].is_final_invoice) throw httpError(409, "The inpatient invoice is already finalized.");
        await connection.execute(
          `UPDATE billing_bills SET is_final_invoice = TRUE, finalized_at = CURRENT_TIMESTAMP, updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [actor.userId, rows[0].id, branchId],
        );
        await addAudit(connection, actor, branchId, patientId, "bill", rows[0].id, "admission_finalized", { admissionNumber });
        await connection.commit();
        transactionStarted = false;
        return await readBill(pool, actor, rows[0].id);
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async requestRefund(actor, billId, body = {}) {
      const amountCents = moneyToCents(body.amount, "Refund amount");
      if (!amountCents) throw httpError(400, "Refund amount must be greater than zero.");
      const reason = String(body.reason || "").trim().slice(0, 500);
      if (!reason) throw httpError(400, "Provide a reason for the refund.");
      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const scope = scopeFor(actor, "b");
        const [bills] = await connection.execute(
          `SELECT b.* FROM billing_bills b WHERE b.id = ? AND ${scope.sql} LIMIT 1 FOR UPDATE`,
          [billId, ...scope.values],
        );
        const bill = bills[0];
        if (!bill) throw httpError(404, "Bill was not found.");
        const paymentId = String(body.paymentId || "").trim();
        if (!paymentId) throw httpError(400, "Select the payment transaction to refund.");
        const [payments] = await connection.execute(
          `SELECT * FROM billing_payments
           WHERE id = ? AND bill_id = ? AND hospital_id = ? AND status <> 'voided' LIMIT 1 FOR UPDATE`,
          [paymentId, bill.id, bill.hospital_id],
        );
        if (!payments[0]) throw httpError(404, "Payment transaction was not found.");
        const [requested] = await connection.execute(
          `SELECT COALESCE(SUM(amount), 0) AS total FROM billing_refunds
           WHERE payment_id = ? AND hospital_id = ? AND status <> 'rejected'`,
          [paymentId, bill.hospital_id],
        );
        const available = moneyToCents(payments[0].amount, "Payment amount") -
          moneyToCents(requested[0].total, "Existing refund amount");
        if (amountCents > available) throw httpError(400, "Refund exceeds the unrefunded payment amount.");
        const refundId = randomUUID();
        await connection.execute(
          `INSERT INTO billing_refunds
            (id, bill_id, payment_id, hospital_id, branch_id, patient_id, amount, reason, requested_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            refundId, bill.id, paymentId, bill.hospital_id, bill.branch_id, bill.patient_id,
            amount(amountCents), reason, actor.userId,
          ],
        );
        await addAudit(connection, actor, Number(bill.branch_id), bill.patient_id, "refund", refundId, "requested", {
          paymentId,
          amount: amount(amountCents),
          reason,
        });
        await connection.commit();
        transactionStarted = false;
        return { refundId, status: "pending" };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async reviewRefund(actor, refundId, body = {}) {
      const decision = String(body.decision || "").trim().toLowerCase();
      if (!["approved", "rejected"].includes(decision)) throw httpError(400, "Choose approve or reject.");
      const reviewNotes = String(body.notes || "").trim().slice(0, 500) || null;
      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const scope = scopeFor(actor, "r");
        const [rows] = await connection.execute(
          `SELECT r.* FROM billing_refunds r WHERE r.id = ? AND ${scope.sql} LIMIT 1 FOR UPDATE`,
          [refundId, ...scope.values],
        );
        const refund = rows[0];
        if (!refund) throw httpError(404, "Refund request was not found.");
        if (refund.status !== "pending") throw httpError(409, "Only pending refund requests can be reviewed.");
        await connection.execute(
          `UPDATE billing_refunds SET status = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP, review_notes = ?
           WHERE id = ? AND hospital_id = ?`,
          [decision, actor.userId, reviewNotes, refund.id, refund.hospital_id],
        );
        await addAudit(connection, actor, Number(refund.branch_id), refund.patient_id, "refund", refund.id, decision, {
          amount: refund.amount,
          notes: reviewNotes,
        });
        await connection.commit();
        transactionStarted = false;
        return { id: refund.id, status: decision };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async processRefund(actor, refundId) {
      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const scope = scopeFor(actor, "r");
        const [rows] = await connection.execute(
          `SELECT r.*, p.amount AS payment_amount, b.total_amount, b.amount_paid
           FROM billing_refunds r
           INNER JOIN billing_payments p ON p.id = r.payment_id AND p.hospital_id = r.hospital_id
           INNER JOIN billing_bills b ON b.id = r.bill_id AND b.hospital_id = r.hospital_id
           WHERE r.id = ? AND ${scope.sql} LIMIT 1 FOR UPDATE`,
          [refundId, ...scope.values],
        );
        const refund = rows[0];
        if (!refund) throw httpError(404, "Refund request was not found.");
        if (refund.status !== "approved") throw httpError(409, "Only approved refunds can be processed.");
        const [processed] = await connection.execute(
          `SELECT COALESCE(SUM(amount), 0) AS total FROM billing_refunds
           WHERE payment_id = ? AND hospital_id = ? AND status = 'processed'`,
          [refund.payment_id, refund.hospital_id],
        );
        const refundedCents = moneyToCents(processed[0].total, "Refund total") + moneyToCents(refund.amount, "Refund amount");
        if (refundedCents > moneyToCents(refund.payment_amount, "Payment amount")) {
          throw httpError(409, "Processed refunds cannot exceed the payment amount.");
        }
        await connection.execute(
          `UPDATE billing_refunds SET status = 'processed', processed_at = CURRENT_TIMESTAMP
           WHERE id = ? AND hospital_id = ?`,
          [refund.id, refund.hospital_id],
        );
        const paymentState = refundedCents >= moneyToCents(refund.payment_amount, "Payment amount")
          ? "refunded"
          : "partially_refunded";
        await connection.execute(
          `UPDATE billing_payments SET status = ? WHERE id = ? AND hospital_id = ?`,
          [paymentState, refund.payment_id, refund.hospital_id],
        );
        const totalPaidCents = moneyToCents(refund.amount_paid, "Amount paid");
        const newPaidCents = Math.max(0, totalPaidCents - moneyToCents(refund.amount, "Refund amount"));
        const totalCents = moneyToCents(refund.total_amount, "Bill total");
        await connection.execute(
          `UPDATE billing_bills SET amount_paid = ?, balance_due = ?, status = ?, updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [
            amount(newPaidCents), amount(Math.max(0, totalCents - newPaidCents)),
            paymentStatus(totalCents, newPaidCents), actor.userId, refund.bill_id, refund.hospital_id,
          ],
        );
        await addAudit(connection, actor, Number(refund.branch_id), refund.patient_id, "refund", refund.id, "processed", {
          amount: refund.amount,
        });
        await connection.commit();
        transactionStarted = false;
        return await readBill(pool, actor, refund.bill_id);
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async refunds(actor, filters = {}) {
      const scope = scopeFor(actor, "r");
      const page = Math.max(1, Number.parseInt(filters.page, 10) || 1);
      const pageSize = Math.max(1, Math.min(100, Number.parseInt(filters.pageSize, 10) || 20));
      const clauses = [scope.sql];
      const values = [...scope.values];
      const status = String(filters.status || "").toLowerCase();
      if (["pending", "approved", "rejected", "processed"].includes(status)) {
        clauses.push("r.status = ?");
        values.push(status);
      }
      const where = clauses.join(" AND ");
      const [counts] = await pool.execute(
        `SELECT COUNT(*) AS total FROM billing_refunds r WHERE ${where}`,
        values,
      );
      const [rows] = await pool.execute(
        `SELECT r.id, r.bill_id, r.payment_id, r.amount, r.reason, r.status,
                r.requested_by, r.reviewed_by, r.reviewed_at, r.created_at,
                b.invoice_number, b.patient_name
         FROM billing_refunds r
         INNER JOIN billing_bills b ON b.id = r.bill_id AND b.hospital_id = r.hospital_id
         WHERE ${where} ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
        [...values, pageSize, (page - 1) * pageSize],
      );
      const total = Number(counts[0].total);
      return {
        refunds: rows.map((row) => ({
          id: row.id,
          billId: row.bill_id,
          paymentId: row.payment_id,
          amount: row.amount,
          reason: row.reason,
          status: row.status,
          requestedBy: row.requested_by,
          reviewedBy: row.reviewed_by,
          reviewedAt: row.reviewed_at,
          createdAt: row.created_at,
          invoiceNumber: row.invoice_number,
          patientName: row.patient_name,
        })),
        pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      };
    },

    async reports(actor, filters = {}) {
      const { from, to } = readDateRange(filters);
      const scope = scopeFor(actor, "b");
      const groupBy = String(filters.groupBy || "date");
      const clauses = [scope.sql, "b.status <> 'cancelled'"];
      const values = [...scope.values];
      if (from) {
        clauses.push("DATE(b.created_at) >= ?");
        values.push(from);
      }
      if (to) {
        clauses.push("DATE(b.created_at) <= ?");
        values.push(to);
      }
      if (["payment_method"].includes(groupBy)) {
        const paymentScope = scopeFor(actor, "p");
        const paymentClauses = [paymentScope.sql, "p.status IN ('completed','partially_refunded','refunded')"];
        const paymentValues = [...paymentScope.values];
        if (from) {
          paymentClauses.push("DATE(p.created_at) >= ?");
          paymentValues.push(from);
        }
        if (to) {
          paymentClauses.push("DATE(p.created_at) <= ?");
          paymentValues.push(to);
        }
        if (actor.role === "doctor") {
          paymentClauses.push("EXISTS (SELECT 1 FROM billing_bills b WHERE b.id = p.bill_id AND b.hospital_id = p.hospital_id AND b.doctor_id = ?)");
          paymentValues.push(actor.userId);
        }
        const [rows] = await pool.execute(
          `SELECT p.payment_method AS label, COUNT(*) AS transactions, SUM(p.amount) AS amount
           FROM billing_payments p WHERE ${paymentClauses.join(" AND ")}
           GROUP BY p.payment_method ORDER BY amount DESC`,
          paymentValues,
        );
        return { rows, groupBy };
      }
      const groupings = {
        date: { select: "DATE(b.created_at)", group: "DATE(b.created_at)", order: "DATE(b.created_at)" },
        doctor: { select: "COALESCE(u.username, 'Unassigned')", group: "b.doctor_id, u.username", order: "amount DESC" },
        branch: { select: "h.shop_name", group: "b.branch_id, h.shop_name", order: "amount DESC" },
      };
      const grouping = groupings[groupBy] || groupings.date;
      if (actor.role === "doctor") {
        clauses.push("b.doctor_id = ?");
        values.push(actor.userId);
      }
      const [rows] = await pool.execute(
        `SELECT ${grouping.select} AS label, COUNT(*) AS bills,
                SUM(b.total_amount) AS amount, SUM(b.amount_paid) AS collected,
                SUM(b.balance_due) AS outstanding
         FROM billing_bills b
         LEFT JOIN users u ON u.user_id = b.doctor_id AND u.hospital_id = b.hospital_id
         INNER JOIN hospital_branches h ON h.id = b.branch_id
         WHERE ${clauses.join(" AND ")}
         GROUP BY ${grouping.group} ORDER BY ${grouping.order}`,
        values,
      );
      return { rows, groupBy: groupings[groupBy] ? groupBy : "date" };
    },
  };
}

module.exports = { createBillingService, BILLING_CATEGORIES, BILLING_TYPES, PAYMENT_METHODS };
