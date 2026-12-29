const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { ASSIGNED_TO_DOCTOR, doctorAssignmentValues } = require("./patientAssignment");
const { DEFAULT_LAB_TESTS } = require("./labTestCatalog");

const LAB_STATUSES = [
  "Assigned",
  "Accepted",
  "Rejected",
  "Sample Collected",
  "Processing",
  "Completed",
  "Report Uploaded",
  "Reviewed by Doctor",
  "Cancelled",
];
const PRIORITIES = ["Normal", "Urgent", "Emergency"];
const STATUS_RANK = new Map([
  ["Assigned", 0],
  ["Accepted", 1],
  ["Sample Collected", 2],
  ["Processing", 3],
  ["Completed", 4],
  ["Report Uploaded", 5],
  ["Reviewed by Doctor", 6],
]);
const EMPLOYEE_TRANSITIONS = {
  Assigned: ["Accepted", "Rejected"],
  Accepted: ["Sample Collected"],
  "Sample Collected": ["Processing"],
  Processing: ["Completed"],
};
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

function createLabTestService(pool) {
  async function getDoctor(executor, actorUserId) {
    const [rows] = await executor.execute(
      `SELECT u.id AS user_db_id, u.user_id, u.hospital_id, u.username,
              COALESCE(NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''), u.username) AS doctor_name,
              e.id AS employee_id, h.shop_name AS hospital_name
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
              u.hospital_id, u.username
       FROM users u
       INNER JOIN hospital_employees e ON e.user_id = u.id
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

  async function ensureDepartmentCatalog(executor, hospitalId, departmentName) {
    const [result] = await executor.execute(
      `INSERT INTO lab_test_departments (hospital_id, name)
       VALUES (?, ?) ON DUPLICATE KEY UPDATE is_active = TRUE`,
      [hospitalId, departmentName],
    );
    const [departments] = await executor.execute(
      "SELECT id FROM lab_test_departments WHERE hospital_id = ? AND name = ? LIMIT 1",
      [hospitalId, departmentName],
    );
    const departmentId = Number(departments[0]?.id || result.insertId);
    if (!departmentId) return null;
    for (const [testName, sampleType] of DEFAULT_LAB_TESTS) {
      await executor.execute(
        `INSERT INTO lab_test_catalog (hospital_id, department_id, test_name, sample_type)
         VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE is_active = TRUE`,
        [hospitalId, departmentId, testName, sampleType],
      );
    }
    return departmentId;
  }

  async function listDepartmentsForHospital(executor, hospitalId) {
    const [employeeDepartments] = await executor.execute(
      `SELECT DISTINCT ${EMPLOYEE_DEPARTMENT} AS name
       FROM users u
       INNER JOIN hospital_employees e ON e.user_id = u.id
       WHERE u.hospital_id = ? AND u.status = 'active'
         AND e.account_status = 'active' AND LOWER(e.employment_status) = 'active'
         AND e.deleted_at IS NULL AND ${EMPLOYEE_DEPARTMENT} IS NOT NULL
         AND ${EMPLOYEE_DEPARTMENT} <> ''
         AND ${LAB_EMPLOYEE_CONDITION}
       ORDER BY name`,
      [hospitalId],
    );
    for (const row of employeeDepartments) {
      await ensureDepartmentCatalog(executor, hospitalId, row.name);
    }
    return employeeDepartments;
  }

  async function getDepartment(executor, hospitalId, departmentId) {
    const [rows] = await executor.execute(
      `SELECT d.id, d.name
       FROM lab_test_departments d
       WHERE d.id = ? AND d.hospital_id = ? AND d.is_active = TRUE
         AND EXISTS (
           SELECT 1 FROM users u
           INNER JOIN hospital_employees e ON e.user_id = u.id
           WHERE u.hospital_id = d.hospital_id AND u.status = 'active'
             AND e.account_status = 'active' AND LOWER(e.employment_status) = 'active'
             AND e.deleted_at IS NULL
             AND LOWER(${EMPLOYEE_DEPARTMENT}) = LOWER(TRIM(d.name))
             AND ${LAB_EMPLOYEE_CONDITION}
         )
       LIMIT 1`,
      [departmentId, hospitalId],
    );
    return rows[0] || null;
  }

  async function getEmployeesForDepartment(executor, hospitalId, departmentName, lockRows = false) {
    const [rows] = await executor.execute(
      `SELECT e.id, e.employee_code AS employeeId,
              TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS name,
              e.designation, ${EMPLOYEE_DEPARTMENT} AS department
       FROM users u
       INNER JOIN hospital_employees e ON e.user_id = u.id
       WHERE u.hospital_id = ? AND u.status = 'active'
         AND e.account_status = 'active' AND LOWER(e.employment_status) = 'active'
         AND e.deleted_at IS NULL
         AND LOWER(${EMPLOYEE_DEPARTMENT}) = LOWER(TRIM(?))
         AND ${LAB_EMPLOYEE_CONDITION}
       ORDER BY e.first_name, e.last_name${lockRows ? " FOR UPDATE" : ""}`,
      [hospitalId, departmentName],
    );
    return rows;
  }

  async function updateAssignmentStatus(executor, assignmentId, hospitalId) {
    const [items] = await executor.execute(
      `SELECT status FROM lab_test_assignment_items
       WHERE assignment_id = ? AND hospital_id = ?`,
      [assignmentId, hospitalId],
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
      "UPDATE lab_test_assignments SET status = ? WHERE id = ? AND hospital_id = ?",
      [status, assignmentId, hospitalId],
    );
    return status;
  }

  async function writeHistory(executor, {
    hospitalId,
    itemId,
    oldStatus,
    newStatus,
    userId,
    role,
    employeeId = null,
    remarks = null,
  }) {
    await executor.execute(
      `INSERT INTO lab_test_status_history (
        hospital_id, assignment_item_id, old_status, new_status, updated_by,
        updated_by_role, updated_by_employee_id, remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [hospitalId, itemId, oldStatus, newStatus, userId, role, employeeId, remarks],
    );
  }

  async function getReportAccess(executor, actorUserId, itemId) {
    const doctor = await getDoctor(executor, actorUserId);
    if (!doctor.error) {
      const [reports] = await executor.execute(
        `SELECT r.*, p.patient_uuid, p.patient_code, p.first_name, p.last_name
         FROM lab_test_reports r
         INNER JOIN lab_test_assignment_items i
           ON i.id = r.assignment_item_id AND i.hospital_id = r.hospital_id
         INNER JOIN lab_test_assignments a
           ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
         INNER JOIN patients p ON p.patient_uuid = a.patient_id AND p.hospital_id = a.hospital_id
         WHERE r.assignment_item_id = ? AND r.hospital_id = ?
           AND a.doctor_id = ? AND ${ASSIGNED_TO_DOCTOR}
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

    const employee = await getLabEmployee(executor, actorUserId);
    if (employee.error) return employee;
    const [reports] = await executor.execute(
      `SELECT r.*, p.patient_uuid, p.patient_code, p.first_name, p.last_name
       FROM lab_test_reports r
       INNER JOIN lab_test_assignment_items i
         ON i.id = r.assignment_item_id AND i.hospital_id = r.hospital_id
       INNER JOIN lab_test_assignments a
         ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
       INNER JOIN patients p ON p.patient_uuid = a.patient_id AND p.hospital_id = a.hospital_id
       WHERE r.assignment_item_id = ? AND r.hospital_id = ?
         AND i.lab_employee_id = ? LIMIT 1`,
      [itemId, employee.hospital_id, employee.employee_id],
    );
    return reports[0] ? { report: reports[0], role: "lab employee" } : null;
  }

  return {
    async departments(actorUserId) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;
      const departments = await listDepartmentsForHospital(pool, doctor.hospital_id);
      const [rows] = await pool.execute(
        `SELECT d.id, d.name
         FROM lab_test_departments d
         WHERE d.hospital_id = ? AND d.is_active = TRUE
           AND EXISTS (
             SELECT 1 FROM users u
             INNER JOIN hospital_employees e ON e.user_id = u.id
             WHERE u.hospital_id = d.hospital_id AND u.status = 'active'
               AND e.account_status = 'active' AND LOWER(e.employment_status) = 'active'
               AND e.deleted_at IS NULL
               AND LOWER(${EMPLOYEE_DEPARTMENT}) = LOWER(TRIM(d.name))
               AND ${LAB_EMPLOYEE_CONDITION}
           )
         ORDER BY d.name`,
        [doctor.hospital_id],
      );
      return { departments: rows };
    },

    async tests(actorUserId, departmentIdValue) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;
      const departmentId = numericId(departmentIdValue);
      if (!departmentId) return { error: "Select a valid lab department.", status: 400 };
      const department = await getDepartment(pool, doctor.hospital_id, departmentId);
      if (!department) return { error: "The lab department is unavailable.", status: 404 };
      const [tests] = await pool.execute(
        `SELECT id, test_name AS name, sample_type AS sampleType
         FROM lab_test_catalog
         WHERE hospital_id = ? AND department_id = ? AND is_active = TRUE
         ORDER BY test_name`,
        [doctor.hospital_id, departmentId],
      );
      return { tests };
    },

    async employees(actorUserId, departmentIdValue) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;
      const departmentId = numericId(departmentIdValue);
      if (!departmentId) return { error: "Select a valid lab department.", status: 400 };
      const department = await getDepartment(pool, doctor.hospital_id, departmentId);
      if (!department) return { error: "The lab department is unavailable.", status: 404 };
      return { employees: await getEmployeesForDepartment(pool, doctor.hospital_id, department.name) };
    },

    async patient(actorUserId, patientId) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;
      const patient = await findAssignedPatient(pool, doctor, patientId);
      if (!patient) return null;
      const patientData = parsePatientData(patient.patient_data);
      const [assignments] = await pool.execute(
        `SELECT i.id AS itemId, a.id AS assignmentId, a.priority, a.instructions,
                i.status, i.sample_type AS sampleType, i.required_date AS dueDate,
                i.additional_notes AS additionalNotes, d.name AS department,
                t.test_name AS testName, e.employee_code AS employeeId,
                TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS employeeName,
                r.id AS reportId, r.result_summary AS resultSummary,
                r.doctor_review_status AS doctorReviewStatus, r.doctor_comments AS doctorComments
         FROM lab_test_assignments a
         INNER JOIN lab_test_assignment_items i
           ON i.assignment_id = a.id AND i.hospital_id = a.hospital_id
         INNER JOIN lab_test_departments d
           ON d.id = i.lab_department_id AND d.hospital_id = i.hospital_id
         INNER JOIN lab_test_catalog t
           ON t.id = i.lab_test_id AND t.hospital_id = i.hospital_id
         INNER JOIN hospital_employees e ON e.id = i.lab_employee_id
         LEFT JOIN lab_test_reports r
           ON r.assignment_item_id = i.id AND r.hospital_id = i.hospital_id
         WHERE a.hospital_id = ? AND a.patient_id = ? AND a.doctor_id = ?
         ORDER BY a.assigned_at DESC, i.id`,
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
      const departmentId = numericId(body.departmentId);
      const employeeId = numericId(body.employeeId);
      const requiredDate = String(body.requiredDate || "").trim();
      const priority = String(body.priority || "Normal").trim();
      const tests = Array.isArray(body.tests) ? body.tests : [];
      const instructions = String(body.instructions || "").trim();
      const additionalNotes = String(body.additionalNotes || "").trim();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(patientId)) {
        return { error: "Select a valid patient.", status: 400 };
      }
      if (!departmentId || !employeeId) {
        return { error: "Select a lab department and active lab employee.", status: 400 };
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
        const testId = numericId(test?.testId);
        const sampleType = String(test?.sampleType || "").trim();
        if (!testId || !sampleType || sampleType.length > 120 || seenTestIds.has(testId)) {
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
        const department = await getDepartment(connection, doctor.hospital_id, departmentId);
        if (!department) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "The lab department is unavailable.", status: 404 };
        }
        const employees = await getEmployeesForDepartment(connection, doctor.hospital_id, department.name, true);
        const employee = employees.find((candidate) => Number(candidate.id) === employeeId);
        if (!employee) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Select an active lab employee from your hospital and department.", status: 400 };
        }
        const placeholders = normalizedTests.map(() => "?").join(", ");
        const [catalogTests] = await connection.execute(
          `SELECT id, test_name FROM lab_test_catalog
           WHERE hospital_id = ? AND department_id = ? AND is_active = TRUE
             AND id IN (${placeholders})`,
          [doctor.hospital_id, departmentId, ...normalizedTests.map((test) => test.testId)],
        );
        if (catalogTests.length !== normalizedTests.length) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "One or more selected tests are no longer available.", status: 400 };
        }
        const [assignmentResult] = await connection.execute(
          `INSERT INTO lab_test_assignments
            (hospital_id, patient_id, doctor_id, assigned_by, priority, instructions, status)
           VALUES (?, ?, ?, ?, ?, ?, 'Assigned')`,
          [doctor.hospital_id, patient.patient_uuid, doctor.user_id, actorUserId, priority, instructions || null],
        );
        const assignmentId = Number(assignmentResult.insertId);
        for (const test of normalizedTests) {
          const [itemResult] = await connection.execute(
            `INSERT INTO lab_test_assignment_items
              (hospital_id, assignment_id, lab_department_id, lab_test_id, lab_employee_id,
               sample_type, required_date, additional_notes, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Assigned')`,
            [
              doctor.hospital_id,
              assignmentId,
              departmentId,
              test.testId,
              employeeId,
              test.sampleType,
              requiredDate,
              additionalNotes || null,
            ],
          );
          await writeHistory(connection, {
            hospitalId: doctor.hospital_id,
            itemId: itemResult.insertId,
            oldStatus: null,
            newStatus: "Assigned",
            userId: actorUserId,
            role: "doctor",
            employeeId: doctor.employee_id || null,
            remarks: "Lab test assigned by doctor.",
          });
        }
        await connection.commit();
        transactionStarted = false;
        return { assignmentId, patientId: patient.patient_code, testCount: normalizedTests.length };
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
        "a.hospital_id = ?",
        "a.doctor_id = ?",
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
          OR t.test_name LIKE ? OR d.name LIKE ?
        )`);
        values.push(pattern, pattern, pattern, pattern);
      }
      const where = clauses.join(" AND ");
      const [[countRow]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM lab_test_assignment_items i
         INNER JOIN lab_test_assignments a
           ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
         INNER JOIN patients p ON p.patient_uuid = a.patient_id AND p.hospital_id = a.hospital_id
         INNER JOIN lab_test_catalog t
           ON t.id = i.lab_test_id AND t.hospital_id = i.hospital_id
         INNER JOIN lab_test_departments d
           ON d.id = i.lab_department_id AND d.hospital_id = i.hospital_id
         WHERE ${where}`,
        values,
      );
      const total = Number(countRow?.total || 0);
      const [items] = await pool.execute(
        `SELECT i.id, a.id AS assignmentId, p.patient_code AS patientId,
                p.first_name AS patientFirstName, p.last_name AS patientLastName,
                COALESCE(NULLIF(TRIM(CONCAT_WS(' ', de.first_name, de.last_name)), ''), du.username) AS doctorName,
                t.test_name AS testName, d.name AS department, i.sample_type AS sampleType,
                i.required_date AS dueDate, i.status, a.priority, a.instructions,
                a.assigned_at AS assignedAt, r.id AS reportId,
                r.result_summary AS resultSummary,
                r.doctor_review_status AS doctorReviewStatus, r.doctor_comments AS doctorComments
         FROM lab_test_assignment_items i
         INNER JOIN lab_test_assignments a
           ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
         INNER JOIN patients p ON p.patient_uuid = a.patient_id AND p.hospital_id = a.hospital_id
         INNER JOIN lab_test_catalog t
           ON t.id = i.lab_test_id AND t.hospital_id = i.hospital_id
         INNER JOIN lab_test_departments d
           ON d.id = i.lab_department_id AND d.hospital_id = i.hospital_id
         INNER JOIN users du ON du.user_id = a.doctor_id
         LEFT JOIN hospital_employees de ON de.user_id = du.id AND de.deleted_at IS NULL
         LEFT JOIN lab_test_reports r
           ON r.assignment_item_id = i.id AND r.hospital_id = i.hospital_id
         WHERE ${where}
         ORDER BY a.assigned_at DESC, i.id DESC LIMIT ? OFFSET ?`,
        [...values, pageSize, (page - 1) * pageSize],
      );
      return {
        assignments: items,
        pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      };
    },

    async employeeAssignments(actorUserId, filters = {}) {
      const employee = await getLabEmployee(pool, actorUserId);
      if (employee.error) return employee;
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
      const clauses = ["i.hospital_id = ?", "i.lab_employee_id = ?"];
      const values = [employee.hospital_id, employee.employee_id];
      if (status) {
        clauses.push("i.status = ?");
        values.push(status);
      }
      if (sampleType) {
        clauses.push("LOWER(i.sample_type) = LOWER(?)");
        values.push(sampleType);
      }
      if (query) {
        const pattern = `%${query}%`;
        clauses.push(`(
          p.patient_code LIKE ? OR CONCAT(p.first_name, ' ', p.last_name) LIKE ?
          OR t.test_name LIKE ?
          OR COALESCE(NULLIF(TRIM(de.employee_code), ''), a.doctor_id) LIKE ?
          OR COALESCE(NULLIF(TRIM(CONCAT_WS(' ', de.first_name, de.last_name)), ''), du.username) LIKE ?
        )`);
        values.push(pattern, pattern, pattern, pattern, pattern);
      }
      const where = clauses.join(" AND ");
      const [[countRow]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM lab_test_assignment_items i
         INNER JOIN lab_test_assignments a
           ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
         INNER JOIN patients p ON p.patient_uuid = a.patient_id AND p.hospital_id = a.hospital_id
         INNER JOIN lab_test_catalog t
           ON t.id = i.lab_test_id AND t.hospital_id = i.hospital_id
         INNER JOIN lab_test_departments d
           ON d.id = i.lab_department_id AND d.hospital_id = i.hospital_id
         INNER JOIN users du ON du.user_id = a.doctor_id
         LEFT JOIN hospital_employees de ON de.user_id = du.id AND de.deleted_at IS NULL
         WHERE ${where}`,
        values,
      );
      const total = Number(countRow?.total || 0);
      const [assignments] = await pool.execute(
        `SELECT i.id, a.id AS assignmentId, p.patient_code AS patientId,
                p.patient_uuid AS patientUuid, p.mobile_number AS patientMobile,
                p.first_name AS patientFirstName, p.last_name AS patientLastName,
                COALESCE(NULLIF(TRIM(de.employee_code), ''), a.doctor_id) AS doctorId,
                a.doctor_id AS doctorUserId,
                COALESCE(NULLIF(TRIM(CONCAT_WS(' ', de.first_name, de.last_name)), ''), du.username) AS doctorName,
                d.name AS department, t.test_name AS testName, i.sample_type AS sampleType,
                i.required_date AS dueDate, i.status, a.priority, a.instructions,
                i.additional_notes AS additionalNotes, a.assigned_at AS assignedAt,
                r.id AS reportId, r.doctor_review_status AS doctorReviewStatus
         FROM lab_test_assignment_items i
         INNER JOIN lab_test_assignments a
           ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
         INNER JOIN patients p ON p.patient_uuid = a.patient_id AND p.hospital_id = a.hospital_id
         INNER JOIN lab_test_catalog t
           ON t.id = i.lab_test_id AND t.hospital_id = i.hospital_id
         INNER JOIN lab_test_departments d
           ON d.id = i.lab_department_id AND d.hospital_id = i.hospital_id
         INNER JOIN users du ON du.user_id = a.doctor_id
         LEFT JOIN hospital_employees de ON de.user_id = du.id AND de.deleted_at IS NULL
         LEFT JOIN lab_test_reports r
           ON r.assignment_item_id = i.id AND r.hospital_id = i.hospital_id
         WHERE ${where}
         ORDER BY CASE a.priority WHEN 'Emergency' THEN 0 WHEN 'Urgent' THEN 1 ELSE 2 END,
                  i.required_date, a.assigned_at DESC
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
          OR t.test_name LIKE ? OR COALESCE(NULLIF(TRIM(CONCAT_WS(' ', de.first_name, de.last_name)), ''), du.username) LIKE ?
        )`);
        values.push(pattern, pattern, pattern, pattern);
      }
      const where = clauses.join(" AND ");
      const joins = `
        FROM lab_test_assignment_items i
        INNER JOIN lab_test_assignments a
          ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
        INNER JOIN patients p ON p.patient_uuid = a.patient_id AND p.hospital_id = a.hospital_id
        INNER JOIN lab_test_catalog t
          ON t.id = i.lab_test_id AND t.hospital_id = i.hospital_id
        INNER JOIN lab_test_departments d
          ON d.id = i.lab_department_id AND d.hospital_id = i.hospital_id
        INNER JOIN users du ON du.user_id = a.doctor_id
        LEFT JOIN hospital_employees de ON de.user_id = du.id AND de.deleted_at IS NULL
      `;
      const [[countRow]] = await pool.execute(
        `SELECT COUNT(*) AS total ${joins} WHERE ${where}`,
        values,
      );
      const total = Number(countRow?.total || 0);
      const [assignments] = await pool.execute(
        `SELECT i.id, a.id AS assignmentId, p.patient_code AS patientId,
                p.patient_uuid AS patientUuid,
                p.first_name AS patientFirstName, p.last_name AS patientLastName,
                COALESCE(NULLIF(TRIM(de.employee_code), ''), a.doctor_id) AS doctorId,
                a.doctor_id AS doctorUserId,
                COALESCE(NULLIF(TRIM(CONCAT_WS(' ', de.first_name, de.last_name)), ''), du.username) AS doctorName,
                d.name AS department, t.test_name AS testName, i.sample_type AS sampleType,
                i.required_date AS dueDate, i.status, a.priority, a.assigned_at AS assignedAt,
                a.instructions,
                h.shop_name AS hospitalName, e.employee_code AS employeeId,
                TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS employeeName
         ${joins}
         INNER JOIN hospital_branches h ON h.id = i.hospital_id
         INNER JOIN hospital_employees e ON e.id = i.lab_employee_id
         WHERE ${where}
         ORDER BY a.assigned_at DESC, i.id DESC LIMIT ? OFFSET ?`,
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
          `SELECT i.id, i.hospital_id, i.assignment_id, i.lab_employee_id, i.status,
                  a.doctor_id, a.patient_id
           FROM lab_test_assignment_items i
           INNER JOIN lab_test_assignments a
             ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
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
          const allowed = EMPLOYEE_TRANSITIONS[item.status] || [];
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
          `UPDATE lab_test_assignment_items SET status = ? WHERE id = ? AND hospital_id = ?`,
          [newStatus, itemId, actor.hospital_id],
        );
        await writeHistory(connection, {
          hospitalId: actor.hospital_id,
          itemId,
          oldStatus: item.status,
          newStatus,
          userId: actorUserId,
          role: isDoctor ? "doctor" : "lab technician",
          employeeId: employee?.employee_id || doctor.employee_id || null,
          remarks: remarks || null,
        });
        const assignmentStatus = await updateAssignmentStatus(connection, item.assignment_id, actor.hospital_id);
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

    async uploadReport(actorUserId, itemIdValue, file, resultSummary = "") {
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
          `SELECT i.id, i.hospital_id, i.assignment_id, i.lab_employee_id, i.status,
                  a.patient_id
           FROM lab_test_assignment_items i
           INNER JOIN lab_test_assignments a
             ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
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
        const filename = `${randomUUID()}.pdf`;
        await fs.mkdir(PRIVATE_REPORT_DIRECTORY, { recursive: true });
        reportPath = path.join(PRIVATE_REPORT_DIRECTORY, filename);
        await fs.writeFile(reportPath, file.buffer, { flag: "wx" });
        await connection.execute(
          `INSERT INTO lab_test_reports
            (hospital_id, assignment_item_id, patient_id, report_file, result_summary,
             uploaded_by, uploaded_by_employee_id)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            employee.hospital_id,
            itemId,
            item.patient_id,
            filename,
            summary || null,
            actorUserId,
            employee.employee_id,
          ],
        );
        await connection.execute(
          `UPDATE lab_test_assignment_items SET status = 'Report Uploaded'
           WHERE id = ? AND hospital_id = ?`,
          [itemId, employee.hospital_id],
        );
        await writeHistory(connection, {
          hospitalId: employee.hospital_id,
          itemId,
          oldStatus: "Completed",
          newStatus: "Report Uploaded",
          userId: actorUserId,
          role: "lab technician",
          employeeId: employee.employee_id,
          remarks: "Lab report uploaded.",
        });
        const assignmentStatus = await updateAssignmentStatus(
          connection,
          item.assignment_id,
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
          `SELECT i.id, i.hospital_id, i.assignment_id, i.status, a.doctor_id, a.patient_id
           FROM lab_test_assignment_items i
           INNER JOIN lab_test_assignments a
             ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
           WHERE i.id = ? AND i.hospital_id = ? AND a.doctor_id = ?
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
        const [reports] = await connection.execute(
          `SELECT id FROM lab_test_reports
           WHERE assignment_item_id = ? AND hospital_id = ? LIMIT 1 FOR UPDATE`,
          [itemId, doctor.hospital_id],
        );
        if (!reports[0]) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "The uploaded report could not be found.", status: 404 };
        }
        await connection.execute(
          `UPDATE lab_test_reports SET doctor_review_status = 'Reviewed',
             doctor_comments = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
           WHERE id = ? AND hospital_id = ?`,
          [doctorComments || null, actorUserId, reports[0].id, doctor.hospital_id],
        );
        if (item.status !== "Reviewed by Doctor") {
          await connection.execute(
            `UPDATE lab_test_assignment_items SET status = 'Reviewed by Doctor'
             WHERE id = ? AND hospital_id = ?`,
            [itemId, doctor.hospital_id],
          );
          await writeHistory(connection, {
            hospitalId: doctor.hospital_id,
            itemId,
            oldStatus: "Report Uploaded",
            newStatus: "Reviewed by Doctor",
            userId: actorUserId,
            role: "doctor",
            employeeId: doctor.employee_id || null,
            remarks: doctorComments || "Report reviewed by doctor.",
          });
          await updateAssignmentStatus(connection, item.assignment_id, doctor.hospital_id);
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
  };
}

module.exports = {
  createLabTestService,
  LAB_STATUSES,
  PRIORITIES,
  PRIVATE_REPORT_DIRECTORY,
  LAB_REPORT_MAX_BYTES,
};
