const { randomUUID } = require("node:crypto");

function createMedicineService(pool, codeSettingsService = null, adminCodeSettingsService = null) {
  return {
    async list() {
      const [rows] = await pool.execute(
        "SELECT * FROM medicines ORDER BY created_at DESC, id DESC",
      );
      return rows;
    },

    async getById(medicineId) {
      const [rows] = await pool.execute(
        "SELECT * FROM medicines WHERE id = ? LIMIT 1",
        [medicineId],
      );
      if (!rows[0]) {
        const error = new Error("Medicine not found.");
        error.status = 404;
        throw error;
      }
      return rows[0];
    },

    async listBatches(medicineId) {
      const values = [];
      let where = "";
      if (medicineId) {
        where = " WHERE b.medicine_id = ?";
        values.push(medicineId);
      }
      const [rows] = await pool.execute(
        `SELECT b.*, m.name AS medicine_name, m.code AS medicine_code
         FROM medicine_batches b
         INNER JOIN medicines m ON m.id = b.medicine_id${where}
         ORDER BY b.expiry_date IS NULL, b.expiry_date, b.created_at`,
        values,
      );
      return rows;
    },

    async updateBatch(batchId, payload, actorUserId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
          "SELECT * FROM medicine_batches WHERE id = ? FOR UPDATE",
          [batchId],
        );
        if (!rows[0]) {
          const error = new Error("Batch/Lot not found.");
          error.status = 404;
          throw error;
        }
        const batch = rows[0];
        const status = payload.status || batch.status;
        if (!["active", "quarantined", "closed", "written_off"].includes(status)) {
          const error = new Error("Invalid batch status.");
          error.status = 400;
          throw error;
        }
        let remaining = Number(batch.remaining_quantity || 0);
        if (payload.remainingQuantity !== undefined) {
          remaining = Number(payload.remainingQuantity);
          if (!Number.isInteger(remaining) || remaining < 0) {
            const error = new Error("Remaining quantity must be a non-negative integer.");
            error.status = 400;
            throw error;
          }
        }
        if (status === "written_off") remaining = 0;
        await connection.execute(
          `UPDATE medicine_batches
           SET expiry_date = COALESCE(?, expiry_date),
               remaining_quantity = ?, status = ?, updated_by = ?
           WHERE id = ?`,
          [payload.expiryDate || null, remaining, status, actorUserId, batchId],
        );
        const [[stockRow]] = await connection.execute(
          "SELECT COALESCE(SUM(remaining_quantity), 0) AS total FROM medicine_batches WHERE medicine_id = ?",
          [batch.medicine_id],
        );
        await connection.execute(
          "UPDATE medicines SET stock_quantity = ?, updated_by = ? WHERE id = ?",
          [Number(stockRow.total || 0), actorUserId, batch.medicine_id],
        );
        await connection.commit();
        const [saved] = await connection.execute("SELECT * FROM medicine_batches WHERE id = ?", [batchId]);
        return saved[0];
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async create(medicine, actorUserId, superadminId) {
      const [categories] = await pool.execute(
        "SELECT id FROM medicine_category WHERE name = ? AND status = 'active' AND superadmin_id = ? LIMIT 1",
        [medicine.category, superadminId],
      );
      if (!categories[0]) {
        const error = new Error("Select an active medicine category.");
        error.status = 400;
        throw error;
      }
      const [medicineTypes] = await pool.execute(
        "SELECT id FROM medicine_type WHERE name = ? AND status = 'active' AND superadmin_id = ? LIMIT 1",
        [medicine.medicineType, superadminId],
      );
      if (!medicineTypes[0]) {
        const error = new Error("Select an active medicine type.");
        error.status = 400;
        throw error;
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const id = randomUUID();
        const [hospitalRows] = await connection.execute(
          `SELECT h.hospital_uuid FROM users u
           LEFT JOIN hospital_branches h ON h.id = u.hospital_id
           WHERE u.user_id = ? LIMIT 1`,
          [actorUserId],
        );
        const code = adminCodeSettingsService && hospitalRows[0]?.hospital_uuid
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            hospitalRows[0].hospital_uuid,
            "medicine",
            { table: "medicines", column: "code" },
          )
          : codeSettingsService
          ? await codeSettingsService.generateNextCode(
            connection,
            { id: superadminId, user_id: actorUserId },
            "medicine",
            { table: "medicines", column: "code" },
          )
          : `MED-${id.toUpperCase()}`;
        await connection.execute(
          `INSERT INTO medicines (
            id, code, name, generic_name, status, hospital_id, hospital_name, brand_name,
            category, medicine_type, unit_label, unit_measure, unit_price, pack_size, pack_price, stock_quantity, description,
            manufacturing_date, expiry_date, purchase_date, supplier_name, prescription_required,
            side_effects, dosage_instruction, images, mrp, offer_percentage, selling_price,
            created_by, updated_by, superadmin_id
          ) VALUES (${Array(31).fill("?").join(", ")})`,
          [
            id,
            code,
            medicine.name,
            medicine.genericName,
            medicine.status,
            medicine.hospitalId,
            medicine.hospitalName,
            medicine.brandName,
            medicine.category,
            medicine.medicineType,
            medicine.unitLabel,
            medicine.unitMeasure,
            medicine.unitPrice,
            medicine.packSize,
            medicine.packPrice,
            medicine.stockQuantity,
            medicine.description,
            medicine.manufacturingDate,
            medicine.expiryDate,
            medicine.purchaseDate,
            medicine.supplierName,
            medicine.prescriptionRequired,
            JSON.stringify(medicine.sideEffects),
            medicine.dosageInstruction,
            JSON.stringify(medicine.images),
            medicine.mrp,
            medicine.offerPercentage,
            medicine.sellingPrice,
            actorUserId,
            actorUserId,
            superadminId,
          ],
        );
        const [rows] = await connection.execute(
          "SELECT * FROM medicines WHERE id = ? LIMIT 1",
          [id],
        );
        await connection.commit();
        return rows[0];
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async update(medicineId, medicine, actorUserId, superadminId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [existingRows] = await connection.execute(
          "SELECT id, category, medicine_type FROM medicines WHERE id = ? LIMIT 1 FOR UPDATE",
          [medicineId],
        );
        const existing = existingRows[0];
        if (!existing) {
          const error = new Error("Medicine not found.");
          error.status = 404;
          throw error;
        }

        if (medicine.category !== existing.category) {
          const [categories] = await connection.execute(
            "SELECT id FROM medicine_category WHERE name = ? AND status = 'active' AND superadmin_id = ? LIMIT 1",
            [medicine.category, superadminId],
          );
          if (!categories[0]) {
            const error = new Error("Select an active medicine category.");
            error.status = 400;
            throw error;
          }
        }

        if (medicine.medicineType !== existing.medicine_type) {
          const [medicineTypes] = await connection.execute(
            "SELECT id FROM medicine_type WHERE name = ? AND status = 'active' AND superadmin_id = ? LIMIT 1",
            [medicine.medicineType, superadminId],
          );
          if (!medicineTypes[0]) {
            const error = new Error("Select an active medicine type.");
            error.status = 400;
            throw error;
          }
        }

        await connection.execute(
          `UPDATE medicines SET
            name = ?, generic_name = ?, status = ?, hospital_id = ?, hospital_name = ?, brand_name = ?,
            category = ?, medicine_type = ?, unit_label = ?, unit_measure = ?, unit_price = ?, pack_size = ?, pack_price = ?, description = ?,
            manufacturing_date = ?, expiry_date = ?, purchase_date = ?, supplier_name = ?, prescription_required = ?,
            side_effects = ?, dosage_instruction = ?, images = ?, mrp = ?, offer_percentage = ?, selling_price = ?,
            updated_by = ?
           WHERE id = ?`,
          [
            medicine.name,
            medicine.genericName,
            medicine.status,
            medicine.hospitalId,
            medicine.hospitalName,
            medicine.brandName,
            medicine.category,
            medicine.medicineType,
            medicine.unitLabel,
            medicine.unitMeasure,
            medicine.unitPrice,
            medicine.packSize,
            medicine.packPrice,
            medicine.description,
            medicine.manufacturingDate,
            medicine.expiryDate,
            medicine.purchaseDate,
            medicine.supplierName,
            medicine.prescriptionRequired,
            JSON.stringify(medicine.sideEffects),
            medicine.dosageInstruction,
            JSON.stringify(medicine.images),
            medicine.mrp,
            medicine.offerPercentage,
            medicine.sellingPrice,
            actorUserId,
            medicineId,
          ],
        );
        const [rows] = await connection.execute(
          "SELECT * FROM medicines WHERE id = ? LIMIT 1",
          [medicineId],
        );
        await connection.commit();
        return rows[0];
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async remove(medicineId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [existingRows] = await connection.execute(
          "SELECT id, code, name FROM medicines WHERE id = ? LIMIT 1 FOR UPDATE",
          [medicineId],
        );
        if (!existingRows[0]) {
          const error = new Error("Medicine not found.");
          error.status = 404;
          throw error;
        }
        await connection.execute("DELETE FROM medicines WHERE id = ?", [medicineId]);
        await connection.commit();
        return existingRows[0];
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async addStock(medicineId, batch, actorUserId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [existingRows] = await connection.execute(
          "SELECT stock_quantity FROM medicines WHERE id = ? FOR UPDATE",
          [medicineId],
        );
        if (!existingRows[0]) {
          const error = new Error("Medicine not found.");
          error.status = 404;
          throw error;
        }
        const quantity = Number(batch.quantity);
        const currentStock = Number(existingRows[0].stock_quantity || 0);
        if (!Number.isInteger(quantity) || quantity < 1) {
          const error = new Error("Quantity must be a positive integer.");
          error.status = 400;
          throw error;
        }
        if (!String(batch.batchNumber || "").trim()) {
          const error = new Error("Batch/Lot number is required.");
          error.status = 400;
          throw error;
        }
        if (currentStock + quantity > 4294967295) {
          const error = new Error("The updated stock quantity exceeds the allowed limit.");
          error.status = 400;
          throw error;
        }

        const batchNumber = String(batch.batchNumber).trim();
        const [existingBatches] = await connection.execute(
          "SELECT id, expiry_date, remaining_quantity, received_quantity FROM medicine_batches WHERE medicine_id = ? AND batch_number = ? LIMIT 1 FOR UPDATE",
          [medicineId, batchNumber],
        );
        if (existingBatches[0]) {
          const existingExpiry = existingBatches[0].expiry_date
            ? String(existingBatches[0].expiry_date).slice(0, 10)
            : "";
          if (existingExpiry !== String(batch.expiryDate || "")) {
            const error = new Error("Batch/Lot number already exists with a different expiry date.");
            error.status = 400;
            throw error;
          }
          await connection.execute(
            `UPDATE medicine_batches
             SET received_quantity = received_quantity + ?, remaining_quantity = remaining_quantity + ?,
                 manufacturing_date = COALESCE(manufacturing_date, ?),
                 purchase_date = COALESCE(purchase_date, ?),
                 supplier_name = COALESCE(supplier_name, ?),
                 purchase_price = COALESCE(purchase_price, ?),
                 updated_by = ? WHERE id = ?`,
            [
              quantity,
              quantity,
              batch.manufacturingDate || null,
              batch.purchaseDate || null,
              batch.supplierName || null,
              batch.purchasePrice ?? null,
              actorUserId,
              existingBatches[0].id,
            ],
          );
        } else {
          await connection.execute(
            `INSERT INTO medicine_batches (
               id, medicine_id, batch_number, expiry_date, manufacturing_date, purchase_date,
               supplier_name, purchase_price, received_quantity, remaining_quantity,
               status, source_type, created_by, updated_by
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 'received', ?, ?)`,
            [
              randomUUID(),
              medicineId,
              batchNumber,
              batch.expiryDate || null,
              batch.manufacturingDate || null,
              batch.purchaseDate || null,
              batch.supplierName || null,
              batch.purchasePrice ?? null,
              quantity,
              quantity,
              actorUserId,
              actorUserId,
            ],
          );
        }
        await connection.execute(
          "UPDATE medicines SET stock_quantity = ?, updated_by = ? WHERE id = ?",
          [currentStock + quantity, actorUserId, medicineId],
        );
        const [rows] = await connection.execute(
          "SELECT * FROM medicines WHERE id = ? LIMIT 1",
          [medicineId],
        );
        await connection.commit();
        return rows[0];
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}

module.exports = { createMedicineService };
