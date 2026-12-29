const express = require("express");
const { requireDoctor } = require("./doctorAccess");

function createPatientStatusRouter(controller) {
  const router = express.Router();
  router.get("/doctor/patients", requireDoctor, controller.list);
  router.get("/doctor/patients/:patientId/status-history", requireDoctor, controller.history);
  router.put("/doctor/patients/:patientId/status", requireDoctor, controller.update);
  return router;
}

module.exports = createPatientStatusRouter;
