const jwt = require("jsonwebtoken");

const EQUIPMENT_ROLES = new Set([
  "admin",
  "employee",
  "doctor",
  "nurse",
  "receptionist",
  "pharmacist",
  "lab technician",
  "technician",
  "manager",
]);

function createEquipmentAccess(pool) {
  return async (request, response, next) => {
    const [scheme, token] = (request.get("authorization") || "").split(" ");
    if (scheme !== "Bearer" || !token) {
      return response.status(401).json({ message: "Sign in to manage hospital equipment." });
    }

    try {
      const claims = jwt.verify(token, process.env.JWT_SECRET);
      if (!claims.user_id) {
        return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
      }

      const [users] = await pool.execute(
        `SELECT u.id, u.user_id, u.role, u.status, u.hospital_id,
                h.hospital_uuid, h.shop_name
         FROM users u
         LEFT JOIN hospital_branches h
           ON h.id = u.hospital_id OR h.owner_user_id = u.id
         WHERE u.user_id = ?
         ORDER BY CASE WHEN h.id = u.hospital_id THEN 0 ELSE 1 END
         LIMIT 1`,
        [claims.user_id],
      );
      const user = users[0];
      if (!user || user.status !== "active") {
        return response.status(401).json({ message: "Your account is unavailable. Sign in again." });
      }

      const role = String(user.role || "").toLowerCase();
      const isSuperAdmin = role === "superadmin";
      if (!isSuperAdmin && !EQUIPMENT_ROLES.has(role)) {
        return response.status(403).json({ message: "Equipment management access is required." });
      }
      if (!isSuperAdmin && !user.hospital_uuid) {
        return response.status(403).json({ message: "Your account is not associated with a hospital." });
      }

      request.auth = { ...claims, role, user_id: user.user_id, id: user.id };
      request.equipmentAccess = {
        userId: user.user_id,
        userDbId: user.id,
        role,
        hospitalId: user.hospital_uuid || null,
        hospitalName: user.shop_name || null,
        isSuperAdmin,
      };
      return next();
    } catch (error) {
      if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
        return response.status(401).json({ message: "The access token is invalid or expired." });
      }
      return next(error);
    }
  };
}

module.exports = { createEquipmentAccess };
