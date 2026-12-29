const express = require("express");
const jwt = require("jsonwebtoken");

function requireCustomer(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in with a patient account to book online." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    if (!request.auth.user_id) {
      return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
    }
    if (String(request.auth.role || "").toLowerCase() !== "customer") {
      return response.status(403).json({ message: "Online appointment booking is available to patient accounts." });
    }
    return next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return response.status(401).json({ message: "The access token is invalid or expired." });
    }
    return next(error);
  }
}

function createOnlineAppointmentRouter(controller) {
  const router = express.Router();
  router.get("/customer/appointment-booking/hospitals", requireCustomer, controller.onlineHospitals);
  router.get("/customer/appointment-booking/departments", requireCustomer, controller.onlineDepartments);
  router.get("/customer/appointment-booking/doctors", requireCustomer, controller.onlineDoctors);
  router.get("/customer/appointment-booking/slots", requireCustomer, controller.onlineSlots);
  router.post("/customer/appointments", requireCustomer, controller.createOnline);
  return router;
}

module.exports = createOnlineAppointmentRouter;
