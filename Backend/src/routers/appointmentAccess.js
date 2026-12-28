const jwt = require("jsonwebtoken");

function createAppointmentAccess(pool) {
  return async (request, response, next) => {
    const [scheme, token] = (request.get("authorization") || "").split(" ");
    if (scheme !== "Bearer" || !token) {
      return response.status(401).json({ message: "Sign in to manage appointments." });
    }
    try {
      request.auth = jwt.verify(token, process.env.JWT_SECRET);
      const role = String(request.auth.role || "").trim().toLowerCase();
      request.auth.role = role;
      if (!request.auth.user_id) {
        return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
      }
      if (role === "admin") return next();
      const [users] = await pool.execute(
        "SELECT id, hospital_id FROM users WHERE user_id = ? LIMIT 1",
        [request.auth.user_id],
      );
      if (!users[0] || !users[0].hospital_id) {
        return response.status(403).json({ message: "An authorized hospital branch is required." });
      }
      if (role === "superadmin" || role === "receptionist") return next();
      if (role === "employee") {
        const [employees] = await pool.execute(
          "SELECT login_role, access_permissions FROM hospital_employees WHERE user_id = ? LIMIT 1",
          [users[0].id],
        );
        const permissions = typeof employees[0]?.access_permissions === "string"
          ? JSON.parse(employees[0].access_permissions)
          : employees[0]?.access_permissions;
        const allowed = String(employees[0]?.login_role || "").trim().toLowerCase() === "receptionist" ||
          (Array.isArray(permissions) && permissions.some((permission) => (
            ["appointments", "manage_appointments"].includes(String(permission).toLowerCase())
          )));
        if (allowed) return next();
      }
      return response.status(403).json({ message: "Appointment management permission is required." });
    } catch (error) {
      if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
        return response.status(401).json({ message: "The access token is invalid or expired." });
      }
      return next(error);
    }
  };
}

module.exports = { createAppointmentAccess };
