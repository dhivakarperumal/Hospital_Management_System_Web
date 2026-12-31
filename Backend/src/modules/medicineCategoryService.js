const { randomUUID } = require("node:crypto");

function createMedicineCategoryService(pool, codeSettingsService = null, adminCodeSettingsService = null) {
  function createServiceError(message, status) {
    const error = new Error(message);
    error.status = status;
    return error;
  }

  return {
    async list(superadminId) {
      const [rows] = await pool.execute(
        "SELECT * FROM medicine_category WHERE superadmin_id = ? ORDER BY created_at DESC, id DESC",
        [superadminId],
      );
      return rows;
    },

    async create(body, actorUserId, superadminId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [existingRows] = await connection.execute(
          "SELECT id FROM medicine_category WHERE name = ? AND superadmin_id = ? LIMIT 1 FOR UPDATE",
          [body.name, superadminId],
        );
        if (existingRows[0]) {
          throw createServiceError("A category with this name already exists.", 409);
        }
        const id = randomUUID();
        const [hospitalRows] = await connection.execute(
          `SELECT h.hospital_uuid FROM users u
           LEFT JOIN hospital_branches h ON h.id = u.hospital_id
           WHERE u.user_id = ? LIMIT 1`,
          [actorUserId],
        );
        const categoryCode = adminCodeSettingsService && hospitalRows[0]?.hospital_uuid
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            hospitalRows[0].hospital_uuid,
            "medicine_category",
            { table: "medicine_category", column: "category_code" },
          )
          : codeSettingsService
          ? await codeSettingsService.generateNextCode(
            connection,
            { id: superadminId, user_id: actorUserId },
            "category",
            { table: "medicine_category", column: "category_code" },
          )
          : `CAT-${id.toUpperCase()}`;
        await connection.execute(
          `INSERT INTO medicine_category
            (id, category_code, name, description, image, status, created_by, updated_by, superadmin_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            categoryCode,
            body.name,
            body.description || null,
            body.image || null,
            body.status,
            actorUserId,
            actorUserId,
            superadminId,
          ],
        );
        const [rows] = await connection.execute(
          `SELECT id, category_code, name, description, image, status, created_by,
                  created_at, updated_by, updated_at, superadmin_id
           FROM medicine_category WHERE id = ? LIMIT 1`,
          [id],
        );
        await connection.commit();
        return rows[0];
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async update(id, body, actorUserId, superadminId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [existingRows] = await connection.execute(
          `SELECT id, name FROM medicine_category
           WHERE id = ? AND superadmin_id = ? LIMIT 1 FOR UPDATE`,
          [id, superadminId],
        );
        const existing = existingRows[0];
        if (!existing) {
          throw createServiceError("Medicine category not found.", 404);
        }

        const [duplicateRows] = await connection.execute(
          `SELECT id FROM medicine_category
           WHERE name = ? AND superadmin_id = ? AND id <> ? LIMIT 1`,
          [body.name, superadminId, id],
        );
        if (duplicateRows[0]) {
          throw createServiceError("A category with this name already exists.", 409);
        }

        if (existing.name !== body.name) {
          const [sameNameRows] = await connection.execute(
            "SELECT COUNT(*) AS count FROM medicine_category WHERE name = ? AND superadmin_id = ?",
            [existing.name, superadminId],
          );
          if (Number(sameNameRows[0].count) > 1) {
            throw createServiceError(
              "This category name is duplicated in existing data and cannot be safely renamed.",
              409,
            );
          }
          await connection.execute(
            `UPDATE medicines SET category = ?, updated_by = ?
             WHERE category = ? AND superadmin_id = ?`,
            [body.name, actorUserId, existing.name, superadminId],
          );
        }

        await connection.execute(
          `UPDATE medicine_category
           SET name = ?, description = ?, image = ?, status = ?, updated_by = ?
           WHERE id = ? AND superadmin_id = ?`,
          [
            body.name,
            body.description || null,
            body.image || null,
            body.status,
            actorUserId,
            id,
            superadminId,
          ],
        );
        const [rows] = await connection.execute(
          `SELECT id, category_code, name, description, image, status, created_by,
                  created_at, updated_by, updated_at, superadmin_id
           FROM medicine_category WHERE id = ? AND superadmin_id = ? LIMIT 1`,
          [id, superadminId],
        );
        await connection.commit();
        return rows[0];
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async remove(id, superadminId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [existingRows] = await connection.execute(
          `SELECT id, name FROM medicine_category
           WHERE id = ? AND superadmin_id = ? LIMIT 1 FOR UPDATE`,
          [id, superadminId],
        );
        const existing = existingRows[0];
        if (!existing) {
          throw createServiceError("Medicine category not found.", 404);
        }
        const [sameNameRows] = await connection.execute(
          "SELECT COUNT(*) AS count FROM medicine_category WHERE name = ? AND superadmin_id = ?",
          [existing.name, superadminId],
        );
        if (Number(sameNameRows[0].count) > 1) {
          throw createServiceError(
            "This category name is duplicated in existing data and cannot be safely deleted.",
            409,
          );
        }
        const [medicineRows] = await connection.execute(
          "SELECT COUNT(*) AS count FROM medicines WHERE category = ? AND superadmin_id = ?",
          [existing.name, superadminId],
        );
        if (Number(medicineRows[0].count) > 0) {
          throw createServiceError(
            "This category is used by medicines. Mark it inactive instead of deleting it.",
            409,
          );
        }
        await connection.execute(
          "DELETE FROM medicine_category WHERE id = ? AND superadmin_id = ?",
          [id, superadminId],
        );
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}

module.exports = { createMedicineCategoryService };
