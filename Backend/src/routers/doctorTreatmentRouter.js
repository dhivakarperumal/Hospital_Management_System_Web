const express = require("express");
const { requireDoctor } = require("./doctorAccess");

function createDoctorTreatmentRouter(controller) {
  const router = express.Router();
  router.get("/doctor/treatments/today-appointments", requireDoctor, controller.todayAppointments);
  router.get("/doctor/treatments/:patientId", requireDoctor, controller.context);
  router.post("/doctor/treatments", requireDoctor, controller.create);
  router.put("/doctor/treatments/:treatmentId", requireDoctor, controller.update);
  return router;
}

module.exports = createDoctorTreatmentRouter;
