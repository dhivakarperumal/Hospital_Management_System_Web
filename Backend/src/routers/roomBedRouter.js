const express = require("express");

function createRoomBedRouter(controller, access) {
  const router = express.Router();
  router.use("/room-beds", access);
  router.get("/room-beds/hospitals", controller.hospitals);
  router.get("/room-beds/dashboard", controller.dashboard);
  router.get("/room-beds/floors", controller.floors);
  router.post("/room-beds/floors", controller.createFloor);
  router.put("/room-beds/floors/:id", controller.updateFloor);
  router.delete("/room-beds/floors/:id", controller.deleteFloor);
  router.get("/room-beds/rooms", controller.rooms);
  router.post("/room-beds/rooms", controller.createRoom);
  router.put("/room-beds/rooms/:id", controller.updateRoom);
  router.delete("/room-beds/rooms/:id", controller.deleteRoom);
  router.get("/room-beds/beds", controller.beds);
  router.post("/room-beds/beds", controller.createBed);
  router.put("/room-beds/beds/:id", controller.updateBed);
  router.delete("/room-beds/beds/:id", controller.deleteBed);
  router.post("/room-beds/allocations", controller.allocate);
  router.post("/room-beds/allocations/:id/discharge", controller.discharge);
  router.get("/room-beds/allocations", controller.history);
  return router;
}

module.exports = createRoomBedRouter;
