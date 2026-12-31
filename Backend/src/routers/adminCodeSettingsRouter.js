const express = require("express");
const jwt = require("jsonwebtoken");

function requireAdminCodeSettingsAccess(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as a hospital admin to manage code settings." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    if (String(request.auth.role || "").toLowerCase() !== "admin") {
      return response.status(403).json({ message: "Only the hospital admin can manage admin code settings." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function createAdminCodeSettingsRouter(controller) {
  const router = express.Router();
  router.get("/admin/code-settings", requireAdminCodeSettingsAccess, controller.get);
  router.put("/admin/code-settings", requireAdminCodeSettingsAccess, controller.save);
  return router;
}

module.exports = createAdminCodeSettingsRouter;
