const fs = require("node:fs/promises");
const path = require("node:path");
const express = require("express");
const multer = require("multer");
const jwt = require("jsonwebtoken");
const { randomUUID } = require("node:crypto");

function requireSuperAdmin(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to manage hospital branches." });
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

function createHospitalRouter(hospitalController) {
  const router = express.Router();
  const parseMultipart = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  }).single("profilePhoto");

  router.use("/super-admin", requireSuperAdmin);

  const parseBranch = (request, response, next) => {
    parseMultipart(request, response, async (error) => {
      if (error) {
        return response.status(error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE" ? 413 : 400)
          .json({ message: error.message });
      }
      try {
        request.hospitalPayload = JSON.parse(request.body.payload || "{}");
      } catch {
        return response.status(400).json({ message: "Invalid branch payload." });
      }
      request.profileImage = null;
      if (request.file) {
        if (!["image/jpeg", "image/png"].includes(request.file.mimetype)) {
          return response.status(400).json({ message: "Profile photo must be JPG or PNG." });
        }
        const extension = request.file.mimetype === "image/png" ? "png" : "jpg";
        const directory = path.resolve(__dirname, "..", "uploads", "profiles");
        await fs.mkdir(directory, { recursive: true });
        const filename = `${randomUUID()}.${extension}`;
        await fs.writeFile(path.join(directory, filename), request.file.buffer, { flag: "wx" });
        request.profileImage = `/uploads/profiles/${filename}`;
      }
      next();
    });
  };

  router.post("/public/hospital-branches", parseBranch, hospitalController.create);

  router.get("/super-admin/hospital-branches", requireSuperAdmin, hospitalController.list);
  router.post("/super-admin/hospital-branches", requireSuperAdmin, parseBranch, hospitalController.create);
  router.get("/super-admin/hospital-branches/:id", requireSuperAdmin, hospitalController.get);
  router.put("/super-admin/hospital-branches/:id", requireSuperAdmin, parseBranch, hospitalController.update);
  router.patch("/super-admin/hospital-branches/:id/status", requireSuperAdmin, hospitalController.status);
  router.post("/super-admin/hospital-branches/:id/approve", requireSuperAdmin, hospitalController.approve);
  router.post("/super-admin/hospital-branches/:id/reject", requireSuperAdmin, hospitalController.reject);
  router.delete("/super-admin/hospital-branches/:id", requireSuperAdmin, hospitalController.archive);
  router.get("/super-admin/hospital-branches/:id/payment", requireSuperAdmin, hospitalController.getPayment);
  router.put("/super-admin/hospital-branches/:id/payment/verify", requireSuperAdmin, hospitalController.verifyPayment);

  return router;
}

module.exports = createHospitalRouter;
