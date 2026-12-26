function createMedicineCategoryController(service) {
  return {
    async list(request, response, next) {
      try {
        const categories = await service.list();
        return response.json({
          categories: categories.map((category) => ({
            ...category,
            categoryCode: category.category_code,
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
        if (!name || name.length > 191) {
          return response.status(400).json({ message: "Category name is required and must be 191 characters or fewer." });
        }
        if (image.length > 512) {
          return response.status(400).json({ message: "Category image path must be 512 characters or fewer." });
        }
        const status = request.body?.status === "inactive" ? "inactive" : "active";
        const category = await service.create(
          { name, image, description, status },
          request.auth.user_id,
          request.auth.id,
        );
        return response.status(201).json({
          message: "Medicine category created.",
          category: { ...category, categoryCode: category.category_code },
        });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createMedicineCategoryController };
