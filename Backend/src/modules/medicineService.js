const { randomUUID } = require("node:crypto");

function createMedicineService(pool, codeSettingsService = null) {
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
        const code = codeSettingsService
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
            category = ?, medicine_type = ?, unit_label = ?, unit_measure = ?, unit_price = ?, pack_size = ?, pack_price = ?, stock_quantity = ?, description = ?,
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

    async addStock(medicineId, quantity, actorUserId) {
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
        const currentStock = Number(existingRows[0].stock_quantity || 0);
        if (currentStock + quantity > 4294967295) {
          const error = new Error("The updated stock quantity exceeds the allowed limit.");
          error.status = 400;
          throw error;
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
