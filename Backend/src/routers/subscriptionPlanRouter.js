const express = require("express");
const jwt = require("jsonwebtoken");

function requireSuperAdmin(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to manage subscription plans." });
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

function createSubscriptionPlanRouter(controller) {
  const router = express.Router();
  router.get("/public/subscription-plans", controller.list);

  router.get("/super-admin/subscription-plans", requireSuperAdmin, controller.list);
  router.post("/super-admin/subscription-plans", requireSuperAdmin, controller.create);
  router.get("/super-admin/subscription-plans/:id", requireSuperAdmin, controller.get);
  router.put("/super-admin/subscription-plans/:id", requireSuperAdmin, controller.update);
  router.patch("/super-admin/subscription-plans/:id/status", requireSuperAdmin, controller.status);
  router.post("/super-admin/subscription-plans/:id/duplicate", requireSuperAdmin, controller.duplicate);
  router.delete("/super-admin/subscription-plans/:id", requireSuperAdmin, controller.remove);

  return router;
}

module.exports = createSubscriptionPlanRouter;
