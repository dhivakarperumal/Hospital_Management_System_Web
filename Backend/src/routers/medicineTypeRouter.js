const express = require("express");
const jwt = require("jsonwebtoken");

function requirePharmacistAccess(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to manage medicine types." });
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

function createMedicineTypeRouter(controller) {
  const router = express.Router();
  router.get("/medicine-types", requirePharmacistAccess, controller.list);
  router.post("/medicine-types", requirePharmacistAccess, controller.create);
  router.put("/medicine-types/:id", requirePharmacistAccess, controller.update);
  router.delete("/medicine-types/:id", requirePharmacistAccess, controller.remove);
  return router;
}

module.exports = createMedicineTypeRouter;
