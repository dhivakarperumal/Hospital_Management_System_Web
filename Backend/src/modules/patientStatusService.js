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

function dateOnly(value) {
  if (!value) return null;
  return value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value).slice(0, 10);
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
      `SELECT p.patient_uuid, p.hospital_id, p.first_name, p.last_name,
              p.clinical_status, p.status_history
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
                NULLIF(${latestHistoryField("doctor_notes")}, 'null') AS doctorNotes,
                NULLIF(LEFT(${latestHistoryField("follow_up_date")}, 10), 'null') AS followUpDate,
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
          `SELECT i.patient_uuid AS patientId, i.id AS itemId, i.status,
                  COALESCE(
                    NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''),
                    NULLIF(TRIM(e.username), ''),
                    u.username
                  ) AS employeeName,
                  e.id AS employeeId
           FROM lab_sample_records i
           INNER JOIN hospital_employees e ON e.id = i.lab_employee_id
           INNER JOIN users u ON u.id = e.user_id AND u.hospital_id = i.hospital_id
           WHERE i.hospital_id = ? AND i.doctor_uuid = ? AND i.hospital_id = ?
             AND i.patient_uuid IN (${patientIds.map(() => "?").join(", ")})
           ORDER BY i.assigned_at DESC, i.id DESC`,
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
        summary,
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

    async followups(actorUserId, filters = {}) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;

      const view = String(filters.view || "pending").trim().toLowerCase();
      if (!["pending", "upcoming", "today", "completed", "overdue", "all"].includes(view)) {
        return { error: "Select a valid follow-up view.", status: 400 };
      }
      const search = String(filters.search || "").trim();
      if (search.length > 100) {
        return { error: "Search text must be 100 characters or fewer.", status: 400 };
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

      const clauses = ["f.hospital_id = ?", "f.doctor_id = ?"];
      const values = [doctor.hospital_id, doctor.user_id];
      if (view === "pending") clauses.push("f.follow_up_status = 'Pending'");
      if (view === "upcoming") {
        clauses.push("f.follow_up_status = 'Pending' AND f.follow_up_date > CURRENT_DATE");
      }
      if (view === "today") {
        clauses.push("f.follow_up_status = 'Pending' AND f.follow_up_date = CURRENT_DATE");
      }
      if (view === "completed") clauses.push("f.follow_up_status = 'Completed'");
      if (view === "overdue") {
        clauses.push("f.follow_up_status = 'Pending' AND f.follow_up_date < CURRENT_DATE");
      }
      if (fromDate) {
        clauses.push("f.follow_up_date >= ?");
        values.push(fromDate);
      }
      if (toDate) {
        clauses.push("f.follow_up_date <= ?");
        values.push(toDate);
      }
      if (search) {
        const pattern = `%${search}%`;
        clauses.push(`(
          f.patient_name LIKE ? OR p.patient_code LIKE ? OR p.mobile_number LIKE ?
          OR f.patient_id LIKE ?
        )`);
        values.push(pattern, pattern, pattern, pattern);
      }
      const where = clauses.join(" AND ");
      const [[summaryRow]] = await pool.execute(
        `SELECT
           COUNT(*) AS total,
           COALESCE(SUM(f.follow_up_status = 'Pending'), 0) AS pending,
           COALESCE(SUM(f.follow_up_status = 'Pending' AND f.follow_up_date > CURRENT_DATE), 0) AS upcoming,
           COALESCE(SUM(f.follow_up_status = 'Pending' AND f.follow_up_date = CURRENT_DATE), 0) AS today,
           COALESCE(SUM(f.follow_up_status = 'Pending' AND f.follow_up_date < CURRENT_DATE), 0) AS overdue,
           COALESCE(SUM(f.follow_up_status = 'Completed'), 0) AS completed
         FROM doctor_followups f
         INNER JOIN patients p ON BINARY p.patient_uuid = BINARY f.patient_id
           AND p.hospital_id = f.hospital_id
         WHERE f.hospital_id = ? AND f.doctor_id = ?`,
        [doctor.hospital_id, doctor.user_id],
      );
      const summary = {
        total: Number(summaryRow?.total || 0),
        pending: Number(summaryRow?.pending || 0),
        upcoming: Number(summaryRow?.upcoming || 0),
        today: Number(summaryRow?.today || 0),
        overdue: Number(summaryRow?.overdue || 0),
        completed: Number(summaryRow?.completed || 0),
      };
      const [[countRow]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM doctor_followups f
         INNER JOIN patients p ON BINARY p.patient_uuid = BINARY f.patient_id
           AND p.hospital_id = f.hospital_id
         WHERE ${where}`,
        values,
      );
      const total = Number(countRow?.total || 0);
      const [rows] = await pool.execute(
        `SELECT f.id, f.patient_id AS patientId, f.patient_name AS patientName,
                f.doctor_id AS doctorId, f.follow_up_date AS followUpDate,
                f.doctor_notes AS doctorNotes, f.follow_up_status AS followUpStatus,
                f.created_at AS createdAt, p.patient_code AS patientCode,
                p.mobile_number AS mobileNumber,
                CASE
                  WHEN f.follow_up_status = 'Completed' THEN 'completed'
                  WHEN f.follow_up_date < CURRENT_DATE THEN 'overdue'
                  WHEN f.follow_up_date = CURRENT_DATE THEN 'today'
                  ELSE 'upcoming'
                END AS bucket
         FROM doctor_followups f
         INNER JOIN patients p ON BINARY p.patient_uuid = BINARY f.patient_id
           AND p.hospital_id = f.hospital_id
         WHERE ${where}
         ORDER BY CASE
           WHEN f.follow_up_status = 'Pending' AND f.follow_up_date >= CURRENT_DATE THEN 0
           WHEN f.follow_up_status = 'Pending' THEN 1
           ELSE 2
         END,
         CASE WHEN f.follow_up_status = 'Completed' THEN f.follow_up_date END DESC,
         f.follow_up_date ASC, f.created_at DESC
         LIMIT ? OFFSET ?`,
        [...values, pageSize, (page - 1) * pageSize],
      );
      return {
        followups: rows.map((row) => ({
          id: row.id,
          patientId: row.patientId,
          patientName: row.patientName,
          patientCode: row.patientCode,
          mobileNumber: row.mobileNumber,
          doctorId: row.doctorId,
          followUpDate: dateOnly(row.followUpDate),
          doctorNotes: row.doctorNotes === "null" ? "" : row.doctorNotes || "",
          followUpStatus: row.followUpStatus,
          bucket: row.bucket,
          createdAt: row.createdAt,
        })),
        summary,
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
      };
    },

    async updateFollowupStatus(actorUserId, followupId, body = {}) {
      const id = Number(followupId);
      if (!Number.isSafeInteger(id) || id < 1) {
        return { error: "Invalid follow-up ID.", status: 400 };
      }
      const status = String(body.status || "").trim();
      if (status !== "Completed") {
        return { error: "Only pending follow-ups can be marked completed.", status: 400 };
      }
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;

      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const [rows] = await connection.execute(
          `SELECT id, follow_up_status FROM doctor_followups
           WHERE id = ? AND hospital_id = ? AND doctor_id = ? LIMIT 1 FOR UPDATE`,
          [id, doctor.hospital_id, doctor.user_id],
        );
        if (!rows[0]) {
          await connection.rollback();
          transactionStarted = false;
          return null;
        }
        if (rows[0].follow_up_status !== "Pending") {
          await connection.rollback();
          transactionStarted = false;
          return { error: "This follow-up is already completed.", status: 409 };
        }
        await connection.execute(
          `UPDATE doctor_followups
           SET follow_up_status = 'Completed', updated_by_user_id = ?
           WHERE id = ? AND hospital_id = ? AND doctor_id = ?`,
          [doctor.user_id, id, doctor.hospital_id, doctor.user_id],
        );
        await connection.commit();
        transactionStarted = false;
        return { followup: { id, followUpStatus: "Completed" } };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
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
      if (newStatus === "Follow-up Required" && !rawFollowUpDate) {
        return { error: "Please select the next follow-up date.", status: 400 };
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

        if (followUpDate) {
          const [[todayRow]] = await connection.execute(
            "SELECT DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d') AS today",
          );
          if (followUpDate < String(todayRow.today).slice(0, 10)) {
            await connection.rollback();
            transactionStarted = false;
            return { error: "Follow-up date cannot be in the past.", status: 400 };
          }
        }
        let existingFollowup = null;
        if (newStatus === "Follow-up Required") {
          const [existingFollowups] = await connection.execute(
            `SELECT id, doctor_id FROM doctor_followups
             WHERE hospital_id = ? AND patient_id = ? AND follow_up_date = ?
               AND follow_up_status = 'Pending'
             LIMIT 1 FOR UPDATE`,
            [doctor.hospital_id, patient.patient_uuid, followUpDate],
          );
          existingFollowup = existingFollowups[0] || null;
          if (existingFollowup && existingFollowup.doctor_id !== doctor.user_id) {
            await connection.rollback();
            transactionStarted = false;
            return {
              error: "A pending follow-up is already scheduled for this patient on that date.",
              status: 409,
            };
          }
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
        let followup = null;
        if (newStatus === "Follow-up Required") {
          const patientName = `${patient.first_name || ""} ${patient.last_name || ""}`.trim();
          let followupId;
          if (existingFollowup) {
            await connection.execute(
              `UPDATE doctor_followups
               SET patient_name = ?, doctor_notes = ?, updated_by_user_id = ?
               WHERE id = ? AND hospital_id = ?`,
              [patientName, doctorNotes || null, doctor.user_id, existingFollowup.id, doctor.hospital_id],
            );
            followupId = existingFollowup.id;
          } else {
            const [followupResult] = await connection.execute(
              `INSERT INTO doctor_followups
                (hospital_id, patient_id, patient_name, doctor_id, follow_up_date, doctor_notes,
                 follow_up_status, created_by_user_id, updated_by_user_id)
               VALUES (?, ?, ?, ?, ?, ?, 'Pending', ?, ?)`,
              [
                doctor.hospital_id,
                patient.patient_uuid,
                patientName,
                doctor.user_id,
                followUpDate,
                doctorNotes || null,
                doctor.user_id,
                doctor.user_id,
              ],
            );
            followupId = followupResult.insertId;
          }
          followup = {
            id: followupId,
            patientId: patient.patient_uuid,
            patientName,
            doctorId: doctor.user_id,
            followUpDate,
            doctorNotes: doctorNotes || "",
            followUpStatus: "Pending",
          };
        }
        await connection.commit();
        transactionStarted = false;
        return {
          patient: {
            id: patient.patient_uuid,
            status: newStatus,
            doctorNotes: doctorNotes || null,
            followUpDate,
          },
          followup,
        };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") {
          return {
            error: "A pending follow-up is already scheduled for this patient on that date.",
            status: 409,
          };
        }
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}

module.exports = { createPatientStatusService, PATIENT_STATUSES };
