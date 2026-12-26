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

  router.get("/super-admin/payments/overview", paymentController.overview);
  router.get("/super-admin/payments", paymentController.list);
  router.get("/super-admin/payments/:id", paymentController.get);
  router.post("/super-admin/payments/:id/approve", paymentController.approve);
  router.post("/super-admin/payments/:id/reject", paymentController.reject);
  router.post("/super-admin/hospital-branches/:id/subscription", paymentController.renew);

  return router;
}

module.exports = createPaymentRouter;
