const express = require("express");
const multer = require("multer");
const jwt = require("jsonwebtoken");
const { requireDoctor } = require("./doctorAccess");

const LAB_EMPLOYEE_CONDITION = `(
  LOWER(TRIM(e.role)) IN ('lab technician', 'lab_technician', 'laboratory technician')
  OR LOWER(TRIM(e.login_role)) IN ('lab technician', 'lab_technician', 'laboratory technician')
  OR LOWER(TRIM(u.role)) IN ('lab technician', 'lab_technician', 'laboratory technician')
  OR LOWER(TRIM(e.designation)) LIKE '%lab%'
)`;

function requireAuthentication(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to access lab test assignments." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    if (!request.auth.user_id) {
      return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function requireLabEmployee(pool) {
  return async (request, response, next) => {
    try {
      const [employees] = await pool.execute(
        `SELECT e.id
         FROM users u
         INNER JOIN hospital_employees e ON e.user_id = u.id
         WHERE u.user_id = ? AND u.status = 'active'
           AND e.account_status = 'active' AND LOWER(e.employment_status) = 'active'
           AND e.deleted_at IS NULL AND ${LAB_EMPLOYEE_CONDITION}
         LIMIT 1`,
        [request.auth.user_id],
      );
      if (!employees[0]) {
        return response.status(403).json({ message: "An active lab employee account is required." });
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

function parseReportUpload(request, response, next) {
  const parser = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    fileFilter(uploadRequest, file, callback) {
      if (file.mimetype !== "application/pdf") {
        return callback(new Error("Upload the lab report as a PDF document."));
      }
      return callback(null, true);
    },
  }).single("report");
  parser(request, response, (error) => {
    if (error) {
      const status = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      return response.status(status).json({ message: error.message });
    }
    if (!request.file) return response.status(400).json({ message: "Select a PDF lab report to upload." });
    return next();
  });
}

function createLabTestRouter(controller, pool) {
  const router = express.Router();
  const requireLab = requireLabEmployee(pool);

  router.get("/lab-tests/list", requireDoctor, controller.tests);
  router.get("/lab-tests/employees", requireDoctor, controller.employees);
  router.post("/lab-tests/assign", requireDoctor, controller.assign);
  router.get("/lab-tests/doctor/assigned", requireDoctor, controller.doctorAssignments);
  router.get("/lab-tests/doctor/patients/:patientId", requireDoctor, controller.patient);
  router.get("/lab-tests/superadmin/assignments", requireAuthentication, controller.superAdminAssignments);
  router.get("/lab-tests/employee/dashboard", requireAuthentication, requireLab, controller.employeeDashboard);
  router.get("/lab-tests/employee/assigned", requireAuthentication, requireLab, controller.employeeAssignments);
  router.get("/lab-tests/hospital/patients", requireAuthentication, requireLab, controller.hospitalPatients);
  router.get("/lab-tests/hospital/doctors", requireAuthentication, requireLab, controller.hospitalDoctors);
  router.post("/lab-tests/employee/manual-assignment", requireAuthentication, requireLab, controller.createEmployeeAssignment);
  router.get("/lab-tests/admin/assigned", requireAuthentication, controller.employeeAssignments);
  router.put("/lab-tests/:id/status", requireAuthentication, controller.status);
  router.post("/lab-tests/:id/collect-sample", requireAuthentication, requireLab, controller.collectSample);
  router.post("/lab-tests/:id/result", requireAuthentication, requireLab, controller.saveResult);
  router.post("/lab-tests/:id/payment", requireAuthentication, requireLab, controller.recordPayment);
  router.post("/lab-tests/:id/handover", requireAuthentication, requireLab, controller.handover);
  router.get("/lab-tests/:id/sample-record", requireAuthentication, controller.sampleRecord);
  router.get("/lab-tests/patient-portal/reports", controller.patientPortalReports);
  router.post("/lab-tests/report-group", requireAuthentication, requireLab, parseReportUpload, controller.uploadGroupReport);
  router.post("/lab-tests/:id/report", requireAuthentication, requireLab, parseReportUpload, controller.uploadReport);
  router.get("/lab-tests/:id/report", requireAuthentication, controller.report);
  router.put("/lab-tests/:id/review", requireDoctor, controller.review);
  return router;
}

module.exports = createLabTestRouter;
