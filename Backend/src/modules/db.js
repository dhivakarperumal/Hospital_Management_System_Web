const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const { randomUUID } = require("node:crypto");
const { getDatabaseConfig } = require("../config/db");

function createPool() {
  return mysql.createPool(getDatabaseConfig());
}

const EQUIPMENT_LEGACY_TABLES = [
  "equipment_subcategories",
  "equipment_purchases",
  "equipment_allocations",
  "equipment_documents",
  "equipment_warranties",
  "equipment_maintenance_schedule",
  "equipment_calibrations",
  "equipment_maintenance",
  "equipment_service_history",
  "equipment_audit_logs",
];

async function equipmentTableExists(pool, tableName) {
  const [rows] = await pool.execute(
    `SELECT 1 FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? LIMIT 1`,
    [tableName],
  );
  return Boolean(rows[0]);
}

function equipmentDate(value) {
  return value ? String(value).slice(0, 10) : null;
}

function equipmentJsonArray(value) {
  if (Buffer.isBuffer(value)) value = value.toString("utf8");
  if (value && typeof value === "object" && !Array.isArray(value)) {
    throw new Error("Expected an equipment JSON array.");
  }
  const parsed = Array.isArray(value) ? value : JSON.parse(value || "[]");
  if (!Array.isArray(parsed)) throw new Error("Expected an equipment JSON array.");
  return parsed;
}

async function ensureEquipmentCategoriesTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS equipment_categories (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      hospital_id CHAR(36) NOT NULL,
      name VARCHAR(120) NOT NULL,
      description TEXT NULL,
      subcategories JSON NOT NULL,
      status ENUM('active','inactive') NOT NULL DEFAULT 'active',
      created_by VARCHAR(255) NOT NULL,
      updated_by VARCHAR(255) NOT NULL,
      is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY equipment_category_hospital_id (id, hospital_id),
      KEY equipment_category_hospital_status (hospital_id, status, is_deleted),
      KEY equipment_category_name_idx (hospital_id, name),
      CONSTRAINT equipment_category_hospital_fk FOREIGN KEY (hospital_id) REFERENCES hospital_branches(hospital_uuid) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  const [rows] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment_categories'`,
  );
  const columns = new Set(rows.map((row) => row.COLUMN_NAME));
  if (!columns.has("subcategories")) {
    await pool.query("ALTER TABLE equipment_categories ADD COLUMN subcategories JSON NULL AFTER description");
  }
  await pool.query(
    "UPDATE equipment_categories SET subcategories = JSON_ARRAY() WHERE subcategories IS NULL",
  );
  await pool.query("ALTER TABLE equipment_categories MODIFY COLUMN subcategories JSON NOT NULL");
  const [indexes] = await pool.execute(
    `SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME, SEQ_IN_INDEX
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment_categories'`,
  );
  if (indexes.some((row) => row.INDEX_NAME === "equipment_category_hospital_name")) {
    await pool.query("ALTER TABLE equipment_categories DROP INDEX equipment_category_hospital_name");
  }
  if (!indexes.some((row) => row.INDEX_NAME === "equipment_category_hospital_id"
    && row.COLUMN_NAME === "id" && row.SEQ_IN_INDEX === 1 && row.NON_UNIQUE === 0)) {
    await pool.query("ALTER TABLE equipment_categories ADD UNIQUE KEY equipment_category_hospital_id (id, hospital_id)");
  }
  if (!indexes.some((row) => row.INDEX_NAME === "equipment_category_hospital_status")) {
    await pool.query(
      "ALTER TABLE equipment_categories ADD KEY equipment_category_hospital_status (hospital_id, status, is_deleted)",
    );
  }
}

async function convertEquipmentCategoryIds(pool) {
  const columnInfo = async (tableName, columnName) => {
    const [rows] = await pool.execute(
      `SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
      [tableName, columnName],
    );
    return rows[0]?.DATA_TYPE || null;
  };
  const hasColumn = async (tableName, columnName) =>
    Boolean(await columnInfo(tableName, columnName));
  const isIntegerType = (type) =>
    ["tinyint", "smallint", "mediumint", "int", "bigint"].includes(String(type || "").toLowerCase());

  const categoryIdType = await columnInfo("equipment_categories", "id");
  const equipmentCategoryIdType = await columnInfo("equipment", "category_id");
  const equipmentSubcategoryIdType = await columnInfo("equipment", "subcategory_id");
  const categoryIdIsNumeric = isIntegerType(categoryIdType);
  const equipmentCategoryIdIsNumeric = isIntegerType(equipmentCategoryIdType);
  const equipmentSubcategoryIdIsNumeric = isIntegerType(equipmentSubcategoryIdType);
  let hasLegacyId = await hasColumn("equipment_categories", "legacy_id");
  let hasNumericId = await hasColumn("equipment_categories", "numeric_id");

  if (!categoryIdIsNumeric) {
    if (!hasLegacyId) {
      await pool.query("ALTER TABLE equipment_categories ADD COLUMN legacy_id CHAR(36) NULL AFTER id");
      hasLegacyId = true;
    }
    await pool.query("UPDATE equipment_categories SET legacy_id = id WHERE legacy_id IS NULL");
    if (!hasNumericId) {
      await pool.query(
        `ALTER TABLE equipment_categories
         ADD COLUMN numeric_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
         ADD UNIQUE KEY equipment_category_numeric_id (numeric_id)`,
      );
      hasNumericId = true;
    }
  }

  const categorySelectColumns = [
    "id",
    "hospital_id",
    "subcategories",
    ...(hasLegacyId ? ["legacy_id"] : []),
    ...(hasNumericId ? ["numeric_id"] : []),
  ];
  const [categories] = await pool.query(
    `SELECT ${categorySelectColumns.join(", ")} FROM equipment_categories ORDER BY id`,
  );
  const categoryById = new Map();
  const categoryByTargetId = new Map();
  const subcategoryIdsByCategory = new Map();
  let hasUnmappedSubcategory = false;
  let subcategoryValuesChanged = false;
  let maxMigrationId = 0;
  const usedSubcategoryIds = new Set();
  for (const category of categories) {
    const targetId = categoryIdIsNumeric ? Number(category.id) : Number(category.numeric_id);
    const oldId = category.legacy_id || category.id;
    const details = {
      id: targetId,
      oldId: String(oldId),
      hospitalId: category.hospital_id,
      subcategories: equipmentJsonArray(category.subcategories),
    };
    categoryById.set(`${category.hospital_id}:${details.oldId}`, details);
    categoryByTargetId.set(`${category.hospital_id}:${targetId}`, details);
    for (const item of details.subcategories) {
      const migrationId = Number(item._migration_numeric_id);
      if (Number.isSafeInteger(migrationId) && migrationId > 0) {
        maxMigrationId = Math.max(maxMigrationId, migrationId);
      }
    }
  }

  let nextSubcategoryId = maxMigrationId + 1;
  for (const category of categories) {
    const targetId = categoryIdIsNumeric ? Number(category.id) : Number(category.numeric_id);
    const oldId = category.legacy_id || category.id;
    const key = `${category.hospital_id}:${String(oldId)}`;
    const targetKey = `${category.hospital_id}:${targetId}`;
    const details = categoryById.get(key);
    const subcategoryMap = new Map();
    const updatedSubcategories = [];
    for (const item of details.subcategories) {
      const oldSubcategoryId = String(item.id);
      let numericId = Number(item._migration_numeric_id);
      if (!Number.isSafeInteger(numericId) || numericId < 1 || usedSubcategoryIds.has(numericId)) {
        const existingNumericId = Number(item.id);
        if (Number.isSafeInteger(existingNumericId) && existingNumericId > 0
          && !usedSubcategoryIds.has(existingNumericId)) {
          numericId = existingNumericId;
        } else {
          while (usedSubcategoryIds.has(nextSubcategoryId)) nextSubcategoryId += 1;
          numericId = nextSubcategoryId;
          nextSubcategoryId += 1;
        }
      }
      usedSubcategoryIds.add(numericId);
      maxMigrationId = Math.max(maxMigrationId, numericId);
      subcategoryMap.set(oldSubcategoryId, numericId);
      updatedSubcategories.push({ ...item, _migration_numeric_id: numericId });
      if (Number(item.id) !== numericId) subcategoryValuesChanged = true;
      if (!Number.isSafeInteger(Number(item.id)) || Number(item.id) < 1) hasUnmappedSubcategory = true;
    }
    subcategoryIdsByCategory.set(key, subcategoryMap);
    subcategoryIdsByCategory.set(targetKey, subcategoryMap);
    details.subcategories = updatedSubcategories;
    if (JSON.stringify(updatedSubcategories) !== JSON.stringify(equipmentJsonArray(category.subcategories))) {
      await pool.execute(
        `UPDATE equipment_categories SET subcategories = ? WHERE id = ? AND hospital_id = ?`,
        [JSON.stringify(updatedSubcategories), category.id, category.hospital_id],
      );
    }
  }

  const migrationRequired = !categoryIdIsNumeric
    || !equipmentCategoryIdIsNumeric
    || !equipmentSubcategoryIdIsNumeric
    || hasLegacyId
    || hasNumericId
    || hasUnmappedSubcategory
    || subcategoryValuesChanged;

  if (migrationRequired) {
    const equipmentColumns = new Set(
      (await pool.execute(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment'`,
      ))[0].map((row) => row.COLUMN_NAME),
    );
    if (!equipmentCategoryIdIsNumeric && !equipmentColumns.has("category_id_numeric")) {
      await pool.query("ALTER TABLE equipment ADD COLUMN category_id_numeric INT UNSIGNED NULL");
    }
    if (!equipmentSubcategoryIdIsNumeric && !equipmentColumns.has("subcategory_id_numeric")) {
      await pool.query("ALTER TABLE equipment ADD COLUMN subcategory_id_numeric INT UNSIGNED NULL");
    }
    const [equipmentRows] = await pool.query(
      "SELECT id, hospital_id, category_id, subcategory_id FROM equipment",
    );
    for (const equipment of equipmentRows) {
      const categoryKey = `${equipment.hospital_id}:${String(equipment.category_id)}`;
      const category = categoryById.get(categoryKey) || categoryByTargetId.get(categoryKey);
      if (!category) {
        throw new Error(`Cannot map equipment category ID for equipment ${equipment.id}.`);
      }
      const subcategoryMap = subcategoryIdsByCategory.get(categoryKey)
        || subcategoryIdsByCategory.get(`${equipment.hospital_id}:${category.id}`);
      const subcategoryId = equipment.subcategory_id == null
        ? null
        : subcategoryMap?.get(String(equipment.subcategory_id));
      if (equipment.subcategory_id != null && !subcategoryId) {
        throw new Error(`Cannot map equipment subcategory ID for equipment ${equipment.id}.`);
      }
      const setClauses = [];
      const values = [];
      if (!equipmentCategoryIdIsNumeric) {
        setClauses.push("category_id_numeric = ?");
        values.push(category.id);
      }
      if (!equipmentSubcategoryIdIsNumeric) {
        setClauses.push("subcategory_id_numeric = ?");
        values.push(subcategoryId);
      } else if (subcategoryId != null && Number(equipment.subcategory_id) !== subcategoryId) {
        setClauses.push("subcategory_id = ?");
        values.push(subcategoryId);
      }
      if (setClauses.length) {
        values.push(equipment.id, equipment.hospital_id);
        await pool.execute(
          `UPDATE equipment SET ${setClauses.join(", ")} WHERE id = ? AND hospital_id = ?`,
          values,
        );
      }
    }

    const swapClauses = [];
    if (!equipmentCategoryIdIsNumeric) {
      swapClauses.push(
        "DROP COLUMN category_id",
        "CHANGE COLUMN category_id_numeric category_id INT UNSIGNED NOT NULL",
      );
    }
    if (!equipmentSubcategoryIdIsNumeric) {
      swapClauses.push(
        "DROP COLUMN subcategory_id",
        "CHANGE COLUMN subcategory_id_numeric subcategory_id INT UNSIGNED NULL",
      );
    }
    if (swapClauses.length) {
      const [oldCategoryIndexes] = await pool.execute(
        `SELECT DISTINCT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment'
           AND COLUMN_NAME IN ('category_id', 'subcategory_id') AND INDEX_NAME <> 'PRIMARY'`,
      );
      for (const row of oldCategoryIndexes) {
        const indexName = String(row.INDEX_NAME).replace(/`/g, "``");
        await pool.query(`ALTER TABLE equipment DROP INDEX \`${indexName}\``);
      }
      await pool.query(`ALTER TABLE equipment ${swapClauses.join(", ")}`);
    }
  }

  if (!categoryIdIsNumeric) {
    const [numericIndexes] = await pool.execute(
      `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment_categories'
         AND INDEX_NAME = 'equipment_category_numeric_id' LIMIT 1`,
    );
    if (!numericIndexes[0]) {
      await pool.query(
        "ALTER TABLE equipment_categories ADD UNIQUE KEY equipment_category_numeric_id (numeric_id)",
      );
    }
    await pool.query(
      `ALTER TABLE equipment_categories
       DROP PRIMARY KEY,
       DROP INDEX equipment_category_hospital_id,
       DROP COLUMN id,
       CHANGE COLUMN numeric_id id INT UNSIGNED NOT NULL AUTO_INCREMENT,
       ADD PRIMARY KEY (id),
       ADD UNIQUE KEY equipment_category_hospital_id (id, hospital_id)`,
    );
  }
  const [numericCategoryIndexes] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment_categories'
       AND INDEX_NAME = 'equipment_category_numeric_id' LIMIT 1`,
  );
  if (numericCategoryIndexes[0]) {
    await pool.query("ALTER TABLE equipment_categories DROP INDEX equipment_category_numeric_id");
  }

  const [finalCategories] = await pool.query(
    "SELECT id, hospital_id, subcategories FROM equipment_categories",
  );
  for (const category of finalCategories) {
    const subcategories = equipmentJsonArray(category.subcategories);
    let changed = false;
    const finalized = subcategories.map((item) => {
      if (item._migration_numeric_id != null) {
        changed = true;
        const { _migration_numeric_id: id, ...subcategory } = item;
        return { ...subcategory, id: Number(id) };
      }
      if (!Number.isSafeInteger(Number(item.id)) || Number(item.id) < 1) {
        throw new Error(`Category ${category.id} contains a subcategory ID that cannot be converted.`);
      }
      return item;
    });
    if (changed) {
      await pool.execute(
        "UPDATE equipment_categories SET subcategories = ? WHERE id = ? AND hospital_id = ?",
        [JSON.stringify(finalized), category.id, category.hospital_id],
      );
    }
  }

  if (await hasColumn("equipment_categories", "legacy_id")) {
    await pool.query("ALTER TABLE equipment_categories DROP COLUMN legacy_id");
  }
  if (await hasColumn("equipment_categories", "numeric_id")) {
    await pool.query("ALTER TABLE equipment_categories DROP COLUMN numeric_id");
  }

  const [categoryForeignKeys] = await pool.execute(
    `SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment'
       AND CONSTRAINT_NAME = 'equipment_category_fk' LIMIT 1`,
  );
  if (!categoryForeignKeys[0]) {
    await pool.query(
      `ALTER TABLE equipment
       ADD CONSTRAINT equipment_category_fk
       FOREIGN KEY (category_id, hospital_id) REFERENCES equipment_categories(id, hospital_id)`,
    );
  }
  const [equipmentCategoryIndexes] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment'
       AND INDEX_NAME = 'equipment_hospital_category' LIMIT 1`,
  );
  if (!equipmentCategoryIndexes[0]) {
    await pool.query("ALTER TABLE equipment ADD KEY equipment_hospital_category (hospital_id, category_id, is_deleted)");
  }
}

async function deduplicateEquipmentCategories(pool) {
  await pool.query("UPDATE equipment_categories SET name = TRIM(name) WHERE name <> TRIM(name)");
  const [duplicateKeys] = await pool.query(
    `SELECT hospital_id, name FROM equipment_categories
     GROUP BY hospital_id, name HAVING COUNT(*) > 1`,
  );
  for (const duplicateKey of duplicateKeys) {
    const [group] = await pool.execute(
      `SELECT id, hospital_id, name, description, status, is_deleted, subcategories
       FROM equipment_categories WHERE hospital_id = ? AND name = ?
       ORDER BY created_at, id`,
      [duplicateKey.hospital_id, duplicateKey.name],
    );
    group.sort((left, right) =>
      Number(left.is_deleted) - Number(right.is_deleted)
      || Number(right.status === "active") - Number(left.status === "active")
      || Number(left.id) - Number(right.id));
    const [canonical, ...duplicates] = group;
    const mergedSubcategories = [];
    const subcategoryByName = new Map();
    const subcategoryIdsByCategory = new Map();

    for (const category of group) {
      const idMap = new Map();
      for (const subcategory of equipmentJsonArray(category.subcategories)) {
        const sourceId = String(subcategory.id);
        const normalizedName = String(subcategory.name || "").trim().toLowerCase();
        const nameKey = normalizedName || `id:${sourceId}`;
        const existing = subcategoryByName.get(nameKey);
        if (existing) {
          if (!subcategory.isDeleted) existing.isDeleted = false;
          if (subcategory.status === "active" && !subcategory.isDeleted) existing.status = "active";
          idMap.set(sourceId, String(existing.id));
        } else {
          const merged = { ...subcategory, id: Number(subcategory.id) };
          mergedSubcategories.push(merged);
          subcategoryByName.set(nameKey, merged);
          idMap.set(sourceId, String(merged.id));
        }
      }
      subcategoryIdsByCategory.set(String(category.id), idMap);
    }

    const isDeleted = group.every((category) => Boolean(category.is_deleted));
    const status = !isDeleted && group.some((category) => category.status === "active")
      ? "active"
      : "inactive";
    const name = String(canonical.name || "").trim();
    const description = canonical.description
      || group.find((category) => category.description)?.description
      || null;
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      for (const sourceCategory of group) {
        const [equipmentRows] = await connection.execute(
          `SELECT id, subcategory_id, subcategory_name FROM equipment
           WHERE hospital_id = ? AND category_id = ? FOR UPDATE`,
          [canonical.hospital_id, sourceCategory.id],
        );
        const subcategoryIdMap = subcategoryIdsByCategory.get(String(sourceCategory.id));
        for (const equipment of equipmentRows) {
          let subcategoryId = equipment.subcategory_id;
          let subcategoryName = equipment.subcategory_name;
          if (subcategoryId != null) {
            const mappedId = subcategoryIdMap.get(String(subcategoryId));
            const mappedSubcategory = mergedSubcategories.find((item) =>
              String(item.id) === String(mappedId));
            if (!mappedId || !mappedSubcategory) {
              throw new Error(
                `Cannot merge subcategory ${subcategoryId} for equipment ${equipment.id} while deduplicating categories.`,
              );
            }
            subcategoryId = Number(mappedId);
            subcategoryName = mappedSubcategory.name;
          }
          await connection.execute(
            `UPDATE equipment
             SET category_id = ?, category_name = ?, subcategory_id = ?, subcategory_name = ?
             WHERE id = ? AND hospital_id = ?`,
            [
              canonical.id, name, subcategoryId, subcategoryName,
              equipment.id, canonical.hospital_id,
            ],
          );
        }
      }
      await connection.execute(
        `UPDATE equipment_categories
         SET name = ?, description = ?, status = ?, is_deleted = ?, subcategories = ?
         WHERE id = ? AND hospital_id = ?`,
        [
          name, description, status, isDeleted, JSON.stringify(mergedSubcategories),
          canonical.id, canonical.hospital_id,
        ],
      );
      await connection.execute(
        `DELETE FROM equipment_categories
         WHERE hospital_id = ? AND id IN (${duplicates.map(() => "?").join(", ")})`,
        [canonical.hospital_id, ...duplicates.map((category) => category.id)],
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  const [indexes] = await pool.execute(
    `SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME, SEQ_IN_INDEX
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment_categories'`,
  );
  const nameIndex = indexes.filter((index) => index.INDEX_NAME === "equipment_category_name_idx");
  if (nameIndex.length && nameIndex.some((index) => index.NON_UNIQUE !== 0)) {
    await pool.query("ALTER TABLE equipment_categories DROP INDEX equipment_category_name_idx");
  }
  if (!nameIndex.length || nameIndex.some((index) => index.NON_UNIQUE !== 0)) {
    await pool.query(
      "ALTER TABLE equipment_categories ADD UNIQUE KEY equipment_category_name_idx (hospital_id, name)",
    );
  }
}

async function migrateEquipmentIntoSingleTable(pool) {
  const [columnRows] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment'`,
  );
  const columns = new Set(columnRows.map((row) => row.COLUMN_NAME));
  const newColumns = [
    ["subcategory_id", "CHAR(36) NULL"],
    ["category_name", "VARCHAR(120) NULL"],
    ["subcategory_name", "VARCHAR(120) NULL"],
    ["purchase_data", "JSON NULL"],
    ["purchase_history", "JSON NULL"],
    ["allocation_data", "JSON NULL"],
    ["allocation_history", "JSON NULL"],
    ["warranty_data", "JSON NULL"],
    ["warranty_history", "JSON NULL"],
    ["maintenance_data", "JSON NULL"],
    ["maintenance_history", "JSON NULL"],
    ["maintenance_schedule_history", "JSON NULL"],
    ["calibration_data", "JSON NULL"],
    ["calibration_history", "JSON NULL"],
    ["documents_json", "JSON NULL"],
    ["documents_history", "JSON NULL"],
    ["service_history", "JSON NULL"],
    ["audit_history", "JSON NULL"],
  ];
  for (const [name, definition] of newColumns) {
    if (!columns.has(name)) {
      await pool.query(`ALTER TABLE equipment ADD COLUMN \`${name}\` ${definition}`);
    }
  }
  const [categoryForeignKeys] = await pool.execute(
    `SELECT DISTINCT CONSTRAINT_NAME, REFERENCED_TABLE_NAME FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment'
       AND REFERENCED_TABLE_NAME IN ('equipment_categories', 'equipment_subcategories')`,
  );
  for (const row of categoryForeignKeys) {
    const keyName = String(row.CONSTRAINT_NAME).replace(/`/g, "``");
    await pool.query(`ALTER TABLE equipment DROP FOREIGN KEY \`${keyName}\``);
  }

  const existingLegacyTables = new Set();
  for (const tableName of EQUIPMENT_LEGACY_TABLES) {
    if (await equipmentTableExists(pool, tableName)) existingLegacyTables.add(tableName);
  }
  const [categoryRows] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment_categories'`,
  );
  const categoryColumns = new Set(categoryRows.map((row) => row.COLUMN_NAME));
  const [categoryIdTypeRows] = await pool.execute(
    `SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment_categories' AND COLUMN_NAME = 'id'`,
  );
  const categoryIdIsNumeric = ["tinyint", "smallint", "mediumint", "int", "bigint"]
    .includes(String(categoryIdTypeRows[0]?.DATA_TYPE || "").toLowerCase());
  let hasLegacyId = categoryColumns.has("legacy_id");
  if (categoryIdIsNumeric && columns.has("record_type") && !hasLegacyId) {
    await pool.query("ALTER TABLE equipment_categories ADD COLUMN legacy_id CHAR(36) NULL AFTER id");
    hasLegacyId = true;
  }
  const hasParentId = categoryColumns.has("parent_id");
  const hasScopeKey = categoryColumns.has("scope_key");
  if (!categoryColumns.has("subcategories")) {
    await pool.query("ALTER TABLE equipment_categories ADD COLUMN subcategories JSON NULL AFTER description");
  }
  await pool.query(
    "UPDATE equipment_categories SET subcategories = JSON_ARRAY() WHERE subcategories IS NULL",
  );
  const pendingSubcategories = new Map();
  const categoryKey = (hospitalId, categoryId) => `${hospitalId}:${categoryId}`;
  const queueSubcategory = (hospitalId, categoryId, subcategory) => {
    const id = String(subcategory.id || "");
    const name = String(subcategory.name || "").trim();
    if (!id || !name) throw new Error("Cannot migrate a subcategory without an ID and name.");
    const deleted = subcategory.isDeleted ?? subcategory.is_deleted;
    const record = {
      id,
      name,
      status: subcategory.status || "active",
      isDeleted: deleted === true || deleted === 1 || deleted === "1",
      createdBy: subcategory.createdBy || subcategory.created_by || "system",
      updatedBy: subcategory.updatedBy || subcategory.updated_by
        || subcategory.createdBy || subcategory.created_by || "system",
      createdAt: subcategory.createdAt || subcategory.created_at || null,
      updatedAt: subcategory.updatedAt || subcategory.updated_at || null,
    };
    const key = categoryKey(hospitalId, categoryId);
    if (!pendingSubcategories.has(key)) pendingSubcategories.set(key, []);
    pendingSubcategories.get(key).push(record);
  };

  if (columns.has("record_type")) {
    const [embeddedCategories] = await pool.query(
      `SELECT * FROM equipment
       WHERE record_type = 'category'`,
    );
    for (const category of embeddedCategories) {
      const desiredScope = `category:${String(category.name || "").toLowerCase()}`;
      const rootFilter = hasParentId ? " AND parent_id IS NULL" : "";
      const sourceIdColumn = categoryIdIsNumeric ? "legacy_id" : "id";
      const [existingCategory] = await pool.execute(
        `SELECT id FROM equipment_categories
         WHERE ${sourceIdColumn} = ? AND hospital_id = ?${rootFilter} LIMIT 1`,
        [category.id, category.hospital_id],
      );
      const [scopeConflict] = hasScopeKey
        ? await pool.execute(
          `SELECT id FROM equipment_categories
           WHERE hospital_id = ? AND scope_key = ? AND ${sourceIdColumn} <> ? LIMIT 1`,
          [category.hospital_id, desiredScope, category.id],
        )
        : [[]];
      const scopeKey = hasScopeKey && scopeConflict[0]
        ? `__legacy_duplicate__:${category.id}`
        : desiredScope;
      if (existingCategory[0]) {
        const scopeUpdate = hasScopeKey ? "scope_key = ?, " : "";
        const updateValues = [
          ...(hasScopeKey ? [scopeKey] : []),
          category.name, category.category_description, category.category_status || "active",
          category.updated_by || category.created_by || "system", Boolean(category.is_deleted),
          existingCategory[0].id, category.hospital_id,
        ];
        await pool.execute(
          `UPDATE equipment_categories
           SET ${scopeUpdate}name = ?, description = ?, status = ?, updated_by = ?, is_deleted = ?
           WHERE id = ? AND hospital_id = ?${rootFilter}`,
          updateValues,
        );
      } else {
        const insertColumns = [
          ...(!categoryIdIsNumeric ? ["id"] : []),
          "hospital_id",
          ...(hasParentId ? ["parent_id"] : []),
          ...(hasScopeKey ? ["scope_key"] : []),
          ...(hasLegacyId ? ["legacy_id"] : []),
          "name", "description", "subcategories", "status", "created_by", "updated_by", "is_deleted",
        ];
        const insertValues = [
          ...(!categoryIdIsNumeric ? [category.id] : []),
          category.hospital_id,
          ...(hasParentId ? [null] : []),
          ...(hasScopeKey ? [scopeKey] : []),
          ...(hasLegacyId ? [category.id] : []),
          category.name, category.category_description,
          category.category_status || "active", category.created_by || "system",
          category.updated_by || category.created_by || "system", Boolean(category.is_deleted),
        ];
        const placeholders = insertColumns.map((column) =>
          column === "subcategories" ? "JSON_ARRAY()" : "?");
        await pool.execute(
          `INSERT INTO equipment_categories (${insertColumns.join(", ")})
           VALUES (${placeholders.join(", ")})`,
          insertValues,
        );
      }
      const subcategories = equipmentJsonArray(category.subcategories_json);
      for (const subcategory of subcategories) {
        queueSubcategory(category.hospital_id, category.id, subcategory);
      }
    }
  }
  if (existingLegacyTables.has("equipment_subcategories")) {
    const [subcategories] = await pool.query("SELECT * FROM equipment_subcategories");
    for (const subcategory of subcategories) {
      queueSubcategory(subcategory.hospital_id, subcategory.category_id, subcategory);
    }
  }

  const [linkedSubcategories] = hasParentId
    ? await pool.query(
      `SELECT id, hospital_id, parent_id AS category_id, name, status, created_by, updated_by,
              is_deleted, created_at, updated_at
       FROM equipment_categories
       WHERE parent_id IS NOT NULL`,
    )
    : [[]];
  for (const subcategory of linkedSubcategories) {
    queueSubcategory(subcategory.hospital_id, subcategory.category_id, subcategory);
  }

  const [rootCategories] = await pool.query(
    `SELECT id, hospital_id, subcategories${hasLegacyId ? ", legacy_id" : ""} FROM equipment_categories
     ${hasParentId ? "WHERE parent_id IS NULL" : ""}`,
  );
  const rootByKey = new Map();
  for (const category of rootCategories) {
    const root = { ...category, subcategories: equipmentJsonArray(category.subcategories) };
    rootByKey.set(categoryKey(category.hospital_id, category.id), root);
    if (category.legacy_id) rootByKey.set(categoryKey(category.hospital_id, category.legacy_id), root);
  }
  for (const [key, incoming] of pendingSubcategories) {
    const category = rootByKey.get(key);
    if (!category) throw new Error(`Cannot find the parent category for subcategory group ${key}.`);
    const existingSubcategories = category.subcategories.map((item) => {
      if (!item || !item.id || !item.name) {
        throw new Error(`Category ${category.id} contains a malformed subcategory entry.`);
      }
      return item;
    });
    const merged = new Map(existingSubcategories.map((item) => [String(item.id), item]));
    for (const item of incoming) merged.set(item.id, { ...merged.get(item.id), ...item });
    category.subcategories = [...merged.values()];
    await pool.execute(
      `UPDATE equipment_categories SET subcategories = ? WHERE id = ? AND hospital_id = ?`,
      [JSON.stringify(category.subcategories), category.id, category.hospital_id],
    );
  }

  if (existingLegacyTables.has("equipment_subcategories")) {
    await pool.query("DELETE FROM equipment_subcategories");
  }

  if (hasParentId && linkedSubcategories.length) {
    await pool.query("DELETE FROM equipment_categories WHERE parent_id IS NOT NULL");
  }
  if (columns.has("record_type")) {
    await pool.query("DELETE FROM equipment WHERE record_type = 'category'");
  }

  const [categoryNames] = await pool.query(
    `SELECT id, hospital_id, name, subcategories
     FROM equipment_categories ${hasParentId ? "WHERE parent_id IS NULL" : ""}`,
  );
  const categoryNameById = new Map(categoryNames.map((category) => [
    categoryKey(category.hospital_id, category.id),
    {
      name: category.name,
      subcategories: equipmentJsonArray(category.subcategories),
    },
  ]));
  const [equipmentCategoryRefs] = await pool.query(
    `SELECT id, hospital_id, category_id, subcategory_id, category_name, subcategory_name
     FROM equipment ${columns.has("record_type") ? "WHERE record_type = 'equipment'" : ""}`,
  );
  for (const equipment of equipmentCategoryRefs) {
    const category = categoryNameById.get(categoryKey(equipment.hospital_id, equipment.category_id));
    if (!category) continue;
    const subcategory = category.subcategories.find((item) => String(item.id) === String(equipment.subcategory_id));
    await pool.execute(
      `UPDATE equipment SET category_name = ?, subcategory_name = ?
       WHERE id = ? AND hospital_id = ?`,
      [
        category.name || equipment.category_name,
        subcategory ? subcategory.name : equipment.subcategory_name,
        equipment.id,
        equipment.hospital_id,
      ],
    );
  }

  const [legacyCategoryForeignKeys] = await pool.execute(
    `SELECT DISTINCT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment_categories'
       AND COLUMN_NAME = 'parent_id' AND REFERENCED_TABLE_NAME IS NOT NULL`,
  );
  for (const row of legacyCategoryForeignKeys) {
    const keyName = String(row.CONSTRAINT_NAME).replace(/`/g, "``");
    await pool.query(`ALTER TABLE equipment_categories DROP FOREIGN KEY \`${keyName}\``);
  }
  const [legacyCategoryIndexes] = await pool.execute(
    `SELECT DISTINCT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment_categories'
       AND COLUMN_NAME IN ('parent_id', 'scope_key')
       AND INDEX_NAME <> 'PRIMARY'`,
  );
  for (const row of legacyCategoryIndexes) {
    const indexName = String(row.INDEX_NAME).replace(/`/g, "``");
    await pool.query(`ALTER TABLE equipment_categories DROP INDEX \`${indexName}\``);
  }
  const [legacyCategoryNameIndex] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment_categories'
       AND INDEX_NAME = 'equipment_category_hospital_name' LIMIT 1`,
  );
  if (legacyCategoryNameIndex[0]) {
    await pool.query("ALTER TABLE equipment_categories DROP INDEX equipment_category_hospital_name");
  }
  const [currentCategoryColumns] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment_categories'`,
  );
  for (const column of ["parent_id", "scope_key"]) {
    if (currentCategoryColumns.some((row) => row.COLUMN_NAME === column)) {
      await pool.query(`ALTER TABLE equipment_categories DROP COLUMN \`${column}\``);
    }
  }
  const [categoryNameIndexes] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment_categories'
       AND INDEX_NAME = 'equipment_category_name_idx' LIMIT 1`,
  );
  if (!categoryNameIndexes[0]) {
    await pool.query("ALTER TABLE equipment_categories ADD KEY equipment_category_name_idx (hospital_id, name)");
  }

  const [equipmentRows] = await pool.query(
    `SELECT id, hospital_id, category_id, subcategory_id, purchase_data, purchase_history,
            allocation_data, allocation_history, warranty_data, warranty_history,
            maintenance_data, maintenance_schedule_history, calibration_data, calibration_history,
            documents_json, documents_history, maintenance_history, service_history, audit_history
     FROM equipment ${columns.has("record_type") ? "WHERE record_type = 'equipment'" : ""}`,
  );
  for (const equipment of equipmentRows) {
    const rowsFor = async (tableName) => {
      if (!existingLegacyTables.has(tableName)) return [];
      const [rows] = await pool.execute(
        `SELECT * FROM \`${tableName}\` WHERE equipment_id = ? AND hospital_id = ? ORDER BY created_at`,
        [equipment.id, equipment.hospital_id],
      );
      return rows;
    };
    const [
      purchaseRows, allocationRows, warrantyRows, scheduleRows, calibrationRows,
      documentRows, maintenanceRows, serviceRows, auditRows,
    ] = await Promise.all([
      rowsFor("equipment_purchases"),
      rowsFor("equipment_allocations"),
      rowsFor("equipment_warranties"),
      rowsFor("equipment_maintenance_schedule"),
      rowsFor("equipment_calibrations"),
      rowsFor("equipment_documents"),
      rowsFor("equipment_maintenance"),
      rowsFor("equipment_service_history"),
      rowsFor("equipment_audit_logs"),
    ]);
    const previousJson = (value) => {
      if (Array.isArray(value)) return value;
      if (typeof value === "string") return JSON.parse(value || "[]");
      return [];
    };
    const purchases = existingLegacyTables.has("equipment_purchases")
      ? purchaseRows : previousJson(equipment.purchase_history);
    const allocations = existingLegacyTables.has("equipment_allocations")
      ? allocationRows : previousJson(equipment.allocation_history);
    const warranties = existingLegacyTables.has("equipment_warranties")
      ? warrantyRows : previousJson(equipment.warranty_history);
    const schedules = existingLegacyTables.has("equipment_maintenance_schedule")
      ? scheduleRows : previousJson(equipment.maintenance_schedule_history);
    const calibrations = existingLegacyTables.has("equipment_calibrations")
      ? calibrationRows : previousJson(equipment.calibration_history);
    const documents = existingLegacyTables.has("equipment_documents")
      ? documentRows : previousJson(equipment.documents_history);
    const maintenance = existingLegacyTables.has("equipment_maintenance")
      ? maintenanceRows : previousJson(equipment.maintenance_history);
    const services = existingLegacyTables.has("equipment_service_history")
      ? serviceRows : previousJson(equipment.service_history);
    const audits = existingLegacyTables.has("equipment_audit_logs")
      ? auditRows : previousJson(equipment.audit_history);
    const purchaseHistory = existingLegacyTables.has("equipment_purchases") ? purchases.map((row) => ({
      id: row.id,
      purchaseDate: equipmentDate(row.purchase_date),
      purchaseOrderNumber: row.purchase_order_number,
      supplierName: row.supplier_name,
      invoiceNumber: row.invoice_number,
      purchasePrice: Number(row.purchase_price || 0),
      gstPercentage: Number(row.gst_percentage || 0),
      gstAmount: Number(row.gst_amount || 0),
      totalAmount: Number(row.total_amount || 0),
      paymentStatus: row.payment_status,
      installationDate: equipmentDate(row.installation_date),
      isCurrent: Boolean(row.is_current),
      isDeleted: Boolean(row.is_deleted),
      createdBy: row.created_by,
      updatedBy: row.updated_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })) : previousJson(equipment.purchase_history);
    const allocationHistory = existingLegacyTables.has("equipment_allocations") ? allocations.map((row) => ({
      id: row.id,
      department: row.department,
      buildingBlock: row.building_block,
      floor: row.floor,
      roomNumber: row.room_number,
      employeeId: row.assigned_employee_id,
      allocationDate: equipmentDate(row.allocation_date),
      remarks: row.remarks,
      isCurrent: Boolean(row.is_current),
      isDeleted: Boolean(row.is_deleted),
      createdBy: row.created_by,
      updatedBy: row.updated_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })) : previousJson(equipment.allocation_history);
    const warrantyHistory = existingLegacyTables.has("equipment_warranties") ? warranties.map((row) => ({
      id: row.id,
      warrantyType: row.warranty_type,
      warrantyPeriodMonths: row.warranty_period_months,
      warrantyStartDate: equipmentDate(row.warranty_start_date),
      warrantyEndDate: equipmentDate(row.warranty_end_date),
      certificateUrl: row.certificate_url,
      isCurrent: Boolean(row.is_current),
      isDeleted: Boolean(row.is_deleted),
      createdBy: row.created_by,
      updatedBy: row.updated_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })) : previousJson(equipment.warranty_history);
    const scheduleHistory = existingLegacyTables.has("equipment_maintenance_schedule") ? schedules.map((row) => ({
      id: row.id,
      frequency: row.frequency,
      lastDate: equipmentDate(row.last_maintenance_date),
      nextDate: equipmentDate(row.next_maintenance_date),
      isCurrent: Boolean(row.is_current),
      isDeleted: Boolean(row.is_deleted),
      createdBy: row.created_by,
      updatedBy: row.updated_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })) : previousJson(equipment.maintenance_schedule_history);
    const calibrationHistory = existingLegacyTables.has("equipment_calibrations") ? calibrations.map((row) => ({
      id: row.id,
      frequency: row.frequency,
      lastDate: equipmentDate(row.last_calibration_date),
      nextDate: equipmentDate(row.next_calibration_date),
      isCurrent: Boolean(row.is_current),
      isDeleted: Boolean(row.is_deleted),
      createdBy: row.created_by,
      updatedBy: row.updated_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })) : previousJson(equipment.calibration_history);
    const documentHistory = existingLegacyTables.has("equipment_documents") ? documents.map((row) => ({
      id: row.id,
      type: row.document_type,
      name: row.file_name,
      url: row.file_url,
      mimeType: row.mime_type,
      isDeleted: Boolean(row.is_deleted),
      createdBy: row.created_by,
      updatedBy: row.updated_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })) : previousJson(equipment.documents_history);
    const maintenanceHistory = existingLegacyTables.has("equipment_maintenance") ? maintenance.map((row) => ({
      id: row.id,
      type: row.maintenance_type,
      serviceDate: equipmentDate(row.maintenance_date),
      description: row.description,
      serviceProvider: row.service_provider,
      cost: Number(row.cost || 0),
      createdBy: row.created_by,
      updatedBy: row.updated_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      isDeleted: Boolean(row.is_deleted),
    })) : previousJson(equipment.maintenance_history);
    const serviceHistory = existingLegacyTables.has("equipment_service_history") ? services.map((row) => ({
      id: row.id,
      type: row.service_type,
      serviceDate: equipmentDate(row.service_date),
      description: row.description,
      serviceProvider: row.service_provider,
      cost: Number(row.cost || 0),
      createdBy: row.created_by,
      updatedBy: row.updated_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      isDeleted: Boolean(row.is_deleted),
    })) : previousJson(equipment.service_history);
    const auditHistory = existingLegacyTables.has("equipment_audit_logs") ? audits.map((row) => ({
      id: row.id,
      action: row.action,
      changes: row.changes,
      updatedBy: row.updated_by || row.created_by,
      createdBy: row.created_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      isDeleted: Boolean(row.is_deleted),
    })) : previousJson(equipment.audit_history);
    const currentJson = (value) => {
      if (value && typeof value === "object" && !Array.isArray(value)) return value;
      if (typeof value === "string") return JSON.parse(value || "null");
      return null;
    };
    const currentPurchase = existingLegacyTables.has("equipment_purchases")
      ? purchaseHistory.find((row) => row.isCurrent && !row.isDeleted) || null
      : currentJson(equipment.purchase_data);
    const currentAllocation = existingLegacyTables.has("equipment_allocations")
      ? allocationHistory.find((row) => row.isCurrent && !row.isDeleted) || null
      : currentJson(equipment.allocation_data);
    const currentWarranty = existingLegacyTables.has("equipment_warranties")
      ? warrantyHistory.find((row) => row.isCurrent && !row.isDeleted) || null
      : currentJson(equipment.warranty_data);
    const currentSchedule = existingLegacyTables.has("equipment_maintenance_schedule")
      ? scheduleHistory.find((row) => row.isCurrent && !row.isDeleted) || null
      : currentJson(equipment.maintenance_data);
    const currentCalibration = existingLegacyTables.has("equipment_calibrations")
      ? calibrationHistory.find((row) => row.isCurrent && !row.isDeleted) || null
      : currentJson(equipment.calibration_data);
    const currentDocuments = existingLegacyTables.has("equipment_documents")
      ? documentHistory.filter((row) => !row.isDeleted)
      : previousJson(equipment.documents_json);
    await pool.execute(
      `UPDATE equipment SET purchase_data = ?, purchase_history = ?,
       allocation_data = ?, allocation_history = ?, warranty_data = ?, warranty_history = ?,
       maintenance_data = ?, maintenance_history = ?, maintenance_schedule_history = ?,
       calibration_data = ?, calibration_history = ?, documents_json = ?, documents_history = ?,
       service_history = ?, audit_history = ?
       WHERE id = ? AND hospital_id = ?`,
      [
        JSON.stringify(currentPurchase),
        JSON.stringify(purchaseHistory),
        JSON.stringify(currentAllocation),
        JSON.stringify(allocationHistory),
        JSON.stringify(currentWarranty),
        JSON.stringify(warrantyHistory),
        JSON.stringify(currentSchedule),
        JSON.stringify(maintenanceHistory),
        JSON.stringify(scheduleHistory),
        JSON.stringify(currentCalibration),
        JSON.stringify(calibrationHistory),
        JSON.stringify(currentDocuments),
        JSON.stringify(documentHistory),
        JSON.stringify(serviceHistory),
        JSON.stringify(auditHistory),
        equipment.id,
        equipment.hospital_id,
      ],
    );
  }

  for (const tableName of EQUIPMENT_LEGACY_TABLES) {
    if (existingLegacyTables.has(tableName)) {
      await pool.query(`DROP TABLE \`${tableName}\``);
    }
  }
  const [recordTypeIndexes] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment'
       AND INDEX_NAME = 'equipment_hospital_type' LIMIT 1`,
  );
  if (recordTypeIndexes[0]) {
    await pool.query("ALTER TABLE equipment DROP INDEX equipment_hospital_type");
  }
  const [categoryKeyIndexes] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment'
       AND INDEX_NAME = 'equipment_hospital_category_key' LIMIT 1`,
  );
  if (categoryKeyIndexes[0]) {
    await pool.query("ALTER TABLE equipment DROP INDEX equipment_hospital_category_key");
  }
  const [currentColumns] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment'`,
  );
  const removableColumns = ["record_type", "category_key", "category_description", "category_status", "subcategories_json"];
  for (const column of removableColumns) {
    if (currentColumns.some((row) => row.COLUMN_NAME === column)) {
      await pool.query(`ALTER TABLE equipment DROP COLUMN \`${column}\``);
    }
  }
  await pool.query("ALTER TABLE equipment MODIFY COLUMN equipment_code VARCHAR(24) NOT NULL");
  await convertEquipmentCategoryIds(pool);
  await deduplicateEquipmentCategories(pool);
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
    CREATE TABLE IF NOT EXISTS pharmacist_code_settings (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      setting_uuid CHAR(36) NOT NULL UNIQUE,
      hospital_uuid CHAR(36) NULL,
      hospital_name VARCHAR(191) NULL,
      admin_uuid CHAR(36) NULL,
      admin_name VARCHAR(191) NULL,
      pharmacist_id VARCHAR(255) NOT NULL UNIQUE,
      pharmacist_user_id BIGINT UNSIGNED NULL,
      pharmacist_name VARCHAR(191) NULL,
      shop_prefix VARCHAR(10) NOT NULL DEFAULT 'PH',
      separator_value VARCHAR(2) NOT NULL DEFAULT '-',
      codes JSON NOT NULL,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY pharmacist_code_settings_hospital_idx (hospital_uuid),
      KEY pharmacist_code_settings_admin_idx (admin_uuid),
      KEY pharmacist_code_settings_user_idx (pharmacist_user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pharmacist_receipt_settings (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      setting_uuid CHAR(36) NOT NULL UNIQUE,
      hospital_uuid CHAR(36) NULL,
      hospital_name VARCHAR(191) NULL,
      admin_uuid CHAR(36) NULL,
      admin_name VARCHAR(191) NULL,
      pharmacist_id VARCHAR(255) NOT NULL UNIQUE,
      pharmacist_user_id BIGINT UNSIGNED NULL,
      pharmacist_name VARCHAR(191) NULL,
      settings JSON NOT NULL,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY pharmacist_receipt_settings_hospital_idx (hospital_uuid),
      KEY pharmacist_receipt_settings_admin_idx (admin_uuid),
      KEY pharmacist_receipt_settings_user_idx (pharmacist_user_id)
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
      unit_label VARCHAR(40) NOT NULL DEFAULT 'unit',
      unit_measure VARCHAR(64) NULL,
      unit_price DECIMAL(12,2) NULL,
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

  const [medicineColumns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'medicines'`,
  );
  const existingMedicineColumns = new Set(medicineColumns.map((column) => column.COLUMN_NAME));
  const medicineUnitColumnMigrations = [
    ["unit_label", "VARCHAR(40) NOT NULL DEFAULT 'unit' AFTER medicine_type"],
    ["unit_measure", "VARCHAR(64) NULL AFTER unit_label"],
    ["unit_price", "DECIMAL(12,2) NULL AFTER unit_measure"],
  ];
  for (const [column, definition] of medicineUnitColumnMigrations) {
    if (!existingMedicineColumns.has(column)) {
      await pool.query(`ALTER TABLE medicines ADD COLUMN ${column} ${definition}`);
    }
  }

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
    ["doctor_prescription_id", "CHAR(36) NULL UNIQUE"],
    ["doctor_name", "VARCHAR(191) NULL"],
    ["source", "VARCHAR(24) NOT NULL DEFAULT 'pharmacist'"],
  ];
  for (const [column, definition] of patientColumnMigrations) {
    if (!existingPrescriptionColumns.has(column)) {
      await pool.query(`ALTER TABLE prescriptions ADD COLUMN ${column} ${definition}`);
    }
  }
  if (existingPrescriptionColumns.has("payment_status")) {
    await pool.query("ALTER TABLE prescriptions DROP COLUMN payment_status");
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
      hospital_uuid CHAR(36) NULL UNIQUE,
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
  const [hospitalUuidColumns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hospital_branches' AND COLUMN_NAME = 'hospital_uuid'`,
  );
  if (!hospitalUuidColumns.length) {
    await pool.query("ALTER TABLE hospital_branches ADD COLUMN hospital_uuid CHAR(36) NULL AFTER id");
  }
  await pool.query(
    "UPDATE hospital_branches SET hospital_uuid = UUID() WHERE hospital_uuid IS NULL OR hospital_uuid = ''",
  );
  await pool.query("ALTER TABLE hospital_branches MODIFY COLUMN hospital_uuid CHAR(36) NOT NULL");
  const [hospitalUuidIndexes] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hospital_branches'
       AND COLUMN_NAME = 'hospital_uuid' AND NON_UNIQUE = 0`,
  );
  if (!hospitalUuidIndexes.length) {
    await pool.query("ALTER TABLE hospital_branches ADD UNIQUE KEY hospital_branch_uuid_unique (hospital_uuid)");
  }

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
      razorpay_order_id VARCHAR(191) NULL UNIQUE,
      verification_remarks TEXT NULL,
      verified_at TIMESTAMP NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT hospital_payment_branch_fk FOREIGN KEY (branch_id) REFERENCES hospital_branches(id) ON DELETE CASCADE,
      CONSTRAINT hospital_payment_plan_fk FOREIGN KEY (plan_id) REFERENCES subscription_plans(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await ensureEquipmentCategoriesTable(pool);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS equipment (
      id CHAR(36) NOT NULL PRIMARY KEY,
      hospital_id CHAR(36) NOT NULL,
      equipment_code VARCHAR(24) NOT NULL,
      name VARCHAR(191) NOT NULL,
      equipment_type VARCHAR(120) NULL,
      category_id INT UNSIGNED NOT NULL,
      subcategory_id INT UNSIGNED NULL,
      category_name VARCHAR(120) NULL,
      subcategory_name VARCHAR(120) NULL,
      manufacturer VARCHAR(191) NULL,
      model_number VARCHAR(120) NULL,
      serial_number VARCHAR(120) NULL,
      quantity INT UNSIGNED NOT NULL DEFAULT 1,
      description TEXT NULL,
      image_url VARCHAR(512) NULL,
      power_supply VARCHAR(120) NULL,
      power_consumption VARCHAR(120) NULL,
      equipment_capacity VARCHAR(191) NULL,
      operating_system VARCHAR(120) NULL,
      manufacturer_contact VARCHAR(191) NULL,
      service_provider VARCHAR(191) NULL,
      technical_specifications TEXT NULL,
      equipment_condition ENUM('New','Good','Used','Damaged') NOT NULL DEFAULT 'New',
      equipment_status ENUM('Available','Assigned','In Use','Under Maintenance','Under Repair','Out of Service') NOT NULL DEFAULT 'Available',
      is_critical BOOLEAN NOT NULL DEFAULT FALSE,
      remarks TEXT NULL,
      purchase_data JSON NULL,
      purchase_history JSON NULL,
      allocation_data JSON NULL,
      allocation_history JSON NULL,
      warranty_data JSON NULL,
      warranty_history JSON NULL,
      maintenance_data JSON NULL,
      maintenance_history JSON NULL,
      maintenance_schedule_history JSON NULL,
      calibration_data JSON NULL,
      calibration_history JSON NULL,
      documents_json JSON NULL,
      documents_history JSON NULL,
      service_history JSON NULL,
      audit_history JSON NULL,
      created_by VARCHAR(255) NOT NULL,
      updated_by VARCHAR(255) NOT NULL,
      is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY equipment_hospital_code (hospital_id, equipment_code),
      UNIQUE KEY equipment_hospital_serial (hospital_id, serial_number),
      KEY equipment_hospital_status (hospital_id, equipment_status, is_deleted),
      KEY equipment_hospital_category (hospital_id, category_id, is_deleted),
      CONSTRAINT equipment_hospital_fk FOREIGN KEY (hospital_id) REFERENCES hospital_branches(hospital_uuid) ON DELETE CASCADE,
      CONSTRAINT equipment_category_fk FOREIGN KEY (category_id, hospital_id) REFERENCES equipment_categories(id, hospital_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await migrateEquipmentIntoSingleTable(pool);

  const [subscriptionPaymentColumns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hospital_subscription_payments'`,
  );
  if (!subscriptionPaymentColumns.some((column) => column.COLUMN_NAME === "razorpay_order_id")) {
    await pool.query(
      "ALTER TABLE hospital_subscription_payments ADD COLUMN razorpay_order_id VARCHAR(191) NULL UNIQUE AFTER transaction_id",
    );
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hospital_employees (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id BIGINT UNSIGNED NULL,
      employee_uuid CHAR(36) NULL UNIQUE,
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
      deleted_at TIMESTAMP NULL DEFAULT NULL,
      CONSTRAINT hospital_employee_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [leaveEmployeeColumns] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hospital_employees'`,
  );
  const employeeColumnNames = new Set(leaveEmployeeColumns.map((column) => column.COLUMN_NAME));
  if (!employeeColumnNames.has("employee_uuid")) {
    await pool.query(
      "ALTER TABLE hospital_employees ADD COLUMN employee_uuid CHAR(36) NULL UNIQUE AFTER user_id",
    );
  }
  await pool.query(
    "UPDATE hospital_employees SET employee_uuid = UUID() WHERE employee_uuid IS NULL OR employee_uuid = ''",
  );
  await pool.query(
    "ALTER TABLE hospital_employees MODIFY employee_uuid CHAR(36) NOT NULL",
  );

  await pool.query(`
    CREATE TABLE IF NOT EXISTS employee_leave_settings (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      hospital_id BIGINT UNSIGNED NOT NULL,
      hospital_uuid CHAR(36) NULL,
      hospital_name VARCHAR(191) NULL,
      admin_uuid VARCHAR(255) NULL,
      admin_name VARCHAR(191) NULL,
      employee_id BIGINT UNSIGNED NOT NULL,
      employee_uuid CHAR(36) NULL,
      employee_name VARCHAR(241) NULL,
      leave_type VARCHAR(100) NOT NULL,
      max_days DECIMAL(6,2) NOT NULL DEFAULT 0,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY employee_leave_setting_unique (hospital_id, employee_id, leave_type),
      KEY employee_leave_setting_employee (employee_id, is_active),
      KEY employee_leave_setting_hospital (hospital_id, employee_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS employee_leaves (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      hospital_id BIGINT UNSIGNED NOT NULL,
      hospital_uuid CHAR(36) NULL,
      hospital_name VARCHAR(191) NULL,
      admin_uuid VARCHAR(255) NULL,
      admin_name VARCHAR(191) NULL,
      employee_id BIGINT UNSIGNED NOT NULL,
      employee_uuid CHAR(36) NULL,
      employee_name VARCHAR(241) NULL,
      leave_type VARCHAR(100) NOT NULL,
      from_date DATE NOT NULL,
      to_date DATE NOT NULL,
      no_of_days DECIMAL(6,2) NOT NULL,
      day_type ENUM('Full Day','Half Day') NOT NULL DEFAULT 'Full Day',
      half_day_type ENUM('Morning','Afternoon') NULL,
      reason TEXT NOT NULL,
      status ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
      admin_reason TEXT NULL,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY employee_leave_hospital_status (hospital_id, status, created_at),
      KEY employee_leave_employee_status (employee_id, status, created_at),
      KEY employee_leave_date_range (hospital_id, from_date, to_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  for (const tableName of ["employee_leave_settings", "employee_leaves"]) {
    const [leaveColumns] = await pool.execute(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
      [tableName],
    );
    const leaveColumnNames = new Set(leaveColumns.map((column) => column.COLUMN_NAME));
    const columnsToAdd = [
      ["hospital_uuid", "CHAR(36) NULL"],
      ["hospital_name", "VARCHAR(191) NULL"],
      ["admin_uuid", "VARCHAR(255) NULL"],
      ["admin_name", "VARCHAR(191) NULL"],
      ["employee_uuid", "CHAR(36) NULL"],
      ["employee_name", "VARCHAR(241) NULL"],
    ];
    for (const [name, definition] of columnsToAdd) {
      if (!leaveColumnNames.has(name)) {
        await pool.query(`ALTER TABLE ${tableName} ADD COLUMN ${name} ${definition}`);
      }
    }
  }

  await pool.query(`
    UPDATE employee_leave_settings s
    INNER JOIN hospital_employees e ON e.id = s.employee_id
    INNER JOIN users u ON u.id = e.user_id
    INNER JOIN hospital_branches h ON h.id = u.hospital_id
    SET s.hospital_uuid = COALESCE(s.hospital_uuid, h.hospital_uuid),
        s.hospital_name = COALESCE(s.hospital_name, h.shop_name),
        s.employee_uuid = COALESCE(s.employee_uuid, e.employee_uuid),
        s.employee_name = COALESCE(s.employee_name, TRIM(CONCAT_WS(' ', e.first_name, e.last_name)))
  `);
  await pool.query(`
    UPDATE employee_leave_settings s
    INNER JOIN users u ON u.user_id = s.created_by
    SET s.admin_uuid = COALESCE(s.admin_uuid, u.user_id),
        s.admin_name = COALESCE(s.admin_name, u.username)
  `);
  await pool.query(`
    UPDATE employee_leaves l
    INNER JOIN hospital_employees e ON e.id = l.employee_id
    INNER JOIN users u ON u.id = e.user_id
    INNER JOIN hospital_branches h ON h.id = u.hospital_id
    SET l.hospital_uuid = COALESCE(l.hospital_uuid, h.hospital_uuid),
        l.hospital_name = COALESCE(l.hospital_name, h.shop_name),
        l.employee_uuid = COALESCE(l.employee_uuid, e.employee_uuid),
        l.employee_name = COALESCE(l.employee_name, TRIM(CONCAT_WS(' ', e.first_name, e.last_name)))
  `);
  await pool.query(`
    UPDATE employee_leaves l
    INNER JOIN users u ON u.user_id = l.updated_by
    SET l.admin_uuid = COALESCE(l.admin_uuid, u.user_id),
        l.admin_name = COALESCE(l.admin_name, u.username)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS equipment_requests (
      id CHAR(36) NOT NULL PRIMARY KEY,
      hospital_id CHAR(36) NOT NULL,
      employee_id BIGINT UNSIGNED NOT NULL,
      requested_by_user_id BIGINT UNSIGNED NOT NULL,
      department VARCHAR(120) NOT NULL,
      priority ENUM('low','normal','high','urgent') NOT NULL DEFAULT 'normal',
      reason VARCHAR(120) NOT NULL,
      description TEXT NOT NULL,
      required_date DATE NOT NULL,
      status ENUM('pending','info_requested','approved','partially_approved','ready_to_issue','partially_issued','issued','confirmed','rejected','cancelled') NOT NULL DEFAULT 'pending',
      admin_remarks TEXT NULL,
      supporting_documents JSON NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY equipment_request_hospital_status (hospital_id, status, created_at),
      KEY equipment_request_employee_status (employee_id, status, created_at),
      KEY equipment_request_date (hospital_id, required_date),
      CONSTRAINT equipment_request_hospital_fk FOREIGN KEY (hospital_id) REFERENCES hospital_branches(hospital_uuid) ON DELETE CASCADE,
      CONSTRAINT equipment_request_employee_fk FOREIGN KEY (employee_id) REFERENCES hospital_employees(id) ON DELETE RESTRICT,
      CONSTRAINT equipment_request_user_fk FOREIGN KEY (requested_by_user_id) REFERENCES users(id) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS equipment_request_items (
      id CHAR(36) NOT NULL PRIMARY KEY,
      request_id CHAR(36) NOT NULL,
      equipment_id CHAR(36) NULL,
      equipment_name VARCHAR(255) NOT NULL,
      equipment_category VARCHAR(255) NULL,
      requested_quantity INT UNSIGNED NOT NULL,
      approved_quantity INT UNSIGNED NOT NULL DEFAULT 0,
      issued_quantity INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY equipment_request_item_equipment (request_id, equipment_id),
      KEY equipment_request_item_equipment_idx (equipment_id),
      CONSTRAINT equipment_request_item_request_fk FOREIGN KEY (request_id) REFERENCES equipment_requests(id) ON DELETE CASCADE,
      CONSTRAINT equipment_request_item_equipment_fk FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [equipmentRequestItemColumns] = await pool.execute(
    `SELECT COLUMN_NAME, IS_NULLABLE
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment_request_items'`,
  );
  const equipmentRequestItemColumnNames = new Set(
    equipmentRequestItemColumns.map((column) => column.COLUMN_NAME),
  );
  if (!equipmentRequestItemColumnNames.has("equipment_name")) {
    await pool.query("ALTER TABLE equipment_request_items ADD COLUMN equipment_name VARCHAR(255) NULL AFTER equipment_id");
  }
  if (!equipmentRequestItemColumnNames.has("equipment_category")) {
    await pool.query("ALTER TABLE equipment_request_items ADD COLUMN equipment_category VARCHAR(255) NULL AFTER equipment_name");
  }
  await pool.query(
    `UPDATE equipment_request_items i
     INNER JOIN equipment e ON e.id = i.equipment_id
     LEFT JOIN equipment_categories c ON c.id = e.category_id AND c.hospital_id = e.hospital_id
     SET i.equipment_name = COALESCE(i.equipment_name, e.name),
         i.equipment_category = COALESCE(i.equipment_category, c.name, e.category_name)
     WHERE i.equipment_name IS NULL OR i.equipment_category IS NULL`,
  );
  const equipmentIdColumn = equipmentRequestItemColumns.find((column) => column.COLUMN_NAME === "equipment_id");
  if (equipmentIdColumn?.IS_NULLABLE === "NO") {
    await pool.query("ALTER TABLE equipment_request_items MODIFY equipment_id CHAR(36) NULL");
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS equipment_request_history (
      id CHAR(36) NOT NULL PRIMARY KEY,
      request_id CHAR(36) NOT NULL,
      hospital_id CHAR(36) NOT NULL,
      actor_user_id BIGINT UNSIGNED NULL,
      actor_role VARCHAR(32) NOT NULL,
      action VARCHAR(40) NOT NULL,
      old_status VARCHAR(32) NULL,
      new_status VARCHAR(32) NULL,
      remarks TEXT NULL,
      details JSON NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY equipment_request_history_request (request_id, created_at),
      CONSTRAINT equipment_request_history_request_fk FOREIGN KEY (request_id) REFERENCES equipment_requests(id) ON DELETE CASCADE,
      CONSTRAINT equipment_request_history_hospital_fk FOREIGN KEY (hospital_id) REFERENCES hospital_branches(hospital_uuid) ON DELETE CASCADE,
      CONSTRAINT equipment_request_history_user_fk FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS equipment_issues (
      id CHAR(36) NOT NULL PRIMARY KEY,
      request_id CHAR(36) NOT NULL,
      request_item_id CHAR(36) NOT NULL,
      equipment_id CHAR(36) NOT NULL,
      hospital_id CHAR(36) NOT NULL,
      quantity INT UNSIGNED NOT NULL,
      issued_by_user_id BIGINT UNSIGNED NOT NULL,
      confirmed_by_user_id BIGINT UNSIGNED NULL,
      issued_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      confirmed_at TIMESTAMP NULL,
      KEY equipment_issue_request (request_id, issued_at),
      KEY equipment_issue_equipment (equipment_id, issued_at),
      CONSTRAINT equipment_issue_request_fk FOREIGN KEY (request_id) REFERENCES equipment_requests(id) ON DELETE CASCADE,
      CONSTRAINT equipment_issue_item_fk FOREIGN KEY (request_item_id) REFERENCES equipment_request_items(id) ON DELETE RESTRICT,
      CONSTRAINT equipment_issue_equipment_fk FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE RESTRICT,
      CONSTRAINT equipment_issue_hospital_fk FOREIGN KEY (hospital_id) REFERENCES hospital_branches(hospital_uuid) ON DELETE CASCADE,
      CONSTRAINT equipment_issue_issuer_fk FOREIGN KEY (issued_by_user_id) REFERENCES users(id) ON DELETE RESTRICT,
      CONSTRAINT equipment_issue_confirmer_fk FOREIGN KEY (confirmed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS equipment_request_notifications (
      id CHAR(36) NOT NULL PRIMARY KEY,
      request_id CHAR(36) NOT NULL,
      hospital_id CHAR(36) NOT NULL,
      recipient_user_id BIGINT UNSIGNED NOT NULL,
      notification_type VARCHAR(32) NOT NULL,
      message VARCHAR(500) NOT NULL,
      read_at TIMESTAMP NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY equipment_request_notification_recipient (recipient_user_id, read_at, created_at),
      KEY equipment_request_notification_request (request_id, created_at),
      CONSTRAINT equipment_request_notification_request_fk FOREIGN KEY (request_id) REFERENCES equipment_requests(id) ON DELETE CASCADE,
      CONSTRAINT equipment_request_notification_hospital_fk FOREIGN KEY (hospital_id) REFERENCES hospital_branches(hospital_uuid) ON DELETE CASCADE,
      CONSTRAINT equipment_request_notification_user_fk FOREIGN KEY (recipient_user_id) REFERENCES users(id) ON DELETE CASCADE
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
      clinical_status VARCHAR(64) NOT NULL DEFAULT 'Registered',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY patients_hospital_created (hospital_id, created_at),
      KEY patients_hospital_mobile (hospital_id, mobile_number),
      KEY patients_hospital_clinical_status (hospital_id, clinical_status)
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
  const [patientClinicalStatusColumns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patients' AND COLUMN_NAME = 'clinical_status'`,
  );
  if (!patientClinicalStatusColumns.length) {
    await pool.query(
      "ALTER TABLE patients ADD COLUMN clinical_status VARCHAR(64) NOT NULL DEFAULT 'Registered' AFTER patient_data",
    );
  }
  const [patientClinicalStatusIndexes] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patients'
       AND INDEX_NAME = 'patients_hospital_clinical_status'`,
  );
  if (!patientClinicalStatusIndexes.length) {
    await pool.query("ALTER TABLE patients ADD KEY patients_hospital_clinical_status (hospital_id, clinical_status)");
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS doctor_prescriptions (
      id CHAR(36) NOT NULL PRIMARY KEY,
      prescription_code VARCHAR(64) NOT NULL UNIQUE,
      hospital_id BIGINT UNSIGNED NOT NULL,
      patient_id CHAR(36) NOT NULL,
      doctor_id VARCHAR(255) NOT NULL,
      prescription_date DATE NOT NULL,
      notes TEXT NULL,
      medicine_items JSON NOT NULL,
      created_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY doctor_prescription_scope (hospital_id, patient_id, prescription_date),
      KEY doctor_prescription_doctor (hospital_id, doctor_id, prescription_date),
      CONSTRAINT doctor_prescription_hospital_fk
        FOREIGN KEY (hospital_id) REFERENCES hospital_branches(id) ON DELETE CASCADE,
      CONSTRAINT doctor_prescription_patient_fk
        FOREIGN KEY (patient_id) REFERENCES patients(patient_uuid) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS patient_status_history (
      id CHAR(36) NOT NULL PRIMARY KEY,
      patient_id CHAR(36) NOT NULL,
      hospital_id BIGINT UNSIGNED NOT NULL,
      old_status VARCHAR(64) NULL,
      new_status VARCHAR(64) NOT NULL,
      doctor_notes TEXT NULL,
      follow_up_date DATE NULL,
      updated_by VARCHAR(255) NOT NULL,
      updated_by_role VARCHAR(32) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY patient_status_history_scope (hospital_id, patient_id, created_at),
      CONSTRAINT patient_status_history_patient_fk
        FOREIGN KEY (patient_id) REFERENCES patients(patient_uuid) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS lab_tests (
      id CHAR(36) NOT NULL PRIMARY KEY,
      test_type ENUM('Blood','Urine','Scan','X-Ray','ECG') NOT NULL,
      test_name VARCHAR(191) NOT NULL,
      test_code VARCHAR(64) NOT NULL,
      short_form VARCHAR(80) NOT NULL,
      serial_number VARCHAR(64) NOT NULL,
      price DECIMAL(12,2) NOT NULL,
      offer_price DECIMAL(12,2) NULL,
      lab_technician_id CHAR(36) NOT NULL,
      lab_technician_name VARCHAR(191) NOT NULL,
      hospital_id CHAR(36) NOT NULL,
      hospital_name VARCHAR(191) NOT NULL,
      admin_uuid CHAR(36) NULL,
      admin_name VARCHAR(191) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY lab_tests_hospital_name (hospital_id, test_name),
      UNIQUE KEY lab_tests_hospital_test_code (hospital_id, test_code),
      UNIQUE KEY lab_tests_hospital_serial (hospital_id, serial_number),
      KEY lab_tests_hospital_created (hospital_id, created_at),
      KEY lab_tests_technician (lab_technician_id),
      CONSTRAINT lab_tests_hospital_fk
        FOREIGN KEY (hospital_id) REFERENCES hospital_branches(hospital_uuid) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [labTestColumns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lab_tests'`,
  );
  const labTestColumnNames = new Set(labTestColumns.map((column) => column.COLUMN_NAME));
  let labTestSchemaUpdated = false;
  if (!labTestColumnNames.has("test_code")) {
    await pool.query("ALTER TABLE lab_tests ADD COLUMN test_code VARCHAR(64) NULL AFTER test_name");
    labTestSchemaUpdated = true;
  }
  if (!labTestColumnNames.has("short_form")) {
    await pool.query("ALTER TABLE lab_tests ADD COLUMN short_form VARCHAR(80) NULL AFTER test_code");
    labTestSchemaUpdated = true;
  }
  if (!labTestColumnNames.has("serial_number")) {
    await pool.query("ALTER TABLE lab_tests ADD COLUMN serial_number VARCHAR(64) NULL AFTER short_form");
    labTestSchemaUpdated = true;
  }
  if (labTestSchemaUpdated) {
    await pool.query(
      `UPDATE lab_tests
       SET test_code = COALESCE(NULLIF(TRIM(test_code), ''), CONCAT('LEGACY-', REPLACE(UPPER(id), '-', ''))),
           short_form = COALESCE(NULLIF(TRIM(short_form), ''), LEFT(test_name, 80)),
           serial_number = COALESCE(NULLIF(TRIM(serial_number), ''), CONCAT('LEGACY-', REPLACE(UPPER(id), '-', '')))`,
    );
    await pool.query("ALTER TABLE lab_tests MODIFY COLUMN test_code VARCHAR(64) NOT NULL");
    await pool.query("ALTER TABLE lab_tests MODIFY COLUMN short_form VARCHAR(80) NOT NULL");
    await pool.query("ALTER TABLE lab_tests MODIFY COLUMN serial_number VARCHAR(64) NOT NULL");
  }
  const [labTestIndexes] = await pool.execute(
    `SELECT INDEX_NAME
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lab_tests'
       AND INDEX_NAME IN ('lab_tests_hospital_test_code', 'lab_tests_hospital_serial')`,
  );
  const labTestIndexNames = new Set(labTestIndexes.map((index) => index.INDEX_NAME));
  if (!labTestIndexNames.has("lab_tests_hospital_test_code")) {
    await pool.query(
      "ALTER TABLE lab_tests ADD UNIQUE KEY lab_tests_hospital_test_code (hospital_id, test_code)",
    );
  }
  if (!labTestIndexNames.has("lab_tests_hospital_serial")) {
    await pool.query(
      "ALTER TABLE lab_tests ADD UNIQUE KEY lab_tests_hospital_serial (hospital_id, serial_number)",
    );
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS lab_sample_records (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      sample_uuid CHAR(36) NOT NULL UNIQUE,
      assignment_group_uuid CHAR(36) NULL,
      hospital_id BIGINT UNSIGNED NOT NULL,
      hospital_uuid CHAR(36) NULL,
      hospital_name VARCHAR(191) NULL,
      admin_uuid CHAR(36) NULL,
      admin_name VARCHAR(191) NULL,
      lab_technician_uuid CHAR(36) NOT NULL,
      lab_technician_name VARCHAR(191) NOT NULL,
      lab_employee_id BIGINT UNSIGNED NULL,
      patient_uuid CHAR(36) NOT NULL,
      patient_code VARCHAR(64) NULL,
      patient_name VARCHAR(191) NULL,
      doctor_uuid CHAR(36) NULL,
      doctor_code VARCHAR(64) NULL,
      doctor_name VARCHAR(191) NULL,
      test_category VARCHAR(120) NOT NULL,
      test_name VARCHAR(191) NOT NULL,
      lab_test_uuid CHAR(36) NULL,
      department_name VARCHAR(120) NULL,
      required_date DATE NULL,
      additional_notes TEXT NULL,
      assigned_by VARCHAR(255) NULL,
      assigned_at DATETIME NULL,
      assignment_item_created_at DATETIME NULL,
      assignment_item_updated_at DATETIME NULL,
      assignment_priority ENUM('Normal','Urgent','Emergency') NOT NULL DEFAULT 'Normal',
      assignment_instructions TEXT NULL,
      assignment_status VARCHAR(32) NOT NULL DEFAULT 'Assigned',
      status VARCHAR(32) NOT NULL DEFAULT 'Assigned',
      status_updated_by VARCHAR(255) NULL,
      status_updated_by_role VARCHAR(32) NULL,
      status_updated_by_employee_id BIGINT UNSIGNED NULL,
      status_remarks TEXT NULL,
      status_updated_at DATETIME NULL,
      container_id VARCHAR(64) NULL,
      container_type VARCHAR(64) NULL,
      sample_volume_ml DECIMAL(8,2) NOT NULL DEFAULT 0,
      fasting_status VARCHAR(32) NULL,
      storage_location VARCHAR(120) NULL,
      collection_site VARCHAR(120) NULL,
      collected_at DATETIME NULL,
      processing_started_at DATETIME NULL,
      result_date DATETIME NULL,
      result_values JSON NULL,
      result_summary TEXT NULL,
      is_critical_value BOOLEAN NOT NULL DEFAULT FALSE,
      report_id BIGINT UNSIGNED NULL,
      report_file VARCHAR(512) NULL,
      report_result_summary TEXT NULL,
      report_uploaded_by VARCHAR(255) NULL,
      report_uploaded_by_employee_id BIGINT UNSIGNED NULL,
      report_uploaded_at DATETIME NULL,
      doctor_review_status ENUM('Pending','Reviewed') NOT NULL DEFAULT 'Pending',
      doctor_comments TEXT NULL,
      reviewed_by VARCHAR(255) NULL,
      reviewed_at DATETIME NULL,
      report_amount DECIMAL(12,2) NULL,
      payment_status ENUM('Unpaid','Partial','Paid') NOT NULL DEFAULT 'Unpaid',
      amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0,
      payment_method VARCHAR(32) NULL,
      payment_reference VARCHAR(191) NULL,
      payment_date DATETIME NULL,
      finance_posted BOOLEAN NOT NULL DEFAULT FALSE,
      handover_status ENUM('Pending','Ready','Handed Over') NOT NULL DEFAULT 'Pending',
      handed_over_at DATETIME NULL,
      handover_mode VARCHAR(32) NULL,
      received_by_name VARCHAR(191) NULL,
      received_by_relation VARCHAR(64) NULL,
      received_by_mobile VARCHAR(32) NULL,
      handed_over_by_uuid CHAR(36) NULL,
      handed_over_by_name VARCHAR(191) NULL,
      created_by VARCHAR(255) NOT NULL,
      updated_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY lab_sample_container_hospital (hospital_id, container_id),
      KEY lab_sample_assignment_group_idx (hospital_id, assignment_group_uuid),
      KEY lab_sample_employee_status_idx (hospital_id, lab_employee_id, status, created_at),
      KEY lab_sample_hospital_uuid_idx (hospital_uuid),
      KEY lab_sample_admin_uuid_idx (admin_uuid),
      KEY lab_sample_tech_uuid_idx (lab_technician_uuid),
      KEY lab_sample_patient_idx (patient_uuid),
      KEY lab_sample_report_idx (hospital_id, patient_uuid, report_uploaded_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [sampleCols] = await pool.execute(
    `SELECT COLUMN_NAME, IS_NULLABLE, COLUMN_TYPE
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lab_sample_records'`,
  );
  const existingSampleCols = new Set(sampleCols.map((c) => c.COLUMN_NAME));
  const sampleColumnInfo = new Map(sampleCols.map((column) => [column.COLUMN_NAME, column]));
  const consolidatedSampleColumns = [
    ["payment_status", "ENUM('Unpaid','Partial','Paid') NOT NULL DEFAULT 'Unpaid'"],
    ["amount_paid", "DECIMAL(12,2) NOT NULL DEFAULT 0"],
    ["payment_method", "VARCHAR(32) NULL"],
    ["payment_reference", "VARCHAR(191) NULL"],
    ["payment_date", "DATETIME NULL"],
    ["assignment_group_uuid", "CHAR(36) NULL"],
    ["lab_employee_id", "BIGINT UNSIGNED NULL"],
    ["lab_test_uuid", "CHAR(36) NULL"],
    ["department_name", "VARCHAR(120) NULL"],
    ["required_date", "DATE NULL"],
    ["additional_notes", "TEXT NULL"],
    ["assigned_by", "VARCHAR(255) NULL"],
    ["assigned_at", "DATETIME NULL"],
    ["assignment_item_created_at", "DATETIME NULL"],
    ["assignment_item_updated_at", "DATETIME NULL"],
    ["assignment_priority", "ENUM('Normal','Urgent','Emergency') NOT NULL DEFAULT 'Normal'"],
    ["assignment_instructions", "TEXT NULL"],
    ["assignment_status", "VARCHAR(32) NOT NULL DEFAULT 'Assigned'"],
    ["status", "VARCHAR(32) NOT NULL DEFAULT 'Assigned'"],
    ["status_updated_by", "VARCHAR(255) NULL"],
    ["status_updated_by_role", "VARCHAR(32) NULL"],
    ["status_updated_by_employee_id", "BIGINT UNSIGNED NULL"],
    ["status_remarks", "TEXT NULL"],
    ["status_updated_at", "DATETIME NULL"],
    ["report_id", "BIGINT UNSIGNED NULL"],
    ["report_file", "VARCHAR(512) NULL"],
    ["report_result_summary", "TEXT NULL"],
    ["report_uploaded_by", "VARCHAR(255) NULL"],
    ["report_uploaded_by_employee_id", "BIGINT UNSIGNED NULL"],
    ["report_uploaded_at", "DATETIME NULL"],
    ["doctor_review_status", "ENUM('Pending','Reviewed') NOT NULL DEFAULT 'Pending'"],
    ["doctor_comments", "TEXT NULL"],
    ["reviewed_by", "VARCHAR(255) NULL"],
    ["reviewed_at", "DATETIME NULL"],
  ];
  for (const [col, def] of consolidatedSampleColumns) {
    if (!existingSampleCols.has(col)) {
      await pool.query(`ALTER TABLE lab_sample_records ADD COLUMN ${col} ${def}`);
      existingSampleCols.add(col);
    }
  }

  for (const column of ["lab_technician_uuid", "container_id", "collected_at"]) {
    if (sampleColumnInfo.get(column)?.IS_NULLABLE !== "YES") {
      const type = column === "collected_at"
        ? "DATETIME"
        : column === "container_id"
          ? "VARCHAR(64)"
          : column === "lab_technician_uuid"
            ? "CHAR(36)"
            : "BIGINT UNSIGNED";
      await pool.query(`ALTER TABLE lab_sample_records MODIFY COLUMN \`${column}\` ${type} NULL`);
    }
  }
  if (String(sampleColumnInfo.get("test_category")?.COLUMN_TYPE || "").toLowerCase() !== "varchar(120)") {
    await pool.query("ALTER TABLE lab_sample_records MODIFY COLUMN test_category VARCHAR(120) NOT NULL");
  }
  const [sampleIndexes] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lab_sample_records'
       AND INDEX_NAME IN (
         'lab_sample_assignment_idx', 'lab_sample_assignment_group_idx', 'lab_sample_employee_status_idx',
         'lab_sample_report_idx', 'lab_sample_report_id'
       )`,
  );
  const sampleIndexNames = new Set(sampleIndexes.map((index) => index.INDEX_NAME));
  if (sampleIndexNames.has("lab_sample_report_id")) {
    await pool.query("ALTER TABLE lab_sample_records DROP INDEX lab_sample_report_id");
  }
  if (!sampleIndexNames.has("lab_sample_assignment_group_idx")) {
    await pool.query(
      "ALTER TABLE lab_sample_records ADD KEY lab_sample_assignment_group_idx (hospital_id, assignment_group_uuid)",
    );
  }
  if (!sampleIndexNames.has("lab_sample_employee_status_idx")) {
    await pool.query(
      "ALTER TABLE lab_sample_records ADD KEY lab_sample_employee_status_idx (hospital_id, lab_employee_id, status, created_at)",
    );
  }
  if (!sampleIndexNames.has("lab_sample_report_idx")) {
    await pool.query(
      "ALTER TABLE lab_sample_records ADD KEY lab_sample_report_idx (hospital_id, patient_uuid, report_uploaded_at)",
    );
  }

  const [legacyLabTables] = await pool.execute(
    `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME IN (
         'lab_test_assignments', 'lab_test_assignment_items',
         'lab_test_reports', 'lab_test_status_history'
       )`,
  );
  const legacyLabTableNames = new Set(legacyLabTables.map((table) => table.TABLE_NAME));
  const hasLegacyAssignments = legacyLabTableNames.has("lab_test_assignments");
  const hasLegacyItems = legacyLabTableNames.has("lab_test_assignment_items");
  const hasLegacyReports = legacyLabTableNames.has("lab_test_reports");
  if ((hasLegacyAssignments || hasLegacyItems) && !existingSampleCols.has("assignment_id")) {
    await pool.query(
      "ALTER TABLE lab_sample_records ADD COLUMN assignment_id BIGINT UNSIGNED NULL",
    );
    existingSampleCols.add("assignment_id");
  }
  if ((hasLegacyItems || hasLegacyReports) && !existingSampleCols.has("assignment_item_id")) {
    await pool.query(
      "ALTER TABLE lab_sample_records ADD COLUMN assignment_item_id BIGINT UNSIGNED NULL",
    );
    existingSampleCols.add("assignment_item_id");
  }
  if ((hasLegacyAssignments || hasLegacyItems) && !existingSampleCols.has("assignment_id")) {
    throw new Error("Cannot migrate legacy lab assignments: the assignment linkage column is missing.");
  }
  if ((hasLegacyItems || hasLegacyReports) && !existingSampleCols.has("assignment_item_id")) {
    throw new Error("Cannot migrate legacy lab tests or reports: the item linkage column is missing.");
  }

  if (hasLegacyItems) {
    const [assignmentItemColumns] = await pool.execute(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lab_test_assignment_items'`,
    );
    const assignmentItemColumnNames = new Set(
      assignmentItemColumns.map((column) => column.COLUMN_NAME),
    );
    for (const [column, definition] of [
      ["department_name", "VARCHAR(120) NULL"],
      ["lab_test_uuid", "CHAR(36) NULL"],
      ["test_name", "VARCHAR(191) NULL"],
    ]) {
      if (!assignmentItemColumnNames.has(column)) {
        await pool.query(
          `ALTER TABLE lab_test_assignment_items ADD COLUMN ${column} ${definition}`,
        );
        assignmentItemColumnNames.add(column);
      }
    }

    const hasLegacyAssignmentColumns =
      assignmentItemColumnNames.has("lab_department_id") ||
      assignmentItemColumnNames.has("lab_test_id");
    if (hasLegacyAssignmentColumns) {
      const [legacyTables] = await pool.execute(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME IN ('lab_test_catalog', 'lab_test_departments')`,
      );
      const legacyTableNames = new Set(
        legacyTables.map((table) => table.TABLE_NAME),
      );
      const canBackfill =
        legacyTableNames.has("lab_test_catalog") &&
        legacyTableNames.has("lab_test_departments") &&
        assignmentItemColumnNames.has("lab_department_id") &&
        assignmentItemColumnNames.has("lab_test_id");
      if (canBackfill) {
        await pool.query(
          `UPDATE lab_test_assignment_items i
           LEFT JOIN lab_test_catalog c
             ON c.id = i.lab_test_id AND c.hospital_id = i.hospital_id
           LEFT JOIN lab_test_departments d
             ON d.id = i.lab_department_id AND d.hospital_id = i.hospital_id
           LEFT JOIN hospital_branches h ON h.id = i.hospital_id
           LEFT JOIN lab_tests t
             ON t.hospital_id = h.hospital_uuid
            AND t.test_name = c.test_name
            AND t.test_type = c.sample_type
           SET i.test_name = COALESCE(NULLIF(TRIM(i.test_name), ''), c.test_name),
               i.department_name = COALESCE(NULLIF(TRIM(i.department_name), ''), d.name),
               i.lab_test_uuid = COALESCE(i.lab_test_uuid, t.id)`,
        );
      }
    }

    const [[unmigratedAssignment]] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM lab_test_assignment_items
       WHERE NULLIF(TRIM(test_name), '') IS NULL
          OR NULLIF(TRIM(department_name), '') IS NULL`,
    );
    if (Number(unmigratedAssignment?.total || 0) > 0) {
      throw new Error(
        "Cannot migrate lab assignments: one or more historical test names or departments cannot be recovered.",
      );
    }
    await pool.query(
      "ALTER TABLE lab_test_assignment_items MODIFY COLUMN department_name VARCHAR(120) NOT NULL",
    );
    await pool.query(
      "ALTER TABLE lab_test_assignment_items MODIFY COLUMN test_name VARCHAR(191) NOT NULL",
    );

    const [legacyAssignmentForeignKeys] = await pool.execute(
      `SELECT DISTINCT CONSTRAINT_NAME
       FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'lab_test_assignment_items'
         AND REFERENCED_TABLE_NAME IN ('lab_test_catalog', 'lab_test_departments')`,
    );
    for (const foreignKey of legacyAssignmentForeignKeys) {
      const name = String(foreignKey.CONSTRAINT_NAME).replace(/`/g, "``");
      await pool.query(
        `ALTER TABLE lab_test_assignment_items DROP FOREIGN KEY \`${name}\``,
      );
    }
    for (const legacyColumn of ["lab_department_id", "lab_test_id"]) {
      if (assignmentItemColumnNames.has(legacyColumn)) {
        await pool.query(
          `ALTER TABLE lab_test_assignment_items DROP COLUMN \`${legacyColumn}\``,
        );
      }
    }
    await pool.query("DROP TABLE IF EXISTS lab_test_catalog");
    await pool.query("DROP TABLE IF EXISTS lab_test_departments");
  }

  if (hasLegacyReports) {
    const [legacyReportColumns] = await pool.execute(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lab_test_reports'`,
    );
    const legacyReportColumnNames = new Set(legacyReportColumns.map((column) => column.COLUMN_NAME));
    const legacyReportMigrations = [
      ["result_date", "DATETIME NULL"],
      ["report_amount", "DECIMAL(12,2) NULL"],
      ["payment_status", "ENUM('Unpaid','Partial','Paid') NULL"],
      ["amount_paid", "DECIMAL(12,2) NULL"],
      ["payment_method", "VARCHAR(32) NULL"],
      ["payment_reference", "VARCHAR(191) NULL"],
      ["payment_date", "DATETIME NULL"],
      ["finance_posted", "BOOLEAN NOT NULL DEFAULT FALSE"],
    ];
    for (const [column, definition] of legacyReportMigrations) {
      if (!legacyReportColumnNames.has(column)) {
        await pool.query(`ALTER TABLE lab_test_reports ADD COLUMN ${column} ${definition}`);
      }
    }
  }

  if (hasLegacyAssignments && hasLegacyItems) {
    const [[unassignedHeaders]] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM lab_test_assignments a
       LEFT JOIN lab_test_assignment_items i
         ON i.assignment_id = a.id AND i.hospital_id = a.hospital_id
       WHERE i.id IS NULL`,
    );
    if (Number(unassignedHeaders?.total || 0) > 0) {
      throw new Error("Cannot consolidate lab assignments: one or more assignments contain no tests.");
    }
  }

  if (hasLegacyItems && hasLegacyAssignments) {
    await pool.query(
      `UPDATE lab_sample_records sr
       INNER JOIN lab_test_assignment_items i
         ON i.id = sr.assignment_item_id AND i.hospital_id = sr.hospital_id
       INNER JOIN lab_test_assignments a
         ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
       LEFT JOIN hospital_employees te ON te.id = i.lab_employee_id
       LEFT JOIN users tu ON tu.id = te.user_id
       LEFT JOIN hospital_employees de ON BINARY de.user_id = BINARY a.doctor_id AND de.deleted_at IS NULL
       LEFT JOIN users du ON BINARY du.user_id = BINARY a.doctor_id
       LEFT JOIN hospital_branches h ON h.id = i.hospital_id
       LEFT JOIN users owner ON owner.id = h.owner_user_id
       LEFT JOIN patients p ON p.patient_uuid = a.patient_id AND p.hospital_id = a.hospital_id
       SET sr.assignment_id = a.id,
           sr.hospital_id = i.hospital_id,
           sr.hospital_uuid = COALESCE(sr.hospital_uuid, h.hospital_uuid),
           sr.hospital_name = COALESCE(sr.hospital_name, h.shop_name),
           sr.admin_uuid = COALESCE(sr.admin_uuid, owner.user_id),
           sr.admin_name = COALESCE(sr.admin_name, owner.username),
           sr.lab_technician_uuid = COALESCE(sr.lab_technician_uuid, tu.user_id),
           sr.lab_technician_name = COALESCE(NULLIF(TRIM(sr.lab_technician_name), ''),
             NULLIF(TRIM(CONCAT_WS(' ', te.first_name, te.last_name)), ''), tu.username, 'Unknown technician'),
           sr.lab_employee_id = i.lab_employee_id,
           sr.patient_uuid = a.patient_id,
           sr.patient_code = COALESCE(sr.patient_code, p.patient_code),
           sr.patient_name = COALESCE(sr.patient_name, TRIM(CONCAT_WS(' ', p.first_name, p.last_name))),
           sr.doctor_uuid = a.doctor_id,
           sr.doctor_code = COALESCE(sr.doctor_code, de.employee_code, a.doctor_id),
           sr.doctor_name = COALESCE(sr.doctor_name,
             NULLIF(TRIM(CONCAT_WS(' ', de.first_name, de.last_name)), ''), du.username),
           sr.test_category = i.sample_type,
           sr.test_name = i.test_name,
           sr.lab_test_uuid = COALESCE(sr.lab_test_uuid, i.lab_test_uuid),
           sr.department_name = COALESCE(sr.department_name, i.department_name),
           sr.required_date = i.required_date,
           sr.additional_notes = i.additional_notes,
           sr.assigned_by = a.assigned_by,
           sr.assigned_at = a.assigned_at,
           sr.assignment_item_created_at = i.created_at,
           sr.assignment_item_updated_at = i.updated_at,
           sr.assignment_priority = a.priority,
           sr.assignment_instructions = a.instructions,
           sr.assignment_status = a.status,
           sr.status = i.status,
           sr.created_by = COALESCE(sr.created_by, a.assigned_by),
           sr.updated_by = COALESCE(sr.updated_by, a.assigned_by)`,
    );

    await pool.query(
      `INSERT INTO lab_sample_records (
         sample_uuid, assignment_item_id, assignment_id, hospital_id, hospital_uuid, hospital_name,
         admin_uuid, admin_name, lab_technician_uuid, lab_technician_name, lab_employee_id,
         patient_uuid, patient_code, patient_name, doctor_uuid, doctor_code, doctor_name,
         test_category, test_name, lab_test_uuid, department_name, required_date, additional_notes,
         assigned_by, assigned_at, assignment_item_created_at, assignment_item_updated_at,
         assignment_priority, assignment_instructions, assignment_status,
         status, created_by, updated_by
       )
       SELECT UUID(), i.id, a.id, i.hospital_id, h.hospital_uuid, h.shop_name,
              owner.user_id, owner.username, tu.user_id,
              COALESCE(NULLIF(TRIM(CONCAT_WS(' ', te.first_name, te.last_name)), ''), tu.username, 'Unknown technician'),
              i.lab_employee_id, a.patient_id, p.patient_code,
              TRIM(CONCAT_WS(' ', p.first_name, p.last_name)),
              a.doctor_id, COALESCE(de.employee_code, a.doctor_id),
              COALESCE(NULLIF(TRIM(CONCAT_WS(' ', de.first_name, de.last_name)), ''), du.username),
              i.sample_type, i.test_name, i.lab_test_uuid, i.department_name, i.required_date,
              i.additional_notes, a.assigned_by, a.assigned_at, i.created_at, i.updated_at,
              a.priority, a.instructions, a.status,
              i.status, a.assigned_by, a.assigned_by
       FROM lab_test_assignment_items i
       INNER JOIN lab_test_assignments a
         ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
       LEFT JOIN hospital_employees te ON te.id = i.lab_employee_id
       LEFT JOIN users tu ON tu.id = te.user_id
       LEFT JOIN hospital_employees de ON BINARY de.user_id = BINARY a.doctor_id AND de.deleted_at IS NULL
       LEFT JOIN users du ON BINARY du.user_id = BINARY a.doctor_id
       LEFT JOIN hospital_branches h ON h.id = i.hospital_id
       LEFT JOIN users owner ON owner.id = h.owner_user_id
       LEFT JOIN patients p ON p.patient_uuid = a.patient_id AND p.hospital_id = a.hospital_id
       LEFT JOIN lab_sample_records sr
         ON sr.assignment_item_id = i.id AND sr.hospital_id = i.hospital_id
       WHERE sr.id IS NULL`,
    );
  } else if (hasLegacyItems) {
    const [[unmappedItems]] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM lab_test_assignment_items i
       LEFT JOIN lab_sample_records sr
         ON sr.assignment_item_id = i.id AND sr.hospital_id = i.hospital_id
       WHERE sr.id IS NULL OR sr.assignment_id IS NULL OR sr.status IS NULL
          OR sr.patient_uuid IS NULL OR sr.lab_employee_id IS NULL
          OR sr.test_name IS NULL OR sr.assigned_by IS NULL OR sr.assigned_at IS NULL`,
    );
    if (Number(unmappedItems?.total || 0) > 0) {
      throw new Error("Cannot finish lab consolidation: assignment headers are missing before all items were copied.");
    }
  }

  if (hasLegacyAssignments && !hasLegacyItems) {
    const [[unmappedHeaders]] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM lab_test_assignments a
       LEFT JOIN lab_sample_records sr
         ON sr.assignment_id = a.id AND sr.hospital_id = a.hospital_id
       WHERE sr.id IS NULL`,
    );
    if (Number(unmappedHeaders?.total || 0) > 0) {
      throw new Error("Cannot drop lab assignment headers: one or more assignments were not copied to lab_sample_records.");
    }
  }

  if (hasLegacyReports) {
    const [[legacyReportCount]] = await pool.execute("SELECT COUNT(*) AS total FROM lab_test_reports");
    if (!hasLegacyItems && Number(legacyReportCount?.total || 0) > 0) {
      throw new Error("Cannot migrate lab reports: their assignment items are missing.");
    }
    if (hasLegacyItems) {
      await pool.query(
        `UPDATE lab_sample_records sr
         INNER JOIN lab_test_reports r
           ON r.assignment_item_id = sr.assignment_item_id AND r.hospital_id = sr.hospital_id
         SET sr.report_id = r.id,
             sr.report_file = r.report_file,
             sr.report_result_summary = r.result_summary,
             sr.result_date = COALESCE(r.result_date, sr.result_date),
             sr.report_amount = COALESCE(r.report_amount, sr.report_amount),
             sr.payment_status = COALESCE(r.payment_status, sr.payment_status),
             sr.amount_paid = COALESCE(r.amount_paid, sr.amount_paid),
             sr.payment_method = COALESCE(r.payment_method, sr.payment_method),
             sr.payment_reference = COALESCE(r.payment_reference, sr.payment_reference),
             sr.payment_date = COALESCE(r.payment_date, sr.payment_date),
             sr.finance_posted = GREATEST(sr.finance_posted, r.finance_posted),
             sr.report_uploaded_by = r.uploaded_by,
             sr.report_uploaded_by_employee_id = r.uploaded_by_employee_id,
             sr.report_uploaded_at = r.uploaded_at,
             sr.doctor_review_status = r.doctor_review_status,
             sr.doctor_comments = r.doctor_comments,
             sr.reviewed_by = r.reviewed_by,
             sr.reviewed_at = r.reviewed_at`,
      );
    }
  }

  if (hasLegacyItems) {
    const [[unmappedItemCount]] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM lab_test_assignment_items i
       LEFT JOIN lab_sample_records sr
         ON sr.assignment_item_id = i.id AND sr.hospital_id = i.hospital_id
       WHERE sr.id IS NULL`,
    );
    if (Number(unmappedItemCount?.total || 0) > 0) {
      throw new Error("Cannot drop lab assignment tables: some assigned tests were not copied to lab_sample_records.");
    }
  }
  if (hasLegacyReports) {
    const [[unmappedReportCount]] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM lab_test_reports r
       LEFT JOIN lab_sample_records sr
         ON sr.assignment_item_id = r.assignment_item_id AND sr.hospital_id = r.hospital_id
       WHERE sr.id IS NULL`,
    );
    if (Number(unmappedReportCount?.total || 0) > 0) {
      throw new Error("Cannot drop lab reports table: some reports were not copied to lab_sample_records.");
    }
  }

  const assignmentGroups = existingSampleCols.has("assignment_id")
    ? (await pool.execute(
      `SELECT hospital_id, assignment_id
       FROM lab_sample_records
       WHERE assignment_group_uuid IS NULL AND assignment_id IS NOT NULL
       GROUP BY hospital_id, assignment_id`,
    ))[0]
    : [];
  for (const group of assignmentGroups) {
    const groupUuid = randomUUID();
    await pool.execute(
      `UPDATE lab_sample_records
       SET assignment_group_uuid = ?
       WHERE hospital_id = ? AND assignment_id = ? AND assignment_group_uuid IS NULL`,
      [groupUuid, group.hospital_id, group.assignment_id],
    );
  }
  await pool.query(
    "UPDATE lab_sample_records SET assignment_group_uuid = UUID() WHERE assignment_group_uuid IS NULL",
  );
  await pool.query("ALTER TABLE lab_sample_records MODIFY COLUMN assignment_group_uuid CHAR(36) NOT NULL");

  const [sampleLegacyForeignKeys] = await pool.execute(
    `SELECT DISTINCT CONSTRAINT_NAME
     FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lab_sample_records'
       AND REFERENCED_TABLE_NAME = 'lab_test_assignment_items'`,
  );
  for (const foreignKey of sampleLegacyForeignKeys) {
    const name = String(foreignKey.CONSTRAINT_NAME).replace(/`/g, "``");
    await pool.query(`ALTER TABLE lab_sample_records DROP FOREIGN KEY \`${name}\``);
  }
  await pool.query("DROP TABLE IF EXISTS lab_test_status_history");
  await pool.query("DROP TABLE IF EXISTS lab_test_reports");
  await pool.query("DROP TABLE IF EXISTS lab_test_assignment_items");
  await pool.query("DROP TABLE IF EXISTS lab_test_assignments");

  if (sampleIndexNames.has("lab_sample_assignment_idx")) {
    await pool.query("ALTER TABLE lab_sample_records DROP INDEX lab_sample_assignment_idx");
  }
  for (const column of ["assignment_id", "assignment_item_id", "sample_quality"]) {
    if (existingSampleCols.has(column)) {
      await pool.query(`ALTER TABLE lab_sample_records DROP COLUMN \`${column}\``);
    }
  }

  const [[assignmentSequence]] = await pool.execute(
    `SELECT GREATEST(
       COALESCE(MAX(id), 0),
       COALESCE(MAX(report_id), 0)
     ) + 1 AS next_id
     FROM lab_sample_records`,
  );
  const nextSampleRecordId = BigInt(assignmentSequence?.next_id || 1);
  await pool.query(`ALTER TABLE lab_sample_records AUTO_INCREMENT = ${nextSampleRecordId.toString()}`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS lab_code_settings (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      setting_uuid CHAR(36) NOT NULL UNIQUE,
      hospital_uuid CHAR(36) NULL,
      hospital_name VARCHAR(191) NULL,
      admin_uuid CHAR(36) NULL,
      admin_name VARCHAR(191) NULL,
      lab_technician_id VARCHAR(255) NOT NULL UNIQUE,
      lab_technician_user_id BIGINT UNSIGNED NULL,
      lab_technician_name VARCHAR(191) NULL,
      shop_prefix VARCHAR(10) NOT NULL DEFAULT 'LB',
      separator_value VARCHAR(2) NOT NULL DEFAULT '-',
      codes JSON NOT NULL,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY lab_code_settings_hospital_idx (hospital_uuid),
      KEY lab_code_settings_admin_idx (admin_uuid),
      KEY lab_code_settings_user_idx (lab_technician_user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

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

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hospital_funds (
      id CHAR(36) NOT NULL PRIMARY KEY,
      fund_code VARCHAR(32) NOT NULL UNIQUE,
      hospital_id BIGINT UNSIGNED NOT NULL,
      hospital_name VARCHAR(191) NOT NULL,
      title VARCHAR(191) NOT NULL,
      category VARCHAR(100) NOT NULL,
      entry_type ENUM('credit', 'debit') NOT NULL DEFAULT 'credit',
      amount DECIMAL(12,2) NOT NULL,
      payment_method ENUM('cash', 'upi', 'card', 'bank_transfer', 'cheque', 'other') NOT NULL DEFAULT 'bank_transfer',
      transaction_reference VARCHAR(191) NULL,
      entry_date DATE NOT NULL,
      description TEXT NULL,
      status ENUM('active', 'cancelled') NOT NULL DEFAULT 'active',
      created_by VARCHAR(255) NOT NULL,
      updated_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY hospital_funds_scope_date (hospital_id, entry_date, entry_type, status),
      CONSTRAINT hospital_funds_branch_fk FOREIGN KEY (hospital_id) REFERENCES hospital_branches(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hospital_expenses (
      id CHAR(36) NOT NULL PRIMARY KEY,
      transaction_code VARCHAR(32) NOT NULL UNIQUE,
      hospital_id BIGINT UNSIGNED NOT NULL,
      hospital_name VARCHAR(191) NOT NULL,
      source_module ENUM('manual', 'doctor', 'pharmacist', 'lab_technician', 'fund') NOT NULL DEFAULT 'manual',
      source_id CHAR(36) NULL,
      source_reference VARCHAR(100) NULL,
      entry_type ENUM('credit', 'debit') NOT NULL DEFAULT 'debit',
      category VARCHAR(100) NOT NULL,
      title VARCHAR(191) NOT NULL,
      party_name VARCHAR(191) NULL,
      amount DECIMAL(12,2) NOT NULL,
      payment_method VARCHAR(40) NULL,
      payment_status ENUM('paid', 'pending', 'partial', 'refunded', 'cancelled') NOT NULL DEFAULT 'paid',
      transaction_reference VARCHAR(191) NULL,
      entry_date DATE NOT NULL,
      notes TEXT NULL,
      created_by VARCHAR(255) NOT NULL,
      updated_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY hospital_expense_source_unique (source_module, source_id),
      KEY hospital_expenses_scope_date (hospital_id, entry_date, source_module, entry_type),
      KEY hospital_expenses_status (hospital_id, payment_status),
      CONSTRAINT hospital_expenses_branch_fk FOREIGN KEY (hospital_id) REFERENCES hospital_branches(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hospital_attendance (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      attendance_uuid CHAR(36) NOT NULL UNIQUE,
      admin_id VARCHAR(255) NOT NULL,
      hospital_id BIGINT UNSIGNED NULL,
      employee_user_id BIGINT UNSIGNED NULL,
      employee_id VARCHAR(255) NOT NULL,
      employee_code VARCHAR(64) NULL,
      employee_name VARCHAR(191) NOT NULL,
      employee_role VARCHAR(64) NULL,
      attendance_date DATE NOT NULL,
      month TINYINT UNSIGNED NOT NULL,
      year SMALLINT UNSIGNED NOT NULL,
      check_in_time VARCHAR(16) NULL,
      check_out_time VARCHAR(16) NULL,
      break_start_time VARCHAR(16) NULL,
      break_end_time VARCHAR(16) NULL,
      working_hours VARCHAR(32) NOT NULL DEFAULT '0h 0m',
      late_entry VARCHAR(32) NOT NULL DEFAULT 'No',
      early_exit VARCHAR(32) NOT NULL DEFAULT 'No',
      overtime VARCHAR(32) NOT NULL DEFAULT 'No',
      attendance_status ENUM('Present','Absent','Half Day','On Leave','Holiday') NOT NULL DEFAULT 'Present',
      location TEXT NULL,
      notes TEXT NULL,
      created_by VARCHAR(255) NOT NULL,
      updated_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY hospital_attendance_unique (admin_id, employee_id, attendance_date),
      KEY hospital_attendance_admin_date (admin_id, attendance_date, attendance_status),
      KEY hospital_attendance_hospital_date (hospital_id, attendance_date),
      KEY hospital_attendance_emp_date (employee_id, attendance_date),
      CONSTRAINT hospital_attendance_branch_fk FOREIGN KEY (hospital_id) REFERENCES hospital_branches(id) ON DELETE SET NULL,
      CONSTRAINT hospital_attendance_user_fk FOREIGN KEY (employee_user_id) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hospital_employee_salaries (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      salary_uuid CHAR(36) NOT NULL UNIQUE,
      admin_id VARCHAR(255) NOT NULL,
      hospital_id CHAR(36) NULL,
      hospital_name VARCHAR(191) NULL,
      employee_id VARCHAR(255) NOT NULL,
      employee_user_id BIGINT UNSIGNED NULL,
      employee_code VARCHAR(64) NULL,
      employee_name VARCHAR(191) NOT NULL,
      employee_role VARCHAR(64) NULL,
      designation VARCHAR(120) NULL,
      salary_month TINYINT UNSIGNED NOT NULL,
      salary_year SMALLINT UNSIGNED NOT NULL,
      basic_salary DECIMAL(12,2) NOT NULL DEFAULT 0,
      allowances DECIMAL(12,2) NOT NULL DEFAULT 0,
      present_days DECIMAL(5,2) NOT NULL DEFAULT 0,
      half_days DECIMAL(5,2) NOT NULL DEFAULT 0,
      leave_days DECIMAL(5,2) NOT NULL DEFAULT 0,
      leave_deduction DECIMAL(12,2) NOT NULL DEFAULT 0,
      incentive_percentage DECIMAL(6,2) NOT NULL DEFAULT 0,
      incentive_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      additional_deduction DECIMAL(12,2) NOT NULL DEFAULT 0,
      total_salary DECIMAL(12,2) NOT NULL DEFAULT 0,
      bank_name VARCHAR(120) NULL,
      account_holder_name VARCHAR(120) NULL,
      account_number VARCHAR(64) NULL,
      ifsc_code VARCHAR(20) NULL,
      upi_id VARCHAR(191) NULL,
      payment_method VARCHAR(40) NOT NULL DEFAULT 'bank_transfer',
      payment_date DATE NOT NULL,
      transaction_reference VARCHAR(191) NULL,
      notes TEXT NULL,
      expense_id CHAR(36) NULL,
      created_by VARCHAR(255) NOT NULL,
      updated_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY hospital_salary_unique (admin_id, employee_id, salary_month, salary_year),
      KEY hospital_salary_admin_period (admin_id, salary_year, salary_month),
      KEY hospital_salary_hospital (hospital_id, payment_date),
      CONSTRAINT hospital_salary_user_fk FOREIGN KEY (employee_user_id) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // Migrate existing hospital_employee_salaries.hospital_id from BIGINT branch id -> CHAR(36) hospital_uuid
  // and backfill employee_id -> users.user_id UUID where available
  const [salaryHospitalCol] = await pool.execute(
    `SELECT DATA_TYPE
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hospital_employee_salaries' AND COLUMN_NAME = 'hospital_id'
     LIMIT 1`,
  );
  if (salaryHospitalCol[0] && String(salaryHospitalCol[0].DATA_TYPE).toLowerCase() !== "char") {
    const [salaryFks] = await pool.execute(
      `SELECT CONSTRAINT_NAME
       FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'hospital_employee_salaries'
         AND COLUMN_NAME = 'hospital_id'
         AND REFERENCED_TABLE_NAME IS NOT NULL`,
    );
    for (const fk of salaryFks) {
      await pool.query(`ALTER TABLE hospital_employee_salaries DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\``);
    }
    await pool.query("ALTER TABLE hospital_employee_salaries MODIFY COLUMN hospital_id VARCHAR(64) NULL");
    await pool.query(`
      UPDATE hospital_employee_salaries s
      INNER JOIN hospital_branches b
        ON s.hospital_id REGEXP '^[0-9]+$' AND b.id = CAST(s.hospital_id AS UNSIGNED)
      SET s.hospital_id = b.hospital_uuid
    `);
    await pool.query("ALTER TABLE hospital_employee_salaries MODIFY COLUMN hospital_id CHAR(36) NULL");
  }
  await pool.query(`
    UPDATE hospital_employee_salaries s
    INNER JOIN users u ON u.id = s.employee_user_id
    SET s.employee_id = u.user_id
    WHERE s.employee_user_id IS NOT NULL AND u.user_id IS NOT NULL AND BINARY s.employee_id <> BINARY u.user_id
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
  if (existingEmployeeColumns.has("driving_license_number")) {
    await pool.query("ALTER TABLE hospital_employees DROP COLUMN driving_license_number");
  }
  if (existingEmployeeColumns.has("vehicle_registration_number")) {
    await pool.query("ALTER TABLE hospital_employees DROP COLUMN vehicle_registration_number");
  }
  if (existingEmployeeColumns.has("referral_code")) {
    await pool.query("ALTER TABLE hospital_employees DROP COLUMN referral_code");
  }
  if (existingEmployeeColumns.has("reporting_manager")) {
    await pool.query("ALTER TABLE hospital_employees DROP COLUMN reporting_manager");
  }
  if (!existingEmployeeColumns.has("deleted_at")) {
    await pool.query("ALTER TABLE hospital_employees ADD COLUMN deleted_at TIMESTAMP NULL DEFAULT NULL AFTER updated_at");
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

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hospital_floors (
      id CHAR(36) NOT NULL PRIMARY KEY,
      floor_sequence BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE,
      floor_code VARCHAR(24) NULL UNIQUE,
      hospital_id CHAR(36) NOT NULL,
      floor_name VARCHAR(120) NOT NULL,
      floor_number VARCHAR(32) NOT NULL,
      description TEXT NULL,
      status ENUM('active','inactive') NOT NULL DEFAULT 'active',
      created_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_by VARCHAR(255) NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY hospital_floor_number_unique (hospital_id, floor_number),
      UNIQUE KEY hospital_floor_id_scope (id, hospital_id),
      KEY hospital_floor_status (hospital_id, status),
      CONSTRAINT hospital_floor_hospital_fk FOREIGN KEY (hospital_id)
        REFERENCES hospital_branches(hospital_uuid) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hospital_rooms (
      id CHAR(36) NOT NULL PRIMARY KEY,
      room_sequence BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE,
      room_code VARCHAR(24) NULL UNIQUE,
      hospital_id CHAR(36) NOT NULL,
      floor_id CHAR(36) NOT NULL,
      room_number VARCHAR(32) NOT NULL,
      room_name VARCHAR(120) NOT NULL,
      ward_name VARCHAR(120) NULL,
      room_type ENUM('General','Private','ICU','Emergency','Deluxe') NOT NULL DEFAULT 'General',
      description TEXT NULL,
      status ENUM('active','inactive') NOT NULL DEFAULT 'active',
      created_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_by VARCHAR(255) NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY hospital_room_number_unique (floor_id, room_number),
      UNIQUE KEY hospital_room_id_scope (id, floor_id, hospital_id),
      KEY hospital_room_hospital_floor (hospital_id, floor_id, status),
      CONSTRAINT hospital_room_floor_fk FOREIGN KEY (floor_id, hospital_id)
        REFERENCES hospital_floors(id, hospital_id) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hospital_beds (
      id CHAR(36) NOT NULL PRIMARY KEY,
      bed_sequence BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE,
      bed_code VARCHAR(24) NULL UNIQUE,
      hospital_id CHAR(36) NOT NULL,
      floor_id CHAR(36) NOT NULL,
      room_id CHAR(36) NOT NULL,
      bed_number VARCHAR(32) NOT NULL,
      bed_type ENUM('General','Private','ICU','Emergency','Deluxe') NOT NULL DEFAULT 'General',
      daily_charge DECIMAL(12,2) NOT NULL DEFAULT 0,
      bed_status ENUM('available','occupied','reserved','maintenance') NOT NULL DEFAULT 'available',
      description TEXT NULL,
      created_by VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_by VARCHAR(255) NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY hospital_bed_number_unique (room_id, bed_number),
      UNIQUE KEY hospital_bed_location (id, room_id, floor_id, hospital_id),
      KEY hospital_bed_status (hospital_id, bed_status, floor_id, room_id),
      CONSTRAINT hospital_bed_room_fk FOREIGN KEY (room_id, floor_id, hospital_id)
        REFERENCES hospital_rooms(id, floor_id, hospital_id) ON DELETE RESTRICT,
      CONSTRAINT hospital_bed_hospital_fk FOREIGN KEY (hospital_id)
        REFERENCES hospital_branches(hospital_uuid) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS bed_allocations (
      id CHAR(36) NOT NULL PRIMARY KEY,
      hospital_id CHAR(36) NOT NULL,
      patient_id CHAR(36) NOT NULL,
      admission_id CHAR(36) NOT NULL,
      floor_id CHAR(36) NOT NULL,
      room_id CHAR(36) NOT NULL,
      bed_id CHAR(36) NOT NULL,
      allocation_status ENUM('active','discharged') NOT NULL DEFAULT 'active',
      allocated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      discharged_at TIMESTAMP NULL,
      created_by VARCHAR(255) NOT NULL,
      discharged_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      active_bed_id CHAR(36) GENERATED ALWAYS AS
        (CASE WHEN allocation_status = 'active' THEN bed_id ELSE NULL END) STORED,
      active_patient_id CHAR(36) GENERATED ALWAYS AS
        (CASE WHEN allocation_status = 'active' THEN patient_id ELSE NULL END) STORED,
      UNIQUE KEY bed_allocation_admission_unique (admission_id),
      UNIQUE KEY bed_allocation_active_bed_unique (active_bed_id),
      UNIQUE KEY bed_allocation_active_patient_unique (active_patient_id),
      KEY bed_allocation_history (hospital_id, allocated_at),
      KEY bed_allocation_patient_history (hospital_id, patient_id, allocated_at),
      CONSTRAINT bed_allocation_hospital_fk FOREIGN KEY (hospital_id)
        REFERENCES hospital_branches(hospital_uuid) ON DELETE RESTRICT,
      CONSTRAINT bed_allocation_patient_fk FOREIGN KEY (patient_id)
        REFERENCES patients(patient_uuid) ON DELETE RESTRICT,
      CONSTRAINT bed_allocation_floor_fk FOREIGN KEY (floor_id, hospital_id)
        REFERENCES hospital_floors(id, hospital_id) ON DELETE RESTRICT,
      CONSTRAINT bed_allocation_room_fk FOREIGN KEY (room_id, floor_id, hospital_id)
        REFERENCES hospital_rooms(id, floor_id, hospital_id) ON DELETE RESTRICT,
      CONSTRAINT bed_allocation_bed_fk FOREIGN KEY (bed_id, room_id, floor_id, hospital_id)
        REFERENCES hospital_beds(id, room_id, floor_id, hospital_id) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS treatments (
      id CHAR(36) NOT NULL PRIMARY KEY,
      hospital_id BIGINT UNSIGNED NOT NULL,
      patient_id CHAR(36) NOT NULL,
      appointment_id CHAR(36) NULL,
      doctor_id VARCHAR(255) NOT NULL,
      chief_complaints TEXT NULL,
      symptoms TEXT NULL,
      medical_history TEXT NULL,
      allergies TEXT NULL,
      examination_findings TEXT NULL,
      treatment_plan TEXT NULL,
      instructions TEXT NULL,
      treatment_status VARCHAR(64) NOT NULL DEFAULT 'Under Consultation',
      is_draft BOOLEAN NOT NULL DEFAULT TRUE,
      created_by_user_id VARCHAR(255) NOT NULL,
      updated_by_user_id VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY treatment_id_hospital (id, hospital_id),
      KEY treatment_patient_history (hospital_id, patient_id, created_at),
      KEY treatment_doctor_history (hospital_id, doctor_id, created_at),
      CONSTRAINT treatment_hospital_fk
        FOREIGN KEY (hospital_id) REFERENCES hospital_branches(id) ON DELETE CASCADE,
      CONSTRAINT treatment_patient_fk
        FOREIGN KEY (patient_id) REFERENCES patients(patient_uuid) ON DELETE CASCADE,
      CONSTRAINT treatment_appointment_fk
        FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS treatment_vitals (
      id CHAR(36) NOT NULL PRIMARY KEY,
      treatment_id CHAR(36) NOT NULL,
      hospital_id BIGINT UNSIGNED NOT NULL,
      systolic_pressure SMALLINT UNSIGNED NULL,
      diastolic_pressure SMALLINT UNSIGNED NULL,
      pulse SMALLINT UNSIGNED NULL,
      temperature_c DECIMAL(4,1) NULL,
      respiratory_rate SMALLINT UNSIGNED NULL,
      oxygen_saturation DECIMAL(5,2) NULL,
      height_cm DECIMAL(6,2) NULL,
      weight_kg DECIMAL(6,2) NULL,
      recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_by_user_id VARCHAR(255) NOT NULL,
      UNIQUE KEY treatment_vitals_unique (treatment_id),
      CONSTRAINT treatment_vitals_parent_fk
        FOREIGN KEY (treatment_id, hospital_id) REFERENCES treatments(id, hospital_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS treatment_diagnoses (
      id CHAR(36) NOT NULL PRIMARY KEY,
      treatment_id CHAR(36) NOT NULL,
      hospital_id BIGINT UNSIGNED NOT NULL,
      diagnosis_type ENUM('primary', 'secondary') NOT NULL,
      diagnosis_name VARCHAR(191) NOT NULL,
      diagnosis_code VARCHAR(64) NULL,
      notes TEXT NULL,
      sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
      created_by_user_id VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY treatment_diagnosis_parent (treatment_id, hospital_id, sort_order),
      CONSTRAINT treatment_diagnosis_parent_fk
        FOREIGN KEY (treatment_id, hospital_id) REFERENCES treatments(id, hospital_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [doctorPrescriptionColumns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'doctor_prescriptions'`,
  );
  const existingDoctorPrescriptionColumns = new Set(doctorPrescriptionColumns.map((column) => column.COLUMN_NAME));
  const doctorPrescriptionMigrations = [
    ["treatment_id", "CHAR(36) NULL AFTER doctor_id"],
    ["prescription_status", "ENUM('draft','finalized') NOT NULL DEFAULT 'finalized' AFTER prescription_date"],
    ["signature_name", "VARCHAR(191) NULL AFTER notes"],
    ["updated_by_user_id", "VARCHAR(255) NULL AFTER created_by"],
    ["updated_at", "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at"],
  ];
  for (const [column, definition] of doctorPrescriptionMigrations) {
    if (!existingDoctorPrescriptionColumns.has(column)) {
      await pool.query(`ALTER TABLE doctor_prescriptions ADD COLUMN ${column} ${definition}`);
    }
  }
  const [doctorPrescriptionTreatmentIndex] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'doctor_prescriptions'
       AND INDEX_NAME = 'doctor_prescription_treatment_idx'`,
  );
  if (!doctorPrescriptionTreatmentIndex.length) {
    await pool.query("ALTER TABLE doctor_prescriptions ADD KEY doctor_prescription_treatment_idx (hospital_id, treatment_id)");
  }
  const [doctorPrescriptionTreatmentUnique] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'doctor_prescriptions'
       AND INDEX_NAME = 'doctor_prescription_treatment_unique'`,
  );
  if (!doctorPrescriptionTreatmentUnique.length) {
    await pool.query("ALTER TABLE doctor_prescriptions ADD UNIQUE KEY doctor_prescription_treatment_unique (hospital_id, treatment_id)");
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS prescription_medicines (
      id CHAR(36) NOT NULL PRIMARY KEY,
      prescription_id CHAR(36) NOT NULL,
      hospital_id BIGINT UNSIGNED NOT NULL,
      medicine_id CHAR(36) NOT NULL,
      medicine_name VARCHAR(191) NOT NULL,
      generic_name VARCHAR(191) NULL,
      category VARCHAR(191) NULL,
      strength VARCHAR(100) NULL,
      dosage VARCHAR(191) NOT NULL,
      route VARCHAR(100) NULL,
      frequency VARCHAR(191) NOT NULL,
      food_timing VARCHAR(64) NULL,
      morning BOOLEAN NOT NULL DEFAULT FALSE,
      afternoon BOOLEAN NOT NULL DEFAULT FALSE,
      evening BOOLEAN NOT NULL DEFAULT FALSE,
      night BOOLEAN NOT NULL DEFAULT FALSE,
      duration_days SMALLINT UNSIGNED NOT NULL,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      quantity INT UNSIGNED NOT NULL,
      special_instructions TEXT NULL,
      sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
      created_by_user_id VARCHAR(255) NOT NULL,
      updated_by_user_id VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY prescription_medicines_parent (prescription_id, hospital_id, sort_order),
      CONSTRAINT prescription_medicines_parent_fk
        FOREIGN KEY (prescription_id) REFERENCES doctor_prescriptions(id) ON DELETE CASCADE,
      CONSTRAINT prescription_medicines_hospital_fk
        FOREIGN KEY (hospital_id) REFERENCES hospital_branches(id) ON DELETE CASCADE,
      CONSTRAINT prescription_medicines_catalog_fk
        FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS treatment_status_history (
      id CHAR(36) NOT NULL PRIMARY KEY,
      treatment_id CHAR(36) NOT NULL,
      hospital_id BIGINT UNSIGNED NOT NULL,
      patient_id CHAR(36) NOT NULL,
      old_status VARCHAR(64) NULL,
      new_status VARCHAR(64) NOT NULL,
      updated_by_user_id VARCHAR(255) NOT NULL,
      notes VARCHAR(1000) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY treatment_status_timeline (hospital_id, treatment_id, created_at),
      KEY treatment_status_patient (hospital_id, patient_id, created_at),
      CONSTRAINT treatment_status_parent_fk
        FOREIGN KEY (treatment_id, hospital_id) REFERENCES treatments(id, hospital_id) ON DELETE CASCADE,
      CONSTRAINT treatment_status_patient_fk
        FOREIGN KEY (patient_id) REFERENCES patients(patient_uuid) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS treatment_followups (
      id CHAR(36) NOT NULL PRIMARY KEY,
      treatment_id CHAR(36) NOT NULL,
      hospital_id BIGINT UNSIGNED NOT NULL,
      patient_id CHAR(36) NOT NULL,
      follow_up_date DATE NOT NULL,
      instructions TEXT NULL,
      follow_up_status ENUM('scheduled','completed','cancelled') NOT NULL DEFAULT 'scheduled',
      created_by_user_id VARCHAR(255) NOT NULL,
      updated_by_user_id VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY treatment_followup_schedule (hospital_id, follow_up_date, follow_up_status),
      KEY treatment_followup_patient (hospital_id, patient_id, follow_up_date),
      CONSTRAINT treatment_followup_parent_fk
        FOREIGN KEY (treatment_id, hospital_id) REFERENCES treatments(id, hospital_id) ON DELETE CASCADE,
      CONSTRAINT treatment_followup_patient_fk
        FOREIGN KEY (patient_id) REFERENCES patients(patient_uuid) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  const [treatmentFollowupUnique] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'treatment_followups'
       AND INDEX_NAME = 'treatment_followup_unique'`,
  );
  if (treatmentFollowupUnique.length) {
    await pool.query("ALTER TABLE treatment_followups DROP INDEX treatment_followup_unique");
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
