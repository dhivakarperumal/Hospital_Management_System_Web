function createEquipmentController(service) {
  return {
    async hospitals(request, response, next) {
      try {
        response.json({ data: await service.hospitals(request.equipmentAccess) });
      } catch (error) {
        next(error);
      }
    },

    async nextCode(request, response, next) {
      try {
        response.json({
          data: await service.nextCode(request.equipmentAccess, request.query.hospitalId),
        });
      } catch (error) {
        next(error);
      }
    },

    async departments(request, response, next) {
      try {
        response.json({
          data: await service.departments(request.equipmentAccess, request.params.hospitalId),
        });
      } catch (error) {
        next(error);
      }
    },

    async employees(request, response, next) {
      try {
        response.json({
          data: await service.employees(request.equipmentAccess, request.params.hospitalId),
        });
      } catch (error) {
        next(error);
      }
    },

    async locations(request, response, next) {
      try {
        response.json({
          data: await service.locations(request.equipmentAccess, request.params.hospitalId),
        });
      } catch (error) {
        next(error);
      }
    },

    async categories(request, response, next) {
      try {
        response.json({
          data: await service.categories(
            request.equipmentAccess,
            request.query.hospitalId,
            request.query.includeInactive === "true",
          ),
        });
      } catch (error) {
        next(error);
      }
    },

    async subcategories(request, response, next) {
      try {
        response.json({
          data: await service.subcategories(
            request.equipmentAccess,
            request.params.categoryId,
            request.query.hospitalId,
            request.query.includeInactive === "true",
          ),
        });
      } catch (error) {
        next(error);
      }
    },

    async list(request, response, next) {
      try {
        response.json({
          data: await service.list(request.equipmentAccess, request.query),
        });
      } catch (error) {
        next(error);
      }
    },

    async get(request, response, next) {
      try {
        const equipment = await service.get(request.equipmentAccess, request.params.id);
        if (!equipment) return response.status(404).json({ message: "Equipment was not found." });
        response.json({ data: equipment });
      } catch (error) {
        next(error);
      }
    },

    async create(request, response, next) {
      try {
        const equipment = await service.create(request.equipmentAccess, request.body || {});
        response.status(201).json({ message: "Equipment saved successfully.", data: equipment });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "An equipment serial number or category name already exists in this hospital." });
        }
        next(error);
      }
    },

    async update(request, response, next) {
      try {
        const equipment = await service.update(
          request.equipmentAccess,
          request.params.id,
          request.body || {},
        );
        if (!equipment) return response.status(404).json({ message: "Equipment was not found." });
        response.json({ message: "Equipment updated successfully.", data: equipment });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "An equipment serial number already exists in this hospital." });
        }
        next(error);
      }
    },

    async remove(request, response, next) {
      try {
        const removed = await service.remove(request.equipmentAccess, request.params.id);
        if (!removed) return response.status(404).json({ message: "Equipment was not found." });
        response.json({ message: "Equipment removed successfully." });
      } catch (error) {
        next(error);
      }
    },

    async history(request, response, next) {
      try {
        const history = await service.history(request.equipmentAccess, request.params.id);
        if (!history) return response.status(404).json({ message: "Equipment was not found." });
        response.json({ data: history });
      } catch (error) {
        next(error);
      }
    },

    async createCategory(request, response, next) {
      try {
        const category = await service.createCategory(request.equipmentAccess, request.body || {});
        response.status(201).json({ message: "Equipment category created.", data: category });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "That equipment category already exists." });
        }
        next(error);
      }
    },

    async updateCategory(request, response, next) {
      try {
        const updated = await service.updateCategory(
          request.equipmentAccess,
          request.params.id,
          request.body || {},
        );
        if (!updated) return response.status(404).json({ message: "Equipment category was not found." });
        response.json({ message: "Equipment category updated." });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "That equipment category already exists." });
        }
        next(error);
      }
    },

    async setCategoryStatus(request, response, next) {
      try {
        const updated = await service.setCategoryStatus(
          request.equipmentAccess,
          request.params.id,
          request.body || {},
        );
        if (!updated) return response.status(404).json({ message: "Equipment category was not found." });
        response.json({ message: "Equipment category status updated." });
      } catch (error) {
        next(error);
      }
    },

    async deleteCategory(request, response, next) {
      try {
        const removed = await service.deleteCategory(
          request.equipmentAccess,
          request.params.id,
          request.body || {},
        );
        if (!removed) return response.status(404).json({ message: "Equipment category was not found." });
        response.json({ message: "Equipment category deleted." });
      } catch (error) {
        next(error);
      }
    },

    async createSubcategory(request, response, next) {
      try {
        const subcategory = await service.createSubcategory(request.equipmentAccess, request.body || {});
        response.status(201).json({ message: "Equipment subcategory created.", data: subcategory });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "That subcategory already exists in this category." });
        }
        next(error);
      }
    },

    async updateSubcategory(request, response, next) {
      try {
        const updated = await service.updateSubcategory(
          request.equipmentAccess,
          request.params.id,
          request.body || {},
        );
        if (!updated) return response.status(404).json({ message: "Equipment subcategory was not found." });
        response.json({ message: "Equipment subcategory updated." });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "That subcategory already exists in this category." });
        }
        next(error);
      }
    },

    async setSubcategoryStatus(request, response, next) {
      try {
        const updated = await service.setSubcategoryStatus(
          request.equipmentAccess,
          request.params.id,
          request.body || {},
        );
        if (!updated) return response.status(404).json({ message: "Equipment subcategory was not found." });
        response.json({ message: "Equipment subcategory status updated." });
      } catch (error) {
        next(error);
      }
    },
  };
}

module.exports = { createEquipmentController };
