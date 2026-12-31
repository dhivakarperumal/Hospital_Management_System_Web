const fs = require("node:fs/promises");
const path = require("node:path");
const express = require("express");
const multer = require("multer");
const jwt = require("jsonwebtoken");
const { randomUUID } = require("node:crypto");

const HOSPITAL_DOCUMENT_FIELDS = [
  { name: "hospitalRegistrationCertificate", documentType: "hospital_registration_certificate", maxCount: 1 },
  { name: "nabhCertificate", documentType: "nabh_certificate", maxCount: 1 },
  { name: "governmentApprovalCertificate", documentType: "government_approval_certificate", maxCount: 1 },
  { name: "fireSafetyCertificate", documentType: "fire_safety_certificate", maxCount: 1 },
  { name: "pollutionControlCertificate", documentType: "pollution_control_certificate", maxCount: 1 },
  { name: "buildingApprovalCertificate", documentType: "building_approval_certificate", maxCount: 1 },
  { name: "ownerIdProof", documentType: "owner_id_proof", maxCount: 1 },
  { name: "gstCertificate", documentType: "gst_certificate", maxCount: 1 },
  { name: "otherDocuments", documentType: "other_documents", maxCount: 10 },
];

function getHospitalDocumentExtension(buffer) {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (/^GIF8[79]a$/.test(buffer.subarray(0, 6).toString("ascii"))) return "gif";
  if (buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") return "pdf";
  return null;
}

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
    limits: { fileSize: 10 * 1024 * 1024, files: 20 },
  }).fields([
    { name: "profilePhoto", maxCount: 1 },
    { name: "hospitalLogo", maxCount: 1 },
    ...HOSPITAL_DOCUMENT_FIELDS.map(({ name, maxCount }) => ({ name, maxCount })),
  ]);

  router.use("/super-admin", requireSuperAdmin);

  const parseBranch = (request, response, next) => {
    parseMultipart(request, response, async (error) => {
      if (error) {
        const status = error instanceof multer.MulterError
          && ["LIMIT_FILE_SIZE", "LIMIT_FILE_COUNT"].includes(error.code) ? 413 : 400;
        return response.status(status)
          .json({ message: error.message });
      }
      try {
        request.hospitalPayload = JSON.parse(request.body.payload || "{}");
      } catch {
        return response.status(400).json({ message: "Invalid branch payload." });
      }
      request.profileImage = null;
      request.hospitalLogo = null;
      const profilePhoto = request.files?.profilePhoto?.[0];
      const hospitalLogo = request.files?.hospitalLogo?.[0];
      for (const [file, label] of [[profilePhoto, "Profile photo"], [hospitalLogo, "Hospital logo"]]) {
        if (file && (!["image/jpeg", "image/png"].includes(file.mimetype) || file.size > 5 * 1024 * 1024)) {
          return response.status(400).json({ message: `${label} must be JPG or PNG and no larger than 5 MB.` });
        }
      }
      const uploadedDocuments = [];
      for (const { name, documentType } of HOSPITAL_DOCUMENT_FIELDS) {
        for (const file of request.files?.[name] || []) {
          const extension = getHospitalDocumentExtension(file.buffer);
          if (!extension || file.size > 10 * 1024 * 1024) {
            return response.status(400).json({ message: "Hospital documents must be valid PDF or image files up to 10 MB." });
          }
          uploadedDocuments.push({ documentType, file, extension });
        }
      }

      const storeImage = async (file, folder) => {
        if (!file) return null;
        const extension = file.mimetype === "image/png" ? "png" : "jpg";
        const directory = path.resolve(__dirname, "..", "uploads", folder);
        await fs.mkdir(directory, { recursive: true });
        const filename = `${randomUUID()}.${extension}`;
        await fs.writeFile(path.join(directory, filename), file.buffer, { flag: "wx" });
        return `/uploads/${folder}/${filename}`;
      };
      request.hospitalDocuments = [];
      const documentsDirectory = path.resolve(__dirname, "..", "private-uploads", "hospital-documents");
      try {
        request.profileImage = await storeImage(profilePhoto, "profiles");
        request.hospitalLogo = await storeImage(hospitalLogo, "hospital-logos");
        if (uploadedDocuments.length) await fs.mkdir(documentsDirectory, { recursive: true });
        for (const { documentType, file, extension } of uploadedDocuments) {
          const storageName = `${randomUUID()}.${extension}`;
          await fs.writeFile(path.join(documentsDirectory, storageName), file.buffer, { flag: "wx" });
          request.hospitalDocuments.push({
            documentType,
            originalName: String(file.originalname || "document").replace(/[\\/]/g, "_").slice(0, 255),
            storageName,
          });
        }
      } catch (writeError) {
        await Promise.all(request.hospitalDocuments.map((document) => (
          fs.rm(path.join(documentsDirectory, document.storageName), { force: true })
        )));
        return next(writeError);
      }
      next();
    });
  };

  router.post("/public/hospital-branches", parseBranch, hospitalController.create);

  router.get("/super-admin/hospital-branches", requireSuperAdmin, hospitalController.list);
  router.post("/super-admin/hospital-branches", requireSuperAdmin, parseBranch, hospitalController.create);
  router.get("/super-admin/hospital-branches/:id/employees", requireSuperAdmin, hospitalController.employees);
  router.get("/super-admin/hospital-branches/:id/usage-counts", requireSuperAdmin, hospitalController.usageCounts);
  router.get("/super-admin/hospital-branches/:id", requireSuperAdmin, hospitalController.get);
  router.get("/super-admin/hospital-branches/:id/documents/:documentId", requireSuperAdmin, hospitalController.downloadDocument);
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
