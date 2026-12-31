const { randomUUID } = require("node:crypto");

const VALID_PAYMENT_METHODS = new Set([
  "bank_transfer",
  "cash",
  "upi",
  "cheque",
  "card",
  "other",
]);

function todayDateString() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function normalizeDate(value, fallback = todayDateString()) {
  const raw = String(value || "").trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw) && Number.isFinite(Date.parse(`${raw}T00:00:00.000Z`))) {
    return raw;
  }
  return fallback;
}

function buildCode(prefix) {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = randomUUID().replace(/-/g, "").slice(0, 4).toUpperCase();
  return `${prefix}-${stamp}${rand}`;
}

function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function toMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Number(num.toFixed(2));
}

function serializeSalaryRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    salary_uuid: row.salary_uuid,
    salary_code: row.salary_code || "",
    admin_id: row.admin_id,
    hospital_id: row.hospital_id || null,
    hospital_name: row.hospital_name || "",
    employee_id: row.employee_id,
    employee_record_id: row.employee_record_id ? String(row.employee_record_id) : "",
    employee_user_id: row.employee_user_id ? Number(row.employee_user_id) : null,
    employee_code: row.employee_code || "",
    employee_name: row.employee_name || "",
    employee_role: row.employee_role || "",
    designation: row.designation || "",
    joining_date: row.joining_date ? String(row.joining_date).slice(0, 10) : "",
    work_location: row.work_location || "",
    salary_month: Number(row.salary_month || 0),
    salary_year: Number(row.salary_year || 0),
    basic_salary: Number(row.basic_salary || 0),
    allowances: Number(row.allowances || 0),
    present_days: Number(row.present_days || 0),
    half_days: Number(row.half_days || 0),
    leave_days: Number(row.leave_days || 0),
    leave_deduction: Number(row.leave_deduction || 0),
    incentive_percentage: Number(row.incentive_percentage || 0),
    incentive_amount: Number(row.incentive_amount || 0),
    additional_deduction: Number(row.additional_deduction || 0),
    total_salary: Number(row.total_salary || 0),
    bank_name: row.bank_name || "",
    account_holder_name: row.account_holder_name || "",
    account_number: row.account_number || "",
    ifsc_code: row.ifsc_code || "",
    upi_id: row.upi_id || "",
    payment_method: row.payment_method || "bank_transfer",
    payment_date: row.payment_date ? String(row.payment_date).slice(0, 10) : "",
    transaction_reference: row.transaction_reference || "",
    notes: row.notes || "",
    expense_id: row.expense_id || null,
    created_by: row.created_by,
    updated_by: row.updated_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function createSalaryService(pool, adminCodeSettingsService = null) {
  async function resolveAdminContext(auth) {
    const role = String(auth?.role || "").toLowerCase();
    if (!["admin", "superadmin"].includes(role)) {
      throw createHttpError(403, "Admin access is required for salary management.");
    }
    const userId = auth?.id;
    const actorId = String(auth?.user_id || auth?.id || "").trim();
    if (!actorId) {
      throw createHttpError(401, "Your account ID is missing. Please sign in again.");
    }

    let hospitalBranchId = null;
    let hospitalUuid = null;
    let hospitalName = "";
    const [users] = await pool.execute(
      "SELECT id, user_id, hospital_id FROM users WHERE id = ? LIMIT 1",
      [userId],
    );
    const adminId = users[0]?.user_id || actorId;
    hospitalBranchId = users[0]?.hospital_id ? Number(users[0].hospital_id) : null;

    if (!hospitalBranchId) {
      const [owned] = await pool.execute(
        "SELECT id, hospital_uuid, shop_name FROM hospital_branches WHERE owner_user_id = ? ORDER BY id DESC LIMIT 1",
        [userId],
      );
      if (owned[0]) {
        hospitalBranchId = Number(owned[0].id);
        hospitalUuid = owned[0].hospital_uuid || null;
        hospitalName = owned[0].shop_name || "";
      }
    }

    if (hospitalBranchId && (!hospitalName || !hospitalUuid)) {
      const [branches] = await pool.execute(
        "SELECT hospital_uuid, shop_name FROM hospital_branches WHERE id = ? LIMIT 1",
        [hospitalBranchId],
      );
      hospitalUuid = branches[0]?.hospital_uuid || hospitalUuid;
      hospitalName = branches[0]?.shop_name || hospitalName;
    }

    return {
      adminId,
      actorId: adminId,
      hospitalBranchId,
      hospitalId: hospitalUuid,
      hospitalName,
    };
  }

  async function findEmployeeForAdmin(executor, adminId, employeeId) {
    const idStr = String(employeeId || "").trim();
    if (!idStr) return null;
    const [rows] = await executor.execute(
      `SELECT e.*, u.user_id AS linked_user_uuid
       FROM hospital_employees e
       LEFT JOIN users u ON u.id = e.user_id
       WHERE e.created_by = ? AND e.deleted_at IS NULL
         AND (CAST(e.id AS CHAR) = ? OR e.employee_code = ? OR u.user_id = ?)
       LIMIT 1`,
      [adminId, idStr, idStr, idStr],
    );
    return rows[0] || null;
  }

  return {
    async getSalaryDetails(auth, query = {}) {
      const context = await resolveAdminContext(auth);
      const month = Number.parseInt(query.month, 10);
      const year = Number.parseInt(query.year, 10);
      if (!query.employee_id || !Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000) {
        throw createHttpError(400, "Valid employee_id, month, and year are required.");
      }

      const employee = await findEmployeeForAdmin(pool, context.adminId, query.employee_id);
      if (!employee) {
        throw createHttpError(404, "Employee not found under your hospital account.");
      }

      const empIdStr = String(employee.id);
      const salaryEmpId = employee.linked_user_uuid ? String(employee.linked_user_uuid) : empIdStr;
      const empIdCandidates = employee.linked_user_uuid ? [empIdStr, String(employee.linked_user_uuid)] : [empIdStr];
      const placeholders = empIdCandidates.map(() => "?").join(", ");

      const [attRows] = await pool.execute(
        `SELECT
           COALESCE(SUM(CASE WHEN attendance_status = 'Present' THEN 1 ELSE 0 END), 0) AS present_days,
           COALESCE(SUM(CASE WHEN attendance_status = 'Half Day' THEN 1 ELSE 0 END), 0) AS half_days,
           COALESCE(SUM(CASE WHEN attendance_status = 'Absent' THEN 1 ELSE 0 END), 0) AS absent_days,
           COALESCE(SUM(CASE WHEN attendance_status = 'On Leave' THEN 1 ELSE 0 END), 0) AS leave_marked_days
         FROM hospital_attendance
         WHERE admin_id = ? AND employee_id IN (${placeholders}) AND month = ? AND year = ?`,
        [context.adminId, ...empIdCandidates, month, year],
      );

      const presentDays = Number(attRows[0]?.present_days || 0);
      const halfDays = Number(attRows[0]?.half_days || 0);
      const absentDays = Number(attRows[0]?.absent_days || 0) + Number(attRows[0]?.leave_marked_days || 0);

      const [existingSalary] = await pool.execute(
        `SELECT id, total_salary, payment_date
         FROM hospital_employee_salaries
         WHERE admin_id = ? AND employee_id IN (${placeholders}) AND salary_month = ? AND salary_year = ?
         LIMIT 1`,
        [context.adminId, ...empIdCandidates, month, year],
      );

      return {
        employee_id: salaryEmpId,
        employee_record_id: empIdStr,
        employee_code: employee.employee_code || "",
        employee_name: `${employee.first_name || ""} ${employee.last_name || ""}`.trim() || "Employee",
        employee_role: employee.role || employee.login_role || "employee",
        designation: employee.designation || "",
        basic_salary: Number(employee.basic_salary || 0),
        allowances: Number(employee.allowances || 0),
        deductions: Number(employee.deductions || 0),
        bank_name: employee.bank_name || "",
        account_holder_name: employee.account_holder_name || "",
        account_number: employee.account_number || "",
        ifsc_code: employee.ifsc_code || "",
        upi_id: employee.upi_id || "",
        present_days: presentDays,
        half_days: halfDays,
        leave_days: absentDays,
        alreadyPaid: existingSalary.length > 0,
        existingSalary: existingSalary[0] || null,
      };
    },

    async listHistory(auth, query = {}) {
      const context = await resolveAdminContext(auth);
      const conditions = ["s.admin_id = ?"];
      const params = [context.adminId];

      const month = Number.parseInt(query.month, 10);
      if (Number.isInteger(month) && month >= 1 && month <= 12) {
        conditions.push("s.salary_month = ?");
        params.push(month);
      }
      const year = Number.parseInt(query.year, 10);
      if (Number.isInteger(year) && year >= 2000) {
        conditions.push("s.salary_year = ?");
        params.push(year);
      }
      if (query.employee_id && String(query.employee_id).trim()) {
        conditions.push("s.employee_id = ?");
        params.push(String(query.employee_id).trim());
      }
      if (query.search && String(query.search).trim()) {
        const like = `%${String(query.search).trim()}%`;
        conditions.push("(s.employee_name LIKE ? OR s.employee_code LIKE ? OR s.designation LIKE ? OR s.transaction_reference LIKE ?)");
        params.push(like, like, like, like);
      }

      const [rows] = await pool.execute(
        `SELECT s.*, e.id AS employee_record_id, e.joining_date, e.work_location
         FROM hospital_employee_salaries s
         LEFT JOIN hospital_employees e
           ON (s.employee_user_id IS NOT NULL AND e.user_id = s.employee_user_id)
           OR (s.employee_id REGEXP '^[0-9]+$' AND e.id = CAST(s.employee_id AS UNSIGNED))
         WHERE ${conditions.join(" AND ")}
         ORDER BY s.salary_year DESC, s.salary_month DESC, s.created_at DESC`,
        params,
      );

      const data = rows.map(serializeSalaryRow);
      const totals = data.reduce(
        (acc, item) => ({
          totalPaid: Number((acc.totalPaid + item.total_salary).toFixed(2)),
          totalIncentives: Number((acc.totalIncentives + item.incentive_amount).toFixed(2)),
          totalDeductions: Number((acc.totalDeductions + item.leave_deduction + item.additional_deduction).toFixed(2)),
          recordsCount: acc.recordsCount + 1,
        }),
        { totalPaid: 0, totalIncentives: 0, totalDeductions: 0, recordsCount: 0 },
      );

      return {
        data,
        totals,
        hospitalName: context.hospitalName,
      };
    },

    async paySalary(auth, payload = {}) {
      const context = await resolveAdminContext(auth);
      const month = Number.parseInt(payload.month, 10);
      const year = Number.parseInt(payload.year, 10);
      const totalSalary = Number(payload.total_salary);

      if (!payload.employee_id) throw createHttpError(400, "Please select an employee.");
      if (!Number.isInteger(month) || month < 1 || month > 12) throw createHttpError(400, "Select a valid salary month.");
      if (!Number.isInteger(year) || year < 2000) throw createHttpError(400, "Select a valid salary year.");
      if (!Number.isFinite(totalSalary) || totalSalary <= 0) {
        throw createHttpError(400, "Total salary must be greater than 0.");
      }

      const paymentMethod = VALID_PAYMENT_METHODS.has(String(payload.payment_method || "").toLowerCase())
        ? String(payload.payment_method).toLowerCase()
        : "bank_transfer";
      const paymentDate = normalizeDate(payload.payment_date);
      const transactionRef = payload.transaction_reference ? String(payload.transaction_reference).trim().slice(0, 191) : null;
      const notes = payload.notes ? String(payload.notes).trim() : null;

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        const employee = await findEmployeeForAdmin(connection, context.adminId, payload.employee_id);
        if (!employee) {
          throw createHttpError(404, "Employee not found under your hospital account.");
        }

        const empIdStr = String(employee.id);
        const salaryEmpId = employee.linked_user_uuid ? String(employee.linked_user_uuid) : empIdStr;
        const empIdCandidates = employee.linked_user_uuid ? [empIdStr, String(employee.linked_user_uuid)] : [empIdStr];
        const placeholders = empIdCandidates.map(() => "?").join(", ");

        const [existing] = await connection.execute(
          `SELECT id FROM hospital_employee_salaries
           WHERE admin_id = ? AND employee_id IN (${placeholders}) AND salary_month = ? AND salary_year = ?
           LIMIT 1`,
          [context.adminId, ...empIdCandidates, month, year],
        );
        if (existing.length > 0) {
          throw createHttpError(409, "Salary has already been paid for this employee for the selected month.");
        }

        const employeeName = `${employee.first_name || ""} ${employee.last_name || ""}`.trim() || "Employee";
        const employeeCode = employee.employee_code || "";
        const salaryCode = adminCodeSettingsService && context.hospitalId
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            context.hospitalId,
            "salary",
            { table: "hospital_employee_salaries", column: "salary_code" },
          )
          : buildCode("SAL");
        const partyLabel = employeeCode ? `${employeeName} (${employeeCode})` : employeeName;
        const monthLabel = new Date(Date.UTC(year, month - 1, 1)).toLocaleString("en-IN", {
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        });

        let expenseId = null;
        if (context.hospitalBranchId) {
          expenseId = randomUUID();
          const expenseCode = adminCodeSettingsService && context.hospitalId
            ? await adminCodeSettingsService.generateNextCode(
              connection,
              context.hospitalId,
              "expense",
              { table: "hospital_expenses", column: "transaction_code" },
            )
            : buildCode("SAL");
          await connection.execute(
            `INSERT INTO hospital_expenses (
               id, transaction_code, hospital_id, hospital_name,
               source_module, source_id, source_reference,
               entry_type, category, title, party_name,
               amount, payment_method, payment_status,
               transaction_reference, entry_date, notes,
               created_by, updated_by
             ) VALUES (?, ?, ?, ?, 'manual', NULL, ?, 'debit', 'Salary', ?, ?, ?, ?, 'paid', ?, ?, ?, ?, ?)`,
            [
              expenseId,
              expenseCode,
              context.hospitalBranchId,
              context.hospitalName || "Hospital",
              `${year}-${String(month).padStart(2, "0")}`,
              `Salary - ${employeeName} (${monthLabel})`.slice(0, 191),
              partyLabel.slice(0, 191),
              Number(totalSalary.toFixed(2)),
              paymentMethod,
              transactionRef,
              paymentDate,
              notes || `Monthly salary payment for ${partyLabel} (${monthLabel})`,
              context.actorId,
              context.actorId,
            ],
          );
        }

        const [result] = await connection.execute(
          `INSERT INTO hospital_employee_salaries (
             salary_uuid, salary_code, admin_id, hospital_id, hospital_name,
             employee_id, employee_user_id, employee_code, employee_name, employee_role, designation,
             salary_month, salary_year,
             basic_salary, allowances, present_days, half_days, leave_days,
             leave_deduction, incentive_percentage, incentive_amount, additional_deduction, total_salary,
             bank_name, account_holder_name, account_number, ifsc_code, upi_id,
             payment_method, payment_date, transaction_reference, notes, expense_id,
             created_by, updated_by
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            randomUUID(),
            salaryCode,
            context.adminId,
            context.hospitalId,
            context.hospitalName || null,
            salaryEmpId,
            employee.user_id ? Number(employee.user_id) : null,
            employeeCode || null,
            employeeName,
            employee.role || employee.login_role || "employee",
            employee.designation || null,
            month,
            year,
            toMoney(payload.basic_salary ?? employee.basic_salary),
            toMoney(payload.allowances ?? employee.allowances),
            toMoney(payload.present_days),
            toMoney(payload.half_days),
            toMoney(payload.leave_days),
            toMoney(payload.leave_deduction),
            toMoney(payload.incentive_percentage),
            toMoney(payload.incentive_amount),
            toMoney(payload.additional_deduction),
            Number(totalSalary.toFixed(2)),
            employee.bank_name || null,
            employee.account_holder_name || null,
            employee.account_number || null,
            employee.ifsc_code || null,
            employee.upi_id || null,
            paymentMethod,
            paymentDate,
            transactionRef,
            notes,
            expenseId,
            context.actorId,
            context.actorId,
          ],
        );

        const [created] = await connection.execute(
          `SELECT s.*, e.id AS employee_record_id, e.joining_date, e.work_location
           FROM hospital_employee_salaries s
           LEFT JOIN hospital_employees e
             ON (s.employee_user_id IS NOT NULL AND e.user_id = s.employee_user_id)
             OR (s.employee_id REGEXP '^[0-9]+$' AND e.id = CAST(s.employee_id AS UNSIGNED))
           WHERE s.id = ? LIMIT 1`,
          [result.insertId],
        );

        await connection.commit();
        return {
          message: "Salary paid successfully and posted to Expenses.",
          salary: serializeSalaryRow(created[0]),
        };
      } catch (error) {
        await connection.rollback();
        if (error?.code === "ER_DUP_ENTRY") {
          throw createHttpError(409, "Salary has already been paid for this employee for the selected month.");
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async updateSalary(auth, id, payload = {}) {
      const context = await resolveAdminContext(auth);
      const salaryId = Number(id);
      if (!Number.isInteger(salaryId) || salaryId < 1) {
        throw createHttpError(404, "Salary record not found.");
      }
      const totalSalary = Number(payload.total_salary);
      if (!Number.isFinite(totalSalary) || totalSalary <= 0) {
        throw createHttpError(400, "Total salary must be greater than 0.");
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
          "SELECT * FROM hospital_employee_salaries WHERE id = ? AND admin_id = ? LIMIT 1",
          [salaryId, context.adminId],
        );
        if (!rows[0]) {
          throw createHttpError(404, "Salary record not found.");
        }
        const existing = rows[0];
        const paymentMethod = VALID_PAYMENT_METHODS.has(String(payload.payment_method || existing.payment_method).toLowerCase())
          ? String(payload.payment_method || existing.payment_method).toLowerCase()
          : existing.payment_method || "bank_transfer";
        const paymentDate = normalizeDate(payload.payment_date, existing.payment_date ? String(existing.payment_date).slice(0, 10) : todayDateString());
        const transactionRef = payload.transaction_reference !== undefined
          ? String(payload.transaction_reference || "").trim().slice(0, 191) || null
          : existing.transaction_reference;
        const notes = payload.notes !== undefined
          ? String(payload.notes || "").trim() || null
          : existing.notes;

        if (existing.expense_id) {
          await connection.execute(
            `UPDATE hospital_expenses
             SET amount = ?, payment_method = ?, transaction_reference = ?, entry_date = ?, notes = ?, updated_by = ?
             WHERE id = ?`,
            [
              Number(totalSalary.toFixed(2)),
              paymentMethod,
              transactionRef,
              paymentDate,
              notes || `Monthly salary payment for ${existing.employee_name}`,
              context.actorId,
              existing.expense_id,
            ],
          );
        }

        await connection.execute(
          `UPDATE hospital_employee_salaries
           SET basic_salary = ?, allowances = ?, present_days = ?, half_days = ?, leave_days = ?,
               leave_deduction = ?, incentive_percentage = ?, incentive_amount = ?, additional_deduction = ?,
               total_salary = ?, payment_method = ?, payment_date = ?, transaction_reference = ?, notes = ?, updated_by = ?
           WHERE id = ? AND admin_id = ?`,
          [
            toMoney(payload.basic_salary ?? existing.basic_salary),
            toMoney(payload.allowances ?? existing.allowances),
            toMoney(payload.present_days ?? existing.present_days),
            toMoney(payload.half_days ?? existing.half_days),
            toMoney(payload.leave_days ?? existing.leave_days),
            toMoney(payload.leave_deduction ?? existing.leave_deduction),
            toMoney(payload.incentive_percentage ?? existing.incentive_percentage),
            toMoney(payload.incentive_amount ?? existing.incentive_amount),
            toMoney(payload.additional_deduction ?? existing.additional_deduction),
            Number(totalSalary.toFixed(2)),
            paymentMethod,
            paymentDate,
            transactionRef,
            notes,
            context.actorId,
            salaryId,
            context.adminId,
          ],
        );

        const [updated] = await connection.execute(
          `SELECT s.*, e.id AS employee_record_id, e.joining_date, e.work_location
           FROM hospital_employee_salaries s
           LEFT JOIN hospital_employees e
             ON (s.employee_user_id IS NOT NULL AND e.user_id = s.employee_user_id)
             OR (s.employee_id REGEXP '^[0-9]+$' AND e.id = CAST(s.employee_id AS UNSIGNED))
           WHERE s.id = ? LIMIT 1`,
          [salaryId],
        );

        await connection.commit();
        return {
          message: "Salary updated successfully.",
          salary: serializeSalaryRow(updated[0]),
        };
      } catch (error) {
        await connection.rollback();
        if (error?.code === "ER_DUP_ENTRY") {
          throw createHttpError(409, "Salary has already been paid for this employee for the selected month.");
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async deleteSalary(auth, id) {
      const context = await resolveAdminContext(auth);
      const salaryId = Number(id);
      if (!Number.isInteger(salaryId) || salaryId < 1) {
        throw createHttpError(404, "Salary record not found.");
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
          "SELECT * FROM hospital_employee_salaries WHERE id = ? AND admin_id = ? LIMIT 1",
          [salaryId, context.adminId],
        );
        if (!rows[0]) {
          throw createHttpError(404, "Salary record not found.");
        }

        if (rows[0].expense_id) {
          await connection.execute("DELETE FROM hospital_expenses WHERE id = ?", [rows[0].expense_id]);
        }
        await connection.execute("DELETE FROM hospital_employee_salaries WHERE id = ? AND admin_id = ?", [salaryId, context.adminId]);

        await connection.commit();
        return { message: "Salary record deleted and removed from Expenses." };
      } catch (error) {
        await connection.rollback();
        if (error?.code === "ER_DUP_ENTRY") {
          throw createHttpError(409, "Salary has already been paid for this employee for the selected month.");
        }
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}

module.exports = { createSalaryService };
