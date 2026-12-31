const express = require("express");
const jwt = require("jsonwebtoken");

function requireSuperAdmin(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to access the Super Admin dashboard." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    if (String(request.auth.role || "").toLowerCase() !== "superadmin") {
      return response.status(403).json({ message: "Super Admin access is required." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function percentageChange(current, previous) {
  const currentValue = Number(current) || 0;
  const previousValue = Number(previous) || 0;
  if (previousValue === 0) return currentValue > 0 ? 100 : 0;
  return Number((((currentValue - previousValue) / previousValue) * 100).toFixed(1));
}

function getLastTwelveMonths() {
  const now = new Date();
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1));
    return {
      key: date.toISOString().slice(0, 7),
      label: date.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }),
    };
  });
}

function createSuperDashboardRouter(pool) {
  const router = express.Router();
  router.use("/super-admin/dashboard", requireSuperAdmin);

  router.get("/super-admin/dashboard/stats", async (request, response, next) => {
    try {
      const [[branches]] = await pool.execute(
        `SELECT
           COUNT(*) AS totalBranches,
           COALESCE(SUM(status = 'active'), 0) AS activeBranches,
           COALESCE(SUM(approval_status = 'pending'), 0) AS pendingBranches,
           COALESCE(SUM(approval_status = 'rejected'), 0) AS rejectedBranches,
           COALESCE(SUM(subscription_status = 'active'), 0) AS activeSubscriptions,
           COALESCE(SUM(subscription_status = 'expired'), 0) AS expiredSubscriptions,
           COALESCE(SUM(created_at >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 30 DAY)), 0) AS branchesCurrentPeriod,
           COALESCE(SUM(created_at >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 60 DAY)
             AND created_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 30 DAY)), 0) AS branchesPreviousPeriod,
           COALESCE(SUM(subscription_status = 'active'
             AND subscription_start_date >= DATE_SUB(CURRENT_DATE, INTERVAL 30 DAY)), 0) AS subscriptionsCurrentPeriod,
           COALESCE(SUM(subscription_status = 'active'
             AND subscription_start_date >= DATE_SUB(CURRENT_DATE, INTERVAL 60 DAY)
             AND subscription_start_date < DATE_SUB(CURRENT_DATE, INTERVAL 30 DAY)), 0) AS subscriptionsPreviousPeriod
         FROM hospital_branches`
      );
      const [[users]] = await pool.execute(
        `SELECT
           COUNT(*) AS totalUsers,
           COALESCE(SUM(created_at >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 30 DAY)), 0) AS usersCurrentPeriod,
           COALESCE(SUM(created_at >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 60 DAY)
             AND created_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 30 DAY)), 0) AS usersPreviousPeriod
         FROM users
         WHERE LOWER(role) <> 'superadmin'`
      );
      const [[revenue]] = await pool.execute(
        `SELECT
           COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN amount ELSE 0 END), 0) AS totalRevenue,
           COALESCE(SUM(CASE WHEN payment_status = 'paid'
             AND COALESCE(verified_at, created_at) >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 30 DAY) THEN amount ELSE 0 END), 0) AS revenueCurrentPeriod,
           COALESCE(SUM(CASE WHEN payment_status = 'paid'
             AND COALESCE(verified_at, created_at) >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 60 DAY)
             AND COALESCE(verified_at, created_at) < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 30 DAY) THEN amount ELSE 0 END), 0) AS revenuePreviousPeriod
         FROM hospital_subscription_payments`
      );

      response.json({
        data: {
          totalGoldShops: Number(branches.totalBranches) || 0,
          activeGoldShops: Number(branches.activeBranches) || 0,
          pendingGoldShops: Number(branches.pendingBranches) || 0,
          rejectedGoldShops: Number(branches.rejectedBranches) || 0,
          totalUsers: Number(users.totalUsers) || 0,
          activeSubscriptions: Number(branches.activeSubscriptions) || 0,
          expiredSubscriptions: Number(branches.expiredSubscriptions) || 0,
          totalRevenue: Number(revenue.totalRevenue) || 0,
          changes: {
            totalGoldShops: percentageChange(branches.branchesCurrentPeriod, branches.branchesPreviousPeriod),
            totalUsers: percentageChange(users.usersCurrentPeriod, users.usersPreviousPeriod),
            activeSubscriptions: percentageChange(branches.subscriptionsCurrentPeriod, branches.subscriptionsPreviousPeriod),
            totalRevenue: percentageChange(revenue.revenueCurrentPeriod, revenue.revenuePreviousPeriod),
          },
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/super-admin/dashboard/analytics", async (request, response, next) => {
    try {
      const months = getLastTwelveMonths();
      const firstMonth = `${months[0].key}-01`;
      const [revenueRows] = await pool.execute(
        `SELECT DATE_FORMAT(COALESCE(verified_at, created_at), '%Y-%m') AS monthKey, SUM(amount) AS revenue
         FROM hospital_subscription_payments
         WHERE payment_status = 'paid' AND COALESCE(verified_at, created_at) >= ?
         GROUP BY DATE_FORMAT(COALESCE(verified_at, created_at), '%Y-%m')`,
        [firstMonth]
      );
      const [registrationRows] = await pool.execute(
        `SELECT DATE_FORMAT(created_at, '%Y-%m') AS monthKey, COUNT(*) AS registrations
         FROM hospital_branches
         WHERE created_at >= ?
         GROUP BY DATE_FORMAT(created_at, '%Y-%m')`,
        [firstMonth]
      );
      const [subscriptionRows] = await pool.execute(
        `SELECT DATE_FORMAT(COALESCE(verified_at, created_at), '%Y-%m') AS monthKey, COUNT(*) AS subscriptions
         FROM hospital_subscription_payments
        WHERE payment_status = 'paid' AND COALESCE(verified_at, created_at) >= ?
         GROUP BY DATE_FORMAT(COALESCE(verified_at, created_at), '%Y-%m')`,
        [firstMonth]
      );
      const [[shopStatus]] = await pool.execute(
        `SELECT
           COALESCE(SUM(subscription_status = 'active'), 0) AS active,
           COALESCE(SUM(subscription_status = 'expired'), 0) AS expired
         FROM hospital_branches
         WHERE approval_status = 'approved'`
      );
      const [recentShops] = await pool.execute(
        `SELECT h.id, h.shop_code, h.shop_name, h.owner_name, h.email, h.mobile,
                p.plan_name, h.created_at, h.approval_status
         FROM hospital_branches h
         LEFT JOIN subscription_plans p ON p.id = h.plan_id
         ORDER BY h.created_at DESC, h.id DESC
         LIMIT 4`
      );
      const [recentPayments] = await pool.execute(
        `SELECT hp.id, CONCAT('PAY-', hp.id) AS paymentId, h.shop_name, p.plan_name,
                hp.amount, hp.created_at AS payment_date, hp.payment_method,
                hp.payment_status
         FROM hospital_subscription_payments hp
         INNER JOIN hospital_branches h ON h.id = hp.branch_id
         LEFT JOIN subscription_plans p ON p.id = hp.plan_id
         ORDER BY hp.created_at DESC, hp.id DESC
         LIMIT 4`
      );
      const indexRows = (rows, key) => new Map(rows.map((row) => [row.monthKey, Number(row[key]) || 0]));
      const revenueByMonth = indexRows(revenueRows, "revenue");
      const registrationsByMonth = indexRows(registrationRows, "registrations");
      const subscriptionsByMonth = indexRows(subscriptionRows, "subscriptions");

      response.json({
        data: {
          monthlyRevenue: months.map(({ key, label }) => ({ label, revenue: revenueByMonth.get(key) || 0 })),
          shopRegistrations: months.map(({ key, label }) => ({ label, registrations: registrationsByMonth.get(key) || 0 })),
          subscriptionGrowth: months.map(({ key, label }) => ({ label, subscriptions: subscriptionsByMonth.get(key) || 0 })),
          shopStatus: {
            active: Number(shopStatus.active) || 0,
            expired: Number(shopStatus.expired) || 0,
          },
          recentShops,
          recentPayments,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = createSuperDashboardRouter;
