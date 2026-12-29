const { randomUUID } = require("node:crypto");
const { ASSIGNED_TO_DOCTOR, doctorAssignmentValues } = require("./patientAssignment");

function createDoctorPrescriptionService(pool) {
  async function getDoctor(executor, actorUserId) {
    const [rows] = await executor.execute(
      `SELECT u.user_id, u.hospital_id, u.username,
              COALESCE(NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''), u.username) AS doctor_name
       FROM users u
       LEFT JOIN hospital_employees e ON e.user_id = u.id AND e.deleted_at IS NULL
       WHERE u.user_id = ? AND u.status = 'active' AND LOWER(u.role) = 'doctor'
       LIMIT 1`,
      [actorUserId],
    );
    if (!rows[0]) return { error: "The active doctor account was not found.", status: 401 };
    if (!rows[0].hospital_id) {
      return { error: "The doctor account is not associated with a hospital.", status: 403 };
    }
    return rows[0];
  }

  async function listMedicines(executor, hospitalId) {
    const [medicines] = await executor.execute(
      `SELECT id, name, generic_name AS genericName, brand_name AS brandName,
              category, medicine_type AS medicineType, dosage_instruction AS dosageInstruction
       FROM medicines
       WHERE status = 'active' AND (hospital_id IS NULL OR hospital_id = ?)
       ORDER BY name`,
      [String(hospitalId)],
    );
    return medicines;
  }

  return {
    async medicines(actorUserId) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;
      return { medicines: await listMedicines(pool, doctor.hospital_id) };
    },

    async create(actorUserId, prescription) {
      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const doctor = await getDoctor(connection, actorUserId);
        if (doctor.error) {
          await connection.rollback();
          transactionStarted = false;
          return doctor;
        }

        const [patients] = await connection.execute(
          `SELECT p.patient_uuid
           FROM patients p
           WHERE p.patient_uuid = ? AND p.hospital_id = ? AND ${ASSIGNED_TO_DOCTOR}
           LIMIT 1 FOR UPDATE`,
          [
            prescription.patientId,
            doctor.hospital_id,
            ...doctorAssignmentValues(doctor),
          ],
        );
        if (!patients[0]) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Select a patient assigned to your doctor account.", status: 404 };
        }

        const medicineIds = [...new Set(
          prescription.medicines.map((item) => item.medicineId).filter(Boolean),
        )];
        let medicineRows = [];
        if (medicineIds.length) {
          const placeholders = medicineIds.map(() => "?").join(", ");
          [medicineRows] = await connection.execute(
            `SELECT id, name, generic_name, brand_name
             FROM medicines
             WHERE status = 'active' AND (hospital_id IS NULL OR hospital_id = ?)
               AND id IN (${placeholders})`,
            [String(doctor.hospital_id), ...medicineIds],
          );
        }
        const medicinesById = new Map(medicineRows.map((medicine) => [String(medicine.id), medicine]));
        if (medicinesById.size !== medicineIds.length) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "One or more selected medicines are unavailable for this hospital.", status: 400 };
        }

        const medicineItems = prescription.medicines.map((item) => {
          const medicine = item.medicineId ? medicinesById.get(item.medicineId) : null;
          return {
            medicineId: medicine?.id || null,
            medicineName: medicine?.name || item.medicineName,
            genericName: medicine?.generic_name || null,
            brandName: medicine?.brand_name || null,
            strength: item.strength,
            dosage: item.dosage,
            route: item.route,
            foodTiming: item.foodTiming,
            frequency: item.frequency,
            durationDays: item.durationDays,
            startDate: item.startDate,
            endDate: item.endDate,
            quantity: item.quantity,
            instructions: item.instructions,
          };
        });
        const id = randomUUID();
        const prescriptionCode = `DRX-${id.toUpperCase()}`;
        await connection.execute(
          `INSERT INTO doctor_prescriptions (
            id, prescription_code, hospital_id, patient_id, doctor_id,
            prescription_date, notes, medicine_items, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            prescriptionCode,
            doctor.hospital_id,
            patients[0].patient_uuid,
            doctor.user_id,
            prescription.date,
            prescription.notes,
            JSON.stringify(medicineItems),
            actorUserId,
          ],
        );
        await connection.commit();
        transactionStarted = false;
        return {
          prescription: {
            id,
            prescriptionCode,
            patientId: patients[0].patient_uuid,
            date: prescription.date,
            notes: prescription.notes,
            medicines: medicineItems,
          },
        };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}

module.exports = { createDoctorPrescriptionService };
