const { randomUUID } = require("node:crypto");

const TEST_TYPES = new Set(["Blood", "Urine", "Scan", "X-Ray", "ECG"]);
const LAB_EMPLOYEE_CONDITION = `(
  LOWER(TRIM(e.role)) IN ('lab technician', 'lab_technician', 'laboratory technician')
  OR LOWER(TRIM(e.login_role)) IN ('lab technician', 'lab_technician', 'laboratory technician')
  OR LOWER(TRIM(u.role)) IN ('lab technician', 'lab_technician', 'laboratory technician')
  OR LOWER(TRIM(e.designation)) LIKE '%lab%'
)`;

function createServiceError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function serializeTest(row) {
  return {
    id: row.id,
    testType: row.test_type,
    testName: row.test_name,
    testCode: row.test_code,
    shortForm: row.short_form,
    serialNumber: row.serial_number,
    price: Number(row.price),
    offerPrice: row.offer_price === null ? null : Number(row.offer_price),
    labTechnicianId: row.lab_technician_id,
    labTechnicianName: row.lab_technician_name,
    hospitalId: row.hospital_id,
    hospitalName: row.hospital_name,
    adminUuid: row.admin_uuid,
    adminName: row.admin_name,
    createdAt: row.created_at,
  };
}

function readTest(body = {}) {
  const data = body && typeof body === "object" ? body : {};
  const testType = typeof data.testType === "string" ? data.testType.trim() : "";
  const testName = typeof data.testName === "string" ? data.testName.trim() : "";
  const shortForm = typeof data.shortForm === "string" ? data.shortForm.trim() : "";
  const price = data.price === "" || data.price === null || data.price === undefined
    ? NaN
    : Number(data.price);
  const offerPrice = data.offerPrice === "" || data.offerPrice === null || data.offerPrice === undefined
    ? null
    : Number(data.offerPrice);

  if (!TEST_TYPES.has(testType)) {
    return { error: "Select a valid lab test type." };
  }
  if (!testName || testName.length > 191) {
    return { error: "Test name is required and must be 191 characters or fewer." };
  }
  if (!shortForm || shortForm.length > 80) {
    return { error: "Short form is required and must be 80 characters or fewer." };
  }
  if (!Number.isFinite(price) || price < 0 || price > 9999999999.99) {
    return { error: "Enter a valid test price." };
  }
  if (offerPrice !== null &&
      (!Number.isFinite(offerPrice) || offerPrice < 0 || offerPrice > price)) {
    return { error: "Offer price must be zero or more and cannot exceed the test price." };
  }
  return { value: { testType, testName, shortForm, price, offerPrice } };
}

function createLabTestsService(pool, labCodeSettingsService = null) {
  async function getContext(executor, auth) {
    const [rows] = await executor.execute(
      `SELECT u.id AS user_db_id, u.user_id, u.username, u.email, u.hospital_id,
              e.first_name, e.last_name, e.created_by,
              h.hospital_uuid, h.shop_name AS hospital_name,
              owner.user_id AS owner_uuid, owner.username AS owner_name
       FROM users u
       INNER JOIN hospital_employees e ON e.user_id = u.id
       LEFT JOIN hospital_branches h ON h.id = u.hospital_id
       LEFT JOIN users owner ON owner.id = h.owner_user_id
       WHERE u.user_id = ? AND u.status = 'active'
         AND e.account_status = 'active' AND LOWER(e.employment_status) = 'active'
         AND e.deleted_at IS NULL AND ${LAB_EMPLOYEE_CONDITION}
       LIMIT 1`,
      [auth?.user_id],
    );
    const row = rows[0];
    if (!row) {
      throw createServiceError("An active lab technician account is required.", 403);
    }
    if (!row.hospital_uuid) {
      throw createServiceError("The lab technician is not associated with a hospital.", 403);
    }

    const labTechnicianName = `${row.first_name || ""} ${row.last_name || ""}`.trim()
      || row.username;
    let adminUuid = row.created_by || row.owner_uuid || null;
    let adminName = row.owner_uuid === adminUuid ? row.owner_name : null;
    if (adminUuid && !adminName) {
      const [admins] = await executor.execute(
        "SELECT username FROM users WHERE BINARY user_id = BINARY ? LIMIT 1",
        [adminUuid],
      );
      adminName = admins[0]?.username || null;
    }

    return {
      labTechnicianId: row.user_id,
      labTechnicianName,
      hospitalId: row.hospital_uuid,
      hospitalName: row.hospital_name,
      adminUuid,
      adminName,
      hospitalInternalId: Number(row.hospital_id),
    };
  }

  return {
    async list(auth, testTypeValue) {
      const context = await getContext(pool, auth);
      const testType = String(testTypeValue || "").trim();
      if (testType && !TEST_TYPES.has(testType)) {
        return { error: "Select a valid lab test type.", status: 400 };
      }
      const [rows] = await pool.execute(
        `SELECT * FROM lab_tests
         WHERE hospital_id = ?${testType ? " AND test_type = ?" : ""}
         ORDER BY test_type, test_name, created_at DESC`,
        testType ? [context.hospitalId, testType] : [context.hospitalId],
      );
      return {
        tests: rows.map(serializeTest),
        hospitalId: context.hospitalId,
        hospitalName: context.hospitalName,
      };
    },

    async create(auth, value) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const context = await getContext(connection, auth);
        const [hospitalRows] = await connection.execute(
          "SELECT id FROM hospital_branches WHERE hospital_uuid = ? LIMIT 1 FOR UPDATE",
          [context.hospitalId],
        );
        if (!hospitalRows[0]) {
          throw createServiceError("The lab technician is not associated with an active hospital.", 403);
        }

        const [duplicates] = await connection.execute(
          `SELECT id FROM lab_tests
           WHERE hospital_id = ? AND LOWER(test_name) = LOWER(?)
           LIMIT 1 FOR UPDATE`,
          [context.hospitalId, value.testName],
        );
        if (duplicates[0]) {
          throw createServiceError("Test name already exists for your hospital.", 409);
        }

        if (!labCodeSettingsService?.generateNextCatalogTestCode) {
          throw createServiceError("Lab test code generation is not configured.", 500);
        }
        const testCode = await labCodeSettingsService.generateNextCatalogTestCode(
          connection,
          auth,
          value.testType,
          context.hospitalId,
        );
        const [serialRows] = await connection.execute(
          `SELECT COALESCE(MAX(
             CASE WHEN serial_number REGEXP '^[0-9]+$'
               THEN CAST(serial_number AS UNSIGNED) ELSE 0 END
           ), 0) AS max_serial
           FROM lab_tests WHERE hospital_id = ?`,
          [context.hospitalId],
        );
        const serialNumber = (BigInt(serialRows[0]?.max_serial || 0) + 1n).toString();
        const id = randomUUID();
        await connection.execute(
          `INSERT INTO lab_tests (
            id, test_type, test_name, test_code, short_form, serial_number, price, offer_price,
            lab_technician_id, lab_technician_name, hospital_id, hospital_name,
            admin_uuid, admin_name
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            value.testType,
            value.testName,
            testCode,
            value.shortForm,
            serialNumber,
            value.price,
            value.offerPrice,
            context.labTechnicianId,
            context.labTechnicianName,
            context.hospitalId,
            context.hospitalName,
            context.adminUuid,
            context.adminName,
          ],
        );

        await connection.execute(
          `INSERT INTO lab_test_catalog (hospital_id, department_id, test_name, sample_type)
           SELECT d.hospital_id, d.id, ?, ?
           FROM lab_test_departments d
           WHERE d.hospital_id = ? AND d.is_active = TRUE
           ON DUPLICATE KEY UPDATE is_active = TRUE, sample_type = VALUES(sample_type)`,
          [value.testName, value.testType, context.hospitalInternalId],
        );

        const [rows] = await connection.execute("SELECT * FROM lab_tests WHERE id = ? LIMIT 1", [id]);
        await connection.commit();
        return serializeTest(rows[0]);
      } catch (error) {
        await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") {
          throw createServiceError("Test name, test code, or serial number already exists for your hospital.", 409);
        }
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}

module.exports = { createLabTestsService, readTest };
