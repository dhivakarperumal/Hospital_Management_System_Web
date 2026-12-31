require("dotenv").config();

const cors = require("cors");
const express = require("express");
const jwt = require("jsonwebtoken");
const path = require("node:path");
const { createPool, initializeDatabase } = require("./src/modules/db");
const { createAuthService } = require("./src/modules/authService");
const { createAuthController } = require("./src/controllers/authController");
const createAuthRouter = require("./src/routers/authRouter");
const createUserRouter = require("./src/routers/userRouter");
const { createUploadRouter, uploadsDirectory } = require("./src/routers/uploadRouter");
const { createHospitalService } = require("./src/modules/hospitalService");
const { createHospitalController } = require("./src/controllers/hospitalController");
const createHospitalRouter = require("./src/routers/hospitalRouter");
const { createSubscriptionPlanService } = require("./src/modules/subscriptionPlanService");
const { createSubscriptionPlanController } = require("./src/controllers/subscriptionPlanController");
const createSubscriptionPlanRouter = require("./src/routers/subscriptionPlanRouter");
const { createPaymentService } = require("./src/modules/paymentService");
const { createPaymentController } = require("./src/controllers/paymentController");
const createPaymentRouter = require("./src/routers/paymentRouter");
const { createEmployeeService } = require("./src/modules/employeeService");
const { createEmployeeController } = require("./src/controllers/employeeController");
const createEmployeeRouter = require("./src/routers/employeeRouter");
const { createPatientService } = require("./src/modules/patientService");
const { createPatientController } = require("./src/controllers/patientController");
const { createPatientStatusService } = require("./src/modules/patientStatusService");
const { createPatientStatusController } = require("./src/controllers/patientStatusController");
const createPatientStatusRouter = require("./src/routers/patientStatusRouter");
const { createLabTestService } = require("./src/modules/labTestService");
const { createLabTestController } = require("./src/controllers/labTestController");
const createLabTestRouter = require("./src/routers/labTestRouter");
const { createLabTestsService } = require("./src/modules/labTestsService");
const { createLabTestsController } = require("./src/controllers/labTestsController");
const createLabTestsRouter = require("./src/routers/labTestsRouter");
const { createLabCodeSettingsService } = require("./src/modules/labCodeSettingsService");
const { createLabCodeSettingsController } = require("./src/controllers/labCodeSettingsController");
const createLabCodeSettingsRouter = require("./src/routers/labCodeSettingsRouter");
const { createAdminCodeSettingsService } = require("./src/modules/adminCodeSettingsService");
const { createAdminCodeSettingsController } = require("./src/controllers/adminCodeSettingsController");
const createAdminCodeSettingsRouter = require("./src/routers/adminCodeSettingsRouter");
const { createAppointmentService } = require("./src/modules/appointmentService");
const { createAppointmentController } = require("./src/controllers/appointmentController");
const createAppointmentRouter = require("./src/routers/appointmentRouter");
const { createAppointmentAccess } = require("./src/routers/appointmentAccess");
const createOnlineAppointmentRouter = require("./src/routers/onlineAppointmentRouter");
const createPatientRouter = require("./src/routers/patientRouter");
const createAdminDashboardRouter = require("./src/routers/adminDashboardRouter");
const createSuperDashboardRouter = require("./src/routers/superDashboardRouter");
const createAdminSettingsRouter = require("./src/routers/adminSettingsRouter");
const { createMedicineCategoryService } = require("./src/modules/medicineCategoryService");
const { createMedicineCategoryController } = require("./src/controllers/medicineCategoryController");
const createMedicineCategoryRouter = require("./src/routers/medicineCategoryRouter");
const { createMedicineTypeService } = require("./src/modules/medicineTypeService");
const { createMedicineTypeController } = require("./src/controllers/medicineTypeController");
const createMedicineTypeRouter = require("./src/routers/medicineTypeRouter");
const { createMedicineService } = require("./src/modules/medicineService");
const { createMedicineController } = require("./src/controllers/medicineController");
const createMedicineRouter = require("./src/routers/medicineRouter");
const { createPrescriptionService } = require("./src/modules/prescriptionService");
const { createPrescriptionController } = require("./src/controllers/prescriptionController");
const createPrescriptionRouter = require("./src/routers/prescriptionRouter");
const { createDoctorPrescriptionService } = require("./src/modules/doctorPrescriptionService");
const { createDoctorPrescriptionController } = require("./src/controllers/doctorPrescriptionController");
const createDoctorPrescriptionRouter = require("./src/routers/doctorPrescriptionRouter");
const { createDoctorTreatmentService } = require("./src/modules/doctorTreatmentService");
const { createDoctorTreatmentController } = require("./src/controllers/doctorTreatmentController");
const createDoctorTreatmentRouter = require("./src/routers/doctorTreatmentRouter");
const { createPharmacyOrderService } = require("./src/modules/pharmacyOrderService");
const { createPharmacyOrderController } = require("./src/controllers/pharmacyOrderController");
const createPharmacyOrderRouter = require("./src/routers/pharmacyOrderRouter");
const { createPharmacistCodeSettingsService } = require("./src/modules/pharmacistCodeSettingsService");
const { createPharmacistCodeSettingsController } = require("./src/controllers/pharmacistCodeSettingsController");
const createPharmacistCodeSettingsRouter = require("./src/routers/pharmacistCodeSettingsRouter");
const { createPharmacistReceiptSettingsService } = require("./src/modules/pharmacistReceiptSettingsService");
const { createPharmacistReceiptSettingsController } = require("./src/controllers/pharmacistReceiptSettingsController");
const createPharmacistReceiptSettingsRouter = require("./src/routers/pharmacistReceiptSettingsRouter");
const { createFinanceService } = require("./src/modules/financeService");
const { createFinanceController } = require("./src/controllers/financeController");
const createFinanceRouter = require("./src/routers/financeRouter");
const { createBillingService } = require("./src/modules/billingService");
const { createBillingController } = require("./src/controllers/billingController");
const createBillingRouter = require("./src/routers/billingRouter");
const { createBillingAccess } = require("./src/routers/billingAccess");
const { createSalaryService } = require("./src/modules/salaryService");
const { createSalaryController } = require("./src/controllers/salaryController");
const createSalaryRouter = require("./src/routers/salaryRouter");
const { createAttendanceService } = require("./src/modules/attendanceService");
const { createAttendanceController } = require("./src/controllers/attendanceController");
const createAttendanceRouter = require("./src/routers/attendanceRouter");
const { createEquipmentService } = require("./src/modules/equipmentService");
const { createEquipmentController } = require("./src/controllers/equipmentController");
const createEquipmentRouter = require("./src/routers/equipmentRouter");
const { createEquipmentAccess } = require("./src/routers/equipmentAccess");
const { createEquipmentRequestService } = require("./src/modules/equipmentRequestService");
const { createEquipmentRequestController } = require("./src/controllers/equipmentRequestController");
const createEquipmentRequestRouter = require("./src/routers/equipmentRequestRouter");
const { createRoomBedService } = require("./src/modules/roomBedService");
const { createRoomBedController } = require("./src/controllers/roomBedController");
const createRoomBedRouter = require("./src/routers/roomBedRouter");
const { createLeaveManagementService } = require("./src/modules/leaveManagementService");
const { createLeaveManagementController } = require("./src/controllers/leaveManagementController");
const createLeaveManagementRouter = require("./src/routers/leaveManagementRouter");

const port = Number(process.env.PORT || 5000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`Invalid PORT value: ${process.env.PORT}`);
}

const pool = createPool();
const app = express();
const authService = createAuthService(pool);
const authController = createAuthController(authService);
const hospitalService = createHospitalService(pool);
const hospitalController = createHospitalController(hospitalService);
const subscriptionPlanService = createSubscriptionPlanService(pool);
const subscriptionPlanController = createSubscriptionPlanController(subscriptionPlanService);
const paymentService = createPaymentService(pool);
const paymentController = createPaymentController(paymentService);
const adminCodeSettingsService = createAdminCodeSettingsService(pool);
const adminCodeSettingsController = createAdminCodeSettingsController(adminCodeSettingsService);
const employeeService = createEmployeeService(pool, adminCodeSettingsService);
const employeeController = createEmployeeController(employeeService);
const patientService = createPatientService(pool, adminCodeSettingsService);
const patientController = createPatientController(patientService);
const patientStatusService = createPatientStatusService(pool);
const patientStatusController = createPatientStatusController(patientStatusService);
const labCodeSettingsService = createLabCodeSettingsService(pool);
const labCodeSettingsController = createLabCodeSettingsController(labCodeSettingsService);
const labTestService = createLabTestService(pool, labCodeSettingsService, adminCodeSettingsService);
const labTestController = createLabTestController(labTestService);
const labTestsService = createLabTestsService(pool, labCodeSettingsService, adminCodeSettingsService);
const labTestsController = createLabTestsController(labTestsService);
const pharmacistCodeSettingsService = createPharmacistCodeSettingsService(pool);
const pharmacistCodeSettingsController = createPharmacistCodeSettingsController(pharmacistCodeSettingsService);
const pharmacistReceiptSettingsService = createPharmacistReceiptSettingsService(pool, pharmacistCodeSettingsService);
const pharmacistReceiptSettingsController = createPharmacistReceiptSettingsController(pharmacistReceiptSettingsService);
const medicineCategoryService = createMedicineCategoryService(pool, pharmacistCodeSettingsService, adminCodeSettingsService);
const medicineCategoryController = createMedicineCategoryController(medicineCategoryService);
const medicineTypeService = createMedicineTypeService(pool, pharmacistCodeSettingsService, adminCodeSettingsService);
const medicineTypeController = createMedicineTypeController(medicineTypeService);
const medicineService = createMedicineService(pool, pharmacistCodeSettingsService, adminCodeSettingsService);
const medicineController = createMedicineController(medicineService);
const prescriptionService = createPrescriptionService(pool, pharmacistCodeSettingsService, adminCodeSettingsService);
const prescriptionController = createPrescriptionController(prescriptionService);
const doctorPrescriptionService = createDoctorPrescriptionService(pool);
const doctorPrescriptionController = createDoctorPrescriptionController(doctorPrescriptionService);
const doctorTreatmentService = createDoctorTreatmentService(pool);
const doctorTreatmentController = createDoctorTreatmentController(doctorTreatmentService);
const pharmacyOrderService = createPharmacyOrderService(pool, pharmacistCodeSettingsService, adminCodeSettingsService);
const pharmacyOrderController = createPharmacyOrderController(pharmacyOrderService);
const financeService = createFinanceService(pool, adminCodeSettingsService);
const financeController = createFinanceController(financeService);
const billingService = createBillingService(pool, adminCodeSettingsService);
const billingController = createBillingController(billingService);
const billingAccess = createBillingAccess(pool);
const salaryService = createSalaryService(pool, adminCodeSettingsService);
const salaryController = createSalaryController(salaryService);
const attendanceService = createAttendanceService(pool, adminCodeSettingsService);
const attendanceController = createAttendanceController(attendanceService);
const appointmentService = createAppointmentService(pool, adminCodeSettingsService);
const appointmentController = createAppointmentController(appointmentService);
const appointmentAccess = createAppointmentAccess(pool);
const equipmentService = createEquipmentService(pool, adminCodeSettingsService);
const equipmentController = createEquipmentController(equipmentService);
const equipmentAccess = createEquipmentAccess(pool);
const equipmentRequestService = createEquipmentRequestService(pool, adminCodeSettingsService);
const equipmentRequestController = createEquipmentRequestController(equipmentRequestService);
const roomBedService = createRoomBedService(pool, adminCodeSettingsService);
const roomBedController = createRoomBedController(roomBedService);
const leaveManagementService = createLeaveManagementService(pool, adminCodeSettingsService);
const leaveManagementController = createLeaveManagementController(leaveManagementService);

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(uploadsDirectory, { dotfiles: "deny", index: false }));
app.get("/api/health", async (request, response) => {
  try {
    await pool.query("SELECT 1");
    response.json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Database health check failed:", error);
    response.status(503).json({ status: "error", database: "unavailable" });
  }
});
app.use("/api/auth", createAuthRouter(authController));
app.use("/api/users", createUserRouter(authService));
app.use("/api/auth/users", createUserRouter(authService));
app.use("/api", createUploadRouter(authService, appointmentAccess, equipmentAccess));
app.use("/api", createSubscriptionPlanRouter(subscriptionPlanController));
app.use("/api", createHospitalRouter(hospitalController));
app.use("/api", createPaymentRouter(paymentController));
app.use("/api", createEmployeeRouter(employeeController));
app.use("/api", createPatientRouter(patientController, appointmentAccess));
app.use("/api", createPatientStatusRouter(patientStatusController, appointmentAccess));
app.use("/api", createLabTestRouter(labTestController, pool));
app.use("/api", createLabTestsRouter(labTestsController));
app.use("/api", createLabCodeSettingsRouter(labCodeSettingsController));
app.use("/api", createAdminCodeSettingsRouter(adminCodeSettingsController));
app.use("/api", createAppointmentRouter(appointmentController, appointmentAccess));
app.use("/api", createOnlineAppointmentRouter(appointmentController));
app.use("/api", createAdminDashboardRouter(pool));
app.use("/api", createSuperDashboardRouter(pool));
app.use("/api", createAdminSettingsRouter(pool));
app.use("/api", createMedicineCategoryRouter(medicineCategoryController));
app.use("/api", createMedicineTypeRouter(medicineTypeController));
app.use("/api", createMedicineRouter(medicineController));
app.use("/api", createPrescriptionRouter(prescriptionController));
app.use("/api", createDoctorPrescriptionRouter(doctorPrescriptionController));
app.use("/api", createDoctorTreatmentRouter(doctorTreatmentController));
app.use("/api", createPharmacyOrderRouter(pharmacyOrderController));
app.use("/api", createPharmacistCodeSettingsRouter(pharmacistCodeSettingsController));
app.use("/api", createPharmacistReceiptSettingsRouter(pharmacistReceiptSettingsController));
app.use("/api", createFinanceRouter(financeController));
app.use("/api", createBillingRouter(billingController, billingAccess));
app.use("/api", createSalaryRouter(salaryController));
app.use("/api", createAttendanceRouter(attendanceController));
app.use("/api", createLeaveManagementRouter(leaveManagementController));
app.use("/api", createEquipmentRouter(equipmentController, equipmentAccess));
app.use("/api", createEquipmentRequestRouter(equipmentRequestController, equipmentAccess));
app.use("/api", createRoomBedRouter(roomBedController, equipmentAccess));

const DEFAULT_CODE_SETTINGS = {
  superadmin: {
    shopPrefix: "MM",
    separator: "-",
    codes: {
      branch: { prefix: "BR", digits: 3 },
      customer: { prefix: "CU", digits: 4 },
      material: { prefix: "MA", digits: 3 },
      sale: { prefix: "SL", digits: 4 },
    },
  },
  admin: {
    shopPrefix: "MM",
    separator: "-",
    codes: {
      vehicle: { prefix: "VE", digits: 3 },
      booking: { prefix: "BK", digits: 4 },
      customer: { prefix: "CU", digits: 4 },
      category: { prefix: "CA", digits: 3 },
      driver: { prefix: "ST", digits: 3 },
      expense: { prefix: "EX", digits: 3 },
      banner: { prefix: "BN", digits: 3 },
      video: { prefix: "VD", digits: 3 },
      review: { prefix: "RV", digits: 3 },
    },
  },
};

function requireCodeSettingsAuth(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to manage code settings." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

app.get("/api/code-settings", requireCodeSettingsAuth, async (request, response, next) => {
  try {
    const scope = request.query.scope === "superadmin" ? "superadmin" : "admin";
    if (scope === "superadmin" && request.auth.role !== "superadmin") {
      return response.status(403).json({ message: "Super Admin access is required." });
    }
    const [rows] = await pool.execute(
      "SELECT shop_prefix, separator_value, codes FROM code_settings WHERE scope = ? LIMIT 1",
      [scope],
    );
    if (!rows[0]) {
      return response.json(DEFAULT_CODE_SETTINGS[scope]);
    }
    const codes = typeof rows[0].codes === "string" ? JSON.parse(rows[0].codes) : rows[0].codes;
    return response.json({
      shopPrefix: rows[0].shop_prefix,
      separator: rows[0].separator_value,
      codes,
    });
  } catch (error) {
    return next(error);
  }
});

app.put("/api/code-settings", requireCodeSettingsAuth, async (request, response, next) => {
  try {
    const scope = request.query.scope === "superadmin" ? "superadmin" : "admin";
    if (scope === "superadmin" && request.auth.role !== "superadmin") {
      return response.status(403).json({ message: "Super Admin access is required." });
    }
    const shopPrefix = String(request.body?.shopPrefix || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    const separator = ["-", "_", "/"].includes(request.body?.separator) ? request.body.separator : "-";
    if (!shopPrefix) {
      return response.status(400).json({ message: "Brand prefix is required." });
    }
    const codes = request.body?.codes && typeof request.body.codes === "object"
      ? request.body.codes
      : {};
    await pool.execute(
      `INSERT INTO code_settings (scope, shop_prefix, separator_value, codes)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE shop_prefix = VALUES(shop_prefix), separator_value = VALUES(separator_value), codes = VALUES(codes)`,
      [scope, shopPrefix, separator, JSON.stringify(codes)],
    );
    return response.json({ shopPrefix, separator, codes });
  } catch (error) {
    return next(error);
  }
});

app.use((error, request, response, next) => {
  console.error("Backend request failed:", error);
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500
    ? error.status
    : 500;
  response.status(status).json({ message: status === 500 ? "Internal server error." : error.message });
});

async function start() {
  try {
    await initializeDatabase(pool);

    app.listen(port, () => {
      console.log(`Backend listening on http://localhost:${port} (database connected)`);
    });
  } catch (error) {
    console.error("Could not initialize the configured MySQL database:", error);
    await pool.end();
    process.exitCode = 1;
  }
}

if (require.main === module) {
  start();
}

module.exports = { app, start };
