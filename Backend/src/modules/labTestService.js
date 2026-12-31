const { randomUUID } = require("node:crypto");
const { labCategoryCodeKey } = require("./adminCodeSettingsService");
const fs = require("node:fs/promises");
const path = require("node:path");
const { ASSIGNED_TO_DOCTOR, doctorAssignmentValues } = require("./patientAssignment");
const { recordExternalLedgerEntry } = require("./financeService");

const LAB_STATUSES = [
  "Assigned",
  "Accepted",
  "Rejected",
  "Sample Collected",
  "Processing",
  "Completed",
  "Report Uploaded",
  "Reviewed by Doctor",
  "Handed Over",
  "Cancelled",
];
const TEST_TYPES = new Set(["Blood", "Urine", "Scan", "X-Ray", "ECG"]);
const PRIORITIES = ["Normal", "Urgent", "Emergency"];
const STATUS_RANK = new Map([
  ["Assigned", 0],
  ["Accepted", 1],
  ["Sample Collected", 2],
  ["Processing", 3],
  ["Completed", 4],
  ["Report Uploaded", 5],
  ["Reviewed by Doctor", 6],
  ["Handed Over", 7],
]);
const EMPLOYEE_TRANSITIONS = {
  Assigned: ["Accepted", "Rejected"],
  Accepted: ["Sample Collected"],
  "Sample Collected": ["Processing"],
  Processing: ["Completed"],
};
function isDiagnosticSampleType(sampleType) {
  return ["scan", "xray", "ecg"].includes(String(sampleType || "").trim().toLowerCase().replace(/[^a-z]/g, ""));
}
const LAB_EMPLOYEE_CONDITION = `(
  LOWER(TRIM(e.role)) IN ('lab technician', 'lab_technician', 'laboratory technician')
  OR LOWER(TRIM(e.login_role)) IN ('lab technician', 'lab_technician', 'laboratory technician')
  OR LOWER(TRIM(u.role)) IN ('lab technician', 'lab_technician', 'laboratory technician')
  OR LOWER(TRIM(e.designation)) LIKE '%lab%'
)`;
const EMPLOYEE_DEPARTMENT = "COALESCE(NULLIF(TRIM(e.department), ''), NULLIF(TRIM(e.designation), ''))";
const PRIVATE_REPORT_DIRECTORY = path.resolve(__dirname, "../../private_uploads/lab-reports");
const LAB_REPORT_MAX_BYTES = 10 * 1024 * 1024;

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function numericId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function parsePatientData(value) {
  if (!value) return {};
  if (typeof value === "string") return JSON.parse(value);
  return value;
}

function maskAadhaar(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.length >= 4 ? `•••• •••• ${digits.slice(-4)}` : "";
}

function normalizeDateTime(value) {
  if (!value) return null;
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(raw)) {
    const [datePart, timePart] = raw.split("T");
    const padded = timePart.length === 5 ? `${timePart}:00` : timePart;
    return `${datePart} ${padded}`;
  }
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(raw)) {
    return raw.length === 16 ? `${raw}:00` : raw;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return `${raw} 00:00:00`;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  const pad = (n) => String(n).padStart(2, "0");
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}:${pad(parsed.getSeconds())}`;
}

function nowDateTime() {
  return normalizeDateTime(new Date().toISOString());
}

function parseJsonSafe(value, fallback = null) {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function serializeSampleRecord(row) {
  if (!row) return null;
  return {
    id: row.id,
    sampleUuid: row.sample_uuid,
    reportCode: row.report_code || null,
    hospitalId: Number(row.hospital_id),
    hospitalUuid: row.hospital_uuid || null,
    hospitalName: row.hospital_name || null,
    adminUuid: row.admin_uuid || null,
    adminName: row.admin_name || null,
    labTechnicianUuid: row.lab_technician_uuid,
    labTechnicianName: row.lab_technician_name,
    patientUuid: row.patient_uuid,
    patientCode: row.patient_code || null,
    patientName: row.patient_name || null,
    doctorUuid: row.doctor_uuid || null,
    doctorCode: row.doctor_code || null,
    doctorName: row.doctor_name || null,
    testCategory: row.test_category,
    testName: row.test_name,
    containerId: row.container_id,
    containerType: row.container_type || "",
    sampleVolumeMl: Number(row.sample_volume_ml || 0),
    fastingStatus: row.fasting_status || "",
    storageLocation: row.storage_location || "",
    collectionSite: row.collection_site || "",
    collectedAt: row.collected_at,
    processingStartedAt: row.processing_started_at,
    resultDate: row.result_date,
    resultValues: parseJsonSafe(row.result_values, []),
    resultSummary: row.result_summary || "",
    isCriticalValue: Boolean(row.is_critical_value),
    reportAmount: row.report_amount !== null && row.report_amount !== undefined ? Number(row.report_amount) : null,
    paymentStatus: row.payment_status || "Unpaid",
    amountPaid: Number(row.amount_paid || 0),
    paymentMethod: row.payment_method || "",
    paymentReference: row.payment_reference || "",
    paymentDate: row.payment_date || null,
    financePosted: Boolean(row.finance_posted),
    handoverStatus: row.handover_status || "Pending",
    handedOverAt: row.handed_over_at,
    handoverMode: row.handover_mode || "",
    receivedByName: row.received_by_name || "",
    receivedByRelation: row.received_by_relation || "",
    receivedByMobile: row.received_by_mobile || "",
    handedOverByUuid: row.handed_over_by_uuid || null,
    handedOverByName: row.handed_over_by_name || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function createLabTestService(pool, labCodeSettingsService = null, adminCodeSettingsService = null) {
  const postLedgerEntry = (executor, payload) => recordExternalLedgerEntry(executor, payload, adminCodeSettingsService);
  async function getDoctor(executor, actorUserId) {
    const [rows] = await executor.execute(
      `SELECT u.id AS user_db_id, u.user_id, u.hospital_id, u.username,
              COALESCE(NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''), u.username) AS doctor_name,
              e.id AS employee_id, e.employee_code AS doctor_code, h.shop_name AS hospital_name
       FROM users u
       LEFT JOIN hospital_employees e ON e.user_id = u.id AND e.deleted_at IS NULL
       LEFT JOIN hospital_branches h ON h.id = u.hospital_id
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

  async function getLabEmployee(executor, actorUserId) {
    const [rows] = await executor.execute(
      `SELECT e.id AS employee_id, e.employee_code, e.first_name, e.last_name,
              e.designation, e.department, u.id AS user_db_id, u.user_id,
             u.hospital_id, u.username, h.hospital_uuid
       FROM users u
       INNER JOIN hospital_employees e ON e.user_id = u.id
       LEFT JOIN hospital_branches h ON h.id = u.hospital_id
       WHERE u.user_id = ? AND u.status = 'active'
         AND e.account_status = 'active' AND LOWER(e.employment_status) = 'active'
         AND e.deleted_at IS NULL AND ${LAB_EMPLOYEE_CONDITION}
       LIMIT 1`,
      [actorUserId],
    );
    if (!rows[0]) return { error: "An active lab employee account is required.", status: 403 };
    if (!rows[0].hospital_id) {
      return { error: "The lab employee is not associated with a hospital.", status: 403 };
    }
    return rows[0];
  }

  async function findAssignedPatient(executor, doctor, patientId, lockRow = false) {
    const [rows] = await executor.execute(
      `SELECT p.patient_uuid, p.patient_code, p.receipt_number,
              p.registered_by, p.created_by, p.updated_by,
              p.first_name, p.last_name, p.mobile_number, p.email,
              p.patient_data, p.hospital_id, p.clinical_status, p.created_at,
              h.shop_name AS hospital_name
       FROM patients p
       INNER JOIN hospital_branches h ON h.id = p.hospital_id
       WHERE p.patient_uuid = ? AND p.hospital_id = ? AND ${ASSIGNED_TO_DOCTOR}
       LIMIT 1${lockRow ? " FOR UPDATE" : ""}`,
      [patientId, doctor.hospital_id, ...doctorAssignmentValues(doctor)],
    );
    return rows[0] || null;
  }

  async function getEmployeesForHospital(executor, hospitalId, lockRows = false) {
    const [rows] = await executor.execute(
      `SELECT e.id, u.user_id AS userUuid, e.employee_code AS employeeId,
              TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS name,
              e.designation, ${EMPLOYEE_DEPARTMENT} AS department
       FROM users u
       INNER JOIN hospital_employees e ON e.user_id = u.id
       WHERE u.hospital_id = ? AND u.status = 'active'
         AND e.account_status = 'active' AND LOWER(e.employment_status) = 'active'
         AND e.deleted_at IS NULL
         AND ${LAB_EMPLOYEE_CONDITION}
       ORDER BY e.first_name, e.last_name${lockRows ? " FOR UPDATE" : ""}`,
      [hospitalId],
    );
    return rows;
  }

  async function updateAssignmentStatus(executor, assignmentGroupUuid, hospitalId) {
    const [items] = await executor.execute(
      `SELECT status FROM lab_sample_records
       WHERE assignment_group_uuid = ? AND hospital_id = ?`,
      [assignmentGroupUuid, hospitalId],
    );
    const active = items.map((item) => item.status).filter((status) => STATUS_RANK.has(status));
    let status;
    if (!active.length) {
      status = items.length && items.every((item) => item.status === "Rejected")
        ? "Rejected"
        : "Cancelled";
    } else {
      status = active.reduce((earliest, current) =>
        STATUS_RANK.get(current) < STATUS_RANK.get(earliest) ? current : earliest,
      );
    }
    await executor.execute(
      "UPDATE lab_sample_records SET assignment_status = ? WHERE assignment_group_uuid = ? AND hospital_id = ?",
      [status, assignmentGroupUuid, hospitalId],
    );
    return status;
  }

  async function writeHistory(executor, {
    hospitalId,
    itemId,
    userId,
    role,
    employeeId = null,
    remarks = null,
  }) {
    await executor.execute(
      `UPDATE lab_sample_records
       SET status_updated_by = ?, status_updated_by_role = ?,
           status_updated_by_employee_id = ?, status_remarks = ?, status_updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND hospital_id = ?`,
      [userId, role, employeeId, remarks, itemId, hospitalId],
    );
  }

  async function getReportAccess(executor, actorUserId, itemId) {
    const doctor = await getDoctor(executor, actorUserId);
    if (!doctor.error) {
      const [reports] = await executor.execute(
        `SELECT COALESCE(sr.report_id, sr.id) AS id, sr.report_file,
                sr.report_result_summary AS result_summary, sr.result_date,
                sr.report_uploaded_at AS uploaded_at, sr.doctor_review_status, sr.doctor_comments,
                p.patient_uuid, p.patient_code, p.first_name, p.last_name
         FROM lab_sample_records sr
         INNER JOIN patients p ON p.patient_uuid = sr.patient_uuid AND p.hospital_id = sr.hospital_id
         WHERE sr.id = ? AND sr.hospital_id = ? AND sr.report_file IS NOT NULL
           AND sr.doctor_uuid = ? AND ${ASSIGNED_TO_DOCTOR}
         LIMIT 1`,
        [
          itemId,
          doctor.hospital_id,
          doctor.user_id,
          doctor.user_id,
          doctor.doctor_name,
          doctor.user_id,
        ],
      );
      return reports[0] ? { report: reports[0], role: "doctor" } : null;
    }

    const [actorRows] = await executor.execute(
      "SELECT id, hospital_id, LOWER(TRIM(role)) AS role FROM users WHERE user_id = ? LIMIT 1",
      [actorUserId],
    );
    const actor = actorRows[0];
    if (actor?.role === "admin" && actor.hospital_id) {
      const [reports] = await executor.execute(
        `SELECT COALESCE(sr.report_id, sr.id) AS id, sr.report_file,
                sr.report_result_summary AS result_summary, sr.result_date,
                sr.report_uploaded_at AS uploaded_at, sr.doctor_review_status, sr.doctor_comments,
                p.patient_uuid, p.patient_code, p.first_name, p.last_name
         FROM lab_sample_records sr
         INNER JOIN patients p ON p.patient_uuid = sr.patient_uuid AND p.hospital_id = sr.hospital_id
         WHERE sr.id = ? AND sr.hospital_id = ? AND sr.report_file IS NOT NULL
         LIMIT 1`,
        [itemId, actor.hospital_id],
      );
      return reports[0] ? { report: reports[0], role: "admin" } : null;
    }

    const employee = await getLabEmployee(executor, actorUserId);
    if (employee.error) return employee;
    const [reports] = await executor.execute(
      `SELECT COALESCE(sr.report_id, sr.id) AS id, sr.report_file,
              sr.report_result_summary AS result_summary, sr.result_date,
              sr.report_uploaded_at AS uploaded_at, sr.doctor_review_status, sr.doctor_comments,
              p.patient_uuid, p.patient_code, p.first_name, p.last_name
       FROM lab_sample_records sr
       INNER JOIN patients p ON p.patient_uuid = sr.patient_uuid AND p.hospital_id = sr.hospital_id
       WHERE sr.id = ? AND sr.hospital_id = ? AND sr.report_file IS NOT NULL
         AND sr.lab_employee_id = ? LIMIT 1`,
      [itemId, employee.hospital_id, employee.employee_id],
    );
    return reports[0] ? { report: reports[0], role: "lab employee" } : null;
  }

  return {
    async employeeDashboard(actorUserId) {
      const employee = await getLabEmployee(pool, actorUserId);
      if (employee.error) return employee;
      const [catalogRows] = await pool.execute(
        `SELECT
           SUM(CASE WHEN test_type IN ('Blood','Urine') THEN 1 ELSE 0 END) AS laboratory_tests,
           SUM(CASE WHEN test_type IN ('Scan','ECG','X-Ray') THEN 1 ELSE 0 END) AS diagnostic_studies
         FROM lab_tests
         WHERE hospital_id = ?`,
        [employee.hospital_uuid],
      );
      const [[pendingRow]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM lab_sample_records
         WHERE hospital_id = ? AND lab_employee_id = ?
           AND status IN ('Assigned','Accepted','Sample Collected','Processing')`,
        [employee.hospital_id, employee.employee_id],
      );
      const [[reportRow]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM lab_sample_records
         WHERE hospital_id = ? AND lab_employee_id = ?
           AND report_file IS NOT NULL`,
        [employee.hospital_id, employee.employee_id],
      );
      return {
        laboratoryTests: Number(catalogRows[0]?.laboratory_tests || 0),
        diagnosticStudies: Number(catalogRows[0]?.diagnostic_studies || 0),
        pendingSamples: Number(pendingRow?.total || 0),
        reportsCompleted: Number(reportRow?.total || 0),
      };
    },

    async hospitalPatients(actorUserId) {
      const employee = await getLabEmployee(pool, actorUserId);
      if (employee.error) return employee;
      const [rows] = await pool.execute(
        `SELECT id, patient_uuid, patient_code, first_name, last_name, patient_data
         FROM patients
         WHERE hospital_id = ?
         ORDER BY first_name, last_name, patient_code
         LIMIT 500`,
        [employee.hospital_id],
      );
      const patients = rows.map((row) => {
        let patientData = {};
        try {
          patientData = typeof row.patient_data === "string" ? JSON.parse(row.patient_data) : row.patient_data || {};
        } catch {
          patientData = {};
        }
        return {
          id: Number(row.id),
          patientUuid: row.patient_uuid,
          patientId: row.patient_code,
          firstName: row.first_name || patientData.firstName || "",
          middleName: patientData.middleName || "",
          lastName: row.last_name || patientData.lastName || "",
          department: patientData.department || "",
          doctorId: patientData.doctorId || "",
          doctorName: patientData.doctorName || "",
        };
      });
      return { patients };
    },

    async hospitalDoctors(actorUserId) {
      const employee = await getLabEmployee(pool, actorUserId);
      if (employee.error) return employee;
      const [rows] = await pool.execute(
        `SELECT u.user_id AS id,
                CONCAT(e.first_name, ' ', COALESCE(e.last_name, '')) AS name,
                e.department
         FROM hospital_employees e
         INNER JOIN users u ON u.id = e.user_id
         WHERE u.hospital_id = ? AND u.status = 'active'
           AND e.account_status = 'active' AND LOWER(e.employment_status) = 'active'
           AND e.deleted_at IS NULL
           AND (LOWER(TRIM(e.role)) = 'doctor' OR LOWER(TRIM(e.login_role)) = 'doctor'
             OR LOWER(TRIM(u.role)) = 'doctor')
         ORDER BY e.first_name, e.last_name`,
        [employee.hospital_id],
      );
      return { doctors: rows.map((row) => ({ id: row.id, name: String(row.name || "").trim(), department: row.department || "" })) };
    },

    async createEmployeeAssignment(actorUserId, body = {}) {
      const patientUuid = String(body.patientUuid || "").trim();
      const doctorUuid = String(body.doctorUuid || "").trim();
      const testId = String(body.testId || "").trim();
      const sampleType = String(body.sampleType || "").trim();
      const additionalNotes = String(body.notes || "").trim();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(patientUuid)) {
        return { error: "Select a valid hospital patient.", status: 400 };
      }
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(doctorUuid)) {
        return { error: "Select a hospital doctor.", status: 400 };
      }
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(testId)) {
        return { error: "Select a valid test from the hospital catalog.", status: 400 };
      }
      if (!TEST_TYPES.has(sampleType)) {
        return { error: "Select a valid lab test category.", status: 400 };
      }
      if (additionalNotes.length > 3000) {
        return { error: "Clinical notes must be 3,000 characters or fewer.", status: 400 };
      }

      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const employee = await getLabEmployee(connection, actorUserId);
        if (employee.error) {
          await connection.rollback();
          transactionStarted = false;
          return employee;
        }
        const [patients] = await connection.execute(
          `SELECT patient_uuid, patient_code, first_name, last_name
           FROM patients
           WHERE patient_uuid = ? AND hospital_id = ? LIMIT 1 FOR UPDATE`,
          [patientUuid, employee.hospital_id],
        );
        if (!patients[0]) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Selected patient does not belong to your hospital.", status: 404 };
        }
        const [doctors] = await connection.execute(
          `SELECT u.user_id, e.employee_code,
                  COALESCE(NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''), u.username) AS doctor_name
           FROM users u
           INNER JOIN hospital_employees e ON e.user_id = u.id
           WHERE u.user_id = ? AND u.hospital_id = ? AND u.status = 'active'
             AND e.account_status = 'active' AND LOWER(e.employment_status) = 'active'
             AND e.deleted_at IS NULL
             AND (LOWER(TRIM(e.role)) = 'doctor' OR LOWER(TRIM(e.login_role)) = 'doctor'
               OR LOWER(TRIM(u.role)) = 'doctor')
           LIMIT 1`,
          [doctorUuid, employee.hospital_id],
        );
        if (!doctors[0]) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Selected doctor is not active in your hospital.", status: 400 };
        }
        const [catalogTests] = await connection.execute(
          `SELECT t.id, t.test_name, t.test_type
           FROM lab_tests t
           INNER JOIN hospital_branches h ON h.hospital_uuid = t.hospital_id
           WHERE t.id = ? AND h.id = ? AND t.test_type = ? LIMIT 1`,
          [testId, employee.hospital_id, sampleType],
        );
        if (!catalogTests[0]) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Selected test is not available in this hospital catalog.", status: 400 };
        }
        const [[hospital]] = await connection.execute(
          `SELECT h.hospital_uuid, h.shop_name AS hospital_name,
                  owner.user_id AS admin_uuid, owner.username AS admin_name
           FROM hospital_branches h
           LEFT JOIN users owner ON owner.id = h.owner_user_id
           WHERE h.id = ? LIMIT 1`,
          [employee.hospital_id],
        );
        const assignedAt = nowDateTime();
        const [insertResult] = await connection.execute(
          `INSERT INTO lab_sample_records (
            sample_uuid, assignment_group_uuid, hospital_id, hospital_uuid, hospital_name, admin_uuid, admin_name,
            lab_technician_uuid, lab_technician_name, lab_employee_id,
            patient_uuid, patient_code, patient_name, doctor_uuid, doctor_code, doctor_name,
            test_category, test_name, lab_test_uuid, department_name, required_date, additional_notes,
            assigned_by, assigned_at, assignment_item_created_at, assignment_item_updated_at,
            assignment_priority, assignment_instructions,
            assignment_status, status, created_by, updated_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Normal', ?, 'Assigned', 'Assigned', ?, ?)`,
          [
            randomUUID(),
            randomUUID(),
            employee.hospital_id,
            hospital?.hospital_uuid || employee.hospital_uuid,
            hospital?.hospital_name || "Hospital",
            hospital?.admin_uuid || null,
            hospital?.admin_name || null,
            employee.user_id,
            [employee.first_name, employee.last_name].filter(Boolean).join(" ").trim() || employee.username,
            employee.employee_id,
            patients[0].patient_uuid,
            patients[0].patient_code || null,
            [patients[0].first_name, patients[0].last_name].filter(Boolean).join(" ").trim(),
            doctors[0].user_id,
            doctors[0].employee_code || doctors[0].user_id,
            doctors[0].doctor_name,
            sampleType,
            catalogTests[0].test_name,
            catalogTests[0].id,
            employee.department || employee.designation || "Laboratory",
            assignedAt.slice(0, 10),
            additionalNotes || null,
            actorUserId,
            assignedAt,
            assignedAt,
            assignedAt,
            additionalNotes || null,
            actorUserId,
            actorUserId,
          ],
        );
        const itemId = Number(insertResult.insertId);
        await writeHistory(connection, {
          hospitalId: employee.hospital_id,
          itemId,
          userId: actorUserId,
          role: "lab technician",
          employeeId: employee.employee_id,
          remarks: "Lab test added by lab technician.",
        });
        await connection.commit();
        transactionStarted = false;
        return { itemId, testName: catalogTests[0].test_name, status: "Assigned" };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async tests(actorUserId, testTypeValue) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;
      const testType = String(testTypeValue || "").trim();
      if (testType && !TEST_TYPES.has(testType)) {
        return { error: "Select a valid test category.", status: 400 };
      }
      const [tests] = await pool.execute(
        `SELECT t.id, t.test_name AS name, t.test_type AS sampleType,
                t.price, t.offer_price AS offerPrice
         FROM lab_tests t
         INNER JOIN hospital_branches h ON h.hospital_uuid = t.hospital_id
         WHERE h.id = ?${testType ? " AND t.test_type = ?" : ""}
         ORDER BY t.test_type, t.test_name`,
        testType ? [doctor.hospital_id, testType] : [doctor.hospital_id],
      );
      return { tests };
    },

    async employees(actorUserId) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;
      return { employees: await getEmployeesForHospital(pool, doctor.hospital_id) };
    },

    async patient(actorUserId, patientId) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;
      const patient = await findAssignedPatient(pool, doctor, patientId);
      if (!patient) return null;
      const patientData = parsePatientData(patient.patient_data);
      const [assignments] = await pool.execute(
        `SELECT i.id AS itemId,
                i.assignment_priority AS priority, i.assignment_instructions AS instructions,
                i.status, i.test_category AS sampleType, i.required_date AS dueDate,
                i.additional_notes AS additionalNotes, i.department_name AS department,
                i.test_name AS testName, e.employee_code AS employeeId,
                TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS employeeName,
                CASE WHEN i.report_file IS NOT NULL THEN COALESCE(i.report_id, i.id) END AS reportId,
                i.report_result_summary AS resultSummary,
                CASE WHEN i.report_file IS NOT NULL THEN i.doctor_review_status END AS doctorReviewStatus,
                i.doctor_comments AS doctorComments
         FROM lab_sample_records i
         INNER JOIN hospital_employees e ON e.id = i.lab_employee_id
         WHERE i.hospital_id = ? AND i.patient_uuid = ? AND i.doctor_uuid = ?
         ORDER BY i.assigned_at DESC, i.id`,
        [doctor.hospital_id, patient.patient_uuid, doctor.user_id],
      );
      return {
        patient: {
          ...patientData,
          id: patient.patient_uuid,
          patientId: patient.patient_code,
          receiptNumber: patient.receipt_number,
          hospitalId: patient.hospital_id,
          registeredBy: patient.registered_by,
          createdBy: patient.created_by || patient.registered_by,
          updatedBy: patient.updated_by || patient.registered_by,
          registeredAt: patient.created_at,
          firstName: patient.first_name,
          middleName: patientData.middleName || "",
          lastName: patient.last_name,
          name: [patient.first_name, patientData.middleName, patient.last_name].filter(Boolean).join(" "),
          age: patientData.age ?? null,
          dateOfBirth: patientData.dateOfBirth || null,
          gender: patientData.gender || null,
          mobileNumber: patient.mobile_number,
          email: patient.email || patientData.email || null,
          aadhaarNumber: maskAadhaar(patientData.aadhaarNumber),
          status: patient.clinical_status,
          department: patientData.department || null,
          assignedDoctor: doctor.doctor_name,
          hospitalName: patient.hospital_name,
        },
        assignments,
      };
    },

    async assign(actorUserId, body = {}) {
      const patientId = String(body.patientId || "").trim();
      const employeeId = numericId(body.employeeId);
      const requiredDate = String(body.requiredDate || "").trim();
      const priority = String(body.priority || "Normal").trim();
      const tests = Array.isArray(body.tests) ? body.tests : [];
      const instructions = String(body.instructions || "").trim();
      const additionalNotes = String(body.additionalNotes || "").trim();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(patientId)) {
        return { error: "Select a valid patient.", status: 400 };
      }
      if (!employeeId) {
        return { error: "Select an active lab employee.", status: 400 };
      }
      if (!isValidDate(requiredDate)) return { error: "Enter a valid required date.", status: 400 };
      if (!PRIORITIES.includes(priority)) return { error: "Select a valid test priority.", status: 400 };
      if (!tests.length || tests.length > 20) {
        return { error: "Select between 1 and 20 lab tests.", status: 400 };
      }
      if (instructions.length > 5000 || additionalNotes.length > 3000) {
        return { error: "Instructions or additional notes exceed the allowed length.", status: 400 };
      }
      const normalizedTests = [];
      const seenTestIds = new Set();
      for (const test of tests) {
        const testId = String(test?.testId || "").trim();
        const sampleType = String(test?.sampleType || "").trim();
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(testId) ||
            !sampleType || sampleType.length > 120 || seenTestIds.has(testId)) {
          return { error: "Each selected test needs a unique test and valid sample type.", status: 400 };
        }
        seenTestIds.add(testId);
        normalizedTests.push({ testId, sampleType });
      }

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
          return { error: "Assigned patient not found.", status: 404 };
        }
        const employees = await getEmployeesForHospital(connection, doctor.hospital_id, true);
        const employee = employees.find((candidate) => Number(candidate.id) === employeeId);
        if (!employee) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Select an active lab employee from your hospital.", status: 400 };
        }
        const placeholders = normalizedTests.map(() => "?").join(", ");
        const [catalogTests] = await connection.execute(
          `SELECT t.id, t.test_name, t.test_type
           FROM lab_tests t
           INNER JOIN hospital_branches h ON h.hospital_uuid = t.hospital_id
           WHERE h.id = ? AND t.id IN (${placeholders})`,
          [doctor.hospital_id, ...normalizedTests.map((test) => test.testId)],
        );
        if (catalogTests.length !== normalizedTests.length) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "One or more selected tests are no longer available.", status: 400 };
        }
        const testsById = new Map(catalogTests.map((test) => [test.id, test]));
        const [[hospital]] = await connection.execute(
          `SELECT h.hospital_uuid, h.shop_name AS hospital_name,
                  owner.user_id AS admin_uuid, owner.username AS admin_name
           FROM hospital_branches h
           LEFT JOIN users owner ON owner.id = h.owner_user_id
           WHERE h.id = ? LIMIT 1`,
          [doctor.hospital_id],
        );
        const assignmentGroupUuid = randomUUID();
        const assignedAt = nowDateTime();
        const patientName = [patient.first_name, patient.last_name].filter(Boolean).join(" ");
        const employeeName = employee.name || employee.userUuid;
        for (const test of normalizedTests) {
          const catalogTest = testsById.get(test.testId);
          if (!catalogTest) {
            throw new Error("A selected lab test disappeared during assignment.");
          }
          const [recordResult] = await connection.execute(
            `INSERT INTO lab_sample_records (
              sample_uuid, assignment_group_uuid, hospital_id, hospital_uuid, hospital_name, admin_uuid, admin_name,
              lab_technician_uuid, lab_technician_name, lab_employee_id,
              patient_uuid, patient_code, patient_name, doctor_uuid, doctor_code, doctor_name,
              test_category, test_name, lab_test_uuid, department_name, required_date, additional_notes,
              assigned_by, assigned_at, assignment_item_created_at, assignment_item_updated_at,
              assignment_priority, assignment_instructions,
              assignment_status, status, created_by, updated_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Assigned', 'Assigned', ?, ?)`,
            [
              randomUUID(),
              assignmentGroupUuid,
              doctor.hospital_id,
              hospital?.hospital_uuid || null,
              hospital?.hospital_name || patient.hospital_name,
              hospital?.admin_uuid || null,
              hospital?.admin_name || null,
              employee.userUuid,
              employeeName,
              employeeId,
              patient.patient_uuid,
              patient.patient_code || null,
              patientName || null,
              doctor.user_id,
              doctor.doctor_code || doctor.user_id,
              doctor.doctor_name,
              test.sampleType,
              catalogTest.test_name,
              test.testId,
              employee.department || "Laboratory",
              requiredDate,
              additionalNotes || null,
              actorUserId,
              assignedAt,
              assignedAt,
              assignedAt,
              priority,
              instructions || null,
              actorUserId,
              actorUserId,
            ],
          );
          const recordId = Number(recordResult.insertId);
          await writeHistory(connection, {
            hospitalId: doctor.hospital_id,
            itemId: recordId,
            userId: actorUserId,
            role: "doctor",
            employeeId: doctor.employee_id || null,
            remarks: "Lab test assigned by doctor.",
          });
        }
        await connection.commit();
        transactionStarted = false;
        return { patientId: patient.patient_code, testCount: normalizedTests.length };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async doctorAssignments(actorUserId, filters = {}) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;
      const query = String(filters.q || "").trim();
      const status = String(filters.status || "").trim();
      const patientId = String(filters.patientId || "").trim();
      const page = filters.page === undefined ? 1 : Number(filters.page);
      const pageSize = filters.pageSize === undefined ? 25 : Number(filters.pageSize);
      if (query.length > 100) return { error: "Search text must be 100 characters or fewer.", status: 400 };
      if (status && !LAB_STATUSES.includes(status) && status !== "pending") {
        return { error: "Select a valid lab status filter.", status: 400 };
      }
      if (!Number.isSafeInteger(page) || page < 1 ||
          !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) {
        return { error: "Page must be positive and page size must be between 1 and 100.", status: 400 };
      }
      const clauses = [
        "i.hospital_id = ?",
        "i.doctor_uuid = ?",
        `p.hospital_id = ? AND ${ASSIGNED_TO_DOCTOR}`,
      ];
      const values = [
        doctor.hospital_id,
        doctor.user_id,
        doctor.hospital_id,
        ...doctorAssignmentValues(doctor),
      ];
      if (status === "pending") {
        clauses.push("i.status IN ('Assigned','Accepted','Sample Collected','Processing')");
      } else if (status) {
        clauses.push("i.status = ?");
        values.push(status);
      }
      if (patientId) {
        clauses.push("p.patient_uuid = ?");
        values.push(patientId);
      }
      if (query) {
        const pattern = `%${query}%`;
        clauses.push(`(
          p.patient_code LIKE ? OR CONCAT(p.first_name, ' ', p.last_name) LIKE ?
          OR i.test_name LIKE ? OR i.department_name LIKE ?
        )`);
        values.push(pattern, pattern, pattern, pattern);
      }
      const where = clauses.join(" AND ");
      const [[countRow]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM lab_sample_records i
         INNER JOIN patients p ON p.patient_uuid = i.patient_uuid AND p.hospital_id = i.hospital_id
         WHERE ${where}`,
        values,
      );
      const total = Number(countRow?.total || 0);
      const [items] = await pool.execute(
        `SELECT i.id, p.patient_uuid AS patientUuid,
                p.patient_code AS patientId,
                p.first_name AS patientFirstName, p.last_name AS patientLastName,
                COALESCE(NULLIF(TRIM(CONCAT_WS(' ', de.first_name, de.last_name)), ''), du.username) AS doctorName,
                i.test_name AS testName, i.department_name AS department, i.test_category AS sampleType,
                COALESCE(dynamic_test.offer_price, dynamic_test.price) AS testFee,
                i.required_date AS dueDate, i.status, i.assignment_priority AS priority,
                i.assignment_instructions AS instructions, i.assigned_at AS assignedAt,
                CASE WHEN i.report_file IS NOT NULL THEN COALESCE(i.report_id, i.id) END AS reportId,
                COALESCE(SHA2(i.report_file, 256), '') AS reportGroupKey,
                COALESCE(i.report_result_summary, i.result_summary) AS resultSummary,
                CASE WHEN i.report_file IS NOT NULL THEN i.doctor_review_status END AS doctorReviewStatus,
                i.doctor_comments AS doctorComments,
                i.container_id AS containerId,
                IF(i.container_id IS NOT NULL, i.container_type, NULL) AS containerType,
                IF(i.container_id IS NOT NULL, i.sample_volume_ml, NULL) AS sampleVolumeMl,
                i.collected_at AS collectedAt, i.result_date AS resultDate,
                IF(i.container_id IS NOT NULL, i.is_critical_value, NULL) AS isCriticalValue,
                IF(i.container_id IS NOT NULL, i.handover_status, NULL) AS handoverStatus,
                i.handed_over_at AS handedOverAt
         FROM lab_sample_records i
         INNER JOIN patients p ON p.patient_uuid = i.patient_uuid AND p.hospital_id = i.hospital_id
         LEFT JOIN hospital_branches price_hospital ON price_hospital.id = i.hospital_id
         LEFT JOIN lab_tests dynamic_test
           ON dynamic_test.id = i.lab_test_uuid
          AND dynamic_test.hospital_id = price_hospital.hospital_uuid
         INNER JOIN users du ON BINARY du.user_id = BINARY i.doctor_uuid
         LEFT JOIN hospital_employees de ON de.user_id = du.id AND de.deleted_at IS NULL
         WHERE ${where}
         ORDER BY i.assigned_at DESC, i.id DESC LIMIT ? OFFSET ?`,
        [...values, pageSize, (page - 1) * pageSize],
      );
      return {
        assignments: items,
        pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      };
    },

    async employeeAssignments(actorUserId, filters = {}) {
      const [actorRows] = await pool.execute(
        `SELECT u.id, u.hospital_id, LOWER(TRIM(u.role)) AS role
         FROM users u WHERE u.user_id = ? LIMIT 1`,
        [actorUserId],
      );
      const actor = actorRows[0];
      const isAdmin = actor?.role === "admin";
      let hospitalId = actor?.hospital_id;
      let employeeId = null;
      if (isAdmin) {
        if (!hospitalId) return { error: "Your account is not associated with a hospital.", status: 403 };
      } else {
        const employee = await getLabEmployee(pool, actorUserId);
        if (employee.error) return employee;
        hospitalId = employee.hospital_id;
        employeeId = employee.employee_id;
      }
      const query = String(filters.q || "").trim();
      const status = String(filters.status || "").trim();
      const sampleType = String(filters.sampleType || "").trim();
      const page = filters.page === undefined ? 1 : Number(filters.page);
      const pageSize = filters.pageSize === undefined ? 25 : Number(filters.pageSize);
      if (query.length > 100) return { error: "Search text must be 100 characters or fewer.", status: 400 };
      if (status && !LAB_STATUSES.includes(status)) return { error: "Select a valid lab status.", status: 400 };
      if (!Number.isSafeInteger(page) || page < 1 ||
          !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) {
        return { error: "Page must be positive and page size must be between 1 and 100.", status: 400 };
      }
      const clauses = ["i.hospital_id = ?"];
      const values = [hospitalId];
      if (employeeId) {
        clauses.push("i.lab_employee_id = ?");
        values.push(employeeId);
      }
      if (status) {
        clauses.push("i.status = ?");
        values.push(status);
      }
      if (sampleType) {
        clauses.push("LOWER(i.test_category) = LOWER(?)");
        values.push(sampleType);
      }
      if (query) {
        const pattern = `%${query}%`;
        clauses.push(`(
          p.patient_code LIKE ? OR CONCAT(p.first_name, ' ', p.last_name) LIKE ?
          OR i.test_name LIKE ?
          OR COALESCE(NULLIF(TRIM(de.employee_code), ''), i.doctor_uuid) LIKE ?
          OR COALESCE(NULLIF(TRIM(CONCAT_WS(' ', de.first_name, de.last_name)), ''), du.username) LIKE ?
        )`);
        values.push(pattern, pattern, pattern, pattern, pattern);
      }
      const where = clauses.join(" AND ");
      const [[countRow]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM lab_sample_records i
         INNER JOIN patients p ON p.patient_uuid = i.patient_uuid AND p.hospital_id = i.hospital_id
         INNER JOIN users du ON BINARY du.user_id = BINARY i.doctor_uuid
         LEFT JOIN hospital_employees de ON de.user_id = du.id AND de.deleted_at IS NULL
         WHERE ${where}`,
        values,
      );
      const total = Number(countRow?.total || 0);
      const [assignments] = await pool.execute(
        `SELECT i.id, p.patient_code AS patientId,
                p.patient_uuid AS patientUuid, p.mobile_number AS patientMobile,
                p.first_name AS patientFirstName, p.last_name AS patientLastName,
                COALESCE(NULLIF(TRIM(de.employee_code), ''), i.doctor_uuid) AS doctorId,
                i.doctor_uuid AS doctorUserId,
                COALESCE(NULLIF(TRIM(CONCAT_WS(' ', de.first_name, de.last_name)), ''), du.username) AS doctorName,
                i.department_name AS department, i.test_name AS testName, i.test_category AS sampleType,
                COALESCE(dynamic_test.offer_price, dynamic_test.price) AS testFee,
                i.required_date AS dueDate, i.status, i.assignment_priority AS priority,
                i.assignment_instructions AS instructions,
                i.additional_notes AS additionalNotes, i.assigned_at AS assignedAt,
                CASE WHEN i.report_file IS NOT NULL THEN COALESCE(i.report_id, i.id) END AS reportId,
                i.report_result_summary AS reportSummary, i.report_uploaded_at AS reportUploadedAt,
                CASE WHEN i.report_file IS NOT NULL THEN i.doctor_review_status END AS doctorReviewStatus,
                i.doctor_comments AS doctorComments,
                IF(i.container_id IS NOT NULL, i.sample_uuid, NULL) AS sampleUuid,
                i.container_id AS containerId,
                IF(i.container_id IS NOT NULL, i.container_type, NULL) AS containerType,
                IF(i.container_id IS NOT NULL, i.sample_volume_ml, NULL) AS sampleVolumeMl,
                IF(i.container_id IS NOT NULL, i.fasting_status, NULL) AS fastingStatus,
                IF(i.container_id IS NOT NULL, i.storage_location, NULL) AS storageLocation,
                IF(i.container_id IS NOT NULL, i.collection_site, NULL) AS collectionSite,
                i.collected_at AS collectedAt, i.result_date AS resultDate,
                i.result_values AS resultValues, i.result_summary AS sampleResultSummary,
                IF(i.container_id IS NOT NULL, i.is_critical_value, NULL) AS isCriticalValue,
                IF(i.container_id IS NOT NULL, i.report_amount, NULL) AS reportAmount,
                IF(i.container_id IS NOT NULL, i.payment_status, NULL) AS paymentStatus,
                IF(i.container_id IS NOT NULL, i.amount_paid, NULL) AS amountPaid,
                IF(i.container_id IS NOT NULL, i.payment_method, NULL) AS paymentMethod,
                IF(i.container_id IS NOT NULL, i.payment_reference, NULL) AS paymentReference,
                IF(i.container_id IS NOT NULL, i.payment_date, NULL) AS paymentDate,
                IF(i.container_id IS NOT NULL, i.handover_status, NULL) AS handoverStatus,
                i.handed_over_at AS handedOverAt,
                IF(i.container_id IS NOT NULL, i.handover_mode, NULL) AS handoverMode,
                IF(i.container_id IS NOT NULL, i.received_by_name, NULL) AS receivedByName,
                IF(i.container_id IS NOT NULL, i.received_by_relation, NULL) AS receivedByRelation,
                IF(i.container_id IS NOT NULL, i.received_by_mobile, NULL) AS receivedByMobile,
                i.hospital_uuid AS hospitalUuid, i.hospital_name AS hospitalName,
                i.admin_uuid AS adminUuid, i.admin_name AS adminName,
                       i.lab_technician_uuid AS labTechnicianUuid, i.lab_technician_name AS labTechnicianName,
                       te.employee_code AS labTechnicianId
         FROM lab_sample_records i
         INNER JOIN patients p ON p.patient_uuid = i.patient_uuid AND p.hospital_id = i.hospital_id
         INNER JOIN users du ON BINARY du.user_id = BINARY i.doctor_uuid
         LEFT JOIN hospital_employees de ON de.user_id = du.id AND de.deleted_at IS NULL
         LEFT JOIN hospital_employees te ON te.id = i.lab_employee_id AND te.deleted_at IS NULL
         LEFT JOIN hospital_branches price_hospital ON price_hospital.id = i.hospital_id
         LEFT JOIN lab_tests dynamic_test
           ON dynamic_test.id = i.lab_test_uuid
          AND dynamic_test.hospital_id = price_hospital.hospital_uuid
         WHERE ${where}
         ORDER BY CASE i.assignment_priority WHEN 'Emergency' THEN 0 WHEN 'Urgent' THEN 1 ELSE 2 END,
                  i.required_date, i.assigned_at DESC
         LIMIT ? OFFSET ?`,
        [...values, pageSize, (page - 1) * pageSize],
      );
      return {
        assignments,
        pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      };
    },

    async superAdminAssignments(actorUserId, filters = {}) {
      const [admins] = await pool.execute(
        `SELECT user_id FROM users
         WHERE user_id = ? AND status = 'active' AND LOWER(role) = 'superadmin'
         LIMIT 1`,
        [actorUserId],
      );
      if (!admins[0]) return { error: "Super Admin access is required.", status: 403 };
      const hospitalId = numericId(filters.hospitalId);
      if (!hospitalId) return { error: "Select a valid hospital to monitor.", status: 400 };
      const query = String(filters.q || "").trim();
      const status = String(filters.status || "").trim();
      const page = filters.page === undefined ? 1 : Number(filters.page);
      const pageSize = filters.pageSize === undefined ? 25 : Number(filters.pageSize);
      if (query.length > 100) return { error: "Search text must be 100 characters or fewer.", status: 400 };
      if (status && !LAB_STATUSES.includes(status) && status !== "pending") {
        return { error: "Select a valid lab status filter.", status: 400 };
      }
      if (!Number.isSafeInteger(page) || page < 1 ||
          !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) {
        return { error: "Page must be positive and page size must be between 1 and 100.", status: 400 };
      }
      const clauses = ["i.hospital_id = ?"];
      const values = [hospitalId];
      if (status === "pending") {
        clauses.push("i.status IN ('Assigned','Accepted','Sample Collected','Processing')");
      } else if (status) {
        clauses.push("i.status = ?");
        values.push(status);
      }
      if (query) {
        const pattern = `%${query}%`;
        clauses.push(`(
          p.patient_code LIKE ? OR CONCAT(p.first_name, ' ', p.last_name) LIKE ?
          OR i.test_name LIKE ? OR COALESCE(NULLIF(TRIM(CONCAT_WS(' ', de.first_name, de.last_name)), ''), du.username) LIKE ?
        )`);
        values.push(pattern, pattern, pattern, pattern);
      }
      const where = clauses.join(" AND ");
      const joins = `
        FROM lab_sample_records i
        INNER JOIN patients p ON p.patient_uuid = i.patient_uuid AND p.hospital_id = i.hospital_id
        INNER JOIN users du ON BINARY du.user_id = BINARY i.doctor_uuid
        LEFT JOIN hospital_employees de ON de.user_id = du.id AND de.deleted_at IS NULL
      `;
      const [[countRow]] = await pool.execute(
        `SELECT COUNT(*) AS total ${joins} WHERE ${where}`,
        values,
      );
      const total = Number(countRow?.total || 0);
      const [assignments] = await pool.execute(
        `SELECT i.id, p.patient_code AS patientId,
                p.patient_uuid AS patientUuid,
                p.first_name AS patientFirstName, p.last_name AS patientLastName,
                COALESCE(NULLIF(TRIM(de.employee_code), ''), i.doctor_uuid) AS doctorId,
                i.doctor_uuid AS doctorUserId,
                COALESCE(NULLIF(TRIM(CONCAT_WS(' ', de.first_name, de.last_name)), ''), du.username) AS doctorName,
                i.department_name AS department, i.test_name AS testName, i.test_category AS sampleType,
                i.required_date AS dueDate, i.status, i.assignment_priority AS priority,
                i.assigned_at AS assignedAt, i.assignment_instructions AS instructions,
                h.shop_name AS hospitalName, e.employee_code AS employeeId,
                TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS employeeName
         ${joins}
         INNER JOIN hospital_branches h ON h.id = i.hospital_id
         INNER JOIN hospital_employees e ON e.id = i.lab_employee_id
         WHERE ${where}
         ORDER BY i.assigned_at DESC, i.id DESC LIMIT ? OFFSET ?`,
        [...values, pageSize, (page - 1) * pageSize],
      );
      return {
        assignments,
        pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      };
    },

    async changeStatus(actorUserId, itemIdValue, body = {}) {
      const itemId = numericId(itemIdValue);
      if (!itemId) return { error: "Invalid lab assignment item.", status: 400 };
      const newStatus = String(body.status || "").trim();
      if (!LAB_STATUSES.includes(newStatus) || newStatus === "Report Uploaded" || newStatus === "Reviewed by Doctor") {
        return { error: "Select a valid lab status transition.", status: 400 };
      }
      const remarks = String(body.remarks || "").trim();
      if (remarks.length > 3000) return { error: "Remarks must be 3,000 characters or fewer.", status: 400 };

      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const doctor = await getDoctor(connection, actorUserId);
        const isDoctor = !doctor.error;
        const employee = isDoctor ? null : await getLabEmployee(connection, actorUserId);
        if (!isDoctor && employee.error) {
          await connection.rollback();
          transactionStarted = false;
          return employee;
        }
        const actor = isDoctor ? doctor : employee;
        const [items] = await connection.execute(
          `SELECT i.id, i.hospital_id, i.assignment_group_uuid, i.lab_employee_id,
                  i.status, i.test_category AS sample_type, i.doctor_uuid AS doctor_id,
                  i.patient_uuid AS patient_id
           FROM lab_sample_records i
           WHERE i.id = ? AND i.hospital_id = ? LIMIT 1 FOR UPDATE`,
          [itemId, actor.hospital_id],
        );
        const item = items[0];
        if (!item || (employee && Number(item.lab_employee_id) !== Number(employee.employee_id))) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Assigned lab test not found.", status: 404 };
        }
        if (isDoctor) {
          const patient = await findAssignedPatient(connection, doctor, item.patient_id);
          if (item.doctor_id !== doctor.user_id || !patient || newStatus !== "Cancelled") {
            await connection.rollback();
            transactionStarted = false;
            return { error: "Doctors may only cancel their own active patient lab assignments.", status: 403 };
          }
          if (["Report Uploaded", "Reviewed by Doctor", "Cancelled", "Rejected"].includes(item.status)) {
            await connection.rollback();
            transactionStarted = false;
            return { error: "This lab assignment can no longer be cancelled.", status: 409 };
          }
        } else {
          const allowed = item.status === "Accepted" && isDiagnosticSampleType(item.sample_type)
            ? ["Processing"]
            : EMPLOYEE_TRANSITIONS[item.status] || [];
          if (!allowed.includes(newStatus)) {
            await connection.rollback();
            transactionStarted = false;
            return { error: `Cannot change a ${item.status} assignment to ${newStatus}.`, status: 409 };
          }
          if (newStatus === "Rejected" && !remarks) {
            await connection.rollback();
            transactionStarted = false;
            return { error: "Enter a reason for rejecting this assignment.", status: 400 };
          }
        }
        await connection.execute(
          `UPDATE lab_sample_records SET status = ? WHERE id = ? AND hospital_id = ?`,
          [newStatus, itemId, actor.hospital_id],
        );
        await writeHistory(connection, {
          hospitalId: actor.hospital_id,
          itemId,
          userId: actorUserId,
          role: isDoctor ? "doctor" : "lab technician",
          employeeId: employee?.employee_id || doctor.employee_id || null,
          remarks: remarks || null,
        });
        const assignmentStatus = await updateAssignmentStatus(
          connection,
          item.assignment_group_uuid,
          actor.hospital_id,
        );
        await connection.commit();
        transactionStarted = false;
        return { itemId, status: newStatus, assignmentStatus };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async uploadReport(actorUserId, itemIdValue, file, resultSummary = "", resultDateValue = "", paymentDetails = {}) {
      const itemId = numericId(itemIdValue);
      if (!itemId) return { error: "Invalid lab assignment item.", status: 400 };
      if (!file?.buffer?.length || file.buffer.length > LAB_REPORT_MAX_BYTES) {
        return { error: "Choose a PDF report smaller than 10 MB.", status: 400 };
      }
      if (file.buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
        return { error: "The selected report is not a valid PDF document.", status: 400 };
      }
      const summary = String(resultSummary || "").trim();
      if (summary.length > 5000) return { error: "Result summary must be 5,000 characters or fewer.", status: 400 };
      const resultDate = normalizeDateTime(resultDateValue);
      if (!resultDate) return { error: "Enter a valid result date and time.", status: 400 };
      const reportAmount = paymentDetails.reportAmount === "" || paymentDetails.reportAmount == null
        ? null
        : Number(paymentDetails.reportAmount);
      const amountPaid = paymentDetails.amountPaid === "" || paymentDetails.amountPaid == null
        ? null
        : Number(paymentDetails.amountPaid);
      const normalizedReportAmount = Number.isFinite(reportAmount) ? Number(reportAmount.toFixed(2)) : null;
      const normalizedAmountPaid = Number.isFinite(amountPaid) ? Number(amountPaid.toFixed(2)) : null;
      const paymentMethod = String(paymentDetails.paymentMethod || "").trim();
      const paymentReference = String(paymentDetails.paymentReference || "").trim().slice(0, 191) || null;

      const connection = await pool.getConnection();
      let transactionStarted = false;
      let reportPath = "";
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const employee = await getLabEmployee(connection, actorUserId);
        if (employee.error) {
          await connection.rollback();
          transactionStarted = false;
          return employee;
        }
        const [items] = await connection.execute(
          `SELECT i.id, i.hospital_id, i.assignment_group_uuid, i.lab_employee_id, i.status,
                  i.test_category AS sample_type, i.patient_uuid AS patient_id, i.test_name,
                  i.report_file, p.patient_code,
                  TRIM(CONCAT_WS(' ', p.first_name, p.last_name)) AS patient_name,
                  h.shop_name AS hospital_name
           FROM lab_sample_records i
           INNER JOIN patients p ON p.patient_uuid = i.patient_uuid AND p.hospital_id = i.hospital_id
           INNER JOIN hospital_branches h ON h.id = i.hospital_id
           WHERE i.id = ? AND i.hospital_id = ? AND i.lab_employee_id = ?
           LIMIT 1 FOR UPDATE`,
          [itemId, employee.hospital_id, employee.employee_id],
        );
        const item = items[0];
        if (!item) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Assigned lab test not found.", status: 404 };
        }
        if (item.status !== "Completed") {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Complete the lab test before uploading its report.", status: 409 };
        }
        if (item.report_file) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "A report has already been uploaded for this lab test.", status: 409 };
        }
        const isDiagnostic = isDiagnosticSampleType(item.sample_type);
        if (isDiagnostic) {
          const validPaymentMethods = ["Cash", "UPI", "Card", "Bank Transfer"];
          if (!Number.isFinite(reportAmount) || reportAmount <= 0 || reportAmount !== normalizedReportAmount) {
            await connection.rollback();
            transactionStarted = false;
            return { error: "Enter a valid diagnostic test fee.", status: 400 };
          }
          if (!Number.isFinite(amountPaid) || amountPaid !== normalizedAmountPaid || normalizedAmountPaid !== normalizedReportAmount) {
            await connection.rollback();
            transactionStarted = false;
            return { error: "Enter the full diagnostic test fee collected before uploading the report.", status: 400 };
          }
          if (!validPaymentMethods.includes(paymentMethod)) {
            await connection.rollback();
            transactionStarted = false;
            return { error: "Select a valid diagnostic payment method.", status: 400 };
          }
        }
        const reportCode = adminCodeSettingsService && employee.hospital_uuid
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            employee.hospital_uuid,
            "lab_report",
            { table: "lab_sample_records", column: "report_code" },
          )
          : null;
        const filename = `${randomUUID()}.pdf`;
        await fs.mkdir(PRIVATE_REPORT_DIRECTORY, { recursive: true });
        reportPath = path.join(PRIVATE_REPORT_DIRECTORY, filename);
        await fs.writeFile(reportPath, file.buffer, { flag: "wx" });
        const paymentDate = isDiagnostic ? nowDateTime() : null;
        await connection.execute(
          `UPDATE lab_sample_records
           SET report_code = ?, report_file = ?, report_result_summary = ?, result_date = ?,
               report_amount = COALESCE(?, report_amount),
               payment_status = COALESCE(?, payment_status),
               amount_paid = COALESCE(?, amount_paid),
               payment_method = COALESCE(?, payment_method),
               payment_reference = COALESCE(?, payment_reference),
               payment_date = COALESCE(?, payment_date),
               report_uploaded_by = ?, report_uploaded_by_employee_id = ?,
               report_uploaded_at = CURRENT_TIMESTAMP,
               doctor_review_status = 'Pending', doctor_comments = NULL,
               reviewed_by = NULL, reviewed_at = NULL,
               finance_posted = IF(?, TRUE, finance_posted),
               status = 'Report Uploaded',
               handover_status = IF(handover_status = 'Handed Over', 'Handed Over', 'Ready'),
               updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [
            reportCode,
            filename,
            summary || null,
            resultDate,
            isDiagnostic ? normalizedReportAmount : null,
            isDiagnostic ? "Paid" : null,
            isDiagnostic ? normalizedAmountPaid : null,
            isDiagnostic ? paymentMethod : null,
            isDiagnostic ? paymentReference : null,
            paymentDate,
            actorUserId,
            employee.employee_id,
            isDiagnostic ? 1 : 0,
            actorUserId,
            itemId,
            employee.hospital_id,
          ],
        );
        if (isDiagnostic) {
          const ledgerEntry = await postLedgerEntry(connection, {
            hospitalId: employee.hospital_id,
            hospitalName: item.hospital_name,
            sourceModule: "lab_technician",
            sourceId: `diagnostic-report-${item.id}`,
            sourceReference: String(item.id),
            entryType: "credit",
            category: "Diagnostic Test Fee",
            title: item.test_name,
            partyName: item.patient_name || "Patient",
            amount: normalizedReportAmount,
            paymentMethod: paymentMethod.toLowerCase(),
            paymentStatus: "paid",
            transactionReference: paymentReference || `LAB-${item.id}`,
            entryDate: paymentDate.slice(0, 10),
            notes: `Diagnostic test fee collected by ${employee.first_name || employee.username}`,
            actorUserId,
          });
          if (!ledgerEntry) throw new Error("Diagnostic payment could not be posted to the hospital ledger.");
        }
        await writeHistory(connection, {
          hospitalId: employee.hospital_id,
          itemId,
          userId: actorUserId,
          role: "lab technician",
          employeeId: employee.employee_id,
          remarks: "Lab report uploaded.",
        });
        const assignmentStatus = await updateAssignmentStatus(
          connection,
          item.assignment_group_uuid,
          employee.hospital_id,
        );
        await connection.commit();
        transactionStarted = false;
        return { itemId, status: "Report Uploaded", assignmentStatus };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        if (reportPath) await fs.rm(reportPath, { force: true });
        if (error.code === "ER_DUP_ENTRY") {
          return { error: "A report has already been uploaded for this lab test.", status: 409 };
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async uploadGroupReport(actorUserId, itemIdValues, file, resultSummary = "", resultDateValue = "") {
      const itemIds = Array.isArray(itemIdValues)
        ? [...new Set(itemIdValues.map(numericId).filter(Boolean))]
        : [];
      if (!itemIds.length) return { error: "Select at least one lab test record.", status: 400 };
      if (!file?.buffer?.length || file.buffer.length > LAB_REPORT_MAX_BYTES) {
        return { error: "Choose a PDF report smaller than 10 MB.", status: 400 };
      }
      if (file.buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
        return { error: "The selected report is not a valid PDF document.", status: 400 };
      }
      const summary = String(resultSummary || "").trim();
      if (summary.length > 5000) return { error: "Result summary must be 5,000 characters or fewer.", status: 400 };
      const resultDate = normalizeDateTime(resultDateValue);
      if (!resultDate) return { error: "Enter a valid result date and time.", status: 400 };

      const connection = await pool.getConnection();
      let transactionStarted = false;
      let reportPath = "";
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const employee = await getLabEmployee(connection, actorUserId);
        if (employee.error) {
          await connection.rollback();
          transactionStarted = false;
          return employee;
        }
        const placeholders = itemIds.map(() => "?").join(", ");
        const [items] = await connection.execute(
          `SELECT i.id, i.hospital_id, i.assignment_group_uuid, i.lab_employee_id, i.status,
                  i.test_category AS sample_type, i.patient_uuid AS patient_id, i.report_file
           FROM lab_sample_records i
           WHERE i.id IN (${placeholders})
             AND i.hospital_id = ? AND i.lab_employee_id = ?
           FOR UPDATE`,
          [...itemIds, employee.hospital_id, employee.employee_id],
        );
        if (items.length !== itemIds.length) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "One or more assigned lab tests could not be found.", status: 404 };
        }
        if (items.some((item) => isDiagnosticSampleType(item.sample_type))) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Diagnostic reports must be uploaded individually with payment collection.", status: 400 };
        }
        const patientIds = new Set(items.map((item) => item.patient_id));
        const sampleTypes = new Set(items.map((item) => String(item.sample_type || "").toLowerCase()));
        if (patientIds.size !== 1 || sampleTypes.size !== 1) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "PDF reports can only be uploaded for one patient and test category.", status: 400 };
        }
        if (items.some((item) => item.status !== "Completed")) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Complete all grouped lab tests before uploading the PDF report.", status: 409 };
        }
        if (items.some((item) => item.report_file)) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "A report has already been uploaded for one or more selected tests.", status: 409 };
        }

        const filename = `${randomUUID()}.pdf`;
        await fs.mkdir(PRIVATE_REPORT_DIRECTORY, { recursive: true });
        reportPath = path.join(PRIVATE_REPORT_DIRECTORY, filename);
        await fs.writeFile(reportPath, file.buffer, { flag: "wx" });

        for (const item of items) {
          const reportCode = adminCodeSettingsService && employee.hospital_uuid
            ? await adminCodeSettingsService.generateNextCode(
              connection,
              employee.hospital_uuid,
              "lab_report",
              { table: "lab_sample_records", column: "report_code" },
            )
            : null;
          await connection.execute(
            `UPDATE lab_sample_records
             SET report_code = ?, report_file = ?, report_result_summary = ?, result_date = ?,
                 report_uploaded_by = ?, report_uploaded_by_employee_id = ?,
                 report_uploaded_at = CURRENT_TIMESTAMP, doctor_review_status = 'Pending',
                 doctor_comments = NULL, reviewed_by = NULL, reviewed_at = NULL,
                 status = 'Report Uploaded',
                 handover_status = IF(handover_status = 'Handed Over', 'Handed Over', 'Ready'),
                 updated_by = ?
             WHERE id = ? AND hospital_id = ?`,
            [
              reportCode,
              filename,
              summary || null,
              resultDate,
              actorUserId,
              employee.employee_id,
              actorUserId,
              item.id,
              employee.hospital_id,
            ],
          );
          await writeHistory(connection, {
            hospitalId: employee.hospital_id,
            itemId: item.id,
            userId: actorUserId,
            role: "lab technician",
            employeeId: employee.employee_id,
            remarks: "Grouped PDF lab report uploaded.",
          });
        }
        const assignmentGroups = [...new Set(items.map((item) => item.assignment_group_uuid))];
        for (const assignmentGroupUuid of assignmentGroups) {
          await updateAssignmentStatus(connection, assignmentGroupUuid, employee.hospital_id);
        }
        await connection.commit();
        transactionStarted = false;
        return { itemIds, status: "Report Uploaded" };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        if (reportPath) await fs.rm(reportPath, { force: true });
        if (error.code === "ER_DUP_ENTRY") {
          return { error: "A report has already been uploaded for this lab test.", status: 409 };
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async report(actorUserId, itemIdValue) {
      const itemId = numericId(itemIdValue);
      if (!itemId) return { error: "Invalid lab assignment item.", status: 400 };
      const access = await getReportAccess(pool, actorUserId, itemId);
      if (access?.error) return access;
      if (!access) return null;
      const report = access.report;
      const filename = path.basename(String(report.report_file || ""));
      if (!/^[0-9a-f-]{36}\.pdf$/i.test(filename)) {
        throw new Error("The lab report file reference is invalid.");
      }
      return {
        report: {
          id: report.id,
          itemId,
          patientId: report.patient_code,
          patientName: [report.first_name, report.last_name].filter(Boolean).join(" "),
          resultSummary: report.result_summary,
          resultDate: report.result_date,
          uploadedAt: report.uploaded_at,
          doctorReviewStatus: report.doctor_review_status,
          doctorComments: report.doctor_comments,
        },
        filePath: path.join(PRIVATE_REPORT_DIRECTORY, filename),
      };
    },

    async review(actorUserId, itemIdValue, body = {}) {
      const itemId = numericId(itemIdValue);
      const doctorComments = String(body.doctorComments || "").trim();
      if (!itemId) return { error: "Invalid lab assignment item.", status: 400 };
      if (doctorComments.length > 5000) {
        return { error: "Doctor comments must be 5,000 characters or fewer.", status: 400 };
      }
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
        const [items] = await connection.execute(
          `SELECT i.id, i.hospital_id, i.assignment_group_uuid, i.status,
                  i.doctor_uuid AS doctor_id, i.patient_uuid AS patient_id, i.report_file
           FROM lab_sample_records i
           WHERE i.id = ? AND i.hospital_id = ? AND i.doctor_uuid = ?
           LIMIT 1 FOR UPDATE`,
          [itemId, doctor.hospital_id, doctor.user_id],
        );
        const item = items[0];
        const patient = item
          ? await findAssignedPatient(connection, doctor, item.patient_id)
          : null;
        if (!item || !patient) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Assigned lab test not found.", status: 404 };
        }
        if (!["Report Uploaded", "Reviewed by Doctor"].includes(item.status)) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Only uploaded reports can be reviewed.", status: 409 };
        }
        if (!item.report_file) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "The uploaded report could not be found.", status: 404 };
        }
        await connection.execute(
          `UPDATE lab_sample_records SET doctor_review_status = 'Reviewed',
             doctor_comments = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
           WHERE id = ? AND hospital_id = ?`,
          [doctorComments || null, actorUserId, itemId, doctor.hospital_id],
        );
        if (item.status !== "Reviewed by Doctor") {
          await connection.execute(
            `UPDATE lab_sample_records SET status = 'Reviewed by Doctor'
             WHERE id = ? AND hospital_id = ?`,
            [itemId, doctor.hospital_id],
          );
          await writeHistory(connection, {
            hospitalId: doctor.hospital_id,
            itemId,
            userId: actorUserId,
            role: "doctor",
            employeeId: doctor.employee_id || null,
            remarks: doctorComments || "Report reviewed by doctor.",
          });
          await updateAssignmentStatus(connection, item.assignment_group_uuid, doctor.hospital_id);
        }
        await connection.commit();
        transactionStarted = false;
        return { itemId, status: "Reviewed by Doctor", doctorComments: doctorComments || null };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async collectSample(actorUserId, itemIdValue, body = {}) {
      const itemId = numericId(itemIdValue);
      if (!itemId) return { error: "Invalid lab assignment item.", status: 400 };
      let containerId = String(body.containerId || "").trim().toUpperCase().slice(0, 64);
      const containerType = String(body.containerType || "").trim().slice(0, 64);
      const sampleVolumeMl = Number(body.sampleVolumeMl);
      const collectedAt = normalizeDateTime(body.collectedAt) || nowDateTime();
      const resultDate = normalizeDateTime(body.resultDate);
      const fastingStatus = String(body.fastingStatus || "").trim().slice(0, 32);
      const storageLocation = String(body.storageLocation || "").trim().slice(0, 120);
      const collectionSite = String(body.collectionSite || "").trim().slice(0, 120);
      const rawReportAmount = body.reportAmount;
      const reportAmount = rawReportAmount !== undefined && rawReportAmount !== null && rawReportAmount !== ""
        ? Number(rawReportAmount)
        : null;
      const rawAmountPaid = body.amountPaid;
      const amountPaid = rawAmountPaid !== undefined && rawAmountPaid !== null && rawAmountPaid !== ""
        ? Number(rawAmountPaid)
        : 0;
      const paymentMethod = String(body.paymentMethod || "").trim().slice(0, 32) || null;
      const paymentReference = String(body.paymentReference || "").trim().slice(0, 191) || null;
      const requestedPayStatus = ["Unpaid", "Partial", "Paid"].includes(body.paymentStatus)
        ? body.paymentStatus
        : null;
      const paymentStatus = requestedPayStatus || (
        reportAmount !== null && reportAmount > 0
          ? (amountPaid >= reportAmount ? "Paid" : amountPaid > 0 ? "Partial" : "Unpaid")
          : (amountPaid > 0 ? "Paid" : "Unpaid")
      );

      if (!containerId) return { error: "Enter a stored container or tube ID.", status: 400 };
      if (!Number.isFinite(sampleVolumeMl) || sampleVolumeMl <= 0 || sampleVolumeMl > 5000) {
        return { error: "Enter a valid sample volume in mL.", status: 400 };
      }
      if (!resultDate) return { error: "Enter a valid result date and time.", status: 400 };

      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const employee = await getLabEmployee(connection, actorUserId);
        if (employee.error) {
          await connection.rollback();
          transactionStarted = false;
          return employee;
        }

        const [items] = await connection.execute(
          `SELECT i.id, i.hospital_id, i.assignment_group_uuid, i.lab_employee_id, i.status,
                  i.test_category AS sample_type,
                  i.test_name, i.patient_uuid, p.patient_code,
                  TRIM(CONCAT_WS(' ', p.first_name, p.last_name)) AS patient_name,
                  i.doctor_uuid AS doctor_id, i.doctor_code, i.doctor_name,
                  i.hospital_uuid, i.hospital_name, i.admin_uuid, i.admin_name
           FROM lab_sample_records i
           INNER JOIN patients p ON p.patient_uuid = i.patient_uuid AND p.hospital_id = i.hospital_id
           WHERE i.id = ? AND i.hospital_id = ? LIMIT 1 FOR UPDATE`,
          [itemId, employee.hospital_id],
        );
        const item = items[0];
        if (!item || Number(item.lab_employee_id) !== Number(employee.employee_id)) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Assigned lab test not found.", status: 404 };
        }
        if (["Cancelled", "Rejected"].includes(item.status)) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Cannot collect a sample for a cancelled or rejected test.", status: 409 };
        }

        const technicianName = [employee.first_name, employee.last_name].filter(Boolean).join(" ").trim() || employee.username;
        const [existingSample] = await connection.execute(
          "SELECT id, container_id, finance_posted FROM lab_sample_records WHERE id = ? LIMIT 1 FOR UPDATE",
          [itemId],
        );
        if (!existingSample[0]) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Assigned lab test record was not found.", status: 404 };
        }
        if (containerId === "AUTO") {
          if (!adminCodeSettingsService?.generateNextCode || !employee.hospital_uuid) {
            throw new Error("Admin lab test code generation is not configured for this hospital.");
          }
          containerId = await adminCodeSettingsService.generateNextCode(
            connection,
            employee.hospital_uuid,
            `lab_sample_${labCategoryCodeKey(item.sample_type)}`,
            { table: "lab_sample_records", column: "container_id" },
          );
        }

        const effectivePaid = paymentStatus === "Paid" && reportAmount !== null && amountPaid <= 0
          ? reportAmount
          : amountPaid;
        const paymentDateVal = effectivePaid > 0 ? nowDateTime() : null;

        let financePosted = Boolean(existingSample[0]?.finance_posted);
        if (!financePosted && effectivePaid > 0 && typeof recordExternalLedgerEntry === "function") {
          try {
            await postLedgerEntry(connection, {
              hospitalId: item.hospital_id,
              hospitalName: item.hospital_name || "Hospital",
              sourceModule: "lab_technician",
              sourceId: String(itemId),
              sourceReference: containerId,
              entryType: "credit",
              category: "Lab Report Fee",
              title: `${item.test_name} (${containerId})`,
              partyName: item.patient_name || "Patient",
              amount: Number(effectivePaid.toFixed(2)),
              paymentMethod: (paymentMethod || "cash").toLowerCase(),
              paymentStatus: paymentStatus.toLowerCase(),
              transactionReference: paymentReference || containerId,
              entryDate: collectedAt.slice(0, 10),
              notes: `Lab test fee collected (${paymentStatus}) by ${technicianName}`,
              actorUserId,
            });
            financePosted = true;
          } catch (ledgerErr) {
            console.error("Could not auto-post lab fee to ledger:", ledgerErr.message);
          }
        }

        await connection.execute(
          `UPDATE lab_sample_records
           SET hospital_uuid = ?, hospital_name = ?, admin_uuid = ?, admin_name = ?,
               lab_technician_uuid = ?, lab_technician_name = ?,
               container_id = ?, container_type = ?, sample_volume_ml = ?,
               fasting_status = ?, storage_location = ?,
               collection_site = ?, collected_at = ?, result_date = ?,
               report_amount = COALESCE(?, report_amount),
               payment_status = ?, amount_paid = ?,
               payment_method = COALESCE(?, payment_method),
               payment_reference = COALESCE(?, payment_reference),
               payment_date = COALESCE(?, payment_date),
               finance_posted = ?,
               updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [
            item.hospital_uuid || null,
            item.hospital_name || null,
            item.admin_uuid || null,
            item.admin_name || null,
            employee.user_id,
            technicianName,
            containerId,
            containerType || null,
            sampleVolumeMl,
            fastingStatus || null,
            storageLocation || null,
            collectionSite || null,
            collectedAt,
            resultDate,
            reportAmount,
            paymentStatus,
            effectivePaid,
            paymentMethod,
            paymentReference,
            paymentDateVal,
            financePosted ? 1 : 0,
            actorUserId,
            itemId,
            employee.hospital_id,
          ],
        );

        if (["Assigned", "Accepted"].includes(item.status)) {
          await connection.execute(
            "UPDATE lab_sample_records SET status = 'Sample Collected' WHERE id = ? AND hospital_id = ?",
            [itemId, employee.hospital_id],
          );
          await writeHistory(connection, {
            hospitalId: employee.hospital_id,
            itemId,
            userId: actorUserId,
            role: "lab technician",
            employeeId: employee.employee_id,
            remarks: `Sample collected (Container: ${containerId}).`,
          });
          await updateAssignmentStatus(connection, item.assignment_group_uuid, employee.hospital_id);
        }

        const [saved] = await connection.execute(
          "SELECT * FROM lab_sample_records WHERE id = ? LIMIT 1",
          [itemId],
        );
        await connection.commit();
        transactionStarted = false;
        return { sampleRecord: serializeSampleRecord(saved[0]) };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") {
          return { error: `Container ID '${containerId}' is already in use for this hospital.`, status: 409 };
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async saveResult(actorUserId, itemIdValue, body = {}) {
      const itemId = numericId(itemIdValue);
      if (!itemId) return { error: "Invalid lab assignment item.", status: 400 };
      const resultDate = normalizeDateTime(body.resultDate) || nowDateTime();
      const resultSummary = String(body.resultSummary || "").trim().slice(0, 5000);
      const isCriticalValue = Boolean(body.isCriticalValue);
      const resultValues = Array.isArray(body.resultValues)
        ? body.resultValues
          .map((row) => ({
            parameter: String(row?.parameter || "").trim().slice(0, 120),
            value: String(row?.value || "").trim().slice(0, 120),
            unit: String(row?.unit || "").trim().slice(0, 40),
            referenceRange: String(row?.referenceRange || "").trim().slice(0, 120),
            flag: String(row?.flag || "Normal").trim().slice(0, 24),
          }))
          .filter((row) => row.parameter || row.value)
        : [];
      const rawAmount = body.reportAmount;
      const reportAmount = rawAmount !== undefined && rawAmount !== null && rawAmount !== ""
        ? Number(rawAmount)
        : null;
      if (reportAmount !== null && (!Number.isFinite(reportAmount) || reportAmount < 0)) {
        return { error: "Enter a valid non-negative report fee.", status: 400 };
      }

      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const employee = await getLabEmployee(connection, actorUserId);
        if (employee.error) {
          await connection.rollback();
          transactionStarted = false;
          return employee;
        }
        const [items] = await connection.execute(
          `SELECT i.id, i.hospital_id, i.assignment_group_uuid, i.lab_employee_id, i.status,
                  i.container_id
           FROM lab_sample_records i
           WHERE i.id = ? AND i.hospital_id = ? LIMIT 1 FOR UPDATE`,
          [itemId, employee.hospital_id],
        );
        const item = items[0];
        if (!item || Number(item.lab_employee_id) !== Number(employee.employee_id)) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Assigned lab test not found.", status: 404 };
        }
        const [samples] = await connection.execute(
          "SELECT * FROM lab_sample_records WHERE id = ? LIMIT 1 FOR UPDATE",
          [itemId],
        );
        if (!samples[0]?.container_id) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Collect the sample first before entering test results.", status: 409 };
        }

        let financePosted = Boolean(samples[0].finance_posted);
        if (!financePosted && reportAmount !== null && reportAmount > 0 && typeof recordExternalLedgerEntry === "function") {
          try {
            await postLedgerEntry(connection, {
              hospitalId: item.hospital_id,
              hospitalName: samples[0].hospital_name || "Hospital",
              sourceModule: "lab_technician",
              sourceId: String(samples[0].sample_uuid),
              sourceReference: samples[0].container_id,
              entryType: "credit",
              category: "Lab Report Fee",
              title: `${samples[0].test_name} (${samples[0].container_id})`,
              partyName: samples[0].patient_name || "Patient",
              amount: Number(reportAmount.toFixed(2)),
              paymentMethod: "cash",
              paymentStatus: "paid",
              entryDate: resultDate.slice(0, 10),
              notes: `Auto-posted lab test fee by ${samples[0].lab_technician_name}`,
              actorUserId,
            });
            financePosted = true;
          } catch (ledgerErr) {
            console.error("Could not auto-post lab report fee to ledger:", ledgerErr.message);
          }
        }

        await connection.execute(
          `UPDATE lab_sample_records
           SET result_date = ?, result_values = ?, result_summary = ?,
               is_critical_value = ?, report_amount = ?, finance_posted = ?,
               handover_status = IF(handover_status = 'Handed Over', 'Handed Over', 'Ready'),
               updated_by = ?
           WHERE id = ?`,
          [
            resultDate,
            JSON.stringify(resultValues),
            resultSummary || null,
            isCriticalValue ? 1 : 0,
            reportAmount,
            financePosted ? 1 : 0,
            actorUserId,
            itemId,
          ],
        );

        if (["Assigned", "Accepted", "Sample Collected", "Processing"].includes(item.status)) {
          await connection.execute(
            "UPDATE lab_sample_records SET status = 'Completed' WHERE id = ? AND hospital_id = ?",
            [itemId, employee.hospital_id],
          );
          await writeHistory(connection, {
            hospitalId: employee.hospital_id,
            itemId,
            userId: actorUserId,
            role: "lab technician",
            employeeId: employee.employee_id,
            remarks: `Result recorded${isCriticalValue ? " (CRITICAL VALUE)" : ""}.`,
          });
          await updateAssignmentStatus(connection, item.assignment_group_uuid, employee.hospital_id);
        }

        const [saved] = await connection.execute(
          "SELECT * FROM lab_sample_records WHERE id = ? LIMIT 1",
          [itemId],
        );
        await connection.commit();
        transactionStarted = false;
        return { sampleRecord: serializeSampleRecord(saved[0]) };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async handoverReport(actorUserId, itemIdValue, body = {}) {
      const itemId = numericId(itemIdValue);
      if (!itemId) return { error: "Invalid lab assignment item.", status: 400 };
      const receivedByName = String(body.receivedByName || "").trim().slice(0, 191);
      const receivedByRelation = String(body.receivedByRelation || "Self").trim().slice(0, 64);
      const receivedByMobile = String(body.receivedByMobile || "").trim().slice(0, 32);
      const handoverMode = String(body.handoverMode || "Printed Hardcopy").trim().slice(0, 32);
      const handedOverAt = normalizeDateTime(body.handedOverAt) || nowDateTime();
      if (!receivedByName) return { error: "Receiver name is required for handover.", status: 400 };

      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const employee = await getLabEmployee(connection, actorUserId);
        if (employee.error) {
          await connection.rollback();
          transactionStarted = false;
          return employee;
        }
        const [samples] = await connection.execute(
          `SELECT * FROM lab_sample_records
           WHERE id = ? AND hospital_id = ? LIMIT 1 FOR UPDATE`,
          [itemId, employee.hospital_id],
        );
        const sample = samples[0];
        if (!sample) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Lab assignment not found.", status: 404 };
        }
        const isDiagnostic = isDiagnosticSampleType(sample.test_category);
        if (!isDiagnostic && !sample.container_id) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "No sample record found for this test.", status: 404 };
        }
        const techName = [employee.first_name, employee.last_name].filter(Boolean).join(" ").trim() || employee.username;
        await connection.execute(
          `UPDATE lab_sample_records
           SET handover_status = 'Handed Over',
               status = 'Handed Over',
               handed_over_at = ?, handover_mode = ?,
               received_by_name = ?, received_by_relation = ?, received_by_mobile = ?,
               handed_over_by_uuid = ?, handed_over_by_name = ?,
               updated_by = ?
           WHERE id = ?`,
          [
            handedOverAt,
            handoverMode,
            receivedByName,
            receivedByRelation,
            receivedByMobile || null,
            employee.user_id,
            techName,
            actorUserId,
            itemId,
          ],
        );
        await writeHistory(connection, {
          hospitalId: employee.hospital_id,
          itemId,
          userId: actorUserId,
          role: "lab technician",
          employeeId: employee.employee_id,
          remarks: `Report handed over to ${receivedByName}.`,
        });
        await updateAssignmentStatus(
          connection,
          samples[0].assignment_group_uuid,
          employee.hospital_id,
        );
        const [saved] = await connection.execute(
          "SELECT * FROM lab_sample_records WHERE id = ? LIMIT 1",
          [itemId],
        );
        await connection.commit();
        transactionStarted = false;
        return { sampleRecord: serializeSampleRecord(saved[0]) };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async getSampleRecord(actorUserId, itemIdValue) {
      const itemId = numericId(itemIdValue);
      if (!itemId) return { error: "Invalid lab assignment item.", status: 400 };
      const [rows] = await pool.execute(
        "SELECT * FROM lab_sample_records WHERE id = ? LIMIT 1",
        [itemId],
      );
      if (!rows[0]?.container_id) return { sampleRecord: null };
      return { sampleRecord: serializeSampleRecord(rows[0]) };
    },

    async recordPayment(actorUserId, itemIdValue, body = {}) {
      const itemId = numericId(itemIdValue);
      if (!itemId) return { error: "Invalid lab assignment item.", status: 400 };
      const reportAmount = body.reportAmount !== undefined && body.reportAmount !== "" && body.reportAmount !== null
        ? Number(body.reportAmount)
        : null;
      const amountPaid = Number(body.amountPaid || 0);
      const paymentMethod = String(body.paymentMethod || "cash").trim().slice(0, 32);
      const paymentReference = String(body.paymentReference || "").trim().slice(0, 191) || null;
      if (reportAmount !== null && (!Number.isFinite(reportAmount) || reportAmount < 0)) {
        return { error: "Enter a valid non-negative test fee.", status: 400 };
      }
      if (!Number.isFinite(amountPaid) || amountPaid < 0) {
        return { error: "Enter a valid non-negative paid amount.", status: 400 };
      }

      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const employee = await getLabEmployee(connection, actorUserId);
        if (employee.error) {
          await connection.rollback();
          transactionStarted = false;
          return employee;
        }
        const [rows] = await connection.execute(
          "SELECT * FROM lab_sample_records WHERE id = ? AND hospital_id = ? LIMIT 1 FOR UPDATE",
          [itemId, employee.hospital_id],
        );
        if (!rows[0]?.container_id) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Collect the sample first before recording payment.", status: 404 };
        }
        const sample = rows[0];
        const finalFee = reportAmount !== null ? reportAmount : Number(sample.report_amount || 0);
        const finalStatus = ["Unpaid", "Partial", "Paid"].includes(body.paymentStatus)
          ? body.paymentStatus
          : (finalFee > 0 ? (amountPaid >= finalFee ? "Paid" : amountPaid > 0 ? "Partial" : "Unpaid") : (amountPaid > 0 ? "Paid" : "Unpaid"));
        const effectivePaid = finalStatus === "Paid" && finalFee > 0 && amountPaid <= 0 ? finalFee : amountPaid;

        let financePosted = Boolean(sample.finance_posted);
        if (!financePosted && effectivePaid > 0 && typeof recordExternalLedgerEntry === "function") {
          try {
            await postLedgerEntry(connection, {
              hospitalId: sample.hospital_id,
              hospitalName: sample.hospital_name || "Hospital",
              sourceModule: "lab_technician",
              sourceId: String(sample.sample_uuid),
              sourceReference: sample.container_id,
              entryType: "credit",
              category: "Lab Report Fee",
              title: `${sample.test_name} (${sample.container_id})`,
              partyName: sample.patient_name || "Patient",
              amount: Number(effectivePaid.toFixed(2)),
              paymentMethod: paymentMethod.toLowerCase(),
              paymentStatus: finalStatus.toLowerCase(),
              transactionReference: paymentReference || sample.container_id,
              entryDate: nowDateTime().slice(0, 10),
              notes: `Lab test fee collected (${finalStatus}) by ${sample.lab_technician_name}`,
              actorUserId,
            });
            financePosted = true;
          } catch (ledgerErr) {
            console.error("Could not auto-post lab payment:", ledgerErr.message);
          }
        }

        await connection.execute(
          `UPDATE lab_sample_records
           SET report_amount = ?, payment_status = ?, amount_paid = ?,
               payment_method = ?, payment_reference = ?, payment_date = ?,
               finance_posted = ?, updated_by = ?
           WHERE id = ?`,
          [
            finalFee,
            finalStatus,
            effectivePaid,
            paymentMethod,
            paymentReference,
            effectivePaid > 0 ? nowDateTime() : sample.payment_date,
            financePosted ? 1 : 0,
            actorUserId,
            itemId,
          ],
        );

        const [saved] = await connection.execute(
          "SELECT * FROM lab_sample_records WHERE id = ? LIMIT 1",
          [itemId],
        );
        await connection.commit();
        transactionStarted = false;
        return { sampleRecord: serializeSampleRecord(saved[0]) };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async patientPortalReports(query = "") {
      const term = String(query || "").trim();
      const clauses = ["sr.result_date IS NOT NULL OR sr.result_summary IS NOT NULL OR sr.report_file IS NOT NULL"];
      const values = [];
      if (term) {
        const pattern = `%${term}%`;
        clauses.push(`(sr.patient_code LIKE ? OR sr.patient_name LIKE ? OR sr.container_id LIKE ? OR p.mobile_number LIKE ?)`);
        values.push(pattern, pattern, pattern, pattern);
      }
      const [rows] = await pool.execute(
        `SELECT sr.*, p.mobile_number AS patientMobile,
                CASE WHEN sr.report_file IS NOT NULL THEN COALESCE(sr.report_id, sr.id) END AS reportId,
                sr.doctor_review_status AS doctorReviewStatus,
                sr.doctor_comments AS doctorComments
         FROM lab_sample_records sr
         LEFT JOIN patients p ON BINARY p.patient_uuid = BINARY sr.patient_uuid
         WHERE (${clauses.join(") AND (")})
         ORDER BY COALESCE(sr.result_date, sr.collected_at) DESC
         LIMIT 50`,
        values,
      );
      return {
        reports: rows.map((row) => ({
          ...serializeSampleRecord(row),
          patientId: row.patient_code,
          patientMobile: row.patientMobile || "",
          sampleType: row.test_category,
          reportId: row.reportId || null,
          doctorReviewStatus: row.doctorReviewStatus || "Pending",
          doctorComments: row.doctorComments || "",
          status: row.doctorReviewStatus === "Reviewed" ? "Reviewed by Doctor" : "Ready",
        })),
      };
    },
  };
}

module.exports = {
  createLabTestService,
  LAB_STATUSES,
  PRIORITIES,
  PRIVATE_REPORT_DIRECTORY,
  LAB_REPORT_MAX_BYTES,
};
