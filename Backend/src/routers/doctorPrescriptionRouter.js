const express = require("express");
const { requireDoctor } = require("./doctorAccess");

function createDoctorPrescriptionRouter(controller) {
  const router = express.Router();
  router.get("/doctor/prescriptions/medicines", requireDoctor, controller.medicines);
  router.post("/doctor/prescriptions", requireDoctor, controller.create);
  return router;
}

module.exports = createDoctorPrescriptionRouter;
