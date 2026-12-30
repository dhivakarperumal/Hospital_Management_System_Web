const { randomUUID } = require("node:crypto");
const { ASSIGNED_TO_DOCTOR, doctorAssignmentValues } = require("./patientAssignment");

const PATIENT_STATUSES = [
  "Registered",
  "Waiting",
  "In Consultation",
  "Diagnosis Completed",
  "Lab Test Requested",
  "Lab Results Received",
  "Treatment Started",
  "Under Observation",
  "Referred",
  "Follow-up Required",
  "Discharged",
  "Cancelled",
];

const latestHistoryField = (field) =>
  `JSON_UNQUOTE(JSON_EXTRACT(p.status_history, CONCAT('$[', GREATEST(JSON_LENGTH(p.status_history) - 1, 0), '].${field}')))`;
const latestHistoryCreatedAt = `COALESCE(
  STR_TO_DATE(LEFT(${latestHistoryField("created_at")}, 19), '%Y-%m-%dT%H:%i:%s'),
  STR_TO_DATE(LEFT(${latestHistoryField("created_at")}, 19), '%Y-%m-%d %H:%i:%s'),
  p.created_at
)`;

function parseStatusHistory(value) {
  let history = value;
  if (Buffer.isBuffer(history)) history = history.toString("utf8");
  if (typeof history === "string") {
    try {
      history = JSON.parse(history);
    } catch {
      throw new Error("Patient status history contains invalid JSON.");
    }
  }
  if (history === null || history === undefined) return [];
  if (!Array.isArray(history)) throw new Error("Patient status history must be a JSON array.");
  return history;
}

function compareHistoryNewestFirst(left, right) {
  return new Date(right.created_at).getTime() - new Date(left.created_at).getTime()
    || String(right.id).localeCompare(String(left.id));
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function createPatientStatusService(pool) {
  async function getDoctor(executor, actorUserId) {
    const [users] = await executor.execute(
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

  async function findAssignedPatient(executor, doctor, patientId, lockRow = false) {
    const [rows] = await executor.execute(
      `SELECT p.patient_uuid, p.hospital_id, p.clinical_status, p.status_history
       FROM patients p
       WHERE p.patient_uuid = ? AND p.hospital_id = ? AND ${ASSIGNED_TO_DOCTOR}
       LIMIT 1${lockRow ? " FOR UPDATE" : ""}`,
      [patientId, doctor.hospital_id, ...doctorAssignmentValues(doctor)],
    );
    return rows[0] || null;
  }

  return {
    statuses: PATIENT_STATUSES,

    async list(actorUserId, filters = {}) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;

      const search = String(filters.search || "").trim();
      if (search.length > 100) return { error: "Search text must be 100 characters or fewer.", status: 400 };

      const status = String(filters.status || "").trim();
      const requestedStatuses = Array.isArray(filters.statuses)
        ? filters.statuses
        : String(filters.statuses || "").split(",");
      const statuses = [...new Set(requestedStatuses.map((value) => String(value).trim()).filter(Boolean))];
      if (status && statuses.length) {
        return { error: "Choose either one patient status or a status list.", status: 400 };
      }
      const selectedStatuses = statuses.length ? statuses : status ? [status] : [];
      if (selectedStatuses.some((value) => !PATIENT_STATUSES.includes(value))) {
        return { error: "Select valid patient status filters.", status: 400 };
      }

      const fromDate = String(filters.fromDate || "").trim();
      const toDate = String(filters.toDate || "").trim();
      if ((fromDate && !isValidDate(fromDate)) || (toDate && !isValidDate(toDate))) {
        return { error: "Enter valid filter dates in YYYY-MM-DD format.", status: 400 };
      }
      if (fromDate && toDate && fromDate > toDate) {
        return { error: "The start date must be on or before the end date.", status: 400 };
      }

      const page = filters.page === undefined ? 1 : Number(filters.page);
      const pageSize = filters.pageSize === undefined ? 25 : Number(filters.pageSize);
      if (!Number.isSafeInteger(page) || page < 1 ||
          !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) {
        return { error: "Page must be positive and page size must be between 1 and 100.", status: 400 };
      }

      const clauses = [`p.hospital_id = ?`, ASSIGNED_TO_DOCTOR];
      const values = [doctor.hospital_id, ...doctorAssignmentValues(doctor)];
      if (selectedStatuses.length === 1) {
        clauses.push("p.clinical_status = ?");
        values.push(selectedStatuses[0]);
      } else if (selectedStatuses.length > 1) {
        clauses.push(`p.clinical_status IN (${selectedStatuses.map(() => "?").join(", ")})`);
        values.push(...selectedStatuses);
      }
      if (search) {
        const pattern = `%${search}%`;
        clauses.push(`(
          p.patient_code LIKE ? OR p.first_name LIKE ? OR p.last_name LIKE ?
          OR CONCAT(p.first_name, ' ', p.last_name) LIKE ? OR p.mobile_number LIKE ?
        )`);
        values.push(pattern, pattern, pattern, pattern, pattern);
      }
      if (fromDate) {
        clauses.push(`DATE(${latestHistoryCreatedAt}) >= ?`);
        values.push(fromDate);
      }
      if (toDate) {
        clauses.push(`DATE(${latestHistoryCreatedAt}) <= ?`);
        values.push(toDate);
      }

      const where = clauses.join(" AND ");
      const [[countRow]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM patients p
         WHERE ${where}`,
        values,
      );
      const total = Number(countRow?.total || 0);
      const [patients] = await pool.execute(
        `SELECT p.patient_uuid AS id, p.patient_code AS patientCode,
                p.first_name AS firstName, p.last_name AS lastName,
                p.mobile_number AS mobileNumber, p.patient_type AS patientType,
                JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.gender')) AS gender,
                JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.age')) AS age,
                JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.patientStatus')) AS patientStatus,
                JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.visitType')) AS visitType,
                JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.paymentStatus')) AS paymentStatus,
                JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.doctorName')) AS doctorName,
                p.created_at AS registeredAt,
                JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.department')) AS department,
                p.clinical_status AS status,
                ${latestHistoryField("doctor_notes")} AS doctorNotes,
                LEFT(${latestHistoryField("follow_up_date")}, 10) AS followUpDate,
                DATE_FORMAT(${latestHistoryCreatedAt}, '%Y-%m-%d') AS statusUpdatedAt
         FROM patients p
         WHERE ${where}
         ORDER BY ${latestHistoryCreatedAt} DESC, p.patient_uuid
         LIMIT ? OFFSET ?`,
        [...values, pageSize, (page - 1) * pageSize],
      );
      if (patients.length) {
        const patientIds = patients.map((patient) => patient.id);
        const [labAssignments] = await pool.execute(
          `SELECT a.patient_id AS patientId, i.id AS itemId, i.status,
                  COALESCE(
                    NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''),
                    NULLIF(TRIM(e.username), ''),
                    u.username
                  ) AS employeeName,
                  e.id AS employeeId
           FROM lab_test_assignment_items i
           INNER JOIN lab_test_assignments a
             ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
           INNER JOIN hospital_employees e ON e.id = i.lab_employee_id
           INNER JOIN users u ON u.id = e.user_id AND u.hospital_id = a.hospital_id
           WHERE a.hospital_id = ? AND a.doctor_id = ? AND i.hospital_id = ?
             AND a.patient_id IN (${patientIds.map(() => "?").join(", ")})
           ORDER BY a.assigned_at DESC, i.id DESC`,
          [doctor.hospital_id, doctor.user_id, doctor.hospital_id, ...patientIds],
        );
        const assignmentsByPatient = new Map();
        for (const assignment of labAssignments) {
          const assignments = assignmentsByPatient.get(assignment.patientId) || [];
          assignments.push(assignment);
          assignmentsByPatient.set(assignment.patientId, assignments);
        }
        for (const patient of patients) {
          patient.labAssignments = assignmentsByPatient.get(patient.id) || [];
        }
      } else {
        for (const patient of patients) patient.labAssignments = [];
      }
      return {
        patients,
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
      };
    },

    async history(actorUserId, patientId) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;
      const patient = await findAssignedPatient(pool, doctor, patientId);
      if (!patient) return null;
      const history = parseStatusHistory(patient.status_history)
        .sort(compareHistoryNewestFirst)
        .map((entry) => ({
          oldStatus: entry.old_status,
          newStatus: entry.new_status,
          doctorNotes: entry.doctor_notes,
          followUpDate: entry.follow_up_date
            ? String(entry.follow_up_date).slice(0, 10)
            : null,
          updatedBy: entry.updated_by,
          updatedByRole: entry.updated_by_role,
          createdAt: entry.created_at,
        }));
      return { history };
    },

    async updateForHospitalUser(actorUserId, patientId, body = {}, actorRole = "receptionist") {
      const id = Number(patientId);
      if (!Number.isSafeInteger(id) || id < 1) {
        return { error: "Invalid patient ID.", status: 400 };
      }
      const newStatus = String(body.newStatus || "").trim();
      if (!PATIENT_STATUSES.includes(newStatus)) {
        return { error: "Select a valid patient status.", status: 400 };
      }

      const [users] = await pool.execute(
        "SELECT hospital_id FROM users WHERE user_id = ? LIMIT 1",
        [actorUserId],
      );
      if (!users[0]) return { error: "The authenticated user account was not found.", status: 401 };
      if (!users[0].hospital_id) {
        return { error: "Your account is not associated with a hospital.", status: 403 };
      }

      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const [patients] = await connection.execute(
          `SELECT patient_uuid, clinical_status, status_history FROM patients
           WHERE id = ? AND hospital_id = ? LIMIT 1 FOR UPDATE`,
          [id, users[0].hospital_id],
        );
        const patient = patients[0];
        if (!patient) {
          await connection.rollback();
          transactionStarted = false;
          return null;
        }

        const oldStatus = patient.clinical_status || "Registered";
        const statusHistory = parseStatusHistory(patient.status_history);
        statusHistory.push({
          id: randomUUID(),
          patient_id: patient.patient_uuid,
          hospital_id: users[0].hospital_id,
          old_status: oldStatus,
          new_status: newStatus,
          doctor_notes: null,
          follow_up_date: null,
          updated_by: actorUserId,
          updated_by_role: String(actorRole || "receptionist").trim().toLowerCase().slice(0, 32),
          created_at: new Date(),
        });
        await connection.execute(
          `UPDATE patients SET clinical_status = ?, status_history = ?, updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [newStatus, JSON.stringify(statusHistory), actorUserId, id, users[0].hospital_id],
        );
        await connection.commit();
        transactionStarted = false;
        return { patient: { id, status: newStatus } };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async update(actorUserId, patientId, body = {}) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(patientId)) {
        return { error: "Invalid patient ID.", status: 400 };
      }
      const newStatus = String(body.newStatus || "").trim();
      if (!PATIENT_STATUSES.includes(newStatus)) {
        return { error: "Select a valid patient status.", status: 400 };
      }
      const doctorNotes = String(body.doctorNotes || "").trim();
      if (doctorNotes.length > 5000) {
        return { error: "Doctor notes must be 5,000 characters or fewer.", status: 400 };
      }
      const rawFollowUpDate = String(body.followUpDate || "").trim();
      if (rawFollowUpDate && !isValidDate(rawFollowUpDate)) {
        return { error: "Enter a valid follow-up date in YYYY-MM-DD format.", status: 400 };
      }
      const followUpDate = rawFollowUpDate || null;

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
        const patient = await findAssignedPatient(connection, doctor, patientId, true);
        if (!patient) {
          await connection.rollback();
          transactionStarted = false;
          return null;
        }

        const oldStatus = patient.clinical_status || "Registered";
        const statusHistory = parseStatusHistory(patient.status_history);
        statusHistory.push({
          id: randomUUID(),
          patient_id: patient.patient_uuid,
          hospital_id: doctor.hospital_id,
          old_status: oldStatus,
          new_status: newStatus,
          doctor_notes: doctorNotes || null,
          follow_up_date: followUpDate,
          updated_by: actorUserId,
          updated_by_role: "doctor",
          created_at: new Date(),
        });
        await connection.execute(
          `UPDATE patients SET clinical_status = ?, status_history = ?, updated_by = ?
           WHERE patient_uuid = ? AND hospital_id = ?`,
          [newStatus, JSON.stringify(statusHistory), actorUserId, patient.patient_uuid, doctor.hospital_id],
        );
        await connection.commit();
        transactionStarted = false;
        return {
          patient: {
            id: patient.patient_uuid,
            status: newStatus,
            doctorNotes: doctorNotes || null,
            followUpDate,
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

module.exports = { createPatientStatusService, PATIENT_STATUSES };
