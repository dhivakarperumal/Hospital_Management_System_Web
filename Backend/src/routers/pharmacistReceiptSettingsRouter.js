const express = require("express");
const jwt = require("jsonwebtoken");

function requirePharmacistSettingsAccess(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to manage pharmacist receipt settings." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    if (!["pharmacist", "admin", "superadmin"].includes(request.auth.role)) {
      return response.status(403).json({ message: "Pharmacist access is required." });
    }
    if (!request.auth.id || !request.auth.user_id) {
      return response.status(401).json({ message: "Your account details are missing. Sign in again." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function createPharmacistReceiptSettingsRouter(controller) {
  const router = express.Router();
  router.get("/pharmacist/receipt-settings", requirePharmacistSettingsAccess, controller.get);
  router.put("/pharmacist/receipt-settings", requirePharmacistSettingsAccess, controller.save);
  return router;
}

module.exports = createPharmacistReceiptSettingsRouter;
