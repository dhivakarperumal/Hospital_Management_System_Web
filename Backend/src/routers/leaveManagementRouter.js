const express = require("express");
const jwt = require("jsonwebtoken");

function authenticate(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) return response.status(401).json({ message: "Sign in to continue." });
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function createLeaveManagementRouter(controller) {
  const router = express.Router();
  router.use(authenticate);
  router.get("/leave-management/admin-data", controller.adminData);
  router.post("/leave-management/assignments", controller.saveAssignments);
  router.get("/leave-management/my-settings", controller.mySettings);
  router.get("/leave-management/my-leaves", controller.myLeaves);
  router.post("/leave-management/apply", controller.apply);
  router.put("/leave-management/:id/status", controller.updateStatus);
  return router;
}

module.exports = createLeaveManagementRouter;
