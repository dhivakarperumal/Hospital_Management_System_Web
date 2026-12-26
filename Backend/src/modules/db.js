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
    CREATE TABLE IF NOT EXISTS medicine_category (
      id CHAR(36) NOT NULL PRIMARY KEY,
      category_code VARCHAR(64) NOT NULL UNIQUE,
      name VARCHAR(191) NOT NULL,
      description TEXT NULL,
      image VARCHAR(512) NULL,
      status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      created_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_by VARCHAR(255) NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      superadmin_id BIGINT UNSIGNED NOT NULL,
      KEY medicine_category_superadmin_idx (superadmin_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS medicine_type (
      id CHAR(36) NOT NULL PRIMARY KEY,
      type_code VARCHAR(64) NOT NULL UNIQUE,
      name VARCHAR(191) NOT NULL,
      administration_route VARCHAR(191) NULL,
      description TEXT NULL,
      storage_instruction TEXT NULL,
      status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      created_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_by VARCHAR(255) NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      image VARCHAR(512) NULL,
      superadmin_id BIGINT UNSIGNED NOT NULL,
      KEY medicine_type_superadmin_idx (superadmin_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS medicines (
      id CHAR(36) NOT NULL PRIMARY KEY,
      code VARCHAR(64) NOT NULL UNIQUE,
      name VARCHAR(191) NOT NULL,
      generic_name VARCHAR(191) NULL,
      status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      hospital_id VARCHAR(64) NULL,
      hospital_name VARCHAR(191) NULL,
      brand_name VARCHAR(191) NULL,
      category VARCHAR(191) NOT NULL,
      medicine_type VARCHAR(191) NOT NULL,
      pack_size VARCHAR(191) NULL,
      pack_price DECIMAL(12,2) NULL,
      stock_quantity INT UNSIGNED NOT NULL DEFAULT 0,
      description TEXT NULL,
      manufacturing_date DATE NULL,
      expiry_date DATE NULL,
      purchase_date DATE NULL,
      supplier_name VARCHAR(191) NULL,
      prescription_required BOOLEAN NOT NULL DEFAULT FALSE,
      side_effects JSON NOT NULL,
      dosage_instruction TEXT NULL,
      images JSON NOT NULL,
      mrp DECIMAL(12,2) NULL,
      offer_percentage DECIMAL(5,2) NULL,
      selling_price DECIMAL(12,2) NULL,
      created_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_by VARCHAR(255) NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      superadmin_id BIGINT UNSIGNED NOT NULL,
      KEY medicines_superadmin_idx (superadmin_id),
      KEY medicines_category_idx (category),
      KEY medicines_type_idx (medicine_type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS prescriptions (
      id CHAR(36) NOT NULL PRIMARY KEY,
      prescription_code VARCHAR(64) NOT NULL UNIQUE,
      prescription_date DATE NOT NULL,
      prescription_image VARCHAR(512) NULL,
      patient_name VARCHAR(191) NULL,
      patient_id VARCHAR(64) NULL,
      patient_age TINYINT UNSIGNED NULL,
      patient_gender VARCHAR(32) NULL,
      patient_mobile VARCHAR(32) NULL,
      patient_blood_group VARCHAR(8) NULL,
      medicine_items JSON NOT NULL,
      pharmacist_id BIGINT UNSIGNED NOT NULL,
      pharmacist_name VARCHAR(191) NOT NULL,
      total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      payment_status ENUM('unpaid', 'paid', 'partial') NOT NULL DEFAULT 'unpaid',
      created_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_by VARCHAR(255) NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      superadmin_id BIGINT UNSIGNED NOT NULL,
      KEY prescriptions_date_idx (prescription_date),
      KEY prescriptions_pharmacist_idx (pharmacist_id),
      KEY prescriptions_superadmin_idx (superadmin_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [prescriptionColumns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'prescriptions'`,
  );
  const existingPrescriptionColumns = new Set(prescriptionColumns.map((column) => column.COLUMN_NAME));
  const patientColumnMigrations = [
    ["patient_name", "VARCHAR(191) NULL"],
    ["patient_id", "VARCHAR(64) NULL"],
    ["patient_age", "TINYINT UNSIGNED NULL"],
    ["patient_gender", "VARCHAR(32) NULL"],
    ["patient_mobile", "VARCHAR(32) NULL"],
    ["patient_blood_group", "VARCHAR(8) NULL"],
  ];
  for (const [column, definition] of patientColumnMigrations) {
    if (!existingPrescriptionColumns.has(column)) {
      await pool.query(`ALTER TABLE prescriptions ADD COLUMN ${column} ${definition}`);
    }
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pharmacy_orders (
      id CHAR(36) NOT NULL PRIMARY KEY,
      invoice_number VARCHAR(64) NOT NULL UNIQUE,
      prescription_id CHAR(36) NULL UNIQUE,
      customer_id BIGINT UNSIGNED NULL,
      customer_name VARCHAR(191) NOT NULL,
      customer_phone VARCHAR(32) NULL,
      order_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
      discount_total DECIMAL(12,2) NOT NULL DEFAULT 0,
      tax_total DECIMAL(12,2) NOT NULL DEFAULT 0,
      total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0,
      balance_due DECIMAL(12,2) NOT NULL DEFAULT 0,
      payment_status ENUM('unpaid', 'partial', 'paid', 'refunded') NOT NULL DEFAULT 'unpaid',
      order_status ENUM('draft', 'confirmed', 'dispensed', 'cancelled') NOT NULL DEFAULT 'draft',
      pharmacist_id BIGINT UNSIGNED NOT NULL,
      pharmacist_name VARCHAR(191) NOT NULL,
      created_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_by VARCHAR(255) NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      superadmin_id BIGINT UNSIGNED NOT NULL,
      KEY pharmacy_orders_date_idx (order_date),
      KEY pharmacy_orders_pharmacist_idx (pharmacist_id),
      KEY pharmacy_orders_superadmin_idx (superadmin_id),
      CONSTRAINT pharmacy_order_prescription_fk FOREIGN KEY (prescription_id) REFERENCES prescriptions(id) ON DELETE RESTRICT,
      CONSTRAINT pharmacy_order_customer_fk FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pharmacy_order_items (
      id CHAR(36) NOT NULL PRIMARY KEY,
      pharmacy_order_id CHAR(36) NOT NULL,
      prescription_item_index INT UNSIGNED NOT NULL,
      medicine_id CHAR(36) NULL,
      medicine_name VARCHAR(191) NOT NULL,
      generic_name VARCHAR(191) NULL,
      medicine_type VARCHAR(191) NULL,
      category VARCHAR(191) NULL,
      dosage VARCHAR(191) NOT NULL,
      frequency JSON NOT NULL,
      route VARCHAR(191) NULL,
      duration_days INT UNSIGNED NOT NULL,
      timing VARCHAR(191) NULL,
      instructions JSON NOT NULL,
      tablets_per_dose INT UNSIGNED NOT NULL,
      quantity INT UNSIGNED NOT NULL,
      unit_price DECIMAL(12,2) NOT NULL,
      line_total DECIMAL(12,2) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY pharmacy_order_item_unique (pharmacy_order_id, prescription_item_index),
      KEY pharmacy_order_item_medicine_idx (medicine_id),
      CONSTRAINT pharmacy_order_item_order_fk FOREIGN KEY (pharmacy_order_id) REFERENCES pharmacy_orders(id) ON DELETE CASCADE,
      CONSTRAINT pharmacy_order_item_medicine_fk FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pharmacy_order_payments (
      id CHAR(36) NOT NULL PRIMARY KEY,
      pharmacy_order_id CHAR(36) NOT NULL,
      amount DECIMAL(12,2) NOT NULL,
      payment_method ENUM('cash', 'upi', 'card', 'other') NOT NULL,
      transaction_reference VARCHAR(191) NULL,
      payment_status ENUM('paid', 'refunded') NOT NULL DEFAULT 'paid',
      paid_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      superadmin_id BIGINT UNSIGNED NOT NULL,
      KEY pharmacy_order_payment_order_idx (pharmacy_order_id),
      CONSTRAINT pharmacy_order_payment_order_fk FOREIGN KEY (pharmacy_order_id) REFERENCES pharmacy_orders(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  for (const tableName of ["medicine_category", "medicine_type"]) {
    const [columns] = await pool.execute(
      `SELECT COLUMN_NAME, COLUMN_TYPE
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
      [tableName],
    );
    const idColumn = columns.find((column) => column.COLUMN_NAME === "id");
    if (idColumn?.COLUMN_TYPE.toLowerCase() !== "char(36)") {
      const hasMigrationColumn = columns.some((column) => column.COLUMN_NAME === "uuid_migration_id");
      if (!hasMigrationColumn) {
        await pool.query(`ALTER TABLE ${tableName} ADD COLUMN uuid_migration_id CHAR(36) NULL`);
      }
      await pool.query(`UPDATE ${tableName} SET uuid_migration_id = COALESCE(uuid_migration_id, UUID())`);
      await pool.query(
        `ALTER TABLE ${tableName}
         DROP PRIMARY KEY,
         DROP COLUMN id,
         CHANGE COLUMN uuid_migration_id id CHAR(36) NOT NULL FIRST,
         ADD PRIMARY KEY (id)`,
      );
    }
    if (columns.some((column) => column.COLUMN_NAME === "code_sequence")) {
      await pool.query(`ALTER TABLE ${tableName} DROP COLUMN code_sequence`);
    }
  }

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
      owner_name VARCHAR(150) NOT NULL,
      owner_user_id BIGINT UNSIGNED NULL,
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
      profile_image VARCHAR(255) NULL,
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
      reporting_manager VARCHAR(120) NULL,
      joining_date DATE NULL,
      confirmation_date DATE NULL,
      employment_status VARCHAR(30) NOT NULL DEFAULT 'Active',
      employment_type VARCHAR(30) NULL,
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

  const [hospitalColumns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hospital_branches'`,
  );
  const existingHospitalColumns = new Set(hospitalColumns.map((column) => column.COLUMN_NAME));
  if (!existingHospitalColumns.has("pending_username")) {
    await pool.query("ALTER TABLE hospital_branches ADD COLUMN pending_username VARCHAR(150) NULL AFTER owner_name");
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
  ];

  for (const [column, statement] of migrations) {
    if (!existingColumns.has(column)) {
      await pool.query(statement);
    }
  }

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
}

module.exports = { createPool, initializeDatabase };
