const { randomUUID } = require("node:crypto");

function createPrescriptionService(pool, codeSettingsService = null) {
  return {
    async list() {
      const [rows] = await pool.execute(
        `SELECT p.*, o.id AS billing_order_id, o.invoice_number AS billing_invoice_number,
                o.order_status AS billing_order_status, o.payment_status AS billing_payment_status
         FROM prescriptions p
         LEFT JOIN pharmacy_orders o ON o.prescription_id = p.id
         ORDER BY p.prescription_date DESC, p.created_at DESC, p.id DESC`,
      );
      return rows;
    },

    async create(prescription, actorUserId, actorId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [users] = await connection.execute(
          "SELECT username FROM users WHERE id = ? LIMIT 1",
          [actorId],
        );
        if (!users[0]) {
          const error = new Error("The signed-in pharmacist account was not found.");
          error.status = 401;
          throw error;
        }

        const medicineItems = [];
        for (const item of prescription.medicineItems) {
          const [medicines] = await connection.execute(
            `SELECT id, name, generic_name, category, medicine_type
             FROM medicines WHERE id = ? AND status = 'active' LIMIT 1`,
            [item.medicineId],
          );
          if (!medicines[0]) {
            const error = new Error("One or more selected medicines are no longer active.");
            error.status = 400;
            throw error;
          }
          medicineItems.push({
            ...item,
            medicineName: medicines[0].name,
            genericName: medicines[0].generic_name,
            category: medicines[0].category,
            medicineType: medicines[0].medicine_type,
            lineTotal: Number((item.quantity * item.pricePerTablet).toFixed(2)),
          });
        }

        const id = randomUUID();
        const prescriptionCode = codeSettingsService
          ? await codeSettingsService.generateNextCode(
            connection,
            { id: actorId, user_id: actorUserId },
            "prescription",
            { table: "prescriptions", column: "prescription_code" },
          )
          : `RX-${id.toUpperCase()}`;
        await connection.execute(
          `INSERT INTO prescriptions (
            id, prescription_code, prescription_date, prescription_image,
            patient_name, patient_id, patient_age, patient_gender, patient_mobile, patient_blood_group,
            medicine_items,
            pharmacist_id, pharmacist_name, total_amount,
            created_by, updated_by, superadmin_id
          ) VALUES (${Array(17).fill("?").join(", ")})`,
          [
            id,
            prescriptionCode,
            prescription.date,
            prescription.image,
            prescription.patientName,
            prescription.patientId,
            prescription.patientAge,
            prescription.patientGender,
            prescription.patientMobile,
            prescription.patientBloodGroup,
            JSON.stringify(medicineItems),
            actorId,
            users[0].username,
            prescription.totalAmount,
            actorUserId,
            actorUserId,
            actorId,
          ],
        );
        const [rows] = await connection.execute(
          "SELECT * FROM prescriptions WHERE id = ? LIMIT 1",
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
  };
}

module.exports = { createPrescriptionService };
