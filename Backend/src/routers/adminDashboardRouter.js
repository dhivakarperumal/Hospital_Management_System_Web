const express = require("express");
const jwt = require("jsonwebtoken");
const { requireDoctor } = require("./doctorAccess");
const {
  EXPLICIT_DOCTOR_ASSIGNMENT,
  explicitDoctorAssignmentValues,
} = require("../modules/patientAssignment");

function requireAdmin(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to access the admin dashboard." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    if (!["admin", "superadmin"].includes(String(request.auth.role || "").toLowerCase())) {
      return response.status(403).json({ message: "Admin access is required." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function safeJson(value) {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

function buildLastSixMonths() {
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = date.toISOString().slice(0, 7);
    const label = date.toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });
    months.push({ key, label, amount: 0 });
  }
  return months;
}

function daysRemaining(endDateStr) {
  if (!endDateStr) return null;
  const todayStr = new Date().toISOString().slice(0, 10);
  const endMs = Date.parse(`${endDateStr}T00:00:00.000Z`);
  const todayMs = Date.parse(`${todayStr}T00:00:00.000Z`);
  if (!Number.isFinite(endMs) || !Number.isFinite(todayMs)) return null;
  return Math.ceil((endMs - todayMs) / 86400000);
}

function emptyHospitalMetrics() {
  return {
    totalPatients: 0,
    totalDoctors: 0,
    totalStaff: 0,
    totalNurses: 0,
    totalAppointments: 0,
    todaysAppointments: 0,
    pendingAppointments: 0,
    completedAppointments: 0,
    totalAdmissions: 0,
    todaysAdmissions: 0,
    totalDischarges: 0,
    totalBeds: 0,
    availableBeds: 0,
    occupiedBeds: 0,
    emergencyPatients: 0,
    totalRevenue: 0,
    todaysRevenue: 0,
    pendingPayments: 0,
    totalBills: 0,
    pendingBills: 0,
    totalPharmacySales: 0,
    totalLabTests: 0,
    pendingLabReports: 0,
  };
}

function createAdminDashboardRouter(pool) {
  const router = express.Router();

  router.get("/doctor/dashboard", requireDoctor, async (request, response, next) => {
    try {
      const [users] = await pool.execute(
        `SELECT u.user_id, u.hospital_id, u.username,
                COALESCE(NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''), u.username) AS doctor_name
         FROM users u
         LEFT JOIN hospital_employees e ON e.user_id = u.id
         WHERE u.user_id = ? AND LOWER(u.role) = 'doctor' LIMIT 1`,
        [request.auth.user_id],
      );
      const doctor = users[0];
      if (!doctor) {
        return response.status(401).json({ message: "The doctor account was not found." });
      }
      if (!doctor.hospital_id) {
        return response.status(403).json({ message: "Your doctor account is not associated with a hospital branch." });
      }

      const [branches] = await pool.execute(
        "SELECT shop_name FROM hospital_branches WHERE id = ? LIMIT 1",
        [doctor.hospital_id],
      );
      if (!branches[0]) {
        return response.status(403).json({ message: "Your assigned hospital branch was not found." });
      }

      const [[summary]] = await pool.execute(
        `SELECT COUNT(*) AS totalAppointments,
                COALESCE(SUM(appointment_date = CURRENT_DATE AND status <> 'Cancelled'), 0) AS today,
                COALESCE(SUM(appointment_date > CURRENT_DATE
                  AND status NOT IN ('Cancelled', 'Completed', 'No-Show')), 0) AS upcoming,
                COALESCE(SUM(status = 'Confirmed'), 0) AS confirmed,
                COALESCE(SUM(status IN ('Checked-In', 'Waiting', 'In Consultation')), 0) AS waiting,
                COUNT(DISTINCT CASE
                  WHEN appointment_date = CURRENT_DATE
                    AND status IN ('Checked-In', 'Waiting', 'In Consultation')
                  THEN patient_id END) AS waitingPatients,
                COALESCE(SUM(status = 'Completed'), 0) AS completed,
                COALESCE(SUM(status = 'Cancelled'), 0) AS cancelled,
                COALESCE(SUM(status = 'No-Show'), 0) AS noShow
         FROM appointments
         WHERE hospital_id = ? AND branch_id = ? AND doctor_id = ?`,
        [doctor.hospital_id, doctor.hospital_id, doctor.user_id],
      );
      const metrics = Object.fromEntries(
        Object.entries(summary).map(([key, value]) => [key, Number(value) || 0]),
      );
      const [[clinicalSummary]] = await pool.execute(
        `SELECT
           (SELECT COUNT(*)
            FROM doctor_prescriptions dp
            WHERE dp.hospital_id = ? AND dp.doctor_id = ?
              AND dp.prescription_date = CURRENT_DATE) AS prescriptionsToday,
           (SELECT COUNT(*)
            FROM lab_test_reports r
            INNER JOIN lab_test_assignment_items i
              ON i.id = r.assignment_item_id AND i.hospital_id = r.hospital_id
            INNER JOIN lab_test_assignments a
              ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
            WHERE r.hospital_id = ? AND a.doctor_id = ?
              AND r.doctor_review_status = 'Pending') AS pendingLabReports`,
        [doctor.hospital_id, doctor.user_id, doctor.hospital_id, doctor.user_id],
      );
      metrics.prescriptionsToday = Number(clinicalSummary.prescriptionsToday) || 0;
      metrics.pendingLabReports = Number(clinicalSummary.pendingLabReports) || 0;

      const [[assignedCount]] = await pool.execute(
        `SELECT COUNT(*) AS count
         FROM patients p
         WHERE p.hospital_id = ? AND ${EXPLICIT_DOCTOR_ASSIGNMENT}`,
        [doctor.hospital_id, ...explicitDoctorAssignmentValues(doctor)],
      );
      const [assignedPatients] = await pool.execute(
        `SELECT p.patient_uuid AS id, p.patient_code AS patientCode,
                p.first_name AS firstName, p.last_name AS lastName,
                p.mobile_number AS mobileNumber,
                JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.department')) AS department,
                p.created_at AS createdAt
         FROM patients p
         WHERE p.hospital_id = ? AND ${EXPLICIT_DOCTOR_ASSIGNMENT}
         ORDER BY p.created_at DESC
         LIMIT 100`,
        [doctor.hospital_id, ...explicitDoctorAssignmentValues(doctor)],
      );

      return response.json({
        data: {
          doctor: { name: doctor.doctor_name },
          branch: { name: branches[0].shop_name },
          metrics,
          assignedPatients,
          assignedPatientCount: Number(assignedCount.count) || 0,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/admin/dashboard", requireAdmin, async (request, response, next) => {
    try {
      const userId = request.auth.id;
      const [userRows] = await pool.execute(
        "SELECT hospital_id FROM users WHERE id = ? LIMIT 1",
        [userId],
      );
      const linkedHospitalId = userRows[0]?.hospital_id || null;
      const [branchRows] = await pool.execute(
        `SELECT
           h.id,
           h.shop_code,
           h.shop_name,
           h.owner_name,
           h.mobile,
           h.email,
           h.gst_number,
           h.address,
           h.city,
           h.district,
           h.state,
           h.pincode,
           h.status,
           h.approval_status,
           h.plan_id,
           h.subscription_duration,
           DATE_FORMAT(h.subscription_start_date, '%Y-%m-%d') AS subscription_start_date,
           DATE_FORMAT(h.subscription_end_date, '%Y-%m-%d') AS subscription_end_date,
           h.subscription_status,
           h.created_at,
           p.plan_code,
           p.plan_name,
           p.plan_type,
           p.max_branches,
           p.max_staff,
           p.max_users,
           p.max_products,
           p.max_monthly_invoices,
           p.features
         FROM hospital_branches h
         LEFT JOIN subscription_plans p ON p.id = h.plan_id
         WHERE h.owner_user_id = ? OR h.id = ?
         ORDER BY CASE WHEN h.id = ? THEN 0 ELSE 1 END, h.id DESC
         LIMIT 1`,
        [userId, linkedHospitalId, linkedHospitalId],
      );

      const branchRow = branchRows[0] || null;
      const months = buildLastSixMonths();
      if (!branchRow) {
        return response.json({
          data: {
            branch: null,
            plan: null,
            subscription: {
              status: "none",
              duration: null,
              startDate: null,
              endDate: null,
              daysRemaining: null,
              isLifetime: false,
            },
            summary: {
              totalPayments: 0,
              paidPayments: 0,
              pendingPayments: 0,
              failedPayments: 0,
              totalPaidAmount: 0,
              pendingAmount: 0,
            },
            hospitalMetrics: emptyHospitalMetrics(),
            monthlyPayments: months.map(({ label, amount }) => ({ label, amount })),
            recentPayments: [],
          },
        });
      }

      const [payments] = await pool.execute(
        `SELECT
           hp.id,
           hp.subscription_duration,
           hp.amount,
           hp.payment_status,
           hp.payment_method,
           hp.transaction_id,
           hp.verification_remarks,
           hp.verified_at,
           hp.created_at,
           p.plan_name
         FROM hospital_subscription_payments hp
         LEFT JOIN subscription_plans p ON p.id = hp.plan_id
         WHERE hp.branch_id = ?
         ORDER BY hp.created_at DESC, hp.id DESC`,
        [branchRow.id],
      );

      const monthMap = new Map(months.map((item) => [item.key, item]));
      const summary = {
        totalPayments: payments.length,
        paidPayments: 0,
        pendingPayments: 0,
        failedPayments: 0,
        totalPaidAmount: 0,
        pendingAmount: 0,
      };

      for (const payment of payments) {
        const amount = Number(payment.amount || 0);
        const status = String(payment.payment_status || "").toLowerCase();
        if (status === "paid") {
          summary.paidPayments += 1;
          summary.totalPaidAmount += amount;
          const paidDate = payment.verified_at || payment.created_at;
          if (paidDate) {
            const key = new Date(paidDate).toISOString().slice(0, 7);
            const bucket = monthMap.get(key);
            if (bucket) bucket.amount += amount;
          }
        } else if (status === "pending") {
          summary.pendingPayments += 1;
          summary.pendingAmount += amount;
        } else if (status === "failed") {
          summary.failedPayments += 1;
        }
      }

      const isLifetime = branchRow.plan_type === "lifetime" || branchRow.subscription_duration === "lifetime";
      const remaining = isLifetime ? null : daysRemaining(branchRow.subscription_end_date);
      const effectiveSubStatus = !isLifetime && remaining !== null && remaining < 0
        ? "expired"
        : String(branchRow.subscription_status || "pending").toLowerCase();

      return response.json({
        data: {
          branch: {
            id: branchRow.id,
            code: branchRow.shop_code,
            name: branchRow.shop_name,
            managerName: branchRow.owner_name,
            mobile: branchRow.mobile,
            email: branchRow.email,
            gstNumber: branchRow.gst_number,
            address: branchRow.address,
            city: branchRow.city,
            district: branchRow.district,
            state: branchRow.state,
            pincode: branchRow.pincode,
            status: branchRow.status,
            approvalStatus: branchRow.approval_status,
            createdAt: branchRow.created_at,
          },
          plan: branchRow.plan_id
            ? {
                id: branchRow.plan_id,
                code: branchRow.plan_code,
                name: branchRow.plan_name,
                type: branchRow.plan_type,
                maxBranches: branchRow.max_branches,
                maxStaff: branchRow.max_staff,
                maxUsers: branchRow.max_users,
                maxProducts: branchRow.max_products,
                maxMonthlyInvoices: branchRow.max_monthly_invoices,
                features: safeJson(branchRow.features),
              }
            : null,
          subscription: {
            status: effectiveSubStatus,
            duration: branchRow.subscription_duration,
            startDate: branchRow.subscription_start_date,
            endDate: isLifetime ? null : branchRow.subscription_end_date,
            daysRemaining: remaining,
            isLifetime,
          },
          summary,
          hospitalMetrics: emptyHospitalMetrics(),
          monthlyPayments: months.map(({ label, amount }) => ({ label, amount })),
          recentPayments: payments.slice(0, 8).map((payment) => ({
            id: payment.id,
            paymentId: `PAY-${payment.id}`,
            planName: payment.plan_name || branchRow.plan_name || "Subscription Plan",
            duration: payment.subscription_duration || "—",
            amount: Number(payment.amount || 0),
            status: String(payment.payment_status || "pending").toLowerCase(),
            method: payment.payment_method ? String(payment.payment_method).toUpperCase() : "—",
            transactionId: payment.transaction_id || "—",
            date: payment.verified_at || payment.created_at,
          })),
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createAdminDashboardRouter;
