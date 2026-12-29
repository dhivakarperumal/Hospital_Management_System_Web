const express = require("express");

function createEquipmentRequestRouter(controller, equipmentAccess) {
  const router = express.Router();
  router.use(equipmentAccess);

  router.get("/equipment-requests/departments", controller.departments);
  router.get("/equipment-requests/options", controller.options);
  router.get("/equipment-requests/notifications", controller.notifications);
  router.patch(
    "/equipment-requests/notifications/:notificationId/read",
    controller.markNotificationRead,
  );
  router.get("/equipment-requests", controller.list);
  router.post("/equipment-requests", controller.create);
  router.get("/equipment-requests/:id", controller.get);
  router.put("/equipment-requests/:id", controller.update);
  router.patch("/equipment-requests/:id/cancel", controller.cancel);
  router.post("/equipment-requests/:id/review", controller.review);
  router.post("/equipment-requests/:id/items/:itemId/link", controller.linkItem);
  router.post("/equipment-requests/:id/ready", controller.markReady);
  router.post("/equipment-requests/:id/issues", controller.issue);
  router.post("/equipment-requests/:id/confirm", controller.confirmReceipt);

  return router;
}

module.exports = createEquipmentRequestRouter;
