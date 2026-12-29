const express = require("express");
const jwt = require("jsonwebtoken");

function requireSalaryAdmin(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to manage employee salaries." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    const role = String(request.auth.role || "").toLowerCase();
    if (!["admin", "superadmin"].includes(role)) {
      return response.status(403).json({ message: "Admin access is required for salary management." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function createSalaryRouter(salaryController) {
  const router = express.Router();

  router.get("/admin/salaries/details", requireSalaryAdmin, salaryController.details);
  router.get("/admin/salaries/history", requireSalaryAdmin, salaryController.history);
  router.post("/admin/salaries/pay", requireSalaryAdmin, salaryController.pay);
  router.put("/admin/salaries/pay/:id", requireSalaryAdmin, salaryController.update);
  router.delete("/admin/salaries/pay/:id", requireSalaryAdmin, salaryController.remove);

  return router;
}

module.exports = createSalaryRouter;
