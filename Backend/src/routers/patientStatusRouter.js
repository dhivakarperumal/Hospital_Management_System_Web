const express = require("express");
const { requireDoctor } = require("./doctorAccess");

function createPatientStatusRouter(controller, appointmentAccess) {
  const router = express.Router();
  router.get("/doctor/patients", requireDoctor, controller.list);
  router.get("/doctor/patients/:patientId/status-history", requireDoctor, controller.history);
  router.put("/doctor/patients/:patientId/status", requireDoctor, controller.update);
  router.put("/admin/patients/:patientId/status", appointmentAccess, controller.updateForHospitalUser);
  return router;
}

module.exports = createPatientStatusRouter;
