const express = require("express");
const jwt = require("jsonwebtoken");

function requireFinanceAccess(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to access hospital finance." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    const role = String(request.auth.role || "").toLowerCase();
    if (!["admin", "superadmin"].includes(role)) {
      return response.status(403).json({ message: "Admin access is required for finance management." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function createFinanceRouter(financeController) {
  const router = express.Router();

  router.get("/admin/finance/summary", requireFinanceAccess, financeController.summary);

  router.get("/admin/finance/funds", requireFinanceAccess, financeController.listFunds);
  router.post("/admin/finance/funds", requireFinanceAccess, financeController.createFund);
  router.put("/admin/finance/funds/:id", requireFinanceAccess, financeController.updateFund);
  router.patch("/admin/finance/funds/:id/cancel", requireFinanceAccess, financeController.cancelFund);

  router.get("/admin/finance/expenses", requireFinanceAccess, financeController.listExpenses);
  router.post("/admin/finance/expenses", requireFinanceAccess, financeController.createExpense);
  router.put("/admin/finance/expenses/:id", requireFinanceAccess, financeController.updateExpense);
  router.patch("/admin/finance/expenses/:id/cancel", requireFinanceAccess, financeController.cancelExpense);

  return router;
}

module.exports = createFinanceRouter;
