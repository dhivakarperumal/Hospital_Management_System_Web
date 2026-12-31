const Razorpay = require("razorpay");
const { createHmac, timingSafeEqual } = require("node:crypto");

const ALLOWED_METHODS = ["upi", "razorpay", "cash", "card", "bank", "other"];
const ALLOWED_STATUSES = ["paid", "pending", "failed", "refunded"];
const ALLOWED_DURATIONS = ["monthly", "quarterly", "half_yearly", "yearly", "days", "lifetime"];

const SORT_COLUMNS = {
  id: "hp.id",
  amount: "hp.amount",
  createdAt: "hp.created_at",
  paymentDate: "hp.verified_at",
  status: "hp.payment_status",
  shopName: "h.shop_name",
};

const PLAN_SORT_COLUMNS = {
  id: "h.id",
  amount: "hp.amount",
  createdAt: "h.created_at",
  paymentDate: "h.subscription_end_date",
  status: "h.subscription_status",
  shopName: "h.shop_name",
};

function todayUtcIso() {
  return new Date().toISOString().slice(0, 10);
}

function normalizeDateOnly(value) {
  if (!value) return null;
  if (typeof value === "string") {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

function daysRemaining(endDateStr, todayStr) {
  if (!endDateStr) return null;
  const endMs = Date.parse(`${endDateStr}T00:00:00.000Z`);
  const todayMs = Date.parse(`${todayStr}T00:00:00.000Z`);
  if (!Number.isFinite(endMs) || !Number.isFinite(todayMs)) return null;
  return Math.ceil((endMs - todayMs) / 86400000);
}

function computeEndDate(startDateStr, duration, plan) {
  if (!startDateStr) return null;
  if (duration === "lifetime" || plan?.plan_type === "lifetime") return null;
  const start = new Date(`${startDateStr}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime())) return null;

  if (duration === "days") {
    const days = plan?.plan_type === "trial"
      ? Number(plan.trial_days)
      : Number(plan?.duration_days);
    if (!Number.isSafeInteger(days) || days < 1) return null;
    start.setUTCDate(start.getUTCDate() + days - 1);
    return start.toISOString().slice(0, 10);
  }

  const dayMap = {
    monthly: 30,
    quarterly: 90,
    half_yearly: 180,
    yearly: 365,
  };
  const offset = dayMap[duration];
  if (!offset) return null;
  start.setUTCDate(start.getUTCDate() + offset);
  return start.toISOString().slice(0, 10);
}

function computePlanAmount(plan, duration) {
  if (!plan) return NaN;
  if (plan.plan_type === "trial") return Number(plan.trial_amount);
  if (plan.plan_type === "lifetime" || duration === "lifetime") return Number(plan.lifetime_price);
  if (duration === "days") return Number(plan.days_price);
  return Number(plan[`${duration}_price`]);
}

function getRazorpayClient() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  return { client: new Razorpay({ key_id: keyId, key_secret: keySecret }), keyId };
}

function isValidRazorpaySignature(orderId, paymentId, signature) {
  if (!orderId || !paymentId || !signature) return false;
  const expected = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest();
  let received;
  try {
    received = Buffer.from(signature, "hex");
  } catch {
    return false;
  }
  return received.length === expected.length && timingSafeEqual(received, expected);
}

async function findAdminBranch(connection, adminUserId) {
  const [users] = await connection.execute(
    "SELECT id, hospital_id FROM users WHERE id = ? AND LOWER(role) = 'admin' LIMIT 1",
    [adminUserId],
  );
  if (!users[0]) return null;
  const [branches] = await connection.execute(
    `SELECT id, subscription_end_date
     FROM hospital_branches
     WHERE owner_user_id = ? OR id = ?
     ORDER BY CASE WHEN id = ? THEN 0 ELSE 1 END, id DESC
     LIMIT 1 FOR UPDATE`,
    [users[0].id, users[0].hospital_id, users[0].hospital_id],
  );
  return branches[0] || null;
}

function sanitizePositiveInt(value, fallback, max = 100) {
  const num = Math.floor(Number(value));
  if (!Number.isFinite(num) || num < 1) return fallback;
  return Math.min(num, max);
}

function percentageChange(current, previous) {
  const currentValue = Number(current) || 0;
  const previousValue = Number(previous) || 0;
  if (previousValue === 0) return currentValue > 0 ? 100 : 0;
  return Number((((currentValue - previousValue) / previousValue) * 100).toFixed(1));
}

function mapPaymentRow(row, todayStr) {
  const hasPaymentRecord = Boolean(row.payment_row_id);
  const startDate = normalizeDateOnly(row.subscription_start_date);
  const endDate = normalizeDateOnly(row.subscription_end_date);
  const duration = row.effective_duration || null;
  const isLifetime = duration === "lifetime" || row.plan_type === "lifetime";
  const rawSubStatus = String(row.subscription_status || "").toLowerCase();
  const subscriptionStatus = !isLifetime && endDate && endDate < todayStr
    ? "expired"
    : rawSubStatus || "pending";
  const amount = row.amount == null ? null : Number(row.amount);
  const paymentStatus = row.payment_status ? String(row.payment_status).toLowerCase() : null;

  return {
    id: hasPaymentRecord ? Number(row.payment_row_id) : null,
    paymentId: hasPaymentRecord ? `PAY-${row.payment_row_id}` : null,
    hasPaymentRecord,
    shopId: Number(row.branch_id),
    shopCode: row.shop_code || "—",
    shopName: row.shop_name || "—",
    ownerName: row.owner_name || "—",
    email: row.email || null,
    mobile: row.mobile || null,
    gst: row.gst_number || null,
    planId: row.effective_plan_id ? Number(row.effective_plan_id) : null,
    planName: row.plan_name || "No plan",
    subscriptionDuration: duration,
    subscriptionStartDate: startDate,
    subscriptionEndDate: isLifetime ? null : endDate,
    subscriptionStatus,
    amount,
    refundAmount: paymentStatus === "refunded" ? Number(amount || 0) : 0,
    paymentStatus,
    paymentMethod: row.payment_method ? String(row.payment_method).toLowerCase() : null,
    paymentReference: row.transaction_id || null,
    transactionId: row.transaction_id || null,
    paymentDate: row.verified_at || null,
    createdAt: row.payment_created_at || row.branch_created_at || null,
    notes: row.verification_remarks || null,
    rejectionReason: paymentStatus === "failed" ? (row.verification_remarks || null) : null,
    daysRemaining: isLifetime ? null : daysRemaining(endDate, todayStr),
  };
}

function mapDetailResponse(item) {
  return {
    paymentId: item.paymentId,
    amount: item.amount ?? 0,
    paymentStatus: item.paymentStatus || "pending",
    refundAmount: item.refundAmount || 0,
    transactionId: item.transactionId || "—",
    invoiceNumber: item.paymentId,
    paymentMethod: item.paymentMethod ? item.paymentMethod.toUpperCase() : "—",
    paymentReference: item.paymentReference || "—",
    paymentDate: item.paymentDate,
    createdAt: item.createdAt,
    notes: item.notes,
    rejectionReason: item.rejectionReason,
    shop: {
      name: item.shopName,
      code: item.shopCode,
      owner: item.ownerName,
      mobile: item.mobile || "—",
      email: item.email,
      gst: item.gst,
    },
    subscription: {
      planName: item.planName,
      duration: item.subscriptionDuration || "—",
      status: item.subscriptionStatus,
      startDate: item.subscriptionStartDate,
      endDate: item.subscriptionEndDate,
    },
  };
}

function createPaymentService(pool) {
  return {
    async overview({ startDate = "", endDate = "", planId = "", status = "" } = {}) {
      const [[row]] = await pool.execute(
        `SELECT
           COUNT(*) AS totalPayments,
           COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN amount ELSE 0 END), 0) AS totalAmountCollected,
           COALESCE(SUM(CASE WHEN payment_status = 'paid'
             AND DATE(COALESCE(verified_at, created_at)) = CURRENT_DATE THEN amount ELSE 0 END), 0) AS todayRevenue,
           COALESCE(SUM(CASE WHEN payment_status = 'paid'
             AND DATE(COALESCE(verified_at, created_at)) = DATE_SUB(CURRENT_DATE, INTERVAL 1 DAY) THEN amount ELSE 0 END), 0) AS yesterdayRevenue,
           COALESCE(SUM(CASE WHEN payment_status = 'paid'
             AND YEAR(COALESCE(verified_at, created_at)) = YEAR(CURRENT_DATE)
             AND MONTH(COALESCE(verified_at, created_at)) = MONTH(CURRENT_DATE) THEN amount ELSE 0 END), 0) AS thisMonthRevenue,
           COALESCE(SUM(CASE WHEN payment_status = 'paid'
             AND YEAR(COALESCE(verified_at, created_at)) = YEAR(DATE_SUB(CURRENT_DATE, INTERVAL 1 MONTH))
             AND MONTH(COALESCE(verified_at, created_at)) = MONTH(DATE_SUB(CURRENT_DATE, INTERVAL 1 MONTH)) THEN amount ELSE 0 END), 0) AS lastMonthRevenue,
           COALESCE(SUM(CASE WHEN payment_status = 'paid'
             AND YEAR(COALESCE(verified_at, created_at)) = YEAR(CURRENT_DATE) THEN amount ELSE 0 END), 0) AS thisYearRevenue,
           COALESCE(SUM(CASE WHEN payment_status = 'paid'
             AND YEAR(COALESCE(verified_at, created_at)) = YEAR(DATE_SUB(CURRENT_DATE, INTERVAL 1 YEAR)) THEN amount ELSE 0 END), 0) AS lastYearRevenue,
           COALESCE(SUM(payment_status = 'paid'), 0) AS paidTransactions,
           COALESCE(SUM(CASE WHEN payment_status IN ('pending') THEN 1 ELSE 0 END), 0) AS pendingPaymentsCount,
           COALESCE(SUM(CASE WHEN payment_status IN ('pending') THEN amount ELSE 0 END), 0) AS pendingPaymentsAmount,
           COALESCE(SUM(CASE WHEN payment_status = 'failed' THEN 1 ELSE 0 END), 0) AS failedPaymentsCount,
           COALESCE(SUM(CASE WHEN payment_status = 'failed' THEN amount ELSE 0 END), 0) AS failedPaymentsAmount,
           COALESCE(SUM(CASE WHEN payment_status = 'refunded' THEN 1 ELSE 0 END), 0) AS refundedPaymentsCount,
           COALESCE(SUM(CASE WHEN payment_status = 'refunded' THEN amount ELSE 0 END), 0) AS refundedPaymentsAmount
         FROM hospital_subscription_payments`,
      );
      const [[activeRow]] = await pool.execute(
        "SELECT COUNT(*) AS activeSubscribers FROM hospital_branches WHERE subscription_status = 'active'",
      );
      const [planRows] = await pool.execute(
        `SELECT
           p.id AS planId,
           p.plan_name AS planName,
           p.monthly_price AS monthlyPrice,
           COALESCE(subs.subscribersCount, 0) AS subscribersCount,
           COALESCE(subs.activeSubscriptions, 0) AS activeSubscriptions,
           COALESCE(subs.expiredSubscriptions, 0) AS expiredSubscriptions,
           COALESCE(revenue.totalRevenue, 0) AS totalRevenue
         FROM subscription_plans p
         LEFT JOIN (
           SELECT
             plan_id,
             COUNT(*) AS subscribersCount,
             SUM(subscription_status = 'active') AS activeSubscriptions,
             SUM(subscription_status = 'expired' OR subscription_end_date < CURRENT_DATE) AS expiredSubscriptions
           FROM hospital_branches
           GROUP BY plan_id
         ) subs ON subs.plan_id = p.id
         LEFT JOIN (
           SELECT
             COALESCE(hp.plan_id, h.plan_id) AS plan_id,
             SUM(CASE WHEN hp.payment_status = 'paid' THEN hp.amount ELSE 0 END) AS totalRevenue
           FROM hospital_subscription_payments hp
           INNER JOIN hospital_branches h ON h.id = hp.branch_id
           GROUP BY COALESCE(hp.plan_id, h.plan_id)
         ) revenue ON revenue.plan_id = p.id
         ORDER BY totalRevenue DESC, p.display_order DESC, p.id DESC`,
      );
      const filterClauses = [];
      const filterValues = [];
      if (ALLOWED_STATUSES.includes(status)) {
        filterClauses.push("hp.payment_status = ?");
        filterValues.push(status);
      }
      const safePlanId = Number(planId);
      if (Number.isSafeInteger(safePlanId) && safePlanId > 0) {
        filterClauses.push("COALESCE(hp.plan_id, h.plan_id) = ?");
        filterValues.push(safePlanId);
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        filterClauses.push("DATE(COALESCE(hp.verified_at, hp.created_at)) >= ?");
        filterValues.push(startDate);
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
        filterClauses.push("DATE(COALESCE(hp.verified_at, hp.created_at)) <= ?");
        filterValues.push(endDate);
      }
      let filteredSummary = null;
      if (filterClauses.length) {
        const where = `WHERE ${filterClauses.join(" AND ")}`;
        const [[filteredRow]] = await pool.execute(
          `SELECT
             COUNT(*) AS filteredTransactions,
             COALESCE(SUM(hp.payment_status = 'paid'), 0) AS filteredPaidCount,
             COALESCE(SUM(CASE WHEN hp.payment_status = 'paid' THEN hp.amount ELSE 0 END), 0) AS filteredRevenue,
             COALESCE(SUM(CASE WHEN hp.payment_status = 'pending' THEN hp.amount ELSE 0 END), 0) AS filteredPending
           FROM hospital_subscription_payments hp
           INNER JOIN hospital_branches h ON h.id = hp.branch_id
           ${where}`,
          filterValues,
        );
        filteredSummary = {
          filteredTransactions: Number(filteredRow.filteredTransactions || 0),
          filteredPaidCount: Number(filteredRow.filteredPaidCount || 0),
          filteredRevenue: Number(filteredRow.filteredRevenue || 0),
          filteredPending: Number(filteredRow.filteredPending || 0),
        };
      }
      const totalRevenue = Number(row.totalAmountCollected || 0);
      return {
        totalPayments: Number(row.totalPayments || 0),
        totalAmountCollected: totalRevenue,
        totalRevenue,
        totalSubscriptionRevenue: totalRevenue,
        paidTransactions: Number(row.paidTransactions || 0),
        todayRevenue: Number(row.todayRevenue || 0),
        todayGrowth: percentageChange(row.todayRevenue, row.yesterdayRevenue),
        thisMonthRevenue: Number(row.thisMonthRevenue || 0),
        monthGrowth: percentageChange(row.thisMonthRevenue, row.lastMonthRevenue),
        thisYearRevenue: Number(row.thisYearRevenue || 0),
        yearGrowth: percentageChange(row.thisYearRevenue, row.lastYearRevenue),
        activeSubscribers: Number(activeRow.activeSubscribers || 0),
        pendingPaymentsCount: Number(row.pendingPaymentsCount || 0),
        pendingPaymentsAmount: Number(row.pendingPaymentsAmount || 0),
        failedPaymentsCount: Number(row.failedPaymentsCount || 0),
        failedPaymentsAmount: Number(row.failedPaymentsAmount || 0),
        refundedPaymentsCount: Number(row.refundedPaymentsCount || 0),
        refundedPaymentsAmount: Number(row.refundedPaymentsAmount || 0),
        cancelledPaymentsCount: 0,
        cancelledPaymentsAmount: 0,
        filteredSummary,
        revenueByPlan: planRows.map((plan) => ({
          planId: Number(plan.planId),
          planName: plan.planName,
          monthlyPrice: Number(plan.monthlyPrice || 0),
          subscribersCount: Number(plan.subscribersCount || 0),
          activeSubscriptions: Number(plan.activeSubscriptions || 0),
          expiredSubscriptions: Number(plan.expiredSubscriptions || 0),
          totalRevenue: Number(plan.totalRevenue || 0),
          percentageShare: totalRevenue > 0
            ? Number(((Number(plan.totalRevenue || 0) / totalRevenue) * 100).toFixed(1))
            : 0,
        })),
      };
    },

    async list({
      page = 1,
      limit = 10,
      search = "",
      status = "",
      planId = "",
      paymentMethod = "",
      paymentDate = "",
      startDate = "",
      endDate = "",
      shopType = "all",
      sortBy = "id",
      sortOrder = "DESC",
    }) {
      const safePage = sanitizePositiveInt(page, 1, 100000);
      const safeLimit = sanitizePositiveInt(limit, 10, 100);
      const offset = (safePage - 1) * safeLimit;
      const safeOrder = String(sortOrder).toUpperCase() === "ASC" ? "ASC" : "DESC";
      const isPlanShopView = shopType === "trial" || shopType === "expired" || shopType === "today-expired";
      const clauses = [];
      const values = [];
      const todayStr = todayUtcIso();

      if (search) {
        if (isPlanShopView) {
          clauses.push("(h.shop_name LIKE ? OR h.shop_code LIKE ? OR h.owner_name LIKE ? OR h.email LIKE ? OR h.mobile LIKE ?)");
          values.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
        } else {
          clauses.push("(CAST(hp.id AS CHAR) LIKE ? OR CONCAT('PAY-', hp.id) LIKE ? OR h.shop_name LIKE ? OR h.shop_code LIKE ? OR h.owner_name LIKE ? OR h.email LIKE ? OR COALESCE(hp.transaction_id, '') LIKE ?)");
          values.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
        }
      }

      if (planId && planId !== "all") {
        const parsedPlanId = Number(planId);
        if (Number.isSafeInteger(parsedPlanId) && parsedPlanId > 0) {
          clauses.push(isPlanShopView ? "h.plan_id = ?" : "COALESCE(hp.plan_id, h.plan_id) = ?");
          values.push(parsedPlanId);
        }
      }

      if (isPlanShopView) {
        clauses.push("h.subscription_end_date IS NOT NULL");
        clauses.push("COALESCE(h.subscription_duration, '') <> 'lifetime'");
        if (shopType === "trial") {
          clauses.push("DATEDIFF(h.subscription_end_date, CURDATE()) BETWEEN 1 AND 6");
        } else if (shopType === "expired") {
          clauses.push("h.subscription_end_date < CURDATE()");
        } else if (shopType === "today-expired") {
          clauses.push("h.subscription_end_date = CURDATE()");
        }

        const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
        const orderCol = PLAN_SORT_COLUMNS[sortBy] || "h.subscription_end_date";
        const [rows] = await pool.execute(
          `SELECT
             hp.id AS payment_row_id,
             hp.amount,
             hp.payment_status,
             hp.payment_method,
             hp.transaction_id,
             hp.verification_remarks,
             hp.verified_at,
             hp.created_at AS payment_created_at,
             h.id AS branch_id,
             h.shop_code,
             h.shop_name,
             h.owner_name,
             h.email,
             h.mobile,
             h.gst_number,
             COALESCE(h.plan_id, hp.plan_id) AS effective_plan_id,
             COALESCE(h.subscription_duration, hp.subscription_duration) AS effective_duration,
             DATE_FORMAT(h.subscription_start_date, '%Y-%m-%d') AS subscription_start_date,
             DATE_FORMAT(h.subscription_end_date, '%Y-%m-%d') AS subscription_end_date,
             h.subscription_status,
             h.created_at AS branch_created_at,
             p.plan_name,
             p.plan_type
           FROM hospital_branches h
           LEFT JOIN subscription_plans p ON p.id = h.plan_id
           LEFT JOIN hospital_subscription_payments hp ON hp.id = (
             SELECT hp2.id FROM hospital_subscription_payments hp2
             WHERE hp2.branch_id = h.id ORDER BY hp2.created_at DESC, hp2.id DESC LIMIT 1
           )
           ${where}
           ORDER BY ${orderCol} ${safeOrder}, h.id DESC
           LIMIT ${safeLimit} OFFSET ${offset}`,
          values,
        );
        const [[countRow]] = await pool.execute(
          `SELECT COUNT(*) AS total FROM hospital_branches h ${where}`,
          values,
        );
        const total = Number(countRow.total || 0);
        return {
          items: rows.map((row) => mapPaymentRow(row, todayStr)),
          pagination: {
            page: safePage,
            limit: safeLimit,
            total,
            totalPages: Math.max(1, Math.ceil(total / safeLimit)),
          },
        };
      }

      if (status && status !== "all" && ALLOWED_STATUSES.includes(status)) {
        clauses.push("hp.payment_status = ?");
        values.push(status);
      }

      if (paymentMethod && paymentMethod !== "all" && ALLOWED_METHODS.includes(String(paymentMethod).toLowerCase())) {
        clauses.push("LOWER(hp.payment_method) = ?");
        values.push(String(paymentMethod).toLowerCase());
      }

      if (paymentDate && /^\d{4}-\d{2}-\d{2}$/.test(paymentDate)) {
        clauses.push("DATE(COALESCE(hp.verified_at, hp.created_at)) = ?");
        values.push(paymentDate);
      }
      if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        clauses.push("DATE(COALESCE(hp.verified_at, hp.created_at)) >= ?");
        values.push(startDate);
      }
      if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
        clauses.push("DATE(COALESCE(hp.verified_at, hp.created_at)) <= ?");
        values.push(endDate);
      }

      const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
      const orderCol = SORT_COLUMNS[sortBy] || "hp.id";
      const [rows] = await pool.execute(
        `SELECT
           hp.id AS payment_row_id,
           hp.amount,
           hp.payment_status,
           hp.payment_method,
           hp.transaction_id,
           hp.verification_remarks,
           hp.verified_at,
           hp.created_at AS payment_created_at,
           h.id AS branch_id,
           h.shop_code,
           h.shop_name,
           h.owner_name,
           h.email,
           h.mobile,
           h.gst_number,
           COALESCE(hp.plan_id, h.plan_id) AS effective_plan_id,
           COALESCE(hp.subscription_duration, h.subscription_duration) AS effective_duration,
           DATE_FORMAT(h.subscription_start_date, '%Y-%m-%d') AS subscription_start_date,
           DATE_FORMAT(h.subscription_end_date, '%Y-%m-%d') AS subscription_end_date,
           h.subscription_status,
           h.created_at AS branch_created_at,
           p.plan_name,
           p.plan_type
         FROM hospital_subscription_payments hp
         INNER JOIN hospital_branches h ON h.id = hp.branch_id
         LEFT JOIN subscription_plans p ON p.id = COALESCE(hp.plan_id, h.plan_id)
         ${where}
         ORDER BY ${orderCol} ${safeOrder}
         LIMIT ${safeLimit} OFFSET ${offset}`,
        values,
      );
      const [[countRow]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM hospital_subscription_payments hp
         INNER JOIN hospital_branches h ON h.id = hp.branch_id
         ${where}`,
        values,
      );
      const total = Number(countRow.total || 0);
      return {
        items: rows.map((row) => mapPaymentRow(row, todayStr)),
        pagination: {
          page: safePage,
          limit: safeLimit,
          total,
          totalPages: Math.max(1, Math.ceil(total / safeLimit)),
        },
      };
    },

    async get(id) {
      const paymentId = Number(id);
      if (!Number.isSafeInteger(paymentId) || paymentId < 1) return null;
      const [rows] = await pool.execute(
        `SELECT
           hp.id AS payment_row_id,
           hp.amount,
           hp.payment_status,
           hp.payment_method,
           hp.transaction_id,
           hp.verification_remarks,
           hp.verified_at,
           hp.created_at AS payment_created_at,
           h.id AS branch_id,
           h.shop_code,
           h.shop_name,
           h.owner_name,
           h.email,
           h.mobile,
           h.gst_number,
           COALESCE(hp.plan_id, h.plan_id) AS effective_plan_id,
           COALESCE(hp.subscription_duration, h.subscription_duration) AS effective_duration,
           DATE_FORMAT(h.subscription_start_date, '%Y-%m-%d') AS subscription_start_date,
           DATE_FORMAT(h.subscription_end_date, '%Y-%m-%d') AS subscription_end_date,
           h.subscription_status,
           h.created_at AS branch_created_at,
           p.plan_name,
           p.plan_type
         FROM hospital_subscription_payments hp
         INNER JOIN hospital_branches h ON h.id = hp.branch_id
         LEFT JOIN subscription_plans p ON p.id = COALESCE(hp.plan_id, h.plan_id)
         WHERE hp.id = ?
         LIMIT 1`,
        [paymentId],
      );
      if (!rows[0]) return null;
      return mapDetailResponse(mapPaymentRow(rows[0], todayUtcIso()));
    },

    async approve(id, body = {}, actorUserId = null) {
      const paymentId = Number(id);
      if (!Number.isSafeInteger(paymentId) || paymentId < 1) return null;

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
          "SELECT * FROM hospital_subscription_payments WHERE id = ? FOR UPDATE",
          [paymentId],
        );
        const payment = rows[0];
        if (!payment) {
          await connection.rollback();
          return null;
        }
        if (payment.payment_status === "paid") {
          await connection.rollback();
          return { error: "This payment has already been approved.", status: 409 };
        }
        const rawMethod = String(body.paymentMethod || payment.payment_method || "cash").trim().toLowerCase();
        const paymentMethod = ALLOWED_METHODS.includes(rawMethod) ? rawMethod : "other";
        const transactionId = String(body.transactionId || body.paymentReference || payment.transaction_id || "").trim() || null;
        const notes = String(body.notes || body.verificationRemarks || "Payment verified and approved by Super Admin").trim() || null;

        await connection.execute(
          `UPDATE hospital_subscription_payments
           SET payment_status = 'paid',
               payment_method = ?,
               transaction_id = ?,
               verification_remarks = ?,
               verified_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [paymentMethod, transactionId, notes, paymentId],
        );
        await connection.execute(
          `UPDATE hospital_branches
           SET plan_id = COALESCE(?, plan_id),
               subscription_duration = COALESCE(?, subscription_duration),
               subscription_status = 'active',
               status = CASE WHEN approval_status = 'approved' THEN 'active' ELSE status END,
               updated_by = ?
           WHERE id = ?`,
          [payment.plan_id, payment.subscription_duration, actorUserId, payment.branch_id],
        );
        await connection.commit();
        return { payment: await this.get(paymentId) };
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async reject(id, body = {}) {
      const paymentId = Number(id);
      if (!Number.isSafeInteger(paymentId) || paymentId < 1) return null;
      const reason = String(body.rejectionReason || "").trim();
      if (!reason) {
        return { error: "A rejection reason is required.", status: 400 };
      }

      const [rows] = await pool.execute(
        "SELECT id, payment_status FROM hospital_subscription_payments WHERE id = ? LIMIT 1",
        [paymentId],
      );
      if (!rows[0]) return null;
      if (rows[0].payment_status === "paid") {
        return { error: "Paid payments cannot be rejected.", status: 409 };
      }

      await pool.execute(
        `UPDATE hospital_subscription_payments
         SET payment_status = 'failed',
             verification_remarks = ?,
             verified_at = NULL
         WHERE id = ?`,
        [reason, paymentId],
      );
      return { payment: await this.get(paymentId) };
    },

    async renewBranchSubscription(branchId, body = {}, actorUserId = null) {
      const safeBranchId = Number(branchId);
      const planId = Number(body.planId);
      if (!Number.isSafeInteger(safeBranchId) || safeBranchId < 1) return null;
      if (!Number.isSafeInteger(planId) || planId < 1) {
        return { error: "A valid subscription plan is required.", status: 400 };
      }

      const [planRows] = await pool.execute(
        "SELECT * FROM subscription_plans WHERE id = ? LIMIT 1",
        [planId],
      );
      const plan = planRows[0];
      if (!plan) return { error: "Selected subscription plan was not found.", status: 404 };

      const duration = plan.plan_type === "trial"
        ? "days"
        : plan.plan_type === "lifetime"
          ? "lifetime"
          : String(body.duration || "monthly").toLowerCase();
      if (!ALLOWED_DURATIONS.includes(duration)) {
        return { error: "Invalid subscription billing duration.", status: 400 };
      }

      const startDate = normalizeDateOnly(body.startDate) || todayUtcIso();
      const endDate = computeEndDate(startDate, duration, plan);
      if (duration !== "lifetime" && !endDate) {
        return { error: "Could not compute the subscription end date for the selected plan.", status: 400 };
      }

      const amount = computePlanAmount(plan, duration);
      if (!Number.isFinite(amount) || (plan.plan_type === "trial" ? amount < 0 : amount <= 0)) {
        return { error: "The selected plan is missing a valid price for this billing period.", status: 400 };
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [branches] = await connection.execute(
          "SELECT id FROM hospital_branches WHERE id = ? FOR UPDATE",
          [safeBranchId],
        );
        if (!branches[0]) {
          await connection.rollback();
          return null;
        }

        await connection.execute(
          `UPDATE hospital_branches
           SET plan_id = ?,
               subscription_duration = ?,
               subscription_start_date = ?,
               subscription_end_date = ?,
               subscription_status = 'pending',
               updated_by = ?
           WHERE id = ?`,
          [planId, duration, startDate, endDate, actorUserId, safeBranchId],
        );
        const [insertResult] = await connection.execute(
          `INSERT INTO hospital_subscription_payments
           (branch_id, plan_id, subscription_duration, amount, payment_status)
           VALUES (?, ?, ?, ?, 'pending')`,
          [safeBranchId, planId, duration, amount],
        );
        await connection.commit();
        return {
          paymentId: insertResult.insertId,
          branchId: safeBranchId,
          planId,
          duration,
          startDate,
          endDate,
          amount,
        };
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async createAdminCheckoutOrder(body = {}, adminUserId = null) {
      const planId = Number(body.planId);
      const duration = String(body.duration || "").trim().toLowerCase();
      if (!Number.isSafeInteger(Number(adminUserId)) || Number(adminUserId) < 1) {
        return { error: "Your admin account could not be verified.", status: 401 };
      }
      if (!Number.isSafeInteger(planId) || planId < 1) {
        return { error: "Choose a valid subscription plan.", status: 400 };
      }
      if (!ALLOWED_DURATIONS.includes(duration) || duration === "days") {
        return { error: "Choose a valid subscription billing period.", status: 400 };
      }

      const razorpay = getRazorpayClient();
      if (!razorpay) {
        return { error: "Online payments are not configured. Please contact the hospital administrator.", status: 503 };
      }

      const [plans] = await pool.execute(
        "SELECT * FROM subscription_plans WHERE id = ? AND status = 'active' LIMIT 1",
        [planId],
      );
      const plan = plans[0];
      if (!plan) return { error: "The selected plan is unavailable.", status: 404 };
      if (plan.plan_type === "trial") {
        return { error: "Trial plans cannot be purchased through online checkout.", status: 400 };
      }
      if ((plan.plan_type === "lifetime" && duration !== "lifetime")
        || (duration === "lifetime" && plan.plan_type !== "lifetime" && !Number(plan.lifetime_price))) {
        return { error: "That billing period is not available for the selected plan.", status: 400 };
      }

      const amount = computePlanAmount(plan, duration);
      const amountPaise = Math.round(amount * 100);
      if (!Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(amountPaise)) {
        return { error: "The selected plan has no valid price for this billing period.", status: 400 };
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const branch = await findAdminBranch(connection, adminUserId);
        if (!branch) {
          await connection.rollback();
          return { error: "Your admin account is not associated with a hospital branch.", status: 403 };
        }

        const [insertResult] = await connection.execute(
          `INSERT INTO hospital_subscription_payments
           (branch_id, plan_id, subscription_duration, amount, payment_status, payment_method)
           VALUES (?, ?, ?, ?, 'pending', 'razorpay')`,
          [branch.id, planId, duration, amount],
        );
        const order = await razorpay.client.orders.create({
          amount: amountPaise,
          currency: "INR",
          receipt: `SUB-${insertResult.insertId}`,
          notes: {
            payment_record_id: String(insertResult.insertId),
            branch_id: String(branch.id),
            plan_id: String(planId),
          },
        });
        await connection.execute(
          "UPDATE hospital_subscription_payments SET razorpay_order_id = ? WHERE id = ?",
          [order.id, insertResult.insertId],
        );
        await connection.commit();
        return {
          paymentRecordId: insertResult.insertId,
          orderId: order.id,
          keyId: razorpay.keyId,
          amount: order.amount,
          currency: order.currency,
          planName: plan.plan_name,
          duration,
        };
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async verifyAdminCheckout(body = {}, adminUserId = null) {
      const orderId = String(body.razorpay_order_id || "").trim();
      const paymentId = String(body.razorpay_payment_id || "").trim();
      const signature = String(body.razorpay_signature || "").trim();
      if (!orderId || !paymentId || !signature) {
        return { error: "Razorpay payment details are incomplete.", status: 400 };
      }
      if (!Number.isSafeInteger(Number(adminUserId)) || Number(adminUserId) < 1) {
        return { error: "Your admin account could not be verified.", status: 401 };
      }

      const razorpay = getRazorpayClient();
      if (!razorpay) {
        return { error: "Online payments are not configured. Please contact the hospital administrator.", status: 503 };
      }
      if (!isValidRazorpaySignature(orderId, paymentId, signature)) {
        return { error: "Razorpay could not verify the payment signature.", status: 400 };
      }

      const remotePayment = await razorpay.client.payments.fetch(paymentId);
      if (remotePayment.order_id !== orderId || remotePayment.status !== "captured") {
        return { error: "The Razorpay payment is not captured for this order.", status: 409 };
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const branch = await findAdminBranch(connection, adminUserId);
        if (!branch) {
          await connection.rollback();
          return { error: "Your admin account is not associated with a hospital branch.", status: 403 };
        }

        const [payments] = await connection.execute(
          `SELECT * FROM hospital_subscription_payments
           WHERE razorpay_order_id = ? AND branch_id = ?
           LIMIT 1 FOR UPDATE`,
          [orderId, branch.id],
        );
        const payment = payments[0];
        if (!payment) {
          await connection.rollback();
          return { error: "The payment order was not found for your hospital.", status: 404 };
        }
        if (payment.payment_status === "paid") {
          await connection.rollback();
          return { error: "This payment has already been applied.", status: 409 };
        }
        if (Number(remotePayment.amount) !== Math.round(Number(payment.amount) * 100)
          || String(remotePayment.currency).toUpperCase() !== "INR") {
          await connection.rollback();
          return { error: "The payment amount does not match the selected subscription.", status: 400 };
        }

        const today = todayUtcIso();
        let startDate = today;
        if (payment.subscription_duration !== "lifetime") {
          const currentEndDate = normalizeDateOnly(branch.subscription_end_date);
          if (currentEndDate && currentEndDate >= today) {
            const nextStart = new Date(`${currentEndDate}T00:00:00.000Z`);
            nextStart.setUTCDate(nextStart.getUTCDate() + 1);
            startDate = nextStart.toISOString().slice(0, 10);
          }
        }
        const [plans] = await connection.execute(
          "SELECT * FROM subscription_plans WHERE id = ? LIMIT 1",
          [payment.plan_id],
        );
        if (!plans[0]) {
          await connection.rollback();
          return { error: "The subscription plan linked to this payment is no longer available.", status: 409 };
        }
        const endDate = computeEndDate(startDate, payment.subscription_duration, plans[0]);
        if (payment.subscription_duration !== "lifetime" && !endDate) {
          await connection.rollback();
          return { error: "The subscription period could not be applied. Please contact support.", status: 409 };
        }

        await connection.execute(
          `UPDATE hospital_subscription_payments
           SET payment_status = 'paid',
               payment_method = 'razorpay',
               transaction_id = ?,
               verification_remarks = 'Payment verified by Razorpay',
               verified_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [paymentId, payment.id],
        );
        await connection.execute(
          `UPDATE hospital_branches
           SET plan_id = ?,
               subscription_duration = ?,
               subscription_start_date = ?,
               subscription_end_date = ?,
               subscription_status = 'active',
               status = CASE WHEN approval_status = 'approved' THEN 'active' ELSE status END,
               updated_by = ?
           WHERE id = ?`,
          [payment.plan_id, payment.subscription_duration, startDate, endDate, adminUserId, branch.id],
        );
        await connection.commit();
        return { paymentRecordId: payment.id };
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}

module.exports = { createPaymentService };
