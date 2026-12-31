const express = require("express");
const jwt = require("jsonwebtoken");
const { requireDoctor } = require("./doctorAccess");

function requireAdmin(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to register patients." });
  }

  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    if (request.auth.role !== "admin") {
      return response.status(403).json({ message: "Hospital administrator access is required." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function requirePharmacistAccess(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to view patients." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    if (!["pharmacist", "admin", "superadmin"].includes(request.auth.role)) {
      return response.status(403).json({ message: "Pharmacist access is required." });
    }
    return next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return response.status(401).json({ message: "The access token is invalid or expired." });
    }
    return next(error);
  }
}

function createPatientRouter(controller, appointmentAccess) {
  const router = express.Router();
  router.get("/pharmacist/patients", requirePharmacistAccess, controller.list);
  router.get("/admin/patients", appointmentAccess, controller.list);
  router.get("/admin/patients/barcode/:barcode", appointmentAccess, controller.getByBarcode);
  router.get("/admin/patients/:id", appointmentAccess, controller.get);
  router.put("/admin/patients/:id/doctor", appointmentAccess, controller.assignDoctor);
  router.put("/admin/patients/:id", appointmentAccess, controller.update);
  router.delete("/admin/patients/:id", requireAdmin, controller.remove);
  router.post("/admin/patients", appointmentAccess, controller.create);
  router.post("/doctor/patients", requireDoctor, controller.createForDoctor);
  router.get("/doctor/patients/:id", requireDoctor, controller.getForDoctor);
  router.put("/doctor/patients/:id", requireDoctor, controller.updateForDoctor);
  router.delete("/doctor/patients/:id", requireDoctor, controller.removeForDoctor);
  return router;
}

module.exports = createPatientRouter;
