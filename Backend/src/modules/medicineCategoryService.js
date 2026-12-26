const { randomUUID } = require("node:crypto");

function createMedicineCategoryService(pool) {
  return {
    async list() {
      const [rows] = await pool.execute(
        "SELECT * FROM medicine_category ORDER BY created_at DESC, id DESC",
      );
      return rows;
    },

    async create(body, actorUserId, superadminId) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const id = randomUUID();
        const categoryCode = `CAT-${id.toUpperCase()}`;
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
  };
}

module.exports = { createMedicineCategoryService };
