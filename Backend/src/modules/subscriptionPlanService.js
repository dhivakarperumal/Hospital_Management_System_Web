function toPlanRow(row) {
  let features = row.features;
  if (typeof features === "string") {
    try {
      features = JSON.parse(features);
    } catch {
      features = {};
    }
  }
  return { ...row, features: features || {}, is_featured: Boolean(row.is_featured) };
}

function planPayload(body = {}) {
  const numberOrNull = (value) => value === null || value === "" || value === undefined ? null : Number(value);
  return {
    plan_code: String(body.planCode || "").trim().toUpperCase(),
    plan_name: String(body.planName || "").trim(),
    plan_type: ["live", "trial", "lifetime"].includes(body.planType) ? body.planType : "live",
    description: body.description ? String(body.description).trim() : null,
    trial_days: numberOrNull(body.trialDays),
    trial_amount: numberOrNull(body.trialAmount),
    monthly_price: Number(body.monthlyPrice || 0),
    quarterly_price: Number(body.quarterlyPrice || 0),
    half_yearly_price: Number(body.halfYearlyPrice || 0),
    yearly_price: Number(body.yearlyPrice || 0),
    lifetime_price: numberOrNull(body.lifetimePrice),
    duration_days: numberOrNull(body.durationDays),
    days_price: numberOrNull(body.daysPrice),
    free_trial_days: Number(body.freeTrialDays || 0),
    max_branches: numberOrNull(body.maxBranches),
    max_staff: numberOrNull(body.maxStaff),
    max_users: numberOrNull(body.maxUsers),
    max_products: numberOrNull(body.maxProducts),
    max_monthly_invoices: numberOrNull(body.maxMonthlyInvoices),
    grace_period_days: Number(body.gracePeriodDays || 0),
    is_featured: Boolean(body.isFeatured),
    display_order: Number(body.displayOrder || 0),
    status: body.status === "inactive" ? "inactive" : "active",
    features: JSON.stringify(body.features || {}),
  };
}

function createSubscriptionPlanService(pool) {
  return {
    async list({ page = 1, pageSize = 10, search = "", status = "all", planType = "all" }) {
      const safePage = Math.max(1, Math.floor(Number(page) || 1));
      const safePageSize = Math.min(Math.max(1, Math.floor(Number(pageSize) || 10)), 100);
      const clauses = [];
      const values = [];
      if (search) {
        clauses.push("(plan_name LIKE ? OR plan_code LIKE ?)");
        values.push(`%${search}%`, `%${search}%`);
      }
      if (status === "active" || status === "inactive") {
        clauses.push("status = ?");
        values.push(status);
      }
      if (planType === "trial") {
        clauses.push("(plan_type = 'trial' OR (plan_type <> 'lifetime' AND COALESCE(trial_days, 0) > 0))");
      } else if (planType === "live" || planType === "lifetime") {
        clauses.push("plan_type = ?");
        values.push(planType);
      }
      const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
      const offset = (safePage - 1) * safePageSize;
      const [plans] = await pool.execute(
        `SELECT * FROM subscription_plans ${where} ORDER BY display_order DESC, created_at DESC LIMIT ${safePageSize} OFFSET ${offset}`,
        values,
      );
      const [[summary]] = await pool.execute(
        "SELECT COUNT(*) AS total_plans, SUM(status = 'active') AS active_plans, SUM(status = 'inactive') AS inactive_plans FROM subscription_plans",
      );
      const [[countRow]] = await pool.execute(`SELECT COUNT(*) AS total FROM subscription_plans ${where}`, values);
      const total = Number(countRow.total || 0);
      return {
        plans: plans.map(toPlanRow),
        summary: {
          total_plans: Number(summary.total_plans || 0),
          active_plans: Number(summary.active_plans || 0),
          inactive_plans: Number(summary.inactive_plans || 0),
          total_shops_using: 0,
        },
        pagination: { page: safePage, pageSize: safePageSize, total, totalPages: Math.max(Math.ceil(total / safePageSize), 1) },
      };
    },

    async create(body) {
      const plan = planPayload(body);
      if (!plan.plan_name) return { error: "Plan name is required." };
      if (!plan.plan_code) plan.plan_code = `PLN-${Date.now()}`;
      await pool.execute(
        `INSERT INTO subscription_plans
         (plan_code, plan_name, plan_type, description, trial_days, trial_amount, monthly_price, quarterly_price, half_yearly_price, yearly_price, lifetime_price, duration_days, days_price, free_trial_days, max_branches, max_staff, max_users, max_products, max_monthly_invoices, grace_period_days, is_featured, display_order, status, features)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [plan.plan_code, plan.plan_name, plan.plan_type, plan.description, plan.trial_days, plan.trial_amount, plan.monthly_price, plan.quarterly_price, plan.half_yearly_price, plan.yearly_price, plan.lifetime_price, plan.duration_days, plan.days_price, plan.free_trial_days, plan.max_branches, plan.max_staff, plan.max_users, plan.max_products, plan.max_monthly_invoices, plan.grace_period_days, plan.is_featured, plan.display_order, plan.status, plan.features],
      );
      const [rows] = await pool.execute("SELECT * FROM subscription_plans WHERE plan_code = ? LIMIT 1", [plan.plan_code]);
      return { plan: toPlanRow(rows[0]) };
    },

    async get(id) {
      const [rows] = await pool.execute("SELECT * FROM subscription_plans WHERE id = ? LIMIT 1", [id]);
      return rows[0] ? toPlanRow(rows[0]) : null;
    },

    async update(id, body) {
      const plan = planPayload(body);
      if (!plan.plan_name) return { error: "Plan name is required." };
      if (!plan.plan_code) {
        const existing = await this.get(id);
        if (!existing) return { error: "Subscription plan was not found." };
        plan.plan_code = existing.plan_code;
      }
      await pool.execute(
        `UPDATE subscription_plans SET
         plan_code = ?, plan_name = ?, plan_type = ?, description = ?, trial_days = ?, trial_amount = ?,
         monthly_price = ?, quarterly_price = ?, half_yearly_price = ?, yearly_price = ?, lifetime_price = ?,
         duration_days = ?, days_price = ?, free_trial_days = ?, max_branches = ?, max_staff = ?, max_users = ?,
         max_products = ?, max_monthly_invoices = ?, grace_period_days = ?, is_featured = ?, display_order = ?,
         status = ?, features = ? WHERE id = ?`,
        [plan.plan_code, plan.plan_name, plan.plan_type, plan.description, plan.trial_days, plan.trial_amount, plan.monthly_price, plan.quarterly_price, plan.half_yearly_price, plan.yearly_price, plan.lifetime_price, plan.duration_days, plan.days_price, plan.free_trial_days, plan.max_branches, plan.max_staff, plan.max_users, plan.max_products, plan.max_monthly_invoices, plan.grace_period_days, plan.is_featured, plan.display_order, plan.status, plan.features, id],
      );
      const planRow = await this.get(id);
      return planRow ? { plan: planRow } : { error: "Subscription plan was not found." };
    },

    async setStatus(id, status) {
      const nextStatus = status === "active" ? "active" : "inactive";
      const [result] = await pool.execute("UPDATE subscription_plans SET status = ? WHERE id = ?", [nextStatus, id]);
      return result.affectedRows ? nextStatus : null;
    },

    async duplicate(id) {
      const [rows] = await pool.execute("SELECT * FROM subscription_plans WHERE id = ? LIMIT 1", [id]);
      if (!rows[0]) return null;
      const source = rows[0];
      let suffix = 1;
      let code = `${source.plan_code}-COPY`;
      while (true) {
        const [existing] = await pool.execute("SELECT id FROM subscription_plans WHERE plan_code = ? LIMIT 1", [code]);
        if (!existing[0]) break;
        suffix += 1;
        code = `${source.plan_code}-COPY${suffix}`;
      }
      await pool.execute(
        `INSERT INTO subscription_plans
         (plan_code, plan_name, plan_type, description, trial_days, trial_amount, monthly_price, quarterly_price, half_yearly_price, yearly_price, lifetime_price, duration_days, days_price, free_trial_days, max_branches, max_staff, max_users, max_products, max_monthly_invoices, grace_period_days, is_featured, display_order, status, features)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'inactive', ?)`,
        [code, `${source.plan_name} (Copy)`, source.plan_type, source.description, source.trial_days, source.trial_amount, source.monthly_price, source.quarterly_price, source.half_yearly_price, source.yearly_price, source.lifetime_price, source.duration_days, source.days_price, source.free_trial_days, source.max_branches, source.max_staff, source.max_users, source.max_products, source.max_monthly_invoices, source.grace_period_days, source.is_featured, source.display_order, source.features],
      );
      const [created] = await pool.execute("SELECT * FROM subscription_plans WHERE plan_code = ? LIMIT 1", [code]);
      return toPlanRow(created[0]);
    },

    async remove(id) {
      const [result] = await pool.execute("DELETE FROM subscription_plans WHERE id = ?", [id]);
      return result.affectedRows > 0;
    },
  };
}

module.exports = { createSubscriptionPlanService };
