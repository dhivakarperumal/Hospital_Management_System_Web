function createRoomBedController(service) {
  const respond = (handler) => async (request, response, next) => {
    try {
      const result = await handler(request);
      if (result === null || result === false) {
        return response.status(404).json({ message: "The requested bed management record was not found." });
      }
      return response.json({ data: result });
    } catch (error) {
      return next(error);
    }
  };

  return {
    hospitals: respond((request) => service.hospitals(request.equipmentAccess)),
    dashboard: respond((request) => service.dashboard(request.equipmentAccess, request.query.hospitalId)),
    floors: respond((request) => service.listFloors(request.equipmentAccess, request.query.hospitalId)),
    createFloor: respond((request) => service.createFloor(request.equipmentAccess, request.body || {})),
    updateFloor: respond((request) => service.updateFloor(request.equipmentAccess, request.params.id, request.body || {})),
    deleteFloor: respond((request) => service.deleteFloor(request.equipmentAccess, request.params.id, request.query.hospitalId)),
    rooms: respond((request) => service.listRooms(request.equipmentAccess, {
      hospitalId: request.query.hospitalId,
      floorId: request.query.floorId,
      includeInactive: request.query.includeInactive === "true",
    })),
    createRoom: respond((request) => service.createRoom(request.equipmentAccess, request.body || {})),
    updateRoom: respond((request) => service.updateRoom(request.equipmentAccess, request.params.id, request.body || {})),
    deleteRoom: respond((request) => service.deleteRoom(request.equipmentAccess, request.params.id, request.query.hospitalId)),
    beds: respond((request) => service.listBeds(request.equipmentAccess, {
      hospitalId: request.query.hospitalId,
      floorId: request.query.floorId,
      roomId: request.query.roomId,
      status: request.query.status,
      search: request.query.search,
      includeInactive: request.query.includeInactive === "true",
    })),
    createBed: respond((request) => service.createBed(request.equipmentAccess, request.body || {})),
    updateBed: respond((request) => service.updateBed(request.equipmentAccess, request.params.id, request.body || {})),
    deleteBed: respond((request) => service.deleteBed(request.equipmentAccess, request.params.id, request.query.hospitalId)),
    allocate: respond((request) => service.allocate(request.equipmentAccess, request.body || {})),
    discharge: respond((request) => service.discharge(
      request.equipmentAccess,
      request.params.id,
      request.query.hospitalId,
    )),
    history: respond((request) => service.history(request.equipmentAccess, {
      hospitalId: request.query.hospitalId,
      patientId: request.query.patientId,
      page: request.query.page,
      pageSize: request.query.pageSize,
    })),
  };
}

module.exports = { createRoomBedController };
