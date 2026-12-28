function serializeCategory(category) {
  return { ...category, categoryCode: category.category_code };
}

function readCategory(body = {}) {
  const data = body && typeof body === "object" ? body : {};
  const name = typeof data.name === "string" ? data.name.trim() : "";
  const image = typeof data.image === "string" ? data.image.trim() : "";
  const description = typeof data.description === "string" ? data.description.trim() : "";
  if (!name || name.length > 191) {
    return { error: "Category name is required and must be 191 characters or fewer." };
  }
  if (image.length > 512) {
    return { error: "Category image path must be 512 characters or fewer." };
  }
  return {
    value: {
      name,
      image,
      description,
      status: data.status === "inactive" ? "inactive" : "active",
    },
  };
}

function createMedicineCategoryController(service) {
  return {
    async list(request, response, next) {
      try {
        const categories = await service.list(request.auth.id);
        return response.json({ categories: categories.map(serializeCategory) });
      } catch (error) {
        return next(error);
      }
    },

    async create(request, response, next) {
      try {
        const { error, value } = readCategory(request.body);
        if (error) return response.status(400).json({ message: error });
        const category = await service.create(value, request.auth.user_id, request.auth.id);
        return response.status(201).json({
          message: "Medicine category created.",
          category: serializeCategory(category),
        });
      } catch (error) {
        return next(error);
      }
    },

    async update(request, response, next) {
      try {
        const { error, value } = readCategory(request.body);
        if (error) return response.status(400).json({ message: error });
        const category = await service.update(
          request.params.id,
          value,
          request.auth.user_id,
          request.auth.id,
        );
        return response.json({
          message: "Medicine category updated.",
          category: serializeCategory(category),
        });
      } catch (error) {
        return next(error);
      }
    },

    async remove(request, response, next) {
      try {
        await service.remove(request.params.id, request.auth.id);
        return response.json({ message: "Medicine category deleted." });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createMedicineCategoryController };
