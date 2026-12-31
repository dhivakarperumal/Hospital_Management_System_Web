const path = require("node:path");

function createHospitalController(hospitalService) {
  return {
    async list(request, response, next) {
      try {
        const page = Math.max(Math.floor(Number(request.query.page || 1) || 1), 1);
        const pageSize = Math.min(Math.max(Math.floor(Number(request.query.pageSize || 10) || 10), 1), 100);
        const result = await hospitalService.list({
          page,
          pageSize,
          search: String(request.query.search || "").trim(),
          status: String(request.query.status || "all"),
          planId: String(request.query.planId || "all"),
          actorUserId: request.auth?.user_id || null,
        });
        response.json(result);
      } catch (error) {
        next(error);
      }
    },
    async get(request, response, next) {
      try {
        const shop = await hospitalService.get(request.params.id);
        if (!shop) return response.status(404).json({ message: "Hospital branch was not found." });
        response.json({ shop });
      } catch (error) {
        next(error);
      }
    },
    async employees(request, response, next) {
      try {
        const employees = await hospitalService.employees(request.params.id);
        if (!employees) return response.status(404).json({ message: "Hospital branch was not found." });
        response.json({ employees });
      } catch (error) {
        next(error);
      }
    },
    async usageCounts(request, response, next) {
      try {
        const counts = await hospitalService.usageCounts(request.params.id);
        if (!counts) return response.status(404).json({ message: "Hospital branch was not found." });
        response.json({ counts });
      } catch (error) {
        next(error);
      }
    },
    async create(request, response, next) {
      try {
        const result = await hospitalService.create(
          request.hospitalPayload,
          request.profileImage,
          request.hospitalLogo,
          request.hospitalDocuments,
          request.auth?.user_id || null,
        );
        response.status(201).json({ message: "Hospital branch created. User account will be created after approval.", shop: result.shop });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") return response.status(409).json({ message: "A branch with this email or mobile number already exists." });
        next(error);
      }
    },
    async update(request, response, next) {
      try {
        const shop = await hospitalService.update(
          request.params.id,
          request.hospitalPayload,
          request.profileImage,
          request.hospitalLogo,
          request.hospitalDocuments,
          request.auth?.user_id || null,
        );
        if (!shop) return response.status(404).json({ message: "Hospital branch was not found." });
        response.json({ message: "Hospital branch updated.", shop });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") return response.status(409).json({ message: "This email or mobile number is already in use." });
        next(error);
      }
    },
    async downloadDocument(request, response, next) {
      try {
        const document = await hospitalService.getDocument(request.params.id, request.params.documentId);
        if (!document) return response.status(404).json({ message: "Hospital document was not found." });
        const filePath = path.resolve(
          __dirname,
          "..",
          "private-uploads",
          "hospital-documents",
          path.basename(document.storage_name),
        );
        response.download(filePath, document.original_name, (error) => {
          if (error && !response.headersSent) next(error);
        });
      } catch (error) {
        next(error);
      }
    },
    async status(request, response, next) {
      try {
        const shop = await hospitalService.setStatus(request.params.id, request.body?.status, request.auth?.user_id || null);
        if (!shop) return response.status(404).json({ message: "Hospital branch was not found." });
        response.json({ message: "Branch status updated.", shop });
      } catch (error) {
        next(error);
      }
    },
    async approve(request, response, next) {
      try {
        const result = await hospitalService.approve(request.params.id, request.auth?.user_id || null);
        if (result?.error) return response.status(400).json({ message: result.error });
        if (!result?.shop) return response.status(404).json({ message: "Hospital branch was not found." });
        const shop = result.shop;
        response.json({
          message: "Hospital branch approved.",
          shop,
          credentials: {
            identifier: shop.email,
            username: shop.owner_username,
            temporaryPassword: result.temporaryPassword,
          },
        });
      } catch (error) {
        next(error);
      }
    },
    async reject(request, response, next) {
      try {
        const shop = await hospitalService.setStatus(request.params.id, "rejected", request.auth?.user_id || null);
        if (!shop) return response.status(404).json({ message: "Hospital branch was not found." });
        response.json({ message: "Hospital branch rejected.", shop });
      } catch (error) {
        next(error);
      }
    },
    async archive(request, response, next) {
      try {
        if (!await hospitalService.archive(request.params.id)) {
          return response.status(404).json({ message: "Hospital branch was not found." });
        }
        response.json({ message: "Hospital branch archived." });
      } catch (error) {
        next(error);
      }
    },
    async getPayment(request, response, next) {
      try {
        const result = await hospitalService.getPayment(request.params.id);
        if (!result?.shop) return response.status(404).json({ message: "Hospital branch was not found." });
        response.json(result);
      } catch (error) {
        next(error);
      }
    },
    async verifyPayment(request, response, next) {
      try {
        const result = await hospitalService.verifyPayment(request.params.id, request.body || {}, request.auth?.user_id || null);
        if (!result) return response.status(404).json({ message: "Hospital branch was not found." });
        if (result.error) return response.status(400).json({ message: result.error });
        response.json({ message: "Subscription payment verified.", shop: result.shop });
      } catch (error) {
        next(error);
      }
    },
  };
}

module.exports = { createHospitalController };
