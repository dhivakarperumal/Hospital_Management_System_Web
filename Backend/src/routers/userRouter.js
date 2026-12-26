const express = require("express");
const jwt = require("jsonwebtoken");

function requireAuthentication(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in and provide a Bearer token to access users." });
  }

  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired. Sign in again." });
  }
}

function requireAdmin(request, response, next) {
  if (request.auth?.role !== "admin") {
    return response.status(403).json({ message: "Administrator access is required to list users." });
  }
  return next();
}

function createUserRouter(authService) {
  const router = express.Router();

  router.get("/me", requireAuthentication, async (request, response, next) => {
    try {
      const user = await authService.getProfile(request.auth.id);
      if (!user) return response.status(404).json({ message: "User account was not found." });
      return response.json({ user });
    } catch (error) {
      return next(error);
    }
  });

  router.put("/me", requireAuthentication, async (request, response, next) => {
    try {
      const body = request.body || {};
      const username = typeof body.username === "string" ? body.username.trim() : "";
      const name = typeof body.name === "string" ? body.name.trim() : username;
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const phone = typeof body.phone === "string" ? body.phone : "";
      const address = typeof body.address === "string" ? body.address : "";

      if (name.length < 2 || name.length > 150) {
        return response.status(400).json({ message: "Name must be between 2 and 150 characters." });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191) {
        return response.status(400).json({ message: "Enter a valid email address." });
      }

      try {
        const user = await authService.updateProfile(request.auth.id, request.auth.user_id, { username: name, email, phone, address });
        if (!user) return response.status(404).json({ message: "User account was not found." });
        return response.json({ message: "Profile updated.", user });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "This email or phone number is already in use." });
        }
        throw error;
      }
    } catch (error) {
      return next(error);
    }
  });

  router.put("/me/password", requireAuthentication, async (request, response, next) => {
    try {
      const currentPassword = typeof request.body?.currentPassword === "string" ? request.body.currentPassword : "";
      const newPassword = typeof request.body?.newPassword === "string" ? request.body.newPassword : "";
      if (!currentPassword) return response.status(400).json({ message: "Enter your current password." });
      if (newPassword.length < 8 || newPassword.length > 72) {
        return response.status(400).json({ message: "New password must be between 8 and 72 characters." });
      }
      const result = await authService.changePassword(request.auth.id, request.auth.user_id, currentPassword, newPassword);
      if (result.error === "not_found") return response.status(404).json({ message: "User account was not found." });
      if (result.error === "invalid_current_password") {
        return response.status(400).json({ message: "The current password is incorrect." });
      }
      return response.json({ message: "Password updated." });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/me/deactivate", requireAuthentication, async (request, response, next) => {
    try {
      const currentPassword = typeof request.body?.currentPassword === "string"
        ? request.body.currentPassword
        : "";
      if (!currentPassword) {
        return response.status(400).json({ message: "Enter your current password." });
      }
      const result = await authService.deactivateAccount(request.auth.id, request.auth.user_id, currentPassword);
      if (result.error === "not_found") {
        return response.status(404).json({ message: "User account was not found." });
      }
      if (result.error === "invalid_current_password") {
        return response.status(400).json({ message: "The current password is incorrect." });
      }
      return response.json({ message: "Account deactivated." });
    } catch (error) {
      return next(error);
    }
  });

  router.put("/me/notifications", requireAuthentication, async (request, response, next) => {
    try {
      const user = await authService.updateNotificationPreferences(request.auth.id, request.auth.user_id, request.body || {});
      if (!user) return response.status(404).json({ message: "User account was not found." });
      return response.json({ message: "Notification preference saved.", user });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/me/photo", requireAuthentication, async (request, response, next) => {
    try {
      const user = await authService.removeProfileImage(request.auth.id, request.auth.user_id);
      if (!user) return response.status(404).json({ message: "User account was not found." });
      return response.json({ message: "Profile photo removed.", user });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/me/deactivate", requireAuthentication, async (request, response, next) => {
    try {
      const currentPassword = typeof request.body?.currentPassword === "string" ? request.body.currentPassword : "";
      if (!currentPassword) {
        return response.status(400).json({ message: "Enter your current password to confirm deactivation." });
      }
      const result = await authService.deactivateAccount(request.auth.id, request.auth.user_id, currentPassword);
      if (result.error === "not_found") return response.status(404).json({ message: "User account was not found." });
      if (result.error === "forbidden_superadmin") {
        return response.status(403).json({ message: "Super Admin accounts cannot be deactivated here." });
      }
      if (result.error === "invalid_current_password") {
        return response.status(400).json({ message: "The current password is incorrect." });
      }
      return response.json({ message: "Account deactivated." });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/", requireAuthentication, requireAdmin, async (request, response, next) => {
    try {
      return response.json(await authService.listUsers());
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createUserRouter;
