const jwt = require("jsonwebtoken");

const BILLING_ROLES = new Set([
  "superadmin",
  "admin",
  "receptionist",
  "doctor",
  "lab_technician",
  "pharmacist",
  "cashier",
]);

function normalizeRole(value) {
  const normalized = String(value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (["labtechnician", "laboratory_technician"].includes(normalized)) {
    return "lab_technician";
  }
  return normalized;
}

function parsePermissions(value) {
  if (Array.isArray(value)) return value.map((permission) => String(permission).toLowerCase());
  if (typeof value !== "string" || !value.trim()) return [];
  const parsed = JSON.parse(value);
  return Array.isArray(parsed) ? parsed.map((permission) => String(permission).toLowerCase()) : [];
}

function requestedBranchId(request) {
  const raw = request.body?.branchId ?? request.query?.branchId;
  if (raw === undefined || raw === null || raw === "") return null;
  const branchId = Number(raw);
  if (!Number.isSafeInteger(branchId) || branchId < 1) {
    const error = new Error("Select a valid hospital branch.");
    error.status = 400;
    throw error;
  }
  return branchId;
}

function createBillingAccess(pool) {
  async function authenticate(request, response, next) {
    const [scheme, token] = (request.get("authorization") || "").split(" ");
    if (scheme !== "Bearer" || !token) {
      return response.status(401).json({ message: "Sign in to access hospital billing." });
    }
    try {
      const claims = jwt.verify(token, process.env.JWT_SECRET);
      if (!claims.user_id) {
        return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
      }
      const [rows] = await pool.execute(
        `SELECT u.id, u.user_id, u.username, u.role, u.status, u.hospital_id,
                e.id AS employee_id, e.role AS employee_role, e.login_role,
                e.access_permissions, e.account_status, e.employment_status
         FROM users u
         LEFT JOIN hospital_employees e ON e.user_id = u.id AND e.deleted_at IS NULL
         WHERE u.user_id = ? LIMIT 1`,
        [claims.user_id],
      );
      const user = rows[0];
      if (!user || user.status !== "active") {
        return response.status(401).json({ message: "Your account is inactive or unavailable." });
      }
      let role = normalizeRole(user.role);
      if (role === "employee") {
        role = normalizeRole(user.login_role || user.employee_role);
        if (!BILLING_ROLES.has(role)) {
          const permissions = parsePermissions(user.access_permissions);
          if (permissions.some((permission) => ["billing", "manage_billing", "cashier"].includes(permission))) {
            role = "cashier";
          }
        }
        if (user.employee_id && (user.account_status !== "active" ||
          String(user.employment_status || "").toLowerCase() !== "active")) {
          return response.status(403).json({ message: "An active hospital employee account is required." });
        }
      }
      if (!BILLING_ROLES.has(role)) {
        return response.status(403).json({ message: "Your role does not have access to hospital billing." });
      }
      const branchId = role === "superadmin"
        ? requestedBranchId(request)
        : Number(user.hospital_id) || null;
      if (role !== "superadmin" && !branchId) {
        return response.status(403).json({ message: "Your account is not associated with an authorized hospital branch." });
      }
      request.billingActor = {
        userId: user.user_id,
        databaseUserId: Number(user.id),
        username: user.username,
        role,
        hospitalId: branchId,
        branchId,
      };
      return next();
    } catch (error) {
      if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
        return response.status(401).json({ message: "The access token is invalid or expired." });
      }
      return next(error);
    }
  }

  function requireRoles(roles) {
    const allowed = new Set(roles);
    return (request, response, next) => {
      if (!allowed.has(request.billingActor?.role)) {
        return response.status(403).json({ message: "Your role is not permitted to perform this billing action." });
      }
      return next();
    };
  }

  return { authenticate, requireRoles };
}

module.exports = { createBillingAccess };
