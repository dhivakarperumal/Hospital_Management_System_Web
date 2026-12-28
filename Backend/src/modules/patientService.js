const { randomUUID } = require("node:crypto");
const { allocateBedOnConnection } = require("./roomBedService");

function parsePatientRow(row) {
  const patientData = typeof row.patient_data === "string"
    ? JSON.parse(row.patient_data)
    : row.patient_data;
  return {
    ...patientData,
    id: Number(row.id),
    patientUuid: row.patient_uuid,
    patientId: row.patient_code,
    receiptNumber: row.receipt_number,
    hospitalId: Number(row.hospital_id),
    registeredBy: row.registered_by,
    createdBy: row.created_by || row.registered_by,
    updatedBy: row.updated_by || row.registered_by,
    registeredAt: row.created_at,
  };
}

function validatePatient(body) {
  const requiredFields = [
    ["patientType", "Patient type"],
    ["firstName", "First name"],
    ["lastName", "Last name"],
    ["gender", "Gender"],
    ["mobileNumber", "Mobile number"],
    ["fullAddress", "Full address"],
    ["emergencyContactPerson", "Emergency contact name"],
    ["emergencyRelationship", "Emergency contact relationship"],
    ["emergencyMobileNumber", "Emergency mobile number"],
    ["visitType", "Visit type"],
    ["department", "Department"],
    ["doctorName", "Doctor name"],
    ["chiefComplaint", "Chief complaint"],
  ];
  for (const [field, label] of requiredFields) {
    if (!String(body[field] || "").trim()) {
      return { error: `${label} is required.`, status: 400 };
    }
  }

  const email = String(body.email || "").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Enter a valid patient email address.", status: 400 };
  }
  return null;
}

function createPatientService(pool) {
  return {
    async create(body, actorUserId) {
      const validationError = validatePatient(body);
      if (validationError) return validationError;
      const needsBed = String(body.visitType || "").trim() === "IPD (Inpatient)";
      if (needsBed && !body.bedAllocation) {
        return { error: "Select an available floor, room, and bed for this inpatient admission.", status: 400 };
      }
      const email = String(body.email || "").trim();

      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const [users] = await connection.execute(
          `SELECT u.hospital_id, u.username, h.hospital_uuid
           FROM users u LEFT JOIN hospital_branches h ON h.id = u.hospital_id
           WHERE u.user_id = ? LIMIT 1`,
          [actorUserId],
        );
        if (!users[0]) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "The authenticated user account was not found.", status: 401 };
        }
        if (!users[0].hospital_id) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Your account is not associated with a hospital.", status: 403 };
        }
        if (needsBed && !users[0].hospital_uuid) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Your account is not associated with a valid hospital branch.", status: 403 };
        }

        const patientData = {
          ...body,
          patientUuid: randomUUID(),
          registeredBy: actorUserId,
          registeredByName: users[0].username,
          createdBy: actorUserId,
          updatedBy: actorUserId,
          hospitalId: users[0].hospital_id,
        };
        const [result] = await connection.execute(
          `INSERT INTO patients (
            patient_uuid, hospital_id, registered_by, created_by, updated_by, patient_type,
            first_name, last_name, mobile_number, email, patient_data
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            patientData.patientUuid,
            users[0].hospital_id,
            actorUserId,
            actorUserId,
            actorUserId,
            String(body.patientType).trim(),
            String(body.firstName).trim(),
            String(body.lastName).trim(),
            String(body.mobileNumber).trim(),
            email || null,
            JSON.stringify(patientData),
          ],
        );

        const patientId = Number(result.insertId);
        const patientCode = `PAT${String(patientId).padStart(3, "0")}`;
        const receiptNumber = `RCT${String(patientId).padStart(3, "0")}`;
        const finalPatientData = { ...patientData, patientId: patientCode, receiptNumber };
        await connection.execute(
          "UPDATE patients SET patient_code = ?, receipt_number = ?, patient_data = ? WHERE id = ?",
          [patientCode, receiptNumber, JSON.stringify(finalPatientData), patientId],
        );
        if (needsBed) {
          const allocation = await allocateBedOnConnection(connection, {
            hospitalId: users[0].hospital_uuid,
            patientId: patientData.patientUuid,
            floorId: body.bedAllocation.floorId,
            roomId: body.bedAllocation.roomId,
            bedId: body.bedAllocation.bedId,
            actorUserId,
          });
          finalPatientData.admissionId = allocation.admissionId;
          finalPatientData.bedAllocationId = allocation.allocationId;
          await connection.execute(
            "UPDATE patients SET patient_data = ? WHERE id = ?",
            [JSON.stringify(finalPatientData), patientId],
          );
        }
        await connection.commit();
        transactionStarted = false;
        return {
          patient: {
            ...finalPatientData,
            id: patientId,
            patientId: patientCode,
            receiptNumber,
            registeredBy: actorUserId,
            registeredByName: users[0].username,
            createdBy: actorUserId,
            updatedBy: actorUserId,
            hospitalId: users[0].hospital_id,
          },
        };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async list(actorUserId, { search = "", patientType = "", status = "", page = 1, pageSize = 10 } = {}) {
      const [users] = await pool.execute(
        "SELECT hospital_id FROM users WHERE user_id = ? LIMIT 1",
        [actorUserId],
      );
      if (!users[0]) return { error: "The authenticated user account was not found.", status: 401 };
      if (!users[0].hospital_id) {
        return { error: "Your account is not associated with a hospital.", status: 403 };
      }

      const normalizedPage = Number.isSafeInteger(Number(page)) && Number(page) > 0 ? Number(page) : 1;
      const normalizedPageSize = Number.isSafeInteger(Number(pageSize))
        ? Math.min(100, Math.max(1, Number(pageSize)))
        : 10;
      const normalizedSearch = String(search || "").trim().slice(0, 100);
      const normalizedType = ["New Patient", "Existing Patient"].includes(patientType) ? patientType : "";
      const rawStatus = String(status || "").trim().toLowerCase();
      const normalizedStatus = ["active", "inactive"].includes(rawStatus) ? rawStatus : "";
      const searchPattern = `%${normalizedSearch}%`;
      const statusExpr = "LOWER(COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(patient_data, '$.patientStatus')), 'null'), 'active'))";
      const where = `hospital_id = ?
        AND (? = '' OR patient_type = ?)
        AND (? = '' OR ${statusExpr} = ?)
        AND (? = '' OR patient_code LIKE ? OR first_name LIKE ? OR last_name LIKE ?
          OR CONCAT(first_name, ' ', last_name) LIKE ? OR mobile_number LIKE ? OR email LIKE ?)`;
      const filterValues = [
        users[0].hospital_id,
        normalizedType,
        normalizedType,
        normalizedStatus,
        normalizedStatus,
        normalizedSearch,
        searchPattern,
        searchPattern,
        searchPattern,
        searchPattern,
        searchPattern,
        searchPattern,
      ];
      const [[summaryRow]] = await pool.execute(
        `SELECT
           COUNT(*) AS total,
           SUM(CASE WHEN patient_type = 'New Patient' THEN 1 ELSE 0 END) AS new_patients,
           SUM(CASE WHEN ${statusExpr} = 'inactive' THEN 1 ELSE 0 END) AS inactive
         FROM patients
         WHERE hospital_id = ?`,
        [users[0].hospital_id],
      );
      const [[countRow]] = await pool.execute(
        `SELECT COUNT(*) AS total FROM patients WHERE ${where}`,
        filterValues,
      );
      const offset = (normalizedPage - 1) * normalizedPageSize;
      const [rows] = await pool.execute(
        `SELECT id, patient_uuid, patient_code, receipt_number, hospital_id, registered_by, created_by, updated_by, patient_type,
                first_name, last_name, mobile_number, email, patient_data, created_at
         FROM patients WHERE ${where}
         ORDER BY created_at DESC, id DESC
         LIMIT ? OFFSET ?`,
        [...filterValues, normalizedPageSize, offset],
      );
      const total = Number(countRow.total);
      const summaryTotal = Number(summaryRow?.total || 0);
      const summaryInactive = Number(summaryRow?.inactive || 0);
      return {
        patients: rows.map(parsePatientRow),
        summary: {
          total: summaryTotal,
          newPatients: Number(summaryRow?.new_patients || 0),
          active: Math.max(0, summaryTotal - summaryInactive),
          inactive: summaryInactive,
        },
        pagination: {
          page: normalizedPage,
          pageSize: normalizedPageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / normalizedPageSize)),
        },
      };
    },

    async update(id, body, actorUserId) {
      const patientId = Number(id);
      if (!Number.isSafeInteger(patientId) || patientId < 1) {
        return { error: "Invalid patient ID.", status: 400 };
      }
      const validationError = validatePatient(body);
      if (validationError) return validationError;
      const email = String(body.email || "").trim();

      const [users] = await pool.execute(
        "SELECT hospital_id FROM users WHERE user_id = ? LIMIT 1",
        [actorUserId],
      );
      if (!users[0]) return { error: "The authenticated user account was not found.", status: 401 };
      if (!users[0].hospital_id) {
        return { error: "Your account is not associated with a hospital.", status: 403 };
      }

      const [rows] = await pool.execute(
        `SELECT id, patient_uuid, patient_code, receipt_number, hospital_id, registered_by, created_by, updated_by,
                patient_type, first_name, last_name, mobile_number, email, patient_data, created_at
         FROM patients WHERE id = ? AND hospital_id = ? LIMIT 1`,
        [patientId, users[0].hospital_id],
      );
      if (!rows[0]) return null;

      const current = parsePatientRow(rows[0]);
      const currentVisitType = String(current.visitType || "").trim();
      const nextVisitType = String(body.visitType || "").trim();
      const [activeAllocations] = await pool.execute(
        "SELECT id FROM bed_allocations WHERE patient_id = ? AND allocation_status = 'active' LIMIT 1",
        [current.patientUuid],
      );
      if (activeAllocations[0] && nextVisitType !== "IPD (Inpatient)") {
        return { error: "Discharge this patient from the current bed before changing the visit type.", status: 409 };
      }
      if (currentVisitType !== "IPD (Inpatient)" && nextVisitType === "IPD (Inpatient)") {
        return { error: "Use inpatient admission with a selected bed to change this patient to IPD.", status: 409 };
      }
      const patientData = {
        ...current,
        ...body,
        id: current.id,
        patientUuid: current.patientUuid,
        patientId: current.patientId,
        receiptNumber: current.receiptNumber,
        hospitalId: current.hospitalId,
        registeredBy: current.registeredBy,
        registeredByName: current.registeredByName,
        registeredAt: current.registeredAt,
        createdBy: current.createdBy,
        updatedBy: actorUserId,
        patientType: String(body.patientType).trim(),
        firstName: String(body.firstName).trim(),
        lastName: String(body.lastName).trim(),
        mobileNumber: String(body.mobileNumber).trim(),
        email,
      };
      await pool.execute(
        `UPDATE patients
         SET patient_type = ?, first_name = ?, last_name = ?, mobile_number = ?,
             email = ?, patient_data = ?, updated_by = ?
         WHERE id = ? AND hospital_id = ?`,
        [
          patientData.patientType,
          patientData.firstName,
          patientData.lastName,
          patientData.mobileNumber,
          email || null,
          JSON.stringify(patientData),
          actorUserId,
          patientId,
          users[0].hospital_id,
        ],
      );
      return { patient: patientData };
    },

    async remove(id, actorUserId) {
      const patientId = Number(id);
      if (!Number.isSafeInteger(patientId) || patientId < 1) {
        return { error: "Invalid patient ID.", status: 400 };
      }
      const [users] = await pool.execute(
        "SELECT hospital_id FROM users WHERE user_id = ? LIMIT 1",
        [actorUserId],
      );
      if (!users[0]) return { error: "The authenticated user account was not found.", status: 401 };
      if (!users[0].hospital_id) {
        return { error: "Your account is not associated with a hospital.", status: 403 };
      }
      const [patients] = await pool.execute(
        "SELECT patient_uuid FROM patients WHERE id = ? AND hospital_id = ? LIMIT 1",
        [patientId, users[0].hospital_id],
      );
      if (!patients[0]) return null;
      const [allocations] = await pool.execute(
        "SELECT id FROM bed_allocations WHERE hospital_id = (SELECT hospital_uuid FROM hospital_branches WHERE id = ?) AND patient_id = ? LIMIT 1",
        [users[0].hospital_id, patients[0].patient_uuid],
      );
      if (allocations[0]) {
        return { error: "This patient has bed allocation history and cannot be deleted.", status: 409 };
      }
      const [result] = await pool.execute(
        "DELETE FROM patients WHERE id = ? AND hospital_id = ?",
        [patientId, users[0].hospital_id],
      );
      return result.affectedRows > 0 ? { deleted: true } : null;
    },

    async get(id, actorUserId) {
      const patientId = Number(id);
      if (!Number.isSafeInteger(patientId) || patientId < 1) return null;
      const [users] = await pool.execute(
        "SELECT hospital_id FROM users WHERE user_id = ? LIMIT 1",
        [actorUserId],
      );
      if (!users[0]) return { error: "The authenticated user account was not found.", status: 401 };
      if (!users[0].hospital_id) {
        return { error: "Your account is not associated with a hospital.", status: 403 };
      }
      const [rows] = await pool.execute(
        `SELECT id, patient_uuid, patient_code, receipt_number, hospital_id, registered_by, created_by, updated_by, patient_type,
                first_name, last_name, mobile_number, email, patient_data, created_at
         FROM patients WHERE id = ? AND hospital_id = ? LIMIT 1`,
        [patientId, users[0].hospital_id],
      );
      return rows[0] ? parsePatientRow(rows[0]) : null;
    },
  };
}

module.exports = { createPatientService };
