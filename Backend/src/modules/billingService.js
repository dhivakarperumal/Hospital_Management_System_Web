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
    if (!["manual", "appointment", "lab", "pharmacy", "bed", "employee_fee"].includes(sourceType)) {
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

function billJsonArray(value, field) {
  let records = value;
  if (Buffer.isBuffer(records)) records = records.toString("utf8");
  if (typeof records === "string") {
    try {
      records = JSON.parse(records);
    } catch {
      throw httpError(500, `Billing ${field} contains invalid JSON.`);
    }
  }
  if (records === null || records === undefined) return [];
  if (!Array.isArray(records)) throw httpError(500, `Billing ${field} must contain a JSON array.`);
  return records;
}

function dateKey(value) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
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
  const payments = billJsonArray(bill.payments, "payments")
    .sort((left, right) =>
      String(left.created_at).localeCompare(String(right.created_at)) ||
      String(left.id).localeCompare(String(right.id)));
  const refunds = billJsonArray(bill.refunds, "refunds")
    .sort((left, right) =>
      String(right.created_at).localeCompare(String(left.created_at)) ||
      String(right.id).localeCompare(String(left.id)));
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

function createBillingService(pool, adminCodeSettingsService = null) {
  const billJsonColumns = new Set(["payments", "refunds", "audit_logs"]);

  async function readBillArray(executor, billId, column) {
    if (!billJsonColumns.has(column)) throw new Error("Unsupported billing JSON column.");
    const [rows] = await executor.execute(
      `SELECT ${column} FROM billing_bills WHERE id = ? LIMIT 1 FOR UPDATE`,
      [billId],
    );
    if (!rows[0]) throw httpError(404, "Bill was not found.");
    return billJsonArray(rows[0][column], column);
  }

  async function writeBillArray(executor, billId, column, records) {
    if (!billJsonColumns.has(column)) throw new Error("Unsupported billing JSON column.");
    await executor.execute(
      `UPDATE billing_bills SET ${column} = ? WHERE id = ?`,
      [JSON.stringify(records), billId],
    );
  }

  async function appendBillRecord(executor, billId, column, record) {
    const records = await readBillArray(executor, billId, column);
    records.push(record);
    await writeBillArray(executor, billId, column, records);
  }

  async function addAudit(executor, actor, billId, branchId, patientId, entityType, entityId, action, details) {
    await appendBillRecord(executor, billId, "audit_logs", {
      id: randomUUID(),
      hospital_id: branchId,
      branch_id: branchId,
      patient_id: patientId || null,
      entity_type: entityType,
      entity_id: String(entityId),
      action,
      actor_user_id: actor.userId,
      actor_role: actor.role,
      details: details || null,
      created_at: new Date(),
    });
  }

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
    if (item.sourceType === "bed") {
      if (item.category !== "room" || !Number.isInteger(item.quantity)) {
        throw httpError(400, "Bed charges must use whole room-days.");
      }
      const [allocations] = await executor.execute(
        `SELECT a.id, a.daily_charge,
                GREATEST(DATEDIFF(DATE(COALESCE(a.discharged_at, CURRENT_TIMESTAMP)),
                  DATE(a.admission_datetime)) + 1, 0) AS stay_days
         FROM bed_allocations a
         INNER JOIN hospital_branches hb ON hb.hospital_uuid = a.hospital_id AND hb.id = ?
         WHERE BINARY a.id = BINARY ? AND a.patient_id = ? AND a.allocation_status IN ('active', 'discharged')
         LIMIT 1 FOR UPDATE`,
        [branchId, item.sourceId, patient.patient_uuid],
      );
      if (!allocations[0]) {
        throw httpError(404, "The linked bed stay was not found for this patient and hospital.");
      }
      const [billedRows] = await executor.execute(
        `SELECT bi.quantity
         FROM billing_items bi
         INNER JOIN billing_bills bb ON bb.id = bi.bill_id AND bb.hospital_id = bi.hospital_id
         WHERE bi.hospital_id = ? AND bi.source_type = 'bed'
           AND BINARY bi.source_id = BINARY ? AND bb.status <> 'cancelled'
         FOR UPDATE`,
        [branchId, item.sourceId],
      );
      const billedDays = billedRows.reduce((total, row) => total + Number(row.quantity), 0);
      const remainingDays = Math.max(
        0,
        Number(allocations[0].stay_days) - billedDays,
      );
      if (item.quantity > remainingDays) {
        throw httpError(409, `Only ${remainingDays} unbilled bed-day(s) remain for this admission.`);
      }
      if (moneyToCents(item.unitPrice, "Bed daily charge") !== moneyToCents(allocations[0].daily_charge, "Bed daily charge")) {
        throw httpError(409, "The bed daily charge changed. Refresh the billing form and try again.");
      }
      query = `SELECT a.id FROM bed_allocations a
               WHERE BINARY a.id = BINARY ? AND a.patient_id = ? LIMIT 1`;
      values = [item.sourceId, patient.patient_uuid];
    } else if (item.sourceType === "employee_fee") {
      if (item.category !== "consultation" || item.quantity !== 1) {
        throw httpError(400, "A doctor consultation fee must have quantity one.");
      }
      const [doctors] = await executor.execute(
        `SELECT u.user_id AS id, e.doctor_fees
         FROM users u
         INNER JOIN hospital_employees e ON e.user_id = u.id AND e.deleted_at IS NULL
         WHERE u.user_id = ? AND u.hospital_id = ? AND u.status = 'active'
           AND e.account_status = 'active' AND e.employment_status = 'Active'
           AND (LOWER(u.role) = 'doctor' OR LOWER(e.login_role) = 'doctor')
         LIMIT 1 FOR UPDATE`,
        [item.sourceId, branchId],
      );
      if (!doctors[0] || Number(doctors[0].doctor_fees) <= 0) {
        throw httpError(404, "The selected doctor's employee fee is no longer available.");
      }
      if (moneyToCents(item.unitPrice, "Doctor fee") !== moneyToCents(doctors[0].doctor_fees, "Doctor fee")) {
        throw httpError(409, "The doctor's fee changed. Refresh the billing form and try again.");
      }
      query = `SELECT u.user_id AS id FROM users u
               WHERE u.user_id = ? AND u.hospital_id = ? LIMIT 1`;
      values = [item.sourceId, branchId];
    } else if (item.sourceType === "lab") {
      query = `SELECT i.id FROM lab_sample_records i
               WHERE i.id = ? AND i.hospital_id = ? AND i.patient_uuid = ? LIMIT 1 FOR UPDATE`;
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
    await addAudit(executor, actor, billId, branchId, patient.patient_uuid, "bill", billId, "items_added", {
      itemCount: items.length,
      categories: [...new Set(items.map((item) => item.category))],
    });
  }

  async function allocateInvoiceNumber(executor, branchId) {
    if (adminCodeSettingsService) {
      const [branches] = await executor.execute(
        "SELECT hospital_uuid FROM hospital_branches WHERE id = ? LIMIT 1",
        [branchId],
      );
      if (!branches[0]?.hospital_uuid) throw httpError(404, "The billing hospital could not be found.");
      return adminCodeSettingsService.generateNextCode(
        executor,
        branches[0].hospital_uuid,
        "billing",
        { table: "billing_bills", column: "invoice_number" },
      );
    }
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
    await appendBillRecord(executor, bill.id, "payments", {
      id: paymentId,
      bill_id: bill.id,
      hospital_id: bill.hospital_id,
      branch_id: bill.branch_id,
      patient_id: bill.patient_id,
      amount: amount(normalized.amountCents),
      payment_method: normalized.method,
      transaction_reference: normalized.reference,
      status: "completed",
      received_by: actor.userId,
      created_at: new Date(),
    });
    await addAudit(executor, actor, bill.id, Number(bill.branch_id), bill.patient_id, "payment", paymentId, "collected", {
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
                e.department, e.doctor_fees AS doctorFees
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
      const [assignedDoctorRows] = await pool.execute(
        `SELECT u.user_id AS id,
                COALESCE(NULLIF(CONCAT_WS(' ', e.first_name, e.last_name), ''), u.username) AS name,
                e.department, e.doctor_fees
         FROM patients p
         INNER JOIN users u ON BINARY u.user_id = BINARY JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.doctorId'))
           AND u.hospital_id = p.hospital_id AND u.status = 'active'
         INNER JOIN hospital_employees e ON e.user_id = u.id AND e.deleted_at IS NULL
         WHERE p.patient_uuid = ? AND p.hospital_id = ?
           AND e.account_status = 'active' AND e.employment_status = 'Active'
           AND (LOWER(u.role) = 'doctor' OR LOWER(e.login_role) = 'doctor')
         LIMIT 1`,
        [patient.patient_uuid, branchId],
      );
      const assignedDoctor = assignedDoctorRows[0]
        ? {
            id: assignedDoctorRows[0].id,
            name: assignedDoctorRows[0].name,
            department: assignedDoctorRows[0].department,
            doctorFee: Number(assignedDoctorRows[0].doctor_fees || 0),
          }
        : null;
      const [labItems] = await pool.execute(
        `SELECT i.id, i.test_name, i.department_name AS department,
                i.test_category AS sample_type, i.status, i.required_date
         FROM lab_sample_records i
         WHERE i.hospital_id = ? AND i.patient_uuid = ?
           AND NOT EXISTS (SELECT 1 FROM billing_items bi
             INNER JOIN billing_bills bb ON bb.id = bi.bill_id AND bb.hospital_id = bi.hospital_id
             WHERE bi.hospital_id = i.hospital_id AND bi.source_type = 'lab'
               AND BINARY bi.source_id = BINARY CAST(i.id AS CHAR)
               AND bb.status <> 'cancelled')
         ORDER BY COALESCE(i.assigned_at, i.created_at) DESC LIMIT 100`,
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
        `SELECT a.id, a.appointment_code, a.department_id, a.doctor_id,
                a.consultation_fee, a.total_amount, a.payment_status, a.appointment_date,
                COALESCE(NULLIF(a.total_amount, 0), NULLIF(a.consultation_fee, 0), e.doctor_fees, 0) AS charge_amount
         FROM appointments a
         LEFT JOIN users u ON BINARY u.user_id = BINARY a.doctor_id AND u.hospital_id = a.hospital_id
         LEFT JOIN hospital_employees e ON e.user_id = u.id AND e.deleted_at IS NULL
         WHERE a.hospital_id = ? AND a.branch_id = ? AND a.patient_id = ?
           AND a.payment_status = 'Pending'
           AND (a.total_amount > 0 OR a.consultation_fee > 0 OR COALESCE(e.doctor_fees, 0) > 0)
           AND NOT EXISTS (SELECT 1 FROM billing_items bi
             INNER JOIN billing_bills bb ON bb.id = bi.bill_id AND bb.hospital_id = bi.hospital_id
             WHERE bi.hospital_id = a.hospital_id AND bi.source_type = 'appointment'
               AND bi.source_id = a.id AND bb.status <> 'cancelled')
         ORDER BY a.appointment_date DESC LIMIT 100`,
        [branchId, branchId, patient.patient_uuid],
      );
      const [bedAllocations] = await pool.execute(
        `SELECT a.id, a.admission_id, a.admission_datetime, a.discharged_at, a.daily_charge,
                GREATEST(DATEDIFF(DATE(COALESCE(a.discharged_at, CURRENT_TIMESTAMP)),
                  DATE(a.admission_datetime)) + 1, 0) AS stay_days,
                COALESCE(billed.billed_days, 0) AS billed_days
         FROM bed_allocations a
         INNER JOIN hospital_branches hb ON hb.hospital_uuid = a.hospital_id AND hb.id = ?
         LEFT JOIN (
           SELECT bi.source_id, SUM(bi.quantity) AS billed_days
           FROM billing_items bi
           INNER JOIN billing_bills bb ON bb.id = bi.bill_id AND bb.hospital_id = bi.hospital_id
           WHERE bi.hospital_id = ? AND bi.source_type = 'bed' AND bb.status <> 'cancelled'
           GROUP BY bi.source_id
         ) billed ON BINARY billed.source_id = BINARY a.id
         WHERE a.patient_id = ? AND a.daily_charge > 0
           AND a.allocation_status IN ('active', 'discharged')
         HAVING stay_days > billed_days
         ORDER BY a.admission_datetime DESC LIMIT 100`,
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
          doctorId: item.doctor_id,
          unitPrice: Number(item.charge_amount || 0),
        })),
        assignedDoctor,
        bedAllocations: bedAllocations.map((item) => ({
          id: item.id,
          admissionId: item.admission_id,
          admissionDate: item.admission_datetime,
          dischargedAt: item.discharged_at,
          stayDays: Math.max(0, Math.ceil(Number(item.stay_days) - Number(item.billed_days || 0))),
          dailyCharge: Number(item.daily_charge || 0),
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
             tax_total, total_amount, balance_due, status, is_final_invoice, finalized_at,
             created_by, updated_by, payments, refunds, audit_logs)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unpaid', ?, ?, ?, ?, JSON_ARRAY(), JSON_ARRAY(), JSON_ARRAY())`,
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
        await addAudit(connection, actor, billId, branchId, patient.patient_uuid, "bill", billId, "created", {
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
      const transactionScope = scopeFor(actor, "b");
      const transactionClauses = [transactionScope.sql];
      const transactionValues = [...transactionScope.values];
      if (actor.role === "doctor") {
        transactionClauses.push("b.doctor_id = ?");
        transactionValues.push(actor.userId);
      }
      const [todayRows] = await pool.execute("SELECT DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d') AS today");
      const [transactionBills] = await pool.execute(
        `SELECT b.payments, b.refunds FROM billing_bills b
         WHERE ${transactionClauses.join(" AND ")}`,
        transactionValues,
      );
      let todayCollection = 0;
      let todayRefunds = 0;
      for (const bill of transactionBills) {
        for (const payment of billJsonArray(bill.payments, "payments")) {
          if (
            ["completed", "partially_refunded", "refunded"].includes(payment.status) &&
            dateKey(payment.created_at) === todayRows[0].today
          ) {
            todayCollection += moneyToCents(payment.amount, "Payment amount");
          }
        }
        for (const refund of billJsonArray(bill.refunds, "refunds")) {
          if (refund.status === "processed" && dateKey(refund.processed_at) === todayRows[0].today) {
            todayRefunds += moneyToCents(refund.amount, "Refund amount");
          }
        }
      }
      const summary = bills[0];
      return {
        totalRevenue: summary.total_revenue,
        todayCollection: Math.max(0, todayCollection - todayRefunds) / 100,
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
        const payments = billJsonArray(bill.payments, "payments");
        payments.push({
          id: paymentId,
          bill_id: bill.id,
          hospital_id: bill.hospital_id,
          branch_id: bill.branch_id,
          patient_id: bill.patient_id,
          amount: amount(normalized.amountCents),
          payment_method: normalized.method,
          transaction_reference: normalized.reference,
          status: "completed",
          received_by: actor.userId,
          created_at: new Date(),
        });
        await writeBillArray(connection, bill.id, "payments", payments);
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
        await addAudit(connection, actor, bill.id, Number(bill.branch_id), bill.patient_id, "payment", paymentId, "collected", {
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
        await addAudit(connection, actor, bill.id, Number(bill.branch_id), bill.patient_id, "bill", bill.id, "cancelled", { reason });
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
        await addAudit(connection, actor, rows[0].id, branchId, patientId, "bill", rows[0].id, "admission_finalized", { admissionNumber });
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
        const payments = billJsonArray(bill.payments, "payments");
        const payment = payments.find((entry) =>
          String(entry.id) === paymentId && entry.status !== "voided",
        );
        if (!payment) throw httpError(404, "Payment transaction was not found.");
        const refunds = billJsonArray(bill.refunds, "refunds");
        const alreadyRequestedCents = refunds
          .filter((entry) => String(entry.payment_id) === paymentId && entry.status !== "rejected")
          .reduce((total, entry) => total + moneyToCents(entry.amount, "Existing refund amount"), 0);
        const available = moneyToCents(payment.amount, "Payment amount") - alreadyRequestedCents;
        if (amountCents > available) throw httpError(400, "Refund exceeds the unrefunded payment amount.");
        const refundId = randomUUID();
        refunds.push({
          id: refundId,
          bill_id: bill.id,
          payment_id: paymentId,
          hospital_id: bill.hospital_id,
          branch_id: bill.branch_id,
          patient_id: bill.patient_id,
          amount: amount(amountCents),
          reason,
          status: "pending",
          requested_by: actor.userId,
          reviewed_by: null,
          reviewed_at: null,
          review_notes: null,
          created_at: new Date(),
          processed_at: null,
        });
        await writeBillArray(connection, bill.id, "refunds", refunds);
        await addAudit(connection, actor, bill.id, Number(bill.branch_id), bill.patient_id, "refund", refundId, "requested", {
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
        const scope = scopeFor(actor, "b");
        const [rows] = await connection.execute(
          `SELECT b.* FROM billing_bills b
           WHERE JSON_SEARCH(b.refunds, 'one', ?, NULL, '$[*].id') IS NOT NULL
             AND ${scope.sql}
           LIMIT 1 FOR UPDATE`,
          [refundId, ...scope.values],
        );
        const bill = rows[0];
        if (!bill) throw httpError(404, "Refund request was not found.");
        const refunds = billJsonArray(bill.refunds, "refunds");
        const refund = refunds.find((entry) => String(entry.id) === String(refundId));
        if (!refund) throw httpError(404, "Refund request was not found.");
        if (refund.status !== "pending") throw httpError(409, "Only pending refund requests can be reviewed.");
        refund.status = decision;
        refund.reviewed_by = actor.userId;
        refund.reviewed_at = new Date();
        refund.review_notes = reviewNotes;
        await writeBillArray(connection, bill.id, "refunds", refunds);
        await addAudit(connection, actor, bill.id, Number(bill.branch_id), bill.patient_id, "refund", refund.id, decision, {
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
        const scope = scopeFor(actor, "b");
        const [rows] = await connection.execute(
          `SELECT b.* FROM billing_bills b
           WHERE JSON_SEARCH(b.refunds, 'one', ?, NULL, '$[*].id') IS NOT NULL
             AND ${scope.sql}
           LIMIT 1 FOR UPDATE`,
          [refundId, ...scope.values],
        );
        const bill = rows[0];
        if (!bill) throw httpError(404, "Refund request was not found.");
        const refunds = billJsonArray(bill.refunds, "refunds");
        const refund = refunds.find((entry) => String(entry.id) === String(refundId));
        if (!refund) throw httpError(404, "Refund request was not found.");
        if (refund.status !== "approved") throw httpError(409, "Only approved refunds can be processed.");
        const payments = billJsonArray(bill.payments, "payments");
        const payment = payments.find((entry) => String(entry.id) === String(refund.payment_id));
        if (!payment) throw httpError(404, "Payment transaction was not found.");
        const refundedCents = refunds
          .filter((entry) => String(entry.payment_id) === String(refund.payment_id) &&
            (entry.status === "processed" || String(entry.id) === String(refund.id)))
          .reduce((total, entry) => total + moneyToCents(entry.amount, "Refund amount"), 0);
        if (refundedCents > moneyToCents(payment.amount, "Payment amount")) {
          throw httpError(409, "Processed refunds cannot exceed the payment amount.");
        }
        refund.status = "processed";
        refund.processed_at = new Date();
        const paymentState = refundedCents >= moneyToCents(payment.amount, "Payment amount")
          ? "refunded"
          : "partially_refunded";
        payment.status = paymentState;
        await writeBillArray(connection, bill.id, "refunds", refunds);
        await writeBillArray(connection, bill.id, "payments", payments);
        const totalPaidCents = moneyToCents(bill.amount_paid, "Amount paid");
        const newPaidCents = Math.max(0, totalPaidCents - moneyToCents(refund.amount, "Refund amount"));
        const totalCents = moneyToCents(bill.total_amount, "Bill total");
        await connection.execute(
          `UPDATE billing_bills SET amount_paid = ?, balance_due = ?, status = ?, updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [
            amount(newPaidCents), amount(Math.max(0, totalCents - newPaidCents)),
            paymentStatus(totalCents, newPaidCents), actor.userId, bill.id, bill.hospital_id,
          ],
        );
        await addAudit(connection, actor, bill.id, Number(bill.branch_id), bill.patient_id, "refund", refund.id, "processed", {
          amount: refund.amount,
        });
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

    async refunds(actor, filters = {}) {
      const scope = scopeFor(actor, "b");
      const page = Math.max(1, Number.parseInt(filters.page, 10) || 1);
      const pageSize = Math.max(1, Math.min(100, Number.parseInt(filters.pageSize, 10) || 20));
      const clauses = [scope.sql];
      const values = [...scope.values];
      const [bills] = await pool.execute(
        `SELECT b.id, b.invoice_number, b.patient_name, b.refunds
         FROM billing_bills b WHERE ${clauses.join(" AND ")}`,
        values,
      );
      const status = String(filters.status || "").toLowerCase();
      const allRefunds = bills.flatMap((bill) =>
        billJsonArray(bill.refunds, "refunds")
          .filter((refund) =>
            !["pending", "approved", "rejected", "processed"].includes(status) ||
            refund.status === status,
          )
          .map((refund) => ({
            ...refund,
            invoice_number: bill.invoice_number,
            patient_name: bill.patient_name,
          })),
      ).sort((left, right) =>
        String(right.created_at).localeCompare(String(left.created_at)) ||
        String(right.id).localeCompare(String(left.id)));
      const total = allRefunds.length;
      const rows = allRefunds.slice((page - 1) * pageSize, page * pageSize);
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
        const paymentClauses = [scope.sql];
        const paymentValues = [...scope.values];
        if (actor.role === "doctor") {
          paymentClauses.push("b.doctor_id = ?");
          paymentValues.push(actor.userId);
        }
        const [bills] = await pool.execute(
          `SELECT b.payments FROM billing_bills b WHERE ${paymentClauses.join(" AND ")}`,
          paymentValues,
        );
        const grouped = new Map();
        for (const bill of bills) {
          for (const payment of billJsonArray(bill.payments, "payments")) {
            const paymentDate = dateKey(payment.created_at);
            if (!["completed", "partially_refunded", "refunded"].includes(payment.status) ||
              (from && paymentDate < from) || (to && paymentDate > to)) continue;
            const current = grouped.get(payment.payment_method) || { cents: 0, transactions: 0 };
            current.cents += moneyToCents(payment.amount, "Payment amount");
            current.transactions += 1;
            grouped.set(payment.payment_method, current);
          }
        }
        const rows = [...grouped.entries()]
          .map(([label, summary]) => ({
            label,
            transactions: summary.transactions,
            amount: amount(summary.cents),
          }))
          .sort((left, right) => Number(right.amount) - Number(left.amount));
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
