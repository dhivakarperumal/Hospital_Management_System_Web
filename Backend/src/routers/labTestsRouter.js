const express = require("express");
const jwt = require("jsonwebtoken");

function requireAuthentication(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to manage lab tests." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    if (!request.auth.user_id) {
      return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function createLabTestsRouter(controller) {
  const router = express.Router();
  router.get("/lab-tests/catalog", requireAuthentication, controller.list);
  router.post("/lab-tests/catalog", requireAuthentication, controller.create);
  return router;
}

module.exports = createLabTestsRouter;
