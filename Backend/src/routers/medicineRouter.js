const express = require("express");
const jwt = require("jsonwebtoken");

function requirePharmacistAccess(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to manage medicines." });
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

function createMedicineRouter(controller) {
  const router = express.Router();
  router.get("/medicines", requirePharmacistAccess, controller.list);
  router.get("/medicine-batches", requirePharmacistAccess, controller.listBatches);
  router.patch("/medicine-batches/:id", requirePharmacistAccess, controller.updateBatch);
  router.get("/medicines/:id", requirePharmacistAccess, controller.getById);
  router.post("/medicines", requirePharmacistAccess, controller.create);
  router.put("/medicines/:id", requirePharmacistAccess, controller.update);
  router.patch("/medicines/:id/stock", requirePharmacistAccess, controller.updateStock);
  router.delete("/medicines/:id", requirePharmacistAccess, controller.remove);
  return router;
}

module.exports = createMedicineRouter;
