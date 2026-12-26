const express = require("express");
const jwt = require("jsonwebtoken");

function requireAdmin(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) return response.status(401).json({ message: "Sign in to manage employees." });
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    if (!["admin", "superadmin"].includes(request.auth.role)) {
      return response.status(403).json({ message: "Administrator access is required." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function createEmployeeRouter(controller) {
  const router = express.Router();
  router.get("/admin/employees", requireAdmin, controller.list);
  router.post("/admin/employees", requireAdmin, controller.create);
  return router;
}

module.exports = createEmployeeRouter;
