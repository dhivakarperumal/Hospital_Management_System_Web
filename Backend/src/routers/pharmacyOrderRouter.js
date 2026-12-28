const express = require("express");
const jwt = require("jsonwebtoken");

function requirePharmacistAccess(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to manage pharmacy billing." });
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

function createPharmacyOrderRouter(controller) {
  const router = express.Router();
  router.get("/pharmacy-orders", requirePharmacistAccess, controller.list);
  router.get("/pharmacy-orders/prescription/:prescriptionId", requirePharmacistAccess, controller.getByPrescription);
  router.post("/pharmacy-orders", requirePharmacistAccess, controller.createDraft);
  router.post("/pharmacy-orders/:id/confirm", requirePharmacistAccess, controller.confirm);
  router.post("/pharmacy-orders/:id/payments", requirePharmacistAccess, controller.addPayment);
  return router;
}

module.exports = createPharmacyOrderRouter;
