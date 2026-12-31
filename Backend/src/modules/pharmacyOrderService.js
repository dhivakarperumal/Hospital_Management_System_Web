const { randomUUID } = require("node:crypto");
const { recordExternalLedgerEntry } = require("./financeService");

async function resolvePharmacistHospital(connection, pharmacistId) {
  if (!pharmacistId) return null;
  const [rows] = await connection.execute(
    `SELECT h.id, h.shop_name
     FROM users u
     INNER JOIN hospital_branches h ON h.id = u.hospital_id
     WHERE u.id = ? LIMIT 1`,
    [pharmacistId],
  );
  if (rows[0]) return { id: Number(rows[0].id), name: rows[0].shop_name };
  return null;
}

function parseJson(value, fallback) {
  if (typeof value !== "string") return value ?? fallback;
  return JSON.parse(value);
}

function createPharmacyOrderService(pool, adminCodeSettingsService = null) {
  const postLedgerEntry = (executor, payload) => recordExternalLedgerEntry(executor, payload, adminCodeSettingsService);
  async function readOrder(connection, orderId) {
    const [orders] = await connection.execute(
      "SELECT * FROM pharmacy_orders WHERE id = ? LIMIT 1",
      [orderId],
    );
    if (!orders[0]) return null;
    const [items] = await connection.execute(
      `SELECT * FROM pharmacy_order_items
       WHERE pharmacy_order_id = ? ORDER BY prescription_item_index, id`,
      [orderId],
    );
    const [payments] = await connection.execute(
      "SELECT * FROM pharmacy_order_payments WHERE pharmacy_order_id = ? ORDER BY paid_at, id",
      [orderId],
    );
    return {
      id: orders[0].id,
      invoiceNumber: orders[0].invoice_number,
      prescriptionId: orders[0].prescription_id,
      customerId: orders[0].customer_id,
      customerName: orders[0].customer_name,
      customerPhone: orders[0].customer_phone,
      orderDate: orders[0].order_date,
      subtotal: orders[0].subtotal,
      discountTotal: orders[0].discount_total,
      taxTotal: orders[0].tax_total,
      totalAmount: orders[0].total_amount,
      amountPaid: orders[0].amount_paid,
      balanceDue: orders[0].balance_due,
      paymentStatus: orders[0].payment_status,
      billingBillId: orders[0].billing_bill_id,
      orderStatus: orders[0].order_status,
      pharmacistId: orders[0].pharmacist_id,
      pharmacistName: orders[0].pharmacist_name,
      items: items.map((item) => ({
        id: item.id,
        prescriptionItemIndex: item.prescription_item_index,
        medicineId: item.medicine_id,
        medicineName: item.medicine_name,
        genericName: item.generic_name,
        medicineType: item.medicine_type,
        category: item.category,
        dosage: item.dosage,
        frequency: parseJson(item.frequency, []),
        route: item.route,
        duration: item.duration_days,
        timing: item.timing,
        instructions: parseJson(item.instructions, []),
        tabletsPerDose: item.tablets_per_dose,
        quantity: item.quantity,
        unitPrice: item.unit_price,
        lineTotal: item.line_total,
      })),
      payments: payments.map((payment) => ({
        id: payment.id,
        amount: payment.amount,
        method: payment.payment_method,
        transactionReference: payment.transaction_reference,
        status: payment.payment_status,
        paidAt: payment.paid_at,
      })),
      createdBy: orders[0].created_by,
      createdAt: orders[0].created_at,
      updatedBy: orders[0].updated_by,
      updatedAt: orders[0].updated_at,
      superadminId: orders[0].superadmin_id,
    };
  }

  return {
    async list() {
      const [orders] = await pool.execute(
        "SELECT id FROM pharmacy_orders ORDER BY order_date DESC, id DESC",
      );
      const result = [];
      for (const order of orders) {
        result.push(await readOrder(pool, order.id));
      }
      return result;
    },

    async getByPrescription(prescriptionId) {
      const [orders] = await pool.execute(
        "SELECT id FROM pharmacy_orders WHERE prescription_id = ? LIMIT 1",
        [prescriptionId],
      );
      return orders[0] ? readOrder(pool, orders[0].id) : null;
    },

    async createDraft(prescriptionId, customer, actorUserId, actorId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [prescriptions] = await connection.execute(
          "SELECT * FROM prescriptions WHERE id = ? FOR UPDATE",
          [prescriptionId],
        );
        if (!prescriptions[0]) {
          const error = new Error("Prescription not found.");
          error.status = 404;
          throw error;
        }
        const [existingOrders] = await connection.execute(
          "SELECT id FROM pharmacy_orders WHERE prescription_id = ? LIMIT 1",
          [prescriptionId],
        );
        if (existingOrders[0]) {
          await connection.commit();
          return { order: await readOrder(connection, existingOrders[0].id), created: false };
        }

        const [users] = await connection.execute(
          `SELECT u.username, h.hospital_uuid
           FROM users u
           LEFT JOIN hospital_branches h ON h.id = u.hospital_id
           WHERE u.id = ? LIMIT 1`,
          [actorId],
        );
        if (!users[0]) {
          const error = new Error("The signed-in pharmacist account was not found.");
          error.status = 401;
          throw error;
        }
        const sourceItems = parseJson(prescriptions[0].medicine_items, []);
        if (!Array.isArray(sourceItems) || sourceItems.length === 0) {
          const error = new Error("This prescription has no medicine items to bill.");
          error.status = 400;
          throw error;
        }

        const items = sourceItems.map((item, index) => {
          const quantity = Number(item.quantity);
          const unitPrice = Number(item.pricePerTablet);
          if (!item.medicineId || !Number.isInteger(quantity) || quantity < 1 || !Number.isFinite(unitPrice) || unitPrice < 0) {
            const error = new Error("Prescription medicine details are incomplete and cannot be billed.");
            error.status = 400;
            throw error;
          }
          return {
            index,
            source: item,
            quantity,
            unitPrice,
            lineTotal: Number((quantity * unitPrice).toFixed(2)),
          };
        });
        const total = Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
        if (!Number.isFinite(total) || total > 9999999999.99) {
          const error = new Error("Prescription total exceeds the allowed invoice amount.");
          error.status = 400;
          throw error;
        }

        const id = randomUUID();
        const invoiceNumber = adminCodeSettingsService && users[0].hospital_uuid
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            users[0].hospital_uuid,
            "pharmacy_order",
            { table: "pharmacy_orders", column: "invoice_number" },
          )
          : `INV-${id.toUpperCase()}`;
        const pharmacistName = users[0].username;
        await connection.execute(
          `INSERT INTO pharmacy_orders (
            id, invoice_number, prescription_id, customer_name, customer_phone,
            subtotal, total_amount, amount_paid, balance_due, payment_status, order_status,
            pharmacist_id, pharmacist_name, created_by, updated_by, superadmin_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 'unpaid', 'draft', ?, ?, ?, ?, ?)`,
          [
            id,
            invoiceNumber,
            prescriptionId,
            customer.name,
            customer.phone,
            total,
            total,
            total,
            actorId,
            pharmacistName,
            actorUserId,
            actorUserId,
            actorId,
          ],
        );

        for (const item of items) {
          const source = item.source;
          await connection.execute(
            `INSERT INTO pharmacy_order_items (
              id, pharmacy_order_id, prescription_item_index, medicine_id, medicine_name,
              generic_name, medicine_type, category, dosage, frequency, route, duration_days,
              timing, instructions, tablets_per_dose, quantity, unit_price, line_total
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              randomUUID(),
              id,
              item.index,
              source.medicineId,
              source.medicineName,
              source.genericName || null,
              source.medicineType || null,
              source.category || null,
              source.dosage,
              JSON.stringify(source.frequency || []),
              source.route || null,
              source.duration,
              source.timing || null,
              JSON.stringify(source.instructions || []),
              source.tabletsPerDose,
              item.quantity,
              item.unitPrice,
              item.lineTotal,
            ],
          );
        }
        await connection.commit();
        return { order: await readOrder(connection, id), created: true };
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async confirm(orderId, initialPayment, paymentMethod, transactionReference, actorUserId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [orders] = await connection.execute(
          "SELECT * FROM pharmacy_orders WHERE id = ? FOR UPDATE",
          [orderId],
        );
        const order = orders[0];
        if (!order) {
          const error = new Error("Billing draft not found.");
          error.status = 404;
          throw error;
        }
        if (order.order_status !== "draft") {
          const error = new Error("This bill has already been confirmed.");
          error.status = 409;
          throw error;
        }
        if (initialPayment > Number(order.total_amount)) {
          const error = new Error("Payment cannot exceed the invoice total.");
          error.status = 400;
          throw error;
        }
        if (initialPayment > 0 && !paymentMethod) {
          const error = new Error("Select a payment method for the payment received.");
          error.status = 400;
          throw error;
        }

        const [items] = await connection.execute(
          "SELECT medicine_id, medicine_name, quantity FROM pharmacy_order_items WHERE pharmacy_order_id = ?",
          [orderId],
        );
        for (const item of items) {
          if (!item.medicine_id) {
            const error = new Error(`Medicine ${item.medicine_name} is no longer in the catalogue.`);
            error.status = 409;
            throw error;
          }
        }
        for (const item of items) {
          const [medicines] = await connection.execute(
            "SELECT name, status FROM medicines WHERE id = ? FOR UPDATE",
            [item.medicine_id],
          );
          const medicine = medicines[0];
          if (!medicine || medicine.status !== "active") {
            const error = new Error("A billed medicine is no longer active in the catalogue.");
            error.status = 409;
            throw error;
          }
          const required = Number(item.quantity);
          const [batches] = await connection.execute(
            `SELECT id, batch_number, expiry_date, remaining_quantity
             FROM medicine_batches
             WHERE medicine_id = ? AND status = 'active'
               AND remaining_quantity > 0 AND expiry_date IS NOT NULL
               AND expiry_date >= CURDATE()
             ORDER BY expiry_date, created_at FOR UPDATE`,
            [item.medicine_id],
          );
          const available = batches.reduce((sum, batch) => sum + Number(batch.remaining_quantity || 0), 0);
          if (available < required) {
            const error = new Error(`Insufficient valid batch stock for ${medicine.name}. Available: ${available}; required: ${required}.`);
            error.status = 409;
            throw error;
          }
          let remaining = required;
          for (const batch of batches) {
            if (remaining <= 0) break;
            const batchQuantity = Number(batch.remaining_quantity || 0);
            const allocated = Math.min(remaining, batchQuantity);
            await connection.execute(
              "UPDATE medicine_batches SET remaining_quantity = remaining_quantity - ?, updated_by = ? WHERE id = ?",
              [allocated, actorUserId, batch.id],
            );
            await connection.execute(
              `INSERT INTO pharmacy_order_item_batches (
                 id, pharmacy_order_item_id, batch_id, batch_number, expiry_date, quantity
               ) VALUES (?, ?, ?, ?, ?, ?)`,
              [
                randomUUID(),
                item.id,
                batch.id,
                batch.batch_number,
                batch.expiry_date,
                allocated,
              ],
            );
            remaining -= allocated;
          }
          await connection.execute(
            "UPDATE medicines SET stock_quantity = stock_quantity - ?, updated_by = ? WHERE id = ?",
            [required, actorUserId, item.medicine_id],
          );
        }

        const total = Number(order.total_amount);
        const balance = Number((total - initialPayment).toFixed(2));
        const paymentStatus = balance === 0 ? "paid" : initialPayment > 0 ? "partial" : "unpaid";
        await connection.execute(
          `UPDATE pharmacy_orders
           SET order_status = 'confirmed', amount_paid = ?, balance_due = ?, payment_status = ?,
               updated_by = ? WHERE id = ?`,
          [initialPayment, balance, paymentStatus, actorUserId, orderId],
        );
        if (initialPayment > 0) {
          const paymentId = randomUUID();
          await connection.execute(
            `INSERT INTO pharmacy_order_payments (
              id, pharmacy_order_id, amount, payment_method, transaction_reference, created_by, superadmin_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [paymentId, orderId, initialPayment, paymentMethod, transactionReference, actorUserId, order.superadmin_id],
          );
          const hospital = await resolvePharmacistHospital(connection, order.pharmacist_id);
          if (hospital) {
            await postLedgerEntry(connection, {
              hospitalId: hospital.id,
              hospitalName: hospital.name,
              sourceModule: "pharmacist",
              sourceId: paymentId,
              sourceReference: order.invoice_number,
              entryType: "credit",
              category: "Medicine Sale",
              title: `Pharmacy bill ${order.invoice_number}`,
              partyName: order.customer_name || null,
              amount: initialPayment,
              paymentMethod,
              paymentStatus: "paid",
              transactionReference: transactionReference || null,
              entryDate: order.order_date ? String(order.order_date).slice(0, 10) : undefined,
              actorId: actorUserId,
            });
          }
        }
        await connection.commit();
        return readOrder(connection, orderId);
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async addPayment(orderId, amount, paymentMethod, transactionReference, actorUserId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [orders] = await connection.execute(
          "SELECT * FROM pharmacy_orders WHERE id = ? FOR UPDATE",
          [orderId],
        );
        const order = orders[0];
        if (!order) {
          const error = new Error("Bill not found.");
          error.status = 404;
          throw error;
        }
        if (order.order_status !== "confirmed") {
          const error = new Error("Only confirmed bills can receive payments.");
          error.status = 409;
          throw error;
        }
        if (order.billing_bill_id) {
          const error = new Error("This pharmacy order is linked to the hospital billing invoice.");
          error.status = 409;
          throw error;
        }
        const balanceDue = Number(order.balance_due);
        if (amount > balanceDue) {
          const error = new Error("Payment cannot exceed the remaining balance.");
          error.status = 400;
          throw error;
        }
        const amountPaid = Number((Number(order.amount_paid) + amount).toFixed(2));
        const balance = Number((balanceDue - amount).toFixed(2));
        const paymentStatus = balance === 0 ? "paid" : "partial";
        const paymentId = randomUUID();
        await connection.execute(
          `INSERT INTO pharmacy_order_payments (
            id, pharmacy_order_id, amount, payment_method, transaction_reference, created_by, superadmin_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [paymentId, orderId, amount, paymentMethod, transactionReference, actorUserId, order.superadmin_id],
        );
        const hospital = await resolvePharmacistHospital(connection, order.pharmacist_id);
        if (hospital) {
          await postLedgerEntry(connection, {
            hospitalId: hospital.id,
            hospitalName: hospital.name,
            sourceModule: "pharmacist",
            sourceId: paymentId,
            sourceReference: order.invoice_number,
            entryType: "credit",
            category: "Medicine Sale",
            title: `Pharmacy payment ${order.invoice_number}`,
            partyName: order.customer_name || null,
            amount,
            paymentMethod,
            paymentStatus: "paid",
            transactionReference: transactionReference || null,
            actorId: actorUserId,
          });
        }
        await connection.execute(
          `UPDATE pharmacy_orders
           SET amount_paid = ?, balance_due = ?, payment_status = ?, updated_by = ?
           WHERE id = ?`,
          [amountPaid, balance, paymentStatus, actorUserId, orderId],
        );
        await connection.commit();
        return readOrder(connection, orderId);
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}

module.exports = { createPharmacyOrderService };
