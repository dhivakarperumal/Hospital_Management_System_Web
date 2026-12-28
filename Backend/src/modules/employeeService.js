const bcrypt = require("bcryptjs");
const { randomUUID } = require("node:crypto");

function parseEmployee(employee) {
  return {
    ...employee,
    education: typeof employee.education === "string" ? JSON.parse(employee.education) : employee.education,
    documents: typeof employee.documents === "string" ? JSON.parse(employee.documents) : employee.documents,
    access_permissions: typeof employee.access_permissions === "string" ? JSON.parse(employee.access_permissions) : employee.access_permissions,
  };
}

function createEmployeeService(pool) {
  return {
    async list(actorUserId) {
      const [employees] = await pool.execute(
        "SELECT * FROM hospital_employees WHERE created_by = ? AND deleted_at IS NULL ORDER BY created_at DESC",
        [actorUserId],
      );
      return employees.map(parseEmployee);
    },

    async get(id, actorUserId) {
      const employeeId = Number(id);
      if (!Number.isSafeInteger(employeeId) || employeeId < 1) return null;
      const [employees] = await pool.execute(
        "SELECT * FROM hospital_employees WHERE id = ? AND created_by = ? AND deleted_at IS NULL LIMIT 1",
        [employeeId, actorUserId],
      );
      return employees[0] ? parseEmployee(employees[0]) : null;
    },

    async create(body, actorUserId) {
      const [actors] = await pool.execute(
        "SELECT hospital_id FROM users WHERE user_id = ? LIMIT 1",
        [actorUserId],
      );
      if (!actors[0]) return { error: "The authenticated user account was not found.", status: 401 };
      const hospitalId = actors[0].hospital_id;
      const employeeCode = String(body.employeeCode || "").trim() || `EMP-${Date.now().toString().slice(-8)}`;
      const officialEmail = String(body.officialEmail || body.personalEmail || "").trim().toLowerCase();
      const loginMobile = String(body.loginMobile || body.mobileNumber || "").replace(/\D/g, "").slice(-10);
      const username = String(body.username || `${body.firstName || "employee"}-${employeeCode}`).trim();
      let userId = null;
      if (officialEmail || loginMobile) {
        const password = String(body.temporaryPassword || loginMobile);
        if (!password) return { error: "Temporary password or mobile number is required.", status: 400 };
        const passwordHash = await bcrypt.hash(password, 12);
        const [result] = await pool.execute(
          "INSERT INTO users (user_id, username, email, phone, password_hash, role, status, hospital_id, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [randomUUID(), username, officialEmail || `${employeeCode.toLowerCase()}@employee.local`, loginMobile || null, passwordHash, String(body.loginRole || "employee"), body.accountStatus === "inactive" ? "inactive" : "active", hospitalId, actorUserId, actorUserId],
        );
        userId = result.insertId;
      }

      const basic = Number(body.basicSalary || 0);
      const allowances = Number(body.allowances || 0);
      const deductions = Number(body.deductions || 0);
      const employeeValues = [
        userId, actorUserId, actorUserId, employeeCode, body.firstName, body.lastName || null, body.gender || null,
        body.dateOfBirth || null, body.bloodGroup || null, body.maritalStatus || null, body.nationality || null,
        body.aadhaarNumber || null, body.panNumber || null, body.mobileNumber || null, body.alternateMobile || null,
        body.personalEmail || null, body.permanentAddress || null, body.emergencyContactPerson || null,
        body.emergencyContactNumber || null, body.emergencyRelationship || null, body.emergencyAlternateNumber || null,
        body.emergencyContactAddress || null, body.department || null, body.designation || null,
        body.employeeCategory || null, body.reportingManager || null, body.joiningDate || null, body.confirmationDate || null,
        body.employmentStatus || "Active", body.employmentType || null, body.shiftType || null, body.role || "employee",
        body.workLocation || null, body.salaryType || "Monthly", basic, allowances, deductions,
        Math.max(0, basic + allowances - deductions), body.bankName || null, body.accountHolderName || null,
        body.accountNumber || null, body.ifscCode || null, body.upiId || null, body.drivingLicenceNumber || null,
        body.vehicleRegistrationNumber || null, body.referralCode || null, JSON.stringify(body.education || []),
        body.professionalRegistrationNumber || null, body.registrationCouncil || null,
        body.professionalSpecialization || null, body.yearsOfExperience || null,
        body.previousHospitalName || null, body.licenseExpiryDate || null, JSON.stringify(body.documents || {}),
        username, officialEmail || null, loginMobile || null, body.loginRole || "employee",
        JSON.stringify(body.accessPermissions || []), body.accountStatus === "inactive" ? "inactive" : "active",
        body.profilePhoto || null,
      ];
      const [result] = await pool.execute(
        `INSERT INTO hospital_employees (
          user_id, created_by, updated_by, employee_code, first_name, last_name, gender, date_of_birth, blood_group, marital_status,
          nationality, aadhaar_number, pan_number, mobile_number, alternate_mobile, personal_email, permanent_address,
          emergency_contact_person, emergency_contact_number, emergency_relationship, emergency_alternate_number, emergency_contact_address,
          department, designation, employee_category, reporting_manager, joining_date, confirmation_date, employment_status, employment_type, shift_type,
          role, work_location, salary_type, basic_salary, allowances, deductions, net_salary, bank_name,
          account_holder_name, account_number, ifsc_code, upi_id, driving_license_number, vehicle_registration_number,
          referral_code, education, professional_registration_number, registration_council, professional_specialization,
          years_of_experience, previous_hospital_name, license_expiry_date, documents, username, official_email,
          login_mobile, login_role, access_permissions, account_status, profile_image
        ) VALUES (${employeeValues.map(() => "?").join(", ")})`,
        employeeValues,
      );
      const [rows] = await pool.execute("SELECT * FROM hospital_employees WHERE id = ? LIMIT 1", [result.insertId]);
      return { employee: rows[0], user_id: userId };
    },

    async update(id, body, actorUserId) {
      const employeeId = Number(id);
      if (!Number.isSafeInteger(employeeId) || employeeId < 1) return { error: "Employee not found.", status: 404 };

      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const [employees] = await connection.execute(
          "SELECT id, user_id FROM hospital_employees WHERE id = ? AND created_by = ? AND deleted_at IS NULL LIMIT 1 FOR UPDATE",
          [employeeId, actorUserId],
        );
        if (!employees[0]) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Employee not found.", status: 404 };
        }

        const basic = Number(body.basicSalary || 0);
        const allowances = Number(body.allowances || 0);
        const deductions = Number(body.deductions || 0);
        const nullable = (value) => value === undefined || value === null || value === "" ? null : value;
        const fields = [
          ["employee_code", String(body.employeeCode || "").trim()],
          ["first_name", String(body.firstName || "").trim()],
          ["last_name", nullable(body.lastName)],
          ["gender", nullable(body.gender)],
          ["date_of_birth", nullable(body.dateOfBirth)],
          ["blood_group", nullable(body.bloodGroup)],
          ["marital_status", nullable(body.maritalStatus)],
          ["nationality", nullable(body.nationality)],
          ["aadhaar_number", nullable(body.aadhaarNumber)],
          ["pan_number", nullable(body.panNumber)],
          ["mobile_number", nullable(body.mobileNumber)],
          ["alternate_mobile", nullable(body.alternateMobile)],
          ["personal_email", nullable(body.personalEmail)],
          ["permanent_address", nullable(body.permanentAddress)],
          ["emergency_contact_person", nullable(body.emergencyContactPerson)],
          ["emergency_contact_number", nullable(body.emergencyContactNumber)],
          ["emergency_relationship", nullable(body.emergencyRelationship)],
          ["emergency_alternate_number", nullable(body.emergencyAlternateNumber)],
          ["emergency_contact_address", nullable(body.emergencyContactAddress)],
          ["department", nullable(body.department)],
          ["designation", nullable(body.designation)],
          ["employee_category", nullable(body.employeeCategory)],
          ["reporting_manager", nullable(body.reportingManager)],
          ["joining_date", nullable(body.joiningDate)],
          ["confirmation_date", nullable(body.confirmationDate)],
          ["employment_status", body.employmentStatus || "Active"],
          ["employment_type", nullable(body.employmentType)],
          ["shift_type", nullable(body.shiftType)],
          ["role", body.role || "employee"],
          ["work_location", nullable(body.workLocation)],
          ["salary_type", body.salaryType || "Monthly"],
          ["basic_salary", basic],
          ["allowances", allowances],
          ["deductions", deductions],
          ["net_salary", Math.max(0, basic + allowances - deductions)],
          ["bank_name", nullable(body.bankName)],
          ["account_holder_name", nullable(body.accountHolderName)],
          ["account_number", nullable(body.accountNumber)],
          ["ifsc_code", nullable(body.ifscCode)],
          ["upi_id", nullable(body.upiId)],
          ["driving_license_number", nullable(body.drivingLicenceNumber)],
          ["vehicle_registration_number", nullable(body.vehicleRegistrationNumber)],
          ["referral_code", nullable(body.referralCode)],
          ["education", JSON.stringify(body.education || [])],
          ["professional_registration_number", nullable(body.professionalRegistrationNumber)],
          ["registration_council", nullable(body.registrationCouncil)],
          ["professional_specialization", nullable(body.professionalSpecialization)],
          ["years_of_experience", nullable(body.yearsOfExperience)],
          ["previous_hospital_name", nullable(body.previousHospitalName)],
          ["license_expiry_date", nullable(body.licenseExpiryDate)],
          ["username", nullable(body.username)],
          ["official_email", nullable(String(body.officialEmail || "").trim().toLowerCase())],
          ["login_mobile", nullable(String(body.loginMobile || body.mobileNumber || "").replace(/\D/g, "").slice(-10))],
          ["login_role", body.loginRole || "employee"],
          ["access_permissions", JSON.stringify(body.accessPermissions || [])],
          ["account_status", body.accountStatus === "inactive" ? "inactive" : "active"],
          ["profile_image", nullable(body.profilePhoto)],
          ["updated_by", actorUserId],
        ];
        await connection.execute(
          `UPDATE hospital_employees SET ${fields.map(([column]) => `${column} = ?`).join(", ")} WHERE id = ? AND created_by = ? AND deleted_at IS NULL`,
          [...fields.map(([, value]) => value), employeeId, actorUserId],
        );

        if (employees[0].user_id) {
          const loginMobile = String(body.loginMobile || body.mobileNumber || "").replace(/\D/g, "").slice(-10);
          const userFields = [
            "username = ?",
            "email = ?",
            "phone = ?",
            "role = ?",
            "status = ?",
            "updated_by = ?",
          ];
          const userValues = [
            String(body.username || "").trim(),
            String(body.officialEmail || "").trim().toLowerCase(),
            loginMobile || null,
            String(body.loginRole || "employee"),
            body.accountStatus === "inactive" ? "inactive" : "active",
            actorUserId,
          ];
          const temporaryPassword = String(body.temporaryPassword || "");
          if (temporaryPassword) {
            userFields.push("password_hash = ?");
            userValues.push(await bcrypt.hash(temporaryPassword, 12));
          }
          await connection.execute(
            `UPDATE users SET ${userFields.join(", ")} WHERE id = ?`,
            [...userValues, employees[0].user_id],
          );
        }

        await connection.commit();
        transactionStarted = false;
        const [updatedEmployees] = await connection.execute(
          "SELECT * FROM hospital_employees WHERE id = ? AND created_by = ? LIMIT 1",
          [employeeId, actorUserId],
        );
        return { employee: updatedEmployees[0] };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async remove(id, actorUserId) {
      const employeeId = Number(id);
      if (!Number.isSafeInteger(employeeId) || employeeId < 1) {
        return { error: "Employee not found.", status: 404 };
      }

      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const [employees] = await connection.execute(
          "SELECT id, user_id FROM hospital_employees WHERE id = ? AND created_by = ? AND deleted_at IS NULL LIMIT 1 FOR UPDATE",
          [employeeId, actorUserId],
        );
        if (!employees[0]) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "Employee not found.", status: 404 };
        }

        await connection.execute(
          "UPDATE hospital_employees SET deleted_at = CURRENT_TIMESTAMP, employment_status = 'Inactive', account_status = 'inactive', updated_by = ? WHERE id = ? AND created_by = ?",
          [actorUserId, employeeId, actorUserId],
        );
        if (employees[0].user_id) {
          await connection.execute(
            "UPDATE users SET status = 'inactive', updated_by = ? WHERE id = ?",
            [actorUserId, employees[0].user_id],
          );
        }
        await connection.commit();
        transactionStarted = false;
        return { removed: true };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}

module.exports = { createEmployeeService };
