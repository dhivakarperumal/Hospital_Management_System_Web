const { randomUUID } = require("node:crypto");

function createMedicineTypeService(pool) {
  return {
    async list() {
      const [rows] = await pool.execute(
        "SELECT * FROM medicine_type ORDER BY created_at DESC, id DESC",
      );
      return rows;
    },

    async create(body, actorUserId, superadminId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const id = randomUUID();
        const [result] = await connection.execute(
          `INSERT INTO medicine_type
            (id, type_code, name, administration_route, description, storage_instruction, status,
             created_by, updated_by, image, superadmin_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            `TMP-${id.toUpperCase()}`,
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
        const typeCode = `MT-${String(result.insertId).padStart(4, "0")}`;
        await connection.execute(
          "UPDATE medicine_type SET type_code = ? WHERE id = ?",
          [typeCode, id],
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
  };
}

module.exports = { createMedicineTypeService };
