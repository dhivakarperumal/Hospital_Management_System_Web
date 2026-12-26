function serializeMedicineType(type) {
  return {
    ...type,
    typeCode: type.type_code,
    administrationRoute: type.administration_route,
    storageInstruction: type.storage_instruction,
  };
}

function readMedicineType(body = {}) {
  const data = body && typeof body === "object" ? body : {};
  const name = typeof data.name === "string" ? data.name.trim() : "";
  const image = typeof data.image === "string" ? data.image.trim() : "";
  const description = typeof data.description === "string" ? data.description.trim() : "";
  const administrationRoute = typeof data.administrationRoute === "string"
    ? data.administrationRoute.trim()
    : "";
  const storageInstruction = typeof data.storageInstruction === "string"
    ? data.storageInstruction.trim()
    : "";
  if (!name || name.length > 191) {
    return { error: "Medicine type name is required and must be 191 characters or fewer." };
  }
  if (image.length > 512) {
    return { error: "Medicine type image path must be 512 characters or fewer." };
  }
  if (administrationRoute.length > 191) {
    return { error: "Administration route must be 191 characters or fewer." };
  }
  return {
    value: {
      name,
      image,
      description,
      administrationRoute,
      storageInstruction,
      status: data.status === "inactive" ? "inactive" : "active",
    },
  };
}

function createMedicineTypeController(service) {
  return {
    async list(request, response, next) {
      try {
        const medicineTypes = await service.list(request.auth.id);
        return response.json({ medicineTypes: medicineTypes.map(serializeMedicineType) });
      } catch (error) {
        return next(error);
      }
    },

    async create(request, response, next) {
      try {
        const { error, value } = readMedicineType(request.body);
        if (error) return response.status(400).json({ message: error });
        const medicineType = await service.create(value, request.auth.user_id, request.auth.id);
        return response.status(201).json({
          message: "Medicine type created.",
          medicineType: serializeMedicineType(medicineType),
        });
      } catch (error) {
        return next(error);
      }
    },

    async update(request, response, next) {
      try {
        const { error, value } = readMedicineType(request.body);
        if (error) return response.status(400).json({ message: error });
        const medicineType = await service.update(
          request.params.id,
          value,
          request.auth.user_id,
          request.auth.id,
        );
        return response.json({
          message: "Medicine type updated.",
          medicineType: serializeMedicineType(medicineType),
        });
      } catch (error) {
        return next(error);
      }
    },

    async remove(request, response, next) {
      try {
        await service.remove(request.params.id, request.auth.id);
        return response.json({ message: "Medicine type deleted." });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createMedicineTypeController };
