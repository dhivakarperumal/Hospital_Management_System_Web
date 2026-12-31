const { randomUUID } = require("node:crypto");

function createMedicineTypeService(pool, codeSettingsService = null, adminCodeSettingsService = null) {
  function createServiceError(message, status) {
    const error = new Error(message);
    error.status = status;
    return error;
  }

  return {
    async list(superadminId) {
      const [rows] = await pool.execute(
        "SELECT * FROM medicine_type WHERE superadmin_id = ? ORDER BY created_at DESC, id DESC",
        [superadminId],
      );
      return rows;
    },

    async create(body, actorUserId, superadminId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [existingRows] = await connection.execute(
          "SELECT id FROM medicine_type WHERE name = ? AND superadmin_id = ? LIMIT 1 FOR UPDATE",
          [body.name, superadminId],
        );
        if (existingRows[0]) {
          throw createServiceError("A medicine type with this name already exists.", 409);
        }
        const id = randomUUID();
        const [hospitalRows] = await connection.execute(
          `SELECT h.hospital_uuid FROM users u
           LEFT JOIN hospital_branches h ON h.id = u.hospital_id
           WHERE u.user_id = ? LIMIT 1`,
          [actorUserId],
        );
        const typeCode = adminCodeSettingsService && hospitalRows[0]?.hospital_uuid
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            hospitalRows[0].hospital_uuid,
            "medicine_type",
            { table: "medicine_type", column: "type_code" },
          )
          : codeSettingsService
          ? await codeSettingsService.generateNextCode(
            connection,
            { id: superadminId, user_id: actorUserId },
            "medicineType",
            { table: "medicine_type", column: "type_code" },
          )
          : `MT-${id.toUpperCase()}`;
        await connection.execute(
          `INSERT INTO medicine_type
            (id, type_code, name, administration_route, description, storage_instruction, status,
             created_by, updated_by, image, superadmin_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            typeCode,
            body.name,
            body.administrationRoute || null,
            body.description || null,
            body.storageInstruction || null,
            body.status,
            actorUserId,
            actorUserId,
            body.image || null,
            superadminId,
          ],
        );
        const [rows] = await connection.execute(
          `SELECT id, type_code, name, administration_route, description, storage_instruction,
                  status, created_by, created_at, updated_by, updated_at, image, superadmin_id
           FROM medicine_type WHERE id = ? LIMIT 1`,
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
          `SELECT id, name FROM medicine_type
           WHERE id = ? AND superadmin_id = ? LIMIT 1 FOR UPDATE`,
          [id, superadminId],
        );
        const existing = existingRows[0];
        if (!existing) {
          throw createServiceError("Medicine type not found.", 404);
        }

        const [duplicateRows] = await connection.execute(
          `SELECT id FROM medicine_type
           WHERE name = ? AND superadmin_id = ? AND id <> ? LIMIT 1`,
          [body.name, superadminId, id],
        );
        if (duplicateRows[0]) {
          throw createServiceError("A medicine type with this name already exists.", 409);
        }

        if (existing.name !== body.name) {
          const [sameNameRows] = await connection.execute(
            "SELECT COUNT(*) AS count FROM medicine_type WHERE name = ? AND superadmin_id = ?",
            [existing.name, superadminId],
          );
          if (Number(sameNameRows[0].count) > 1) {
            throw createServiceError(
              "This type name is duplicated in existing data and cannot be safely renamed.",
              409,
            );
          }
          await connection.execute(
            `UPDATE medicines SET medicine_type = ?, updated_by = ?
             WHERE medicine_type = ? AND superadmin_id = ?`,
            [body.name, actorUserId, existing.name, superadminId],
          );
        }

        await connection.execute(
          `UPDATE medicine_type
           SET name = ?, administration_route = ?, description = ?, storage_instruction = ?,
               status = ?, updated_by = ?, image = ?
           WHERE id = ? AND superadmin_id = ?`,
          [
            body.name,
            body.administrationRoute || null,
            body.description || null,
            body.storageInstruction || null,
            body.status,
            actorUserId,
            body.image || null,
            id,
            superadminId,
          ],
        );
        const [rows] = await connection.execute(
          `SELECT id, type_code, name, administration_route, description, storage_instruction,
                  status, created_by, created_at, updated_by, updated_at, image, superadmin_id
           FROM medicine_type WHERE id = ? AND superadmin_id = ? LIMIT 1`,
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
          `SELECT id, name FROM medicine_type
           WHERE id = ? AND superadmin_id = ? LIMIT 1 FOR UPDATE`,
          [id, superadminId],
        );
        const existing = existingRows[0];
        if (!existing) {
          throw createServiceError("Medicine type not found.", 404);
        }
        const [sameNameRows] = await connection.execute(
          "SELECT COUNT(*) AS count FROM medicine_type WHERE name = ? AND superadmin_id = ?",
          [existing.name, superadminId],
        );
        if (Number(sameNameRows[0].count) > 1) {
          throw createServiceError(
            "This type name is duplicated in existing data and cannot be safely deleted.",
            409,
          );
        }
        const [medicineRows] = await connection.execute(
          "SELECT COUNT(*) AS count FROM medicines WHERE medicine_type = ? AND superadmin_id = ?",
          [existing.name, superadminId],
        );
        if (Number(medicineRows[0].count) > 0) {
          throw createServiceError(
            "This medicine type is used by medicines. Mark it inactive instead of deleting it.",
            409,
          );
        }
        await connection.execute(
          "DELETE FROM medicine_type WHERE id = ? AND superadmin_id = ?",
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

module.exports = { createMedicineTypeService };
