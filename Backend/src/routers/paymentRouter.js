const express = require("express");
const jwt = require("jsonwebtoken");

function requireSuperAdmin(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to manage payments." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    if (request.auth.role !== "superadmin") {
      return response.status(403).json({ message: "Super Admin access is required." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function createPaymentRouter(paymentController) {
  const router = express.Router();
  router.use("/super-admin", requireSuperAdmin);

  router.get("/super-admin/payments/overview", requireSuperAdmin, paymentController.overview);
  router.get("/super-admin/payments", requireSuperAdmin, paymentController.list);
  router.get("/super-admin/payments/:id", requireSuperAdmin, paymentController.get);
  router.post("/super-admin/payments/:id/approve", requireSuperAdmin, paymentController.approve);
  router.post("/super-admin/payments/:id/reject", requireSuperAdmin, paymentController.reject);
  router.post("/super-admin/hospital-branches/:id/subscription", requireSuperAdmin, paymentController.renew);

  return router;
}

module.exports = createPaymentRouter;
