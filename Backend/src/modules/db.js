const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const { randomUUID } = require("node:crypto");
const { getDatabaseConfig } = require("../config/db");

function createPool() {
  return mysql.createPool(getDatabaseConfig());
}

async function initializeDatabase(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id VARCHAR(255) NOT NULL UNIQUE,
      username VARCHAR(120) NOT NULL,
      email VARCHAR(191) NOT NULL,
      phone VARCHAR(32) NULL,
      profile_image VARCHAR(255) NULL,
      password_hash VARCHAR(255) NOT NULL,
      role VARCHAR(32) NOT NULL DEFAULT 'customer',
      status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      hospital_id BIGINT UNSIGNED NULL,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY users_email_unique (email),
      UNIQUE KEY users_phone_unique (phone)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS code_settings (
      scope VARCHAR(32) NOT NULL PRIMARY KEY,
      shop_prefix VARCHAR(10) NOT NULL DEFAULT 'MM',
      separator_value VARCHAR(2) NOT NULL DEFAULT '-',
      codes JSON NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS receipt_settings (
      branch_key VARCHAR(64) NOT NULL PRIMARY KEY,
      settings JSON NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS gst_settings (
      branch_key VARCHAR(64) NOT NULL PRIMARY KEY,
      settings JSON NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS coupons (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      code VARCHAR(64) NOT NULL UNIQUE,
      title VARCHAR(191) NOT NULL,
      description TEXT NULL,
      discount_type ENUM('Percentage', 'Fixed') NOT NULL DEFAULT 'Percentage',
      discount_value DECIMAL(12,2) NOT NULL DEFAULT 0,
      min_booking_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      max_discount_amount DECIMAL(12,2) NULL,
      valid_from DATE NULL,
      valid_until DATE NULL,
      usage_limit INT UNSIGNED NULL,
      used_count INT UNSIGNED NOT NULL DEFAULT 0,
      applicable_categories JSON NULL,
      status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS offers (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(160) NOT NULL,
      offer_percentage DECIMAL(5,2) NOT NULL DEFAULT 0,
      description TEXT NULL,
      icon VARCHAR(64) NOT NULL DEFAULT 'Tag',
      status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      show_in_header BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS subscription_plans (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      plan_code VARCHAR(64) NOT NULL UNIQUE,
      plan_name VARCHAR(191) NOT NULL,
      plan_type VARCHAR(32) NOT NULL DEFAULT 'live',
      description TEXT NULL,
      trial_days INT UNSIGNED NULL,
      trial_amount DECIMAL(12,2) NULL,
      monthly_price DECIMAL(12,2) NOT NULL DEFAULT 0,
      quarterly_price DECIMAL(12,2) NOT NULL DEFAULT 0,
      half_yearly_price DECIMAL(12,2) NOT NULL DEFAULT 0,
      yearly_price DECIMAL(12,2) NOT NULL DEFAULT 0,
      lifetime_price DECIMAL(12,2) NULL,
      duration_days INT UNSIGNED NULL,
      days_price DECIMAL(12,2) NULL,
      free_trial_days INT UNSIGNED NOT NULL DEFAULT 0,
      max_branches INT UNSIGNED NULL,
      max_staff INT UNSIGNED NULL,
      max_users INT UNSIGNED NULL,
      max_products INT UNSIGNED NULL,
      max_monthly_invoices INT UNSIGNED NULL,
      grace_period_days INT UNSIGNED NOT NULL DEFAULT 0,
      is_featured BOOLEAN NOT NULL DEFAULT FALSE,
      display_order INT UNSIGNED NOT NULL DEFAULT 0,
      status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      features JSON NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hospital_branches (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      shop_code VARCHAR(64) NOT NULL UNIQUE,
      shop_name VARCHAR(191) NOT NULL,
      hospital_type VARCHAR(100) NULL,
      registration_number VARCHAR(100) NULL,
      established_year SMALLINT UNSIGNED NULL,
      owner_name VARCHAR(150) NOT NULL,
      owner_user_id BIGINT UNSIGNED NULL,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      pending_username VARCHAR(150) NULL,
      mobile VARCHAR(32) NOT NULL,
      email VARCHAR(191) NOT NULL,
      aadhaar_number VARCHAR(12) NULL,
      gst_number VARCHAR(15) NULL,
      address TEXT NULL,
      city VARCHAR(100) NULL,
      district VARCHAR(100) NULL,
      state VARCHAR(100) NULL,
      pincode VARCHAR(6) NULL,
      departments JSON NULL,
      working_days JSON NULL,
      opening_time TIME NULL,
      closing_time TIME NULL,
      profile_image VARCHAR(255) NULL,
      hospital_logo VARCHAR(255) NULL,
      notes TEXT NULL,
      status ENUM('pending','approved','active','inactive','rejected','suspended') NOT NULL DEFAULT 'pending',
      approval_status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
      plan_id BIGINT UNSIGNED NULL,
      subscription_duration VARCHAR(32) NULL,
      subscription_start_date DATE NULL,
      subscription_end_date DATE NULL,
      subscription_status ENUM('pending','active','expired','cancelled') NOT NULL DEFAULT 'pending',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY hospital_branch_owner_mobile (mobile),
      UNIQUE KEY hospital_branch_owner_email (email),
      CONSTRAINT hospital_branch_owner_fk FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE SET NULL,
      CONSTRAINT hospital_branch_plan_fk FOREIGN KEY (plan_id) REFERENCES subscription_plans(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hospital_branch_documents (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      branch_id BIGINT UNSIGNED NOT NULL,
      document_type VARCHAR(64) NOT NULL,
      original_name VARCHAR(255) NOT NULL,
      storage_name VARCHAR(255) NOT NULL UNIQUE,
      created_by VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY hospital_document_branch_idx (branch_id),
      CONSTRAINT hospital_document_branch_fk FOREIGN KEY (branch_id) REFERENCES hospital_branches(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hospital_subscription_payments (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      branch_id BIGINT UNSIGNED NOT NULL,
      plan_id BIGINT UNSIGNED NULL,
      subscription_duration VARCHAR(32) NULL,
      amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      payment_status ENUM('pending','paid','failed','refunded') NOT NULL DEFAULT 'pending',
      payment_method VARCHAR(32) NULL,
      transaction_id VARCHAR(191) NULL,
      verification_remarks TEXT NULL,
      verified_at TIMESTAMP NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT hospital_payment_branch_fk FOREIGN KEY (branch_id) REFERENCES hospital_branches(id) ON DELETE CASCADE,
      CONSTRAINT hospital_payment_plan_fk FOREIGN KEY (plan_id) REFERENCES subscription_plans(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hospital_employees (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id BIGINT UNSIGNED NULL,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      employee_code VARCHAR(64) NOT NULL UNIQUE,
      first_name VARCHAR(120) NOT NULL,
      last_name VARCHAR(120) NULL,
      gender VARCHAR(20) NULL,
      date_of_birth DATE NULL,
      blood_group VARCHAR(10) NULL,
      marital_status VARCHAR(30) NULL,
      nationality VARCHAR(80) NULL,
      aadhaar_number VARCHAR(12) NULL,
      pan_number VARCHAR(20) NULL,
      mobile_number VARCHAR(32) NULL,
      alternate_mobile VARCHAR(32) NULL,
      personal_email VARCHAR(191) NULL,
      permanent_address TEXT NULL,
      emergency_contact_person VARCHAR(120) NULL,
      emergency_contact_number VARCHAR(32) NULL,
      emergency_relationship VARCHAR(50) NULL,
      emergency_alternate_number VARCHAR(32) NULL,
      emergency_contact_address TEXT NULL,
      department VARCHAR(120) NULL,
      designation VARCHAR(120) NULL,
      employee_category VARCHAR(100) NULL,
      reporting_manager VARCHAR(120) NULL,
      joining_date DATE NULL,
      confirmation_date DATE NULL,
      employment_status VARCHAR(30) NOT NULL DEFAULT 'Active',
      employment_type VARCHAR(30) NULL,
      shift_type VARCHAR(30) NULL,
      role VARCHAR(32) NOT NULL DEFAULT 'employee',
      work_location VARCHAR(191) NULL,
      salary_type VARCHAR(30) NULL,
      basic_salary DECIMAL(12,2) NOT NULL DEFAULT 0,
      allowances DECIMAL(12,2) NOT NULL DEFAULT 0,
      deductions DECIMAL(12,2) NOT NULL DEFAULT 0,
      net_salary DECIMAL(12,2) NOT NULL DEFAULT 0,
      bank_name VARCHAR(120) NULL,
      account_holder_name VARCHAR(120) NULL,
      account_number VARCHAR(64) NULL,
      ifsc_code VARCHAR(20) NULL,
      upi_id VARCHAR(191) NULL,
      driving_license_number VARCHAR(64) NULL,
      vehicle_registration_number VARCHAR(64) NULL,
      referral_code VARCHAR(64) NULL,
      education JSON NULL,
      professional_registration_number VARCHAR(64) NULL,
      registration_council VARCHAR(120) NULL,
      professional_specialization VARCHAR(120) NULL,
      years_of_experience DECIMAL(5,2) NULL,
      previous_hospital_name VARCHAR(191) NULL,
      license_expiry_date DATE NULL,
      documents JSON NULL,
      username VARCHAR(150) NULL,
      official_email VARCHAR(191) NULL,
      login_mobile VARCHAR(32) NULL,
      login_role VARCHAR(32) NOT NULL DEFAULT 'employee',
      access_permissions JSON NULL,
      account_status ENUM('active','inactive') NOT NULL DEFAULT 'active',
      profile_image VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT hospital_employee_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS patients (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      patient_uuid CHAR(36) NOT NULL UNIQUE,
      patient_code VARCHAR(24) NULL UNIQUE,
      receipt_number VARCHAR(24) NULL UNIQUE,
      hospital_id BIGINT UNSIGNED NOT NULL,
      registered_by VARCHAR(255) NOT NULL,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      patient_type VARCHAR(32) NOT NULL,
      first_name VARCHAR(120) NOT NULL,
      last_name VARCHAR(120) NOT NULL,
      mobile_number VARCHAR(32) NOT NULL,
      email VARCHAR(191) NULL,
      patient_data JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY patients_hospital_created (hospital_id, created_at),
      KEY patients_hospital_mobile (hospital_id, mobile_number)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [patientUuidColumns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patients' AND COLUMN_NAME = 'patient_uuid'`,
  );
  if (!patientUuidColumns.length) {
    await pool.query("ALTER TABLE patients ADD COLUMN patient_uuid CHAR(36) NULL AFTER id");
  }
  await pool.query("UPDATE patients SET patient_uuid = UUID() WHERE patient_uuid IS NULL OR patient_uuid = ''");
  await pool.query("ALTER TABLE patients MODIFY COLUMN patient_uuid CHAR(36) NOT NULL");
  const [patientUuidIndexes] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patients' AND COLUMN_NAME = 'patient_uuid' AND NON_UNIQUE = 0`,
  );
  if (!patientUuidIndexes.length) {
    await pool.query("ALTER TABLE patients ADD UNIQUE KEY patients_uuid_unique (patient_uuid)");
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS doctor_schedules (
      id CHAR(36) NOT NULL PRIMARY KEY,
      hospital_id BIGINT UNSIGNED NOT NULL,
      branch_id BIGINT UNSIGNED NOT NULL,
      doctor_id VARCHAR(255) NOT NULL,
      department_id VARCHAR(191) NOT NULL,
      weekday TINYINT UNSIGNED NOT NULL,
      starts_at TIME NOT NULL,
      ends_at TIME NOT NULL,
      slot_duration SMALLINT UNSIGNED NOT NULL DEFAULT 30,
      created_by VARCHAR(255) NOT NULL,
      updated_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY doctor_schedule_day (doctor_id, weekday),
      KEY doctor_schedule_branch (hospital_id, branch_id, department_id),
      CONSTRAINT doctor_schedule_branch_fk FOREIGN KEY (branch_id) REFERENCES hospital_branches(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS appointments (
      id CHAR(36) NOT NULL PRIMARY KEY,
      appointment_code VARCHAR(16) NOT NULL,
      hospital_id BIGINT UNSIGNED NOT NULL,
      branch_id BIGINT UNSIGNED NOT NULL,
      patient_id CHAR(36) NOT NULL,
      doctor_id VARCHAR(255) NOT NULL,
      department_id VARCHAR(191) NOT NULL,
      appointment_type VARCHAR(40) NOT NULL,
      booking_source VARCHAR(40) NOT NULL,
      consultation_type VARCHAR(40) NOT NULL,
      appointment_date DATE NOT NULL,
      appointment_time TIME NOT NULL,
      slot_duration SMALLINT UNSIGNED NOT NULL DEFAULT 30,
      consultation_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
      discount DECIMAL(12,2) NOT NULL DEFAULT 0,
      tax DECIMAL(12,2) NOT NULL DEFAULT 0,
      total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      payment_method VARCHAR(40) NOT NULL DEFAULT 'Pay Later',
      payment_status VARCHAR(24) NOT NULL DEFAULT 'Pending',
      transaction_reference VARCHAR(191) NULL,
      reason_for_visit VARCHAR(500) NOT NULL,
      symptoms TEXT NULL,
      medical_history TEXT NULL,
      additional_notes TEXT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'Booked',
      created_by VARCHAR(255) NOT NULL,
      updated_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY appointment_code_unique (hospital_id, appointment_code),
      KEY appointment_scope_date (hospital_id, branch_id, appointment_date, status),
      KEY appointment_patient (patient_id, appointment_date),
      KEY appointment_doctor_date (doctor_id, appointment_date, appointment_time),
      CONSTRAINT appointment_branch_fk FOREIGN KEY (branch_id) REFERENCES hospital_branches(id) ON DELETE CASCADE,
      CONSTRAINT appointment_patient_fk FOREIGN KEY (patient_id) REFERENCES patients(patient_uuid) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [appointmentPatientColumn] = await pool.execute(
    `SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'appointments' AND COLUMN_NAME = 'patient_id' LIMIT 1`,
  );
  if (appointmentPatientColumn[0]?.COLUMN_TYPE.toLowerCase().startsWith("bigint")) {
    const [missingPatients] = await pool.execute(
      `SELECT COUNT(*) AS missing FROM appointments a
       LEFT JOIN patients p ON p.id = a.patient_id
       WHERE p.patient_uuid IS NULL`,
    );
    if (Number(missingPatients[0].missing) > 0) {
      throw new Error("Cannot migrate appointment patient references: one or more linked patients are missing.");
    }
    await pool.query("ALTER TABLE appointments DROP FOREIGN KEY appointment_patient_fk");
    await pool.query("ALTER TABLE appointments ADD COLUMN patient_uuid CHAR(36) NULL AFTER patient_id");
    await pool.query(
      `UPDATE appointments a
       INNER JOIN patients p ON p.id = a.patient_id
       SET a.patient_uuid = p.patient_uuid`,
    );
    await pool.query("ALTER TABLE appointments DROP INDEX appointment_patient");
    await pool.query("ALTER TABLE appointments DROP COLUMN patient_id");
    await pool.query("ALTER TABLE appointments CHANGE COLUMN patient_uuid patient_id CHAR(36) NOT NULL");
    await pool.query("ALTER TABLE appointments ADD KEY appointment_patient (patient_id, appointment_date)");
    await pool.query(
      "ALTER TABLE appointments ADD CONSTRAINT appointment_patient_fk FOREIGN KEY (patient_id) REFERENCES patients(patient_uuid) ON DELETE RESTRICT",
    );
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS appointment_slots (
      id CHAR(36) NOT NULL PRIMARY KEY,
      hospital_id BIGINT UNSIGNED NOT NULL,
      branch_id BIGINT UNSIGNED NOT NULL,
      doctor_id VARCHAR(255) NOT NULL,
      appointment_id CHAR(36) NULL,
      booking_date DATE NOT NULL,
      start_time TIME NOT NULL,
      status ENUM('booked','blocked') NOT NULL,
      created_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY appointment_slot_unique (doctor_id, booking_date, start_time),
      KEY appointment_slot_scope (hospital_id, branch_id, booking_date, status),
      CONSTRAINT appointment_slot_branch_fk FOREIGN KEY (branch_id) REFERENCES hospital_branches(id) ON DELETE CASCADE,
      CONSTRAINT appointment_slot_appointment_fk FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS appointment_status_history (
      id CHAR(36) NOT NULL PRIMARY KEY,
      appointment_id CHAR(36) NOT NULL,
      status VARCHAR(32) NOT NULL,
      notes VARCHAR(500) NULL,
      updated_by VARCHAR(255) NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY appointment_history_timeline (appointment_id, updated_at),
      CONSTRAINT appointment_history_appointment_fk FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS appointment_payments (
      id CHAR(36) NOT NULL PRIMARY KEY,
      appointment_id CHAR(36) NOT NULL,
      amount DECIMAL(12,2) NOT NULL,
      payment_method VARCHAR(40) NOT NULL,
      payment_status VARCHAR(24) NOT NULL,
      transaction_reference VARCHAR(191) NULL,
      created_by VARCHAR(255) NOT NULL,
      updated_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY appointment_payment_history (appointment_id, created_at),
      CONSTRAINT appointment_payment_appointment_fk FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS appointment_notifications (
      id CHAR(36) NOT NULL PRIMARY KEY,
      appointment_id CHAR(36) NOT NULL,
      channel VARCHAR(24) NOT NULL,
      notification_type VARCHAR(32) NOT NULL,
      recipient VARCHAR(191) NULL,
      message TEXT NOT NULL,
      delivery_status VARCHAR(24) NOT NULL DEFAULT 'pending',
      scheduled_for DATETIME NULL,
      sent_at DATETIME NULL,
      created_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY appointment_notification_queue (delivery_status, scheduled_for),
      CONSTRAINT appointment_notification_appointment_fk FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [patientColumns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patients'`,
  );
  const existingPatientColumns = new Set(patientColumns.map((column) => column.COLUMN_NAME));
  if (!existingPatientColumns.has("created_by")) {
    await pool.query("ALTER TABLE patients ADD COLUMN created_by VARCHAR(255) NULL AFTER registered_by");
  }
  if (!existingPatientColumns.has("updated_by")) {
    await pool.query("ALTER TABLE patients ADD COLUMN updated_by VARCHAR(255) NULL AFTER created_by");
  }
  await pool.query(
    `UPDATE patients
     SET created_by = COALESCE(created_by, registered_by),
         updated_by = COALESCE(updated_by, registered_by)
     WHERE created_by IS NULL OR updated_by IS NULL`,
  );

  const [employeeColumns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hospital_employees'`,
  );
  const existingEmployeeColumns = new Set(employeeColumns.map((column) => column.COLUMN_NAME));
  if (!existingEmployeeColumns.has("created_by")) {
    await pool.query("ALTER TABLE hospital_employees ADD COLUMN created_by VARCHAR(255) NULL AFTER user_id");
  }
  if (!existingEmployeeColumns.has("updated_by")) {
    await pool.query("ALTER TABLE hospital_employees ADD COLUMN updated_by VARCHAR(255) NULL AFTER created_by");
  }
  if (!existingEmployeeColumns.has("employee_category")) {
    await pool.query("ALTER TABLE hospital_employees ADD COLUMN employee_category VARCHAR(100) NULL AFTER designation");
  }
  if (!existingEmployeeColumns.has("shift_type")) {
    await pool.query("ALTER TABLE hospital_employees ADD COLUMN shift_type VARCHAR(30) NULL AFTER employment_type");
  }

  const [hospitalColumns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hospital_branches'`,
  );
  const existingHospitalColumns = new Set(hospitalColumns.map((column) => column.COLUMN_NAME));
  if (!existingHospitalColumns.has("pending_username")) {
    await pool.query("ALTER TABLE hospital_branches ADD COLUMN pending_username VARCHAR(150) NULL AFTER owner_name");
  }
  if (!existingHospitalColumns.has("created_by")) {
    await pool.query("ALTER TABLE hospital_branches ADD COLUMN created_by VARCHAR(255) NULL AFTER owner_user_id");
  }
  if (!existingHospitalColumns.has("updated_by")) {
    await pool.query("ALTER TABLE hospital_branches ADD COLUMN updated_by VARCHAR(255) NULL AFTER created_by");
  }
  if (!existingHospitalColumns.has("departments")) {
    await pool.query("ALTER TABLE hospital_branches ADD COLUMN departments JSON NULL AFTER pincode");
  }
  if (!existingHospitalColumns.has("working_days")) {
    await pool.query("ALTER TABLE hospital_branches ADD COLUMN working_days JSON NULL AFTER departments");
  }
  if (!existingHospitalColumns.has("opening_time")) {
    await pool.query("ALTER TABLE hospital_branches ADD COLUMN opening_time TIME NULL AFTER working_days");
  }
  if (!existingHospitalColumns.has("closing_time")) {
    await pool.query("ALTER TABLE hospital_branches ADD COLUMN closing_time TIME NULL AFTER opening_time");
  }
  if (!existingHospitalColumns.has("hospital_type")) {
    await pool.query("ALTER TABLE hospital_branches ADD COLUMN hospital_type VARCHAR(100) NULL AFTER shop_name");
  }
  if (!existingHospitalColumns.has("registration_number")) {
    await pool.query("ALTER TABLE hospital_branches ADD COLUMN registration_number VARCHAR(100) NULL AFTER hospital_type");
  }
  if (!existingHospitalColumns.has("established_year")) {
    await pool.query("ALTER TABLE hospital_branches ADD COLUMN established_year SMALLINT UNSIGNED NULL AFTER registration_number");
  }
  if (!existingHospitalColumns.has("hospital_logo")) {
    await pool.query("ALTER TABLE hospital_branches ADD COLUMN hospital_logo VARCHAR(255) NULL AFTER profile_image");
  }

  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`,
  );
  const existingColumns = new Set(columns.map((column) => column.COLUMN_NAME));
  const migrations = [
    ["status", "ALTER TABLE users ADD COLUMN status ENUM('active', 'inactive') NOT NULL DEFAULT 'active'"],
    ["created_at", "ALTER TABLE users ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP"],
    ["updated_at", "ALTER TABLE users ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"],
    ["profile_image", "ALTER TABLE users ADD COLUMN profile_image VARCHAR(255) NULL"],
    ["address", "ALTER TABLE users ADD COLUMN address TEXT NULL"],
    ["notification_preferences", "ALTER TABLE users ADD COLUMN notification_preferences JSON NULL"],
    ["hospital_id", "ALTER TABLE users ADD COLUMN hospital_id BIGINT UNSIGNED NULL"],
    ["created_by", "ALTER TABLE users ADD COLUMN created_by VARCHAR(255) NULL"],
    ["updated_by", "ALTER TABLE users ADD COLUMN updated_by VARCHAR(255) NULL"],
  ];

  for (const [column, statement] of migrations) {
    if (!existingColumns.has(column)) {
      await pool.query(statement);
    }
  }

  const [hospitalForeignKeys] = await pool.execute(
    `SELECT CONSTRAINT_NAME
     FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'users'
       AND COLUMN_NAME = 'hospital_id'
       AND REFERENCED_TABLE_NAME = 'hospital_branches'`,
  );
  if (!hospitalForeignKeys.length) {
    await pool.query(`
      ALTER TABLE users
      ADD CONSTRAINT users_hospital_fk
      FOREIGN KEY (hospital_id) REFERENCES hospital_branches(id) ON DELETE SET NULL
    `);
  }

  await pool.query(`
    UPDATE users user_account
    JOIN hospital_branches branch ON branch.owner_user_id = user_account.id
    SET user_account.hospital_id = COALESCE(user_account.hospital_id, branch.id),
        user_account.created_by = COALESCE(user_account.created_by, branch.created_by),
        user_account.updated_by = COALESCE(user_account.updated_by, branch.updated_by)
    WHERE user_account.hospital_id IS NULL
       OR user_account.created_by IS NULL
       OR user_account.updated_by IS NULL
  `);

  await pool.query(`
    UPDATE users employee_user
    JOIN hospital_employees employee ON employee.user_id = employee_user.id
    JOIN users creator ON creator.user_id = employee.created_by
    JOIN hospital_branches branch ON branch.owner_user_id = creator.id
    SET employee_user.hospital_id = COALESCE(employee_user.hospital_id, branch.id),
        employee_user.created_by = COALESCE(employee_user.created_by, employee.created_by),
        employee_user.updated_by = COALESCE(employee_user.updated_by, employee.updated_by)
    WHERE employee_user.hospital_id IS NULL
       OR employee_user.created_by IS NULL
       OR employee_user.updated_by IS NULL
  `);

  const [phoneColumns] = await pool.execute(
    `SELECT IS_NULLABLE
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'phone'`,
  );
  if (phoneColumns[0]?.IS_NULLABLE === "NO") {
    await pool.query("ALTER TABLE users MODIFY COLUMN phone VARCHAR(32) NULL");
  }

  if (!existingColumns.has("id")) {
    await pool.query(`
      ALTER TABLE users
      DROP PRIMARY KEY,
      ADD COLUMN id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY FIRST
    `);
  }

  const [userIdColumns] = await pool.execute(
    `SELECT COLUMN_TYPE, EXTRA
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'user_id'`,
  );
  const userIdColumn = userIdColumns[0];

  if (userIdColumn.COLUMN_TYPE.toLowerCase() !== "varchar(255)" || userIdColumn.EXTRA.includes("auto_increment")) {
    await pool.query("ALTER TABLE users MODIFY COLUMN user_id VARCHAR(255) NOT NULL");
  }

  await pool.query(`
    UPDATE users
    SET user_id = UUID()
    WHERE user_id NOT REGEXP '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  `);

  const [indexes] = await pool.execute(
    `SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME, SEQ_IN_INDEX
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`,
  );
  const userIdHasUniqueIndex = indexes.some(
    (index) => index.COLUMN_NAME === "user_id" && index.SEQ_IN_INDEX === 1 && index.NON_UNIQUE === 0,
  );

  if (!userIdHasUniqueIndex) {
    await pool.query("ALTER TABLE users ADD UNIQUE KEY users_user_id_unique (user_id)");
  }

  const superAdminEmail = "superadmin@gmail.com";
  const superAdminPasswordHash = await bcrypt.hash("Qsuperadmin@123", 12);
  const [superAdmins] = await pool.execute(
    "SELECT id FROM users WHERE email = ? LIMIT 1",
    [superAdminEmail],
  );

  if (superAdmins[0]) {
    await pool.execute(
      "UPDATE users SET username = ?, email = ?, password_hash = ?, role = 'superadmin', status = 'active' WHERE id = ?",
      ["Super Admin", superAdminEmail, superAdminPasswordHash, superAdmins[0].id],
    );
  } else {
    await pool.execute(
      "INSERT INTO users (user_id, username, email, phone, password_hash, role, status) VALUES (?, ?, ?, NULL, ?, 'superadmin', 'active')",
      [randomUUID(), "Super Admin", superAdminEmail, superAdminPasswordHash],
    );
  }

  const [[superAdminActor]] = await pool.execute(
    "SELECT user_id FROM users WHERE email = ? LIMIT 1",
    [superAdminEmail],
  );
  await pool.execute(
    "UPDATE users SET created_by = COALESCE(created_by, ?), updated_by = COALESCE(updated_by, ?) WHERE created_by IS NULL OR updated_by IS NULL",
    [superAdminActor.user_id, superAdminActor.user_id],
  );
}

module.exports = { createPool, initializeDatabase };
