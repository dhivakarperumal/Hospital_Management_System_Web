function createMedicineTypeController(service) {
  return {
    async list(request, response, next) {
      try {
        const medicineTypes = await service.list();
        return response.json({
          medicineTypes: medicineTypes.map((type) => ({
            ...type,
            typeCode: type.type_code,
            administrationRoute: type.administration_route,
            storageInstruction: type.storage_instruction,
          })),
        });
      } catch (error) {
        return next(error);
      }
    },

    async create(request, response, next) {
      try {
        const name = typeof request.body?.name === "string" ? request.body.name.trim() : "";
        const image = typeof request.body?.image === "string" ? request.body.image.trim() : "";
        const description = typeof request.body?.description === "string" ? request.body.description.trim() : "";
        const administrationRoute = typeof request.body?.administrationRoute === "string"
          ? request.body.administrationRoute.trim()
          : "";
        const storageInstruction = typeof request.body?.storageInstruction === "string"
          ? request.body.storageInstruction.trim()
          : "";
        if (!name || name.length > 191) {
          return response.status(400).json({ message: "Medicine type name is required and must be 191 characters or fewer." });
        }
        if (image.length > 512) {
          return response.status(400).json({ message: "Medicine type image path must be 512 characters or fewer." });
        }
        if (administrationRoute.length > 191) {
          return response.status(400).json({ message: "Administration route must be 191 characters or fewer." });
        }
        const status = request.body?.status === "inactive" ? "inactive" : "active";
        const medicineType = await service.create(
          { name, image, description, administrationRoute, storageInstruction, status },
          request.auth.user_id,
          request.auth.id,
        );
        return response.status(201).json({
          message: "Medicine type created.",
          medicineType: {
            ...medicineType,
            typeCode: medicineType.type_code,
            administrationRoute: medicineType.administration_route,
            storageInstruction: medicineType.storage_instruction,
          },
        });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createMedicineTypeController };
