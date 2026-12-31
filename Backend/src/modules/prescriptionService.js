const { randomUUID } = require("node:crypto");

function parseJson(value, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function effectiveUnitPrice(medicineRow) {
  if (!medicineRow) return 0;
  for (const candidate of [
    medicineRow.selling_price,
    medicineRow.mrp,
    medicineRow.unit_price,
    medicineRow.pack_price,
  ]) {
    if (candidate !== null && candidate !== undefined && candidate !== "" && Number.isFinite(Number(candidate))) {
      return Number(Number(candidate).toFixed(2));
    }
  }
  return 0;
}

function computePatientAge(patientData) {
  if (!patientData || typeof patientData !== "object") return null;
  if (patientData.age !== undefined && patientData.age !== null && patientData.age !== "") {
    const parsed = Number(patientData.age);
    if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 150) return parsed;
  }
  const dobRaw = patientData.dateOfBirth || patientData.dob || "";
  if (!dobRaw) return null;
  const dob = new Date(dobRaw);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) age -= 1;
  return age >= 0 && age <= 150 ? age : null;
}

function normalizeGender(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (raw === "male" || raw === "m") return "male";
  if (raw === "female" || raw === "f") return "female";
  if (raw === "other") return "other";
  return "prefer_not_to_say";
}

function normalizeBloodGroup(value) {
  const raw = String(value || "").trim().toUpperCase();
  const allowed = new Set(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "UNKNOWN"]);
  return allowed.has(raw) ? raw : "UNKNOWN";
}

function normalizeTiming(foodTiming) {
  const map = {
    before_food: "Before food",
    after_food: "After food",
    with_food: "With food",
    empty_stomach: "Empty stomach",
    not_specified: "",
  };
  const key = String(foodTiming || "").trim().toLowerCase();
  return map[key] ?? String(foodTiming || "").trim();
}

function extractUnitsPerDay(item) {
  const freqCount = Array.isArray(item.frequency) ? item.frequency.length : 0;
  const duration = Number(item.durationDays || item.duration || 0);
  const qty = Number(item.quantity || 0);
  if (duration > 0 && qty > 0 && qty % duration === 0) {
    return String(qty / duration);
  }
  const dosageStr = String(item.dosage || "").trim();
  const numMatch = dosageStr.match(/^\d+(?:\.\d+)?/);
  if (numMatch && freqCount > 0) {
    return String(Math.max(1, Math.round(Number(numMatch[0]) * freqCount)));
  }
  return freqCount > 0 ? String(freqCount) : (dosageStr || "1");
}

function createPrescriptionService(pool, codeSettingsService = null, adminCodeSettingsService = null) {
  async function getHospitalScope(executor, auth) {
    if (!auth || String(auth.role || "").toLowerCase() === "superadmin") return null;
    if (!auth.id) return null;
    const [rows] = await executor.execute(
      "SELECT hospital_id FROM users WHERE id = ? LIMIT 1",
      [auth.id],
    );
    return rows[0]?.hospital_id ? Number(rows[0].hospital_id) : null;
  }

  async function loadMedicinesMap(executor, doctorRows) {
    const medicineIds = new Set();
    for (const row of doctorRows) {
      const items = parseJson(row.medicine_items, []);
      if (Array.isArray(items)) {
        items.forEach((item) => {
          if (item?.medicineId) medicineIds.add(String(item.medicineId));
        });
      }
    }
    if (medicineIds.size === 0) return new Map();
    const ids = [...medicineIds];
    const placeholders = ids.map(() => "?").join(", ");
    const [rows] = await executor.execute(
      `SELECT id, name, generic_name, category, medicine_type, unit_label, unit_price, selling_price, mrp, pack_price, stock_quantity
       FROM medicines
       WHERE id IN (${placeholders})`,
      ids,
    );
    return new Map(rows.map((med) => [String(med.id), med]));
  }

  function mapDoctorPrescriptionRow(row, medicinesMap) {
    const patientData = parseJson(row.patient_data, {});
    const rawItems = parseJson(row.medicine_items, []);
    const patientName = [row.first_name, row.last_name].filter(Boolean).join(" ").trim() || "Patient";
    let hasManualItems = false;

    const medicineItems = (Array.isArray(rawItems) ? rawItems : []).map((item) => {
      const med = item?.medicineId ? medicinesMap.get(String(item.medicineId)) : null;
      const unitPrice = med ? effectiveUnitPrice(med) : 0;
      const quantity = Number(item?.quantity || 0);
      const duration = Number(item?.durationDays || item?.duration || 1);
      if (!med || unitPrice <= 0) hasManualItems = true;
      const instructionsList = Array.isArray(item?.instructions)
        ? item.instructions.filter(Boolean)
        : (item?.instructions ? [String(item.instructions)] : []);

      return {
        medicineId: med ? String(med.id) : (item?.medicineId || ""),
        medicineName: med?.name || item?.medicineName || "Medicine",
        genericName: med?.generic_name || item?.genericName || null,
        category: med?.category || null,
        medicineType: med?.medicine_type || null,
        unitLabel: med?.unit_label || "unit",
        dosage: extractUnitsPerDay(item),
        originalDosage: item?.dosage || "",
        frequency: Array.isArray(item?.frequency) ? item.frequency : [],
        route: item?.route || null,
        duration,
        quantity,
        timing: normalizeTiming(item?.foodTiming || item?.timing),
        instructions: instructionsList,
        tabletsPerDose: 1,
        pricePerTablet: unitPrice,
        lineTotal: Number((quantity * unitPrice).toFixed(2)),
      };
    });

    const totalAmount = Number(
      medicineItems.reduce((sum, item) => sum + Number(item.lineTotal || 0), 0).toFixed(2),
    );

    return {
      id: `drx:${row.id}`,
      doctor_prescription_id: row.id,
      prescription_code: row.prescription_code,
      prescription_date: row.prescription_date,
      prescription_image: null,
      patient_name: patientName,
      patient_id: row.patient_code || row.patient_id,
      patient_age: computePatientAge(patientData),
      patient_gender: normalizeGender(patientData.gender),
      patient_mobile: row.mobile_number || "",
      patient_blood_group: normalizeBloodGroup(patientData.bloodGroup || patientData.blood_group),
      medicine_items: medicineItems,
      pharmacist_id: null,
      pharmacist_name: row.doctor_name ? `Dr. ${row.doctor_name}` : "Doctor",
      doctor_name: row.doctor_name || "Doctor",
      doctor_id: row.doctor_id || null,
      notes: row.notes || null,
      source: "doctor",
      is_doctor_prescription: true,
      has_manual_items: hasManualItems,
      total_amount: totalAmount,
      created_by: row.created_by,
      created_at: row.created_at,
      updated_by: row.created_by,
      updated_at: row.created_at,
      superadmin_id: null,
      billing_order_id: null,
      billing_invoice_number: null,
      billing_order_status: null,
      billing_payment_status: null,
    };
  }

  return {
    async list(auth = null) {
      const [rows] = await pool.execute(
        `SELECT p.*, dp.doctor_id AS doctor_id,
                o.id AS billing_order_id, o.invoice_number AS billing_invoice_number,
                o.order_status AS billing_order_status, o.payment_status AS billing_payment_status
         FROM prescriptions p
         LEFT JOIN doctor_prescriptions dp ON BINARY dp.id = BINARY p.doctor_prescription_id
         LEFT JOIN pharmacy_orders o ON o.prescription_id = p.id
         ORDER BY p.prescription_date DESC, p.created_at DESC, p.id DESC`,
      );

      const hospitalId = await getHospitalScope(pool, auth);
      const scopeSql = hospitalId ? "AND dp.hospital_id = ?" : "";
      const scopeParams = hospitalId ? [hospitalId] : [];
      const [doctorRows] = await pool.execute(
        `SELECT dp.*,
                pt.patient_code, pt.first_name, pt.last_name, pt.mobile_number, pt.patient_data,
                COALESCE(NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''), u.username, 'Doctor') AS doctor_name
         FROM doctor_prescriptions dp
         INNER JOIN patients pt ON BINARY pt.patient_uuid = BINARY dp.patient_id
         LEFT JOIN users u ON BINARY u.user_id = BINARY dp.doctor_id
         LEFT JOIN hospital_employees e ON e.user_id = u.id AND e.deleted_at IS NULL
         WHERE NOT EXISTS (
           SELECT 1 FROM prescriptions p
           WHERE BINARY p.doctor_prescription_id = BINARY dp.id
         )
         ${scopeSql}
         ORDER BY dp.prescription_date DESC, dp.created_at DESC`,
        scopeParams,
      );

      const medicinesMap = await loadMedicinesMap(pool, doctorRows);
      const mappedDoctorRows = doctorRows.map((row) => mapDoctorPrescriptionRow(row, medicinesMap));

      const normalizedPharmacyRows = rows.map((row) => ({
        ...row,
        source: row.source || (row.doctor_prescription_id ? "doctor" : "pharmacist"),
        is_doctor_prescription: false,
        has_manual_items: false,
      }));

      return [...mappedDoctorRows, ...normalizedPharmacyRows].sort((a, b) => {
        const dateA = String(a.prescription_date || "").slice(0, 10);
        const dateB = String(b.prescription_date || "").slice(0, 10);
        if (dateA !== dateB) return dateB.localeCompare(dateA);
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      });
    },

    async getById(id, auth = null) {
      const rawId = String(id || "").trim();
      if (!rawId) {
        const error = new Error("Prescription ID is required.");
        error.status = 400;
        throw error;
      }

      if (rawId.startsWith("drx:")) {
        const doctorPrescriptionId = rawId.slice(4);
        const hospitalId = await getHospitalScope(pool, auth);
        const scopeSql = hospitalId ? "AND dp.hospital_id = ?" : "";
        const scopeParams = hospitalId ? [doctorPrescriptionId, hospitalId] : [doctorPrescriptionId];

        const [linkedRows] = await pool.execute(
          `SELECT p.*, o.id AS billing_order_id, o.invoice_number AS billing_invoice_number,
                  o.order_status AS billing_order_status, o.payment_status AS billing_payment_status
           FROM prescriptions p
           LEFT JOIN pharmacy_orders o ON o.prescription_id = p.id
           WHERE BINARY p.doctor_prescription_id = BINARY ?
           LIMIT 1`,
          [doctorPrescriptionId],
        );
        if (linkedRows[0]) {
          return {
            ...linkedRows[0],
            source: linkedRows[0].source || "doctor",
            is_doctor_prescription: false,
            has_manual_items: false,
          };
        }

        const [doctorRows] = await pool.execute(
          `SELECT dp.*,
                  pt.patient_code, pt.first_name, pt.last_name, pt.mobile_number, pt.patient_data,
                  COALESCE(NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''), u.username, 'Doctor') AS doctor_name
           FROM doctor_prescriptions dp
           INNER JOIN patients pt ON BINARY pt.patient_uuid = BINARY dp.patient_id
           LEFT JOIN users u ON BINARY u.user_id = BINARY dp.doctor_id
           LEFT JOIN hospital_employees e ON e.user_id = u.id AND e.deleted_at IS NULL
           WHERE BINARY dp.id = BINARY ? ${scopeSql}
           LIMIT 1`,
          scopeParams,
        );
        if (!doctorRows[0]) {
          const error = new Error("Prescription not found.");
          error.status = 404;
          throw error;
        }
        const medicinesMap = await loadMedicinesMap(pool, doctorRows);
        return mapDoctorPrescriptionRow(doctorRows[0], medicinesMap);
      }

      const [rows] = await pool.execute(
        `SELECT p.*, o.id AS billing_order_id, o.invoice_number AS billing_invoice_number,
                o.order_status AS billing_order_status, o.payment_status AS billing_payment_status
         FROM prescriptions p
         LEFT JOIN pharmacy_orders o ON o.prescription_id = p.id
         WHERE BINARY p.id = BINARY ?
         LIMIT 1`,
        [rawId],
      );
      if (!rows[0]) {
        const error = new Error("Prescription not found.");
        error.status = 404;
        throw error;
      }
      return {
        ...rows[0],
        source: rows[0].source || (rows[0].doctor_prescription_id ? "doctor" : "pharmacist"),
        is_doctor_prescription: false,
        has_manual_items: false,
      };
    },

    async create(prescription, actorUserId, actorId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [users] = await connection.execute(
          `SELECT u.username, h.hospital_uuid
           FROM users u LEFT JOIN hospital_branches h ON h.id = u.hospital_id
           WHERE u.id = ? LIMIT 1`,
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
        const prescriptionCode = adminCodeSettingsService && users[0].hospital_uuid
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            users[0].hospital_uuid,
            "prescription",
            { table: "prescriptions", column: "prescription_code" },
          )
          : codeSettingsService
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
            source,
            created_by, updated_by, superadmin_id
          ) VALUES (${Array(18).fill("?").join(", ")})`,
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
            "pharmacist",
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

    async createFromDoctor(doctorPrescriptionId, actorUserId, actorId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        const [existing] = await connection.execute(
          `SELECT p.*, o.id AS billing_order_id, o.invoice_number AS billing_invoice_number,
                  o.order_status AS billing_order_status, o.payment_status AS billing_payment_status
           FROM prescriptions p
           LEFT JOIN pharmacy_orders o ON o.prescription_id = p.id
           WHERE BINARY p.doctor_prescription_id = BINARY ?
           LIMIT 1 FOR UPDATE`,
          [doctorPrescriptionId],
        );
        if (existing[0]) {
          await connection.commit();
          return { row: { ...existing[0], is_doctor_prescription: false }, created: false };
        }

        const [users] = await connection.execute(
          "SELECT username FROM users WHERE id = ? LIMIT 1",
          [actorId],
        );
        if (!users[0]) {
          const error = new Error("The signed-in pharmacist account was not found.");
          error.status = 401;
          throw error;
        }

        const [doctorRows] = await connection.execute(
          `SELECT dp.*,
                  pt.patient_code, pt.first_name, pt.last_name, pt.mobile_number, pt.patient_data,
                  COALESCE(NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''), u.username, 'Doctor') AS doctor_name
           FROM doctor_prescriptions dp
           INNER JOIN patients pt ON BINARY pt.patient_uuid = BINARY dp.patient_id
           LEFT JOIN users u ON BINARY u.user_id = BINARY dp.doctor_id
           LEFT JOIN hospital_employees e ON e.user_id = u.id AND e.deleted_at IS NULL
           WHERE BINARY dp.id = BINARY ?
           LIMIT 1`,
          [doctorPrescriptionId],
        );
        const docRx = doctorRows[0];
        if (!docRx) {
          const error = new Error("Doctor prescription not found.");
          error.status = 404;
          throw error;
        }

        const medicinesMap = await loadMedicinesMap(connection, [docRx]);
        const mapped = mapDoctorPrescriptionRow(docRx, medicinesMap);

        if (mapped.medicine_items.length === 0) {
          const error = new Error("This doctor prescription has no medicines to bill.");
          error.status = 400;
          throw error;
        }
        if (mapped.has_manual_items) {
          const error = new Error(
            "One or more medicines were entered manually or have no unit price. Match them in New Prescription before billing.",
          );
          error.status = 400;
          throw error;
        }

        const id = randomUUID();
        const [hospitalRows] = await connection.execute(
          `SELECT h.hospital_uuid FROM users u
           LEFT JOIN hospital_branches h ON h.id = u.hospital_id
           WHERE u.id = ? LIMIT 1`,
          [actorId],
        );
        const prescriptionCode = adminCodeSettingsService && hospitalRows[0]?.hospital_uuid
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            hospitalRows[0].hospital_uuid,
            "prescription",
            { table: "prescriptions", column: "prescription_code" },
          )
          : codeSettingsService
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
            doctor_prescription_id, doctor_name, source,
            created_by, updated_by, superadmin_id
          ) VALUES (${Array(20).fill("?").join(", ")})`,
          [
            id,
            prescriptionCode,
            String(mapped.prescription_date).slice(0, 10),
            null,
            mapped.patient_name,
            mapped.patient_id,
            mapped.patient_age,
            mapped.patient_gender,
            mapped.patient_mobile,
            mapped.patient_blood_group,
            JSON.stringify(mapped.medicine_items),
            actorId,
            users[0].username,
            mapped.total_amount,
            docRx.id,
            docRx.doctor_name || "Doctor",
            "doctor",
            actorUserId,
            actorUserId,
            actorId,
          ],
        );

        const [createdRows] = await connection.execute(
          "SELECT * FROM prescriptions WHERE id = ? LIMIT 1",
          [id],
        );
        await connection.commit();
        return { row: { ...createdRows[0], is_doctor_prescription: false }, created: true };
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
