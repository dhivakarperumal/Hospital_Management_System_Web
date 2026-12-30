function createLeaveManagementController(service) {
  return {
    async adminData(request, response, next) {
      try {
        response.json(await service.getAdminData(request.auth, request.query || {}));
      } catch (error) {
        next(error);
      }
    },
    async saveAssignments(request, response, next) {
      try {
        response.json(await service.saveAssignments(request.auth, request.body || {}));
      } catch (error) {
        next(error);
      }
    },
    async mySettings(request, response, next) {
      try {
        response.json(await service.getMySettings(request.auth));
      } catch (error) {
        next(error);
      }
    },
    async myLeaves(request, response, next) {
      try {
        response.json(await service.getMyLeaves(request.auth));
      } catch (error) {
        next(error);
      }
    },
    async apply(request, response, next) {
      try {
        response.status(201).json({ leave: await service.apply(request.auth, request.body || {}) });
      } catch (error) {
        next(error);
      }
    },
    async updateStatus(request, response, next) {
      try {
        response.json({ leave: await service.updateStatus(request.auth, request.params.id, request.body || {}) });
      } catch (error) {
        next(error);
      }
    },
  };
}

module.exports = { createLeaveManagementController };
