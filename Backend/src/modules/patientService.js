const { randomUUID } = require("node:crypto");
const bcrypt = require("bcryptjs");
const { allocateBedOnConnection } = require("./roomBedService");
const { ASSIGNED_TO_DOCTOR, doctorAssignmentValues } = require("./patientAssignment");

function parsePatientRow(row) {
  const patientData = typeof row.patient_data === "string"
    ? JSON.parse(row.patient_data)
    : row.patient_data;
  return {
    ...patientData,
    id: Number(row.id),
    patientUuid: row.patient_uuid,
    patientId: row.patient_code,
    barcodeValue: row.barcode_value || row.patient_code,
    receiptNumber: row.receipt_number,
    hospitalId: Number(row.hospital_id),
    registeredBy: row.registered_by,
    createdBy: row.created_by || row.registered_by,
    updatedBy: row.updated_by || row.registered_by,
    registeredAt: row.created_at,
    ...(row.clinical_status ? { clinicalStatus: row.clinical_status } : {}),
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

  for (const [field, label] of [
    ["mobileNumber", "Mobile number"],
    ["alternateMobileNumber", "Alternative mobile number"],
    ["whatsappNumber", "WhatsApp number"],
    ["emergencyMobileNumber", "Emergency mobile number"],
    ["emergencyAlternateNumber", "Emergency alternative number"],
    ["guardianMobileNumber", "Guardian mobile number"],
  ]) {
    const value = String(body[field] || "").trim();
    if (value && !/^\d{10}$/.test(value)) {
      return { error: `${label} must be exactly 10 digits.`, status: 400 };
    }
  }

  const aadhaarNumber = String(body.aadhaarNumber || "").trim();
  if (aadhaarNumber && !/^\d{12}$/.test(aadhaarNumber)) {
    return { error: "Aadhaar number must be exactly 12 digits.", status: 400 };
  }

  const email = String(body.email || "").trim();
  const createLoginAccount = body.createLoginAccount === true;
  if (createLoginAccount && !email) {
    return { error: "Patient email is required to create a login account.", status: 400 };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Enter a valid patient email address.", status: 400 };
  }
  if (createLoginAccount) {
    const username = String(body.loginUsername || `${body.firstName} ${body.lastName}`).trim();
    if (!username || username.length > 120) {
      return { error: "Enter a login username between 1 and 120 characters.", status: 400 };
    }
    const accountStatus = String(body.loginAccountStatus || "active").trim().toLowerCase();
    if (!["active", "inactive"].includes(accountStatus)) {
      return { error: "Select a valid login account status.", status: 400 };
    }
  }
  return null;
}

async function getDoctorContext(pool, actorUserId) {
  const [users] = await pool.execute(
    `SELECT u.user_id, u.hospital_id, u.username,
            COALESCE(NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''), u.username) AS doctor_name
     FROM users u
     LEFT JOIN hospital_employees e ON e.user_id = u.id
     WHERE u.user_id = ? AND u.status = 'active' AND LOWER(u.role) = 'doctor' LIMIT 1`,
    [actorUserId],
  );
  if (!users[0]) return { error: "The doctor account was not found.", status: 401 };
  if (!users[0].hospital_id) {
    return { error: "Your doctor account is not associated with a hospital branch.", status: 403 };
  }
  return users[0];
}

async function resolveDoctorAssignment(executor, hospitalId, body) {
  const doctorId = String(body.doctorId || "").trim();
  if (!doctorId) return null;
  const department = String(body.department || "").trim();
  const [doctors] = await executor.execute(
    `SELECT u.user_id AS id,
            COALESCE(NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''), u.username) AS name
     FROM users u
     INNER JOIN hospital_employees e ON e.user_id = u.id
     WHERE u.user_id = ? AND u.hospital_id = ?
       AND u.status = 'active' AND e.account_status = 'active'
       AND (? = '' OR LOWER(TRIM(e.department)) = LOWER(TRIM(?))
         OR LOWER(TRIM(e.professional_specialization)) = LOWER(TRIM(?))
         OR JSON_SEARCH(e.education, 'one', ?, NULL, '$[*].specialization') IS NOT NULL)
       AND (LOWER(e.designation) LIKE '%doctor%' OR LOWER(e.role) = 'doctor'
         OR LOWER(e.login_role) = 'doctor' OR e.professional_registration_number IS NOT NULL)
     LIMIT 1`,
    [doctorId, hospitalId, department, department, department, department],
  );
  if (!doctors[0]) {
    return { error: "Select an active doctor from your hospital for the chosen department.", status: 400 };
  }
  return { doctorId: String(doctors[0].id), doctorName: String(doctors[0].name).trim() };
}

function createPatientService(pool, adminCodeSettingsService = null) {
  return {
    async create(body, actorUserId, forcedDoctorAssignment = null) {
      const validationError = validatePatient(body);
      if (validationError) return validationError;
      const needsBed = String(body.visitType || "").trim() === "IPD (Inpatient)";
      if (needsBed && !body.bedAllocation) {
        return { error: "Select an available floor, room, and bed for this inpatient admission.", status: 400 };
      }
      const email = String(body.email || "").trim().toLowerCase();
      const mobileNumber = String(body.mobileNumber || "").trim();
      const createLoginAccount = body.createLoginAccount === true;
      const loginUsername = String(body.loginUsername || `${body.firstName} ${body.lastName}`).trim();
      const loginAccountStatus = String(body.loginAccountStatus || "active").trim().toLowerCase();

      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const [users] = await connection.execute(
          `SELECT u.hospital_id, u.username, u.role, h.hospital_uuid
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

        const doctorAssignment = forcedDoctorAssignment || await resolveDoctorAssignment(
          connection,
          users[0].hospital_id,
          body,
        );
        if (doctorAssignment?.error) {
          await connection.rollback();
          transactionStarted = false;
          return doctorAssignment;
        }
        let customerUserId = null;
        let loginAccount = null;
        if (createLoginAccount) {
          const [existingAccounts] = await connection.execute(
            "SELECT user_id FROM users WHERE email = ? OR phone = ? LIMIT 1",
            [email, mobileNumber],
          );
          if (existingAccounts[0]) {
            await connection.rollback();
            transactionStarted = false;
            return { error: "A login account already exists with this email address or mobile number.", status: 409 };
          }
          customerUserId = randomUUID();
          const passwordHash = await bcrypt.hash(mobileNumber, 12);
          await connection.execute(
            `INSERT INTO users (
              user_id, username, email, phone, password_hash, role, status, created_by, updated_by
            ) VALUES (?, ?, ?, ?, ?, 'customer', ?, ?, ?)`,
            [
              customerUserId,
              loginUsername,
              email,
              mobileNumber,
              passwordHash,
              loginAccountStatus,
              actorUserId,
              actorUserId,
            ],
          );
          loginAccount = {
            username: loginUsername,
            email,
            phone: mobileNumber,
            role: "customer",
            status: loginAccountStatus,
          };
        }
        const patientFields = { ...body };
        delete patientFields.password;
        delete patientFields.loginPassword;
        delete patientFields.initialPassword;
        delete patientFields.createLoginAccount;
        const patientData = {
          ...patientFields,
          ...doctorAssignment,
          ...(customerUserId ? {
            customerUserId,
            loginRole: "customer",
            loginAccountStatus,
            loginAccount,
          } : {}),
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
            mobileNumber,
            email || null,
            JSON.stringify(patientData),
          ],
        );

        const patientId = Number(result.insertId);
        const patientCode = adminCodeSettingsService && users[0].hospital_uuid
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            users[0].hospital_uuid,
            "patient",
            { table: "patients", column: "patient_code" },
          )
          : `PAT${String(patientId).padStart(5, "0")}`;
        const receiptNumber = `RCT${String(patientId).padStart(3, "0")}`;
        const finalPatientData = {
          ...patientData,
          patientId: patientCode,
          barcodeValue: patientCode,
          receiptNumber,
        };
        await connection.execute(
          "UPDATE patients SET patient_code = ?, barcode_value = ?, receipt_number = ?, patient_data = ? WHERE id = ?",
          [patientCode, patientCode, receiptNumber, JSON.stringify(finalPatientData), patientId],
        );
        await connection.execute(
          `UPDATE patients SET status_history = ?
           WHERE patient_uuid = ? AND hospital_id = ?`,
          [
            JSON.stringify([{
              id: randomUUID(),
              patient_id: patientData.patientUuid,
              hospital_id: users[0].hospital_id,
              old_status: null,
              new_status: "Registered",
              doctor_notes: null,
              follow_up_date: null,
              updated_by: actorUserId,
              updated_by_role: String(users[0].role || "receptionist").trim().toLowerCase(),
              created_at: new Date(),
            }]),
            patientData.patientUuid,
            users[0].hospital_id,
          ],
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
        if (
          error.code === "ER_DUP_ENTRY"
          && /users_(email|phone)_unique/.test(String(error.message || ""))
        ) {
          return { error: "A login account already exists with this email address or mobile number.", status: 409 };
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async createForDoctor(body, actorUserId) {
      if (String(body.visitType || "").trim() === "IPD (Inpatient)") {
        return { error: "Doctor registration is available for outpatient visits only.", status: 400 };
      }
      const [users] = await pool.execute(
        "SELECT hospital_id, role FROM users WHERE user_id = ? LIMIT 1",
        [actorUserId],
      );
      if (!users[0]) return { error: "The authenticated user account was not found.", status: 401 };
      if (String(users[0].role || "").trim().toLowerCase() !== "doctor") {
        return { error: "Doctor access is required.", status: 403 };
      }
      if (!users[0].hospital_id) {
        return { error: "Your account is not associated with a hospital.", status: 403 };
      }
      const doctorAssignment = await resolveDoctorAssignment(
        pool,
        users[0].hospital_id,
        { doctorId: actorUserId, department: "" },
      );
      if (doctorAssignment?.error) return doctorAssignment;
      return this.create(
        { ...body, doctorId: actorUserId, doctorName: doctorAssignment.doctorName },
        actorUserId,
        doctorAssignment,
      );
    },

    async list(actorUserId, {
      search = "",
      patientType = "",
      status = "",
      clinicalStatuses = "",
      page = 1,
      pageSize = 10,
    } = {}) {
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
      const requestedClinicalStatuses = Array.isArray(clinicalStatuses)
        ? clinicalStatuses
        : String(clinicalStatuses || "").split(",");
      const allowedClinicalStatuses = new Set(["Registered", "Waiting", "Discharged"]);
      const selectedClinicalStatuses = [...new Set(
        requestedClinicalStatuses.map((value) => String(value).trim()).filter(Boolean),
      )];
      if (selectedClinicalStatuses.some((value) => !allowedClinicalStatuses.has(value))) {
        return { error: "Select valid clinical status filters.", status: 400 };
      }
      const searchPattern = `%${normalizedSearch}%`;
      const statusExpr = "LOWER(COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(patient_data, '$.patientStatus')), 'null'), 'active'))";
      const clinicalStatusClause = selectedClinicalStatuses.length
        ? `AND clinical_status IN (${selectedClinicalStatuses.map(() => "?").join(", ")})`
        : "";
      const where = `hospital_id = ?
        AND (? = '' OR patient_type = ?)
        AND (? = '' OR ${statusExpr} = ?)
        ${clinicalStatusClause}
        AND (? = '' OR patient_code LIKE ? OR first_name LIKE ? OR last_name LIKE ?
          OR CONCAT(first_name, ' ', last_name) LIKE ? OR mobile_number LIKE ? OR email LIKE ?)`;
      const filterValues = [
        users[0].hospital_id,
        normalizedType,
        normalizedType,
        normalizedStatus,
        normalizedStatus,
        ...selectedClinicalStatuses,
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
                clinical_status,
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

    async assignDoctor(id, body, actorUserId) {
      const patientId = Number(id);
      const doctorId = String(body?.doctorId || "").trim();
      if (!Number.isSafeInteger(patientId) || patientId < 1 || !doctorId) {
        return { error: "Select a patient and an active doctor.", status: 400 };
      }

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
                patient_type, first_name, last_name, mobile_number, email, patient_data, created_at, clinical_status
         FROM patients WHERE id = ? AND hospital_id = ? LIMIT 1`,
        [patientId, users[0].hospital_id],
      );
      if (!rows[0]) return null;

      const patient = parsePatientRow(rows[0]);
      const assignment = await resolveDoctorAssignment(pool, users[0].hospital_id, {
        doctorId,
        department: patient.department || "",
      });
      if (assignment?.error) return assignment;

      const updatedPatient = {
        ...patient,
        ...assignment,
        updatedBy: actorUserId,
      };
      await pool.execute(
        `UPDATE patients SET patient_data = ?, updated_by = ?
         WHERE id = ? AND hospital_id = ?`,
        [
          JSON.stringify(updatedPatient),
          actorUserId,
          patientId,
          users[0].hospital_id,
        ],
      );
      return { patient: updatedPatient };
    },

    async update(id, body, actorUserId, options = {}) {
      const assignedDoctorOnly = Boolean(options.assignedDoctorOnly);
      let patientId = Number(id);
      if (!assignedDoctorOnly && (!Number.isSafeInteger(patientId) || patientId < 1)) {
        return { error: "Invalid patient ID.", status: 400 };
      }
      const validationError = validatePatient(body);
      if (validationError) return validationError;
      const email = String(body.email || "").trim();

      let hospitalId;
      let doctor;
      if (assignedDoctorOnly) {
        doctor = await getDoctorContext(pool, actorUserId);
        if (doctor.error) return doctor;
        hospitalId = doctor.hospital_id;
      } else {
        const [users] = await pool.execute(
          "SELECT hospital_id FROM users WHERE user_id = ? LIMIT 1",
          [actorUserId],
        );
        if (!users[0]) return { error: "The authenticated user account was not found.", status: 401 };
        if (!users[0].hospital_id) {
          return { error: "Your account is not associated with a hospital.", status: 403 };
        }
        hospitalId = users[0].hospital_id;
      }

      const patientLookup = assignedDoctorOnly
        ? `SELECT p.id, p.patient_uuid, p.patient_code, p.receipt_number, p.hospital_id, p.registered_by, p.created_by, p.updated_by,
                  p.patient_type, p.first_name, p.last_name, p.mobile_number, p.email, p.patient_data, p.created_at
           FROM patients p
           WHERE p.patient_uuid = ? AND p.hospital_id = ? AND ${ASSIGNED_TO_DOCTOR} LIMIT 1`
        : `SELECT id, patient_uuid, patient_code, receipt_number, hospital_id, registered_by, created_by, updated_by,
                  patient_type, first_name, last_name, mobile_number, email, patient_data, created_at
           FROM patients WHERE id = ? AND hospital_id = ? LIMIT 1`;
      const patientLookupValues = assignedDoctorOnly
        ? [id, hospitalId, ...doctorAssignmentValues(doctor)]
        : [patientId, hospitalId];
      const [rows] = await pool.execute(
        patientLookup,
        patientLookupValues,
      );
      if (!rows[0]) return null;
      patientId = Number(rows[0].id);

      const current = parsePatientRow(rows[0]);
      const doctorAssignment = assignedDoctorOnly
        ? {
            ...(current.doctorId ? { doctorId: current.doctorId } : {}),
            doctorName: current.doctorName || doctor.doctor_name,
          }
        : await resolveDoctorAssignment(pool, hospitalId, body);
      if (doctorAssignment?.error) return doctorAssignment;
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
        ...doctorAssignment,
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
      const updateSql = assignedDoctorOnly
        ? `UPDATE patients p
           SET patient_type = ?, first_name = ?, last_name = ?, mobile_number = ?,
               email = ?, patient_data = ?, updated_by = ?
           WHERE p.id = ? AND p.hospital_id = ? AND ${ASSIGNED_TO_DOCTOR}`
        : `UPDATE patients
           SET patient_type = ?, first_name = ?, last_name = ?, mobile_number = ?,
               email = ?, patient_data = ?, updated_by = ?
           WHERE id = ? AND hospital_id = ?`;
      const updateValues = [
        patientData.patientType,
        patientData.firstName,
        patientData.lastName,
        patientData.mobileNumber,
        email || null,
        JSON.stringify(patientData),
        actorUserId,
        patientId,
        hospitalId,
        ...(assignedDoctorOnly ? doctorAssignmentValues(doctor) : []),
      ];
      const [result] = await pool.execute(updateSql, updateValues);
      if (!result.affectedRows) return null;
      return { patient: patientData };
    },

    async remove(id, actorUserId, options = {}) {
      const assignedDoctorOnly = Boolean(options.assignedDoctorOnly);
      let patientId = Number(id);
      let hospitalId;
      let doctor;
      if (assignedDoctorOnly) {
        doctor = await getDoctorContext(pool, actorUserId);
        if (doctor.error) return doctor;
        hospitalId = doctor.hospital_id;
      } else {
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
        hospitalId = users[0].hospital_id;
      }
      const [patients] = await pool.execute(
        assignedDoctorOnly
          ? `SELECT p.id, p.patient_uuid FROM patients p
             WHERE p.patient_uuid = ? AND p.hospital_id = ? AND ${ASSIGNED_TO_DOCTOR} LIMIT 1`
          : "SELECT patient_uuid FROM patients WHERE id = ? AND hospital_id = ? LIMIT 1",
        assignedDoctorOnly
          ? [id, hospitalId, ...doctorAssignmentValues(doctor)]
          : [patientId, hospitalId],
      );
      if (!patients[0]) return null;
      patientId = Number(patients[0].id || patientId);
      const patientUuid = patients[0].patient_uuid;
      const [allocations] = await pool.execute(
        "SELECT id FROM bed_allocations WHERE hospital_id = (SELECT hospital_uuid FROM hospital_branches WHERE id = ?) AND patient_id = ? LIMIT 1",
        [hospitalId, patientUuid],
      );
      if (allocations[0]) {
        return { error: "This patient has bed allocation history and cannot be deleted.", status: 409 };
      }
      const deleteSql = assignedDoctorOnly
        ? `DELETE p FROM patients p
           WHERE p.id = ? AND p.hospital_id = ? AND ${ASSIGNED_TO_DOCTOR}`
        : "DELETE FROM patients WHERE id = ? AND hospital_id = ?";
      const deleteValues = [
        patientId,
        hospitalId,
        ...(assignedDoctorOnly ? doctorAssignmentValues(doctor) : []),
      ];
      const [result] = await pool.execute(deleteSql, deleteValues);
      return result.affectedRows > 0 ? { deleted: true } : null;
    },

    async getByBarcode(barcode, actorUserId) {
      const barcodeValue = String(barcode || "").trim().toUpperCase();
      if (!/^PAT\d{3,}$/.test(barcodeValue)) return null;
      const [users] = await pool.execute(
        "SELECT hospital_id FROM users WHERE user_id = ? LIMIT 1",
        [actorUserId],
      );
      if (!users[0]) return { error: "The authenticated user account was not found.", status: 401 };
      if (!users[0].hospital_id) {
        return { error: "Your account is not associated with a hospital.", status: 403 };
      }
      const [rows] = await pool.execute(
        `SELECT id, patient_uuid, patient_code, barcode_value, receipt_number, hospital_id,
                registered_by, created_by, updated_by, patient_type, first_name, last_name,
                mobile_number, email, patient_data, created_at
         FROM patients
         WHERE hospital_id = ? AND (barcode_value = ? OR patient_code = ?)
         LIMIT 1`,
        [users[0].hospital_id, barcodeValue, barcodeValue],
      );
      return rows[0] ? parsePatientRow(rows[0]) : null;
    },

    async get(id, actorUserId, options = {}) {
      const assignedDoctorOnly = Boolean(options.assignedDoctorOnly);
      let patientId = Number(id);
      let hospitalId;
      let doctor;
      if (assignedDoctorOnly) {
        doctor = await getDoctorContext(pool, actorUserId);
        if (doctor.error) return doctor;
        hospitalId = doctor.hospital_id;
      } else {
        if (!Number.isSafeInteger(patientId) || patientId < 1) return null;
        const [users] = await pool.execute(
          "SELECT hospital_id FROM users WHERE user_id = ? LIMIT 1",
          [actorUserId],
        );
        if (!users[0]) return { error: "The authenticated user account was not found.", status: 401 };
        if (!users[0].hospital_id) {
          return { error: "Your account is not associated with a hospital.", status: 403 };
        }
        hospitalId = users[0].hospital_id;
      }
      const [rows] = await pool.execute(
        assignedDoctorOnly
          ? `SELECT p.id, p.patient_uuid, p.patient_code, p.receipt_number, p.hospital_id, p.registered_by, p.created_by, p.updated_by,
                    p.patient_type, p.first_name, p.last_name, p.mobile_number, p.email, p.patient_data, p.created_at
             FROM patients p
             WHERE p.patient_uuid = ? AND p.hospital_id = ? AND ${ASSIGNED_TO_DOCTOR} LIMIT 1`
          : `SELECT id, patient_uuid, patient_code, receipt_number, hospital_id, registered_by, created_by, updated_by, patient_type,
                    first_name, last_name, mobile_number, email, patient_data, created_at
             FROM patients WHERE id = ? AND hospital_id = ? LIMIT 1`,
        assignedDoctorOnly
          ? [id, hospitalId, ...doctorAssignmentValues(doctor)]
          : [patientId, hospitalId],
      );
      return rows[0] ? parsePatientRow(rows[0]) : null;
    },
  };
}

module.exports = { createPatientService };
