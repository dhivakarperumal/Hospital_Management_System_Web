const bcrypt = require("bcryptjs");
const { randomUUID } = require("node:crypto");

function createEmployeeService(pool) {
  return {
    async list(actorUserId) {
      await pool.execute(
        `UPDATE hospital_employees
         SET created_by = COALESCE(created_by, ?), updated_by = COALESCE(updated_by, ?)
         WHERE created_by IS NULL OR updated_by IS NULL`,
        [actorUserId, actorUserId],
      );
      const [employees] = await pool.execute("SELECT * FROM hospital_employees ORDER BY created_at DESC");
      return employees.map((employee) => ({
        ...employee,
        education: typeof employee.education === "string" ? JSON.parse(employee.education) : employee.education,
        documents: typeof employee.documents === "string" ? JSON.parse(employee.documents) : employee.documents,
        access_permissions: typeof employee.access_permissions === "string" ? JSON.parse(employee.access_permissions) : employee.access_permissions,
      }));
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
        body.reportingManager || null, body.joiningDate || null, body.confirmationDate || null,
        body.employmentStatus || "Active", body.employmentType || null, body.role || "employee",
        body.workLocation || null, body.salaryType || "Monthly", basic, allowances, deductions,
        Math.max(0, basic + allowances - deductions), body.bankName || null, body.accountHolderName || null,
        body.accountNumber || null, body.ifscCode || null, body.upiId || null, body.drivingLicenceNumber || null,
        body.vehicleRegistrationNumber || null, body.referralCode || null, JSON.stringify(body.education || []),
        body.professionalRegistrationNumber || null, body.registrationCouncil || null,
        body.professionalSpecialization || null, body.yearsOfExperience || null,
        body.previousHospitalName || null, body.licenseExpiryDate || null, JSON.stringify(body.documents || {}),
        username, officialEmail || null, loginMobile || null, body.loginRole || "employee",
        JSON.stringify(body.accessPermissions || []), body.accountStatus === "inactive" ? "inactive" : "active",
      ];
      const [result] = await pool.execute(
        `INSERT INTO hospital_employees (
          user_id, created_by, updated_by, employee_code, first_name, last_name, gender, date_of_birth, blood_group, marital_status,
          nationality, aadhaar_number, pan_number, mobile_number, alternate_mobile, personal_email, permanent_address,
          emergency_contact_person, emergency_contact_number, emergency_relationship, emergency_alternate_number, emergency_contact_address,
          department, designation, reporting_manager, joining_date, confirmation_date, employment_status, employment_type,
          role, work_location, salary_type, basic_salary, allowances, deductions, net_salary, bank_name,
          account_holder_name, account_number, ifsc_code, upi_id, driving_license_number, vehicle_registration_number,
          referral_code, education, professional_registration_number, registration_council, professional_specialization,
          years_of_experience, previous_hospital_name, license_expiry_date, documents, username, official_email,
          login_mobile, login_role, access_permissions, account_status
        ) VALUES (${employeeValues.map(() => "?").join(", ")})`,
        employeeValues,
      );
      const [rows] = await pool.execute("SELECT * FROM hospital_employees WHERE id = ? LIMIT 1", [result.insertId]);
      return { employee: rows[0], user_id: userId };
    },
  };
}

module.exports = { createEmployeeService };
