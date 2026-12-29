function createPharmacistReceiptSettingsController(service) {
  return {
    async get(request, response, next) {
      try {
        const settings = await service.getSettings(request.auth);
        return response.json(settings);
      } catch (error) {
        return next(error);
      }
    },

    async save(request, response, next) {
      try {
        const settings = await service.saveSettings(request.auth, request.body || {});
        return response.json(settings);
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createPharmacistReceiptSettingsController };
