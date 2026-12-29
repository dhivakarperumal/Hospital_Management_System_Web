const express = require("express");
const jwt = require("jsonwebtoken");

function requireAttendanceAuth(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to access attendance." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function createAttendanceRouter(attendanceController) {
  const router = express.Router();

  router.get("/attendance/location", requireAttendanceAuth, attendanceController.location);
  router.get("/attendance/summary", requireAttendanceAuth, attendanceController.summary);
  router.get("/attendance/me", requireAttendanceAuth, attendanceController.myAttendance);
  router.get("/attendance/by-employee", requireAttendanceAuth, attendanceController.getByEmployeeDate);
  router.post("/attendance", requireAttendanceAuth, attendanceController.save);
  router.post("/attendance/clock-in", requireAttendanceAuth, attendanceController.clockIn);
  router.put("/attendance/break-start", requireAttendanceAuth, attendanceController.breakStart);
  router.put("/attendance/break-end", requireAttendanceAuth, attendanceController.breakEnd);
  router.put("/attendance/clock-out", requireAttendanceAuth, attendanceController.clockOut);
  router.get("/attendance/:employeeId", requireAttendanceAuth, attendanceController.employeeAttendance);

  return router;
}

module.exports = createAttendanceRouter;
