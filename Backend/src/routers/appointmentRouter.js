const express = require("express");

function createAppointmentRouter(controller, appointmentAccess) {
  const router = express.Router();
  router.use("/appointments", appointmentAccess);
  router.use("/doctors/by-department", appointmentAccess);
  router.use("/departments", appointmentAccess);

  router.get("/appointments/dashboard", controller.dashboard);
  router.get("/appointments/context", controller.context);
  router.get("/appointments/today", controller.today);
  router.get("/appointments/available-slots", controller.availableSlots);
  router.get("/appointments/schedules", controller.schedules);
  router.put("/appointments/schedules", controller.saveSchedules);
  router.get("/appointments", controller.list);
  router.post("/appointments", controller.create);
  router.get("/appointments/:id", controller.get);
  router.put("/appointments/:id/status", controller.status);
  router.put("/appointments/:id/reschedule", controller.update);
  router.put("/appointments/:id", controller.update);
  router.delete("/appointments/:id", controller.remove);
  router.get("/doctors/by-department", controller.doctors);
  router.get("/departments", controller.departments);
  return router;
}

module.exports = createAppointmentRouter;
