const express = require("express");

function createEquipmentRouter(controller, equipmentAccess) {
  const router = express.Router();
  router.use(equipmentAccess, (request, response, next) => {
    if (request.equipmentAccess?.role === "employee") {
      return response.status(403).json({ message: "Employees can request existing equipment but cannot manage the Equipment Master." });
    }
    return next();
  });

  router.get("/equipment/hospitals", controller.hospitals);
  router.get("/equipment/next-code", controller.nextCode);
  router.get("/equipment/departments/:hospitalId", controller.departments);
  router.get("/equipment/employees/:hospitalId", controller.employees);
  router.get("/equipment/locations/:hospitalId", controller.locations);
  router.get("/equipment/categories", controller.categories);
  router.post("/equipment/categories", controller.createCategory);
  router.put("/equipment/categories/:id", controller.updateCategory);
  router.patch("/equipment/categories/:id/status", controller.setCategoryStatus);
  router.delete("/equipment/categories/:id", controller.deleteCategory);
  router.get("/equipment/subcategories/:categoryId", controller.subcategories);
  router.post("/equipment/subcategories", controller.createSubcategory);
  router.put("/equipment/subcategories/:id", controller.updateSubcategory);
  router.patch("/equipment/subcategories/:id/status", controller.setSubcategoryStatus);

  router.get("/equipment", controller.list);
  router.post("/equipment", controller.create);
  router.get("/equipment/:id/history", controller.history);
  router.get("/equipment/:id", controller.get);
  router.put("/equipment/:id", controller.update);
  router.delete("/equipment/:id", controller.remove);

  return router;
}

module.exports = createEquipmentRouter;
