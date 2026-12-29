const express = require("express");
const jwt = require("jsonwebtoken");

function requireLabSettingsAccess(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to manage lab code settings." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    const role = String(request.auth.role || "").toLowerCase();
    if (!["lab_technician", "lab technician", "admin", "superadmin"].includes(role)) {
      return response.status(403).json({ message: "Lab Technician access is required." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function createLabCodeSettingsRouter(controller) {
  const router = express.Router();
  router.get("/lab-technician/code-settings", requireLabSettingsAccess, controller.get);
  router.put("/lab-technician/code-settings", requireLabSettingsAccess, controller.save);
  return router;
}

module.exports = createLabCodeSettingsRouter;
