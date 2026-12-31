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

function parseJsonArray(value, label) {
  let records = value;
  if (Buffer.isBuffer(records)) records = records.toString("utf8");
  if (typeof records === "string") {
    try {
      records = JSON.parse(records);
    } catch {
      throw new Error(`Stored billing ${label} data is not valid JSON.`);
    }
  }
  if (records === null || records === undefined) return [];
  if (!Array.isArray(records)) throw new Error(`Stored billing ${label} data must be an array.`);
  return records;
}

function dateKey(value) {
  if (!value) return null;
  if (typeof value === "string") {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

function moneyToCents(value, label) {
  const amount = Number(value);
  const cents = Math.round(amount * 100);
  if (!Number.isFinite(amount) || !Number.isSafeInteger(cents)) {
    throw new Error(`Stored ${label} amount is invalid.`);
  }
  return cents;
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
            FROM lab_sample_records r
            WHERE r.hospital_id = ? AND r.doctor_uuid = ?
              AND r.report_file IS NOT NULL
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
           h.hospital_uuid,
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

      const [[patientMetrics], [staffMetrics], [appointmentMetrics], [admissionMetrics], [bedMetrics], [billingMetrics], [billingPaymentRows], [pharmacyMetrics], [pharmacyPaymentRows], [labMetrics], [todayRows]] = await Promise.all([
        pool.execute(
          "SELECT COUNT(*) AS totalPatients FROM patients WHERE hospital_id = ?",
          [branchRow.id],
        ),
        pool.execute(
          `SELECT
             COUNT(*) AS totalStaff,
             COALESCE(SUM(LOWER(TRIM(role)) = 'doctor'), 0) AS totalDoctors,
             COALESCE(SUM(LOWER(TRIM(role)) = 'nurse'), 0) AS totalNurses
           FROM hospital_employees
           WHERE created_by = ? AND deleted_at IS NULL`,
          [request.auth.user_id],
        ),
        pool.execute(
          `SELECT
             COUNT(*) AS totalAppointments,
             COALESCE(SUM(appointment_date = CURRENT_DATE AND LOWER(status) <> 'cancelled'), 0) AS todaysAppointments,
             COALESCE(SUM(LOWER(status) NOT IN ('cancelled', 'completed', 'no-show', 'checked-in', 'waiting', 'in consultation')), 0) AS pendingAppointments,
             COALESCE(SUM(LOWER(status) = 'completed'), 0) AS completedAppointments,
             COUNT(DISTINCT CASE
               WHEN appointment_date = CURRENT_DATE
                 AND LOWER(consultation_type) = 'emergency'
                 AND LOWER(status) NOT IN ('cancelled', 'no-show')
               THEN patient_id END) AS emergencyPatients
           FROM appointments
           WHERE hospital_id = ? AND branch_id = ?`,
          [branchRow.id, branchRow.id],
        ),
        pool.execute(
          `SELECT
             COUNT(*) AS totalAdmissions,
             COALESCE(SUM(DATE(allocated_at) = CURRENT_DATE), 0) AS todaysAdmissions,
             COALESCE(SUM(allocation_status = 'discharged'), 0) AS totalDischarges
           FROM bed_allocations
           WHERE hospital_id = ?`,
          [branchRow.hospital_uuid],
        ),
        pool.execute(
          `SELECT
             COUNT(*) AS totalBeds,
             COALESCE(SUM(bed_status = 'available'), 0) AS availableBeds,
             COALESCE(SUM(bed_status = 'occupied'), 0) AS occupiedBeds
           FROM hospital_beds
           WHERE hospital_id = ?`,
          [branchRow.hospital_uuid],
        ),
        pool.execute(
          `SELECT
             COALESCE(SUM(amount_paid), 0) AS totalRevenue,
             COALESCE(SUM(CASE WHEN status IN ('unpaid', 'partial') THEN balance_due ELSE 0 END), 0) AS pendingPayments,
             COUNT(*) AS totalBills,
             COALESCE(SUM(status IN ('unpaid', 'partial')), 0) AS pendingBills
           FROM billing_bills
           WHERE hospital_id = ? AND branch_id = ? AND status <> 'cancelled'`,
          [branchRow.id, branchRow.id],
        ),
        pool.execute(
          `SELECT payments, refunds
           FROM billing_bills
           WHERE hospital_id = ? AND branch_id = ? AND status <> 'cancelled'`,
          [branchRow.id, branchRow.id],
        ),
        pool.execute(
          `SELECT
             COALESCE(SUM(o.total_amount), 0) AS totalPharmacySales,
             COALESCE(SUM(CASE WHEN o.billing_bill_id IS NULL THEN o.amount_paid ELSE 0 END), 0) AS standaloneRevenue,
             COALESCE(SUM(CASE WHEN o.billing_bill_id IS NULL THEN o.balance_due ELSE 0 END), 0) AS standalonePending
           FROM pharmacy_orders o
           INNER JOIN users pharmacist ON pharmacist.id = o.pharmacist_id
           WHERE pharmacist.hospital_id = ? AND o.order_status IN ('confirmed', 'dispensed')`,
          [branchRow.id],
        ),
        pool.execute(
          `SELECT payment.amount, payment.paid_at
           FROM pharmacy_order_payments payment
           INNER JOIN pharmacy_orders o ON o.id = payment.pharmacy_order_id
           INNER JOIN users pharmacist ON pharmacist.id = o.pharmacist_id
           WHERE pharmacist.hospital_id = ?
             AND o.billing_bill_id IS NULL
             AND o.order_status IN ('confirmed', 'dispensed')
             AND payment.payment_status = 'paid'`,
          [branchRow.id],
        ),
        pool.execute(
          `SELECT
             COALESCE(SUM(status NOT IN ('Cancelled', 'Rejected')), 0) AS totalLabTests,
             COALESCE(SUM(report_file IS NOT NULL AND doctor_review_status = 'Pending'), 0) AS pendingLabReports
           FROM lab_sample_records
           WHERE hospital_id = ?`,
          [branchRow.id],
        ),
        pool.execute("SELECT DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d') AS today"),
      ]);

      let todayCollectionCents = 0;
      let todayRefundCents = 0;
      for (const bill of billingPaymentRows) {
        for (const payment of parseJsonArray(bill.payments, "payment")) {
          if (
            ["completed", "partially_refunded", "refunded"].includes(payment.status)
            && dateKey(payment.created_at) === todayRows[0].today
          ) {
            todayCollectionCents += moneyToCents(payment.amount, "billing payment");
          }
        }
        for (const refund of parseJsonArray(bill.refunds, "refund")) {
          if (refund.status === "processed" && dateKey(refund.processed_at) === todayRows[0].today) {
            todayRefundCents += moneyToCents(refund.amount, "billing refund");
          }
        }
      }
      for (const payment of pharmacyPaymentRows) {
        if (dateKey(payment.paid_at) === todayRows[0].today) {
          todayCollectionCents += moneyToCents(payment.amount, "pharmacy payment");
        }
      }
      const hospitalMetrics = {
        totalPatients: Number(patientMetrics.totalPatients) || 0,
        totalDoctors: Number(staffMetrics.totalDoctors) || 0,
        totalStaff: Number(staffMetrics.totalStaff) || 0,
        totalNurses: Number(staffMetrics.totalNurses) || 0,
        totalAppointments: Number(appointmentMetrics.totalAppointments) || 0,
        todaysAppointments: Number(appointmentMetrics.todaysAppointments) || 0,
        pendingAppointments: Number(appointmentMetrics.pendingAppointments) || 0,
        completedAppointments: Number(appointmentMetrics.completedAppointments) || 0,
        totalAdmissions: Number(admissionMetrics.totalAdmissions) || 0,
        todaysAdmissions: Number(admissionMetrics.todaysAdmissions) || 0,
        totalDischarges: Number(admissionMetrics.totalDischarges) || 0,
        totalBeds: Number(bedMetrics.totalBeds) || 0,
        availableBeds: Number(bedMetrics.availableBeds) || 0,
        occupiedBeds: Number(bedMetrics.occupiedBeds) || 0,
        emergencyPatients: Number(appointmentMetrics.emergencyPatients) || 0,
        totalRevenue: Number(billingMetrics.totalRevenue || 0) + Number(pharmacyMetrics.standaloneRevenue || 0),
        todaysRevenue: Math.max(0, todayCollectionCents - todayRefundCents) / 100,
        pendingPayments: Number(billingMetrics.pendingPayments || 0) + Number(pharmacyMetrics.standalonePending || 0),
        totalBills: Number(billingMetrics.totalBills) || 0,
        pendingBills: Number(billingMetrics.pendingBills) || 0,
        totalPharmacySales: Number(pharmacyMetrics.totalPharmacySales || 0),
        totalLabTests: Number(labMetrics.totalLabTests) || 0,
        pendingLabReports: Number(labMetrics.pendingLabReports) || 0,
      };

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
          hospitalMetrics,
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
