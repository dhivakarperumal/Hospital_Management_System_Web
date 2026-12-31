function createAdminCodeSettingsController(service) {
  return {
    async get(request, response, next) {
      try {
        return response.json(await service.getSettings(request.auth));
      } catch (error) {
        return next(error);
      }
    },

    async save(request, response, next) {
      try {
        return response.json(await service.saveSettings(request.auth, request.body || {}));
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createAdminCodeSettingsController };
