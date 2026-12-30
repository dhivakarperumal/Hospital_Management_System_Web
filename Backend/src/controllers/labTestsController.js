const { readTest } = require("../modules/labTestsService");

function createLabTestsController(service) {
  return {
    async list(request, response, next) {
      try {
        const result = await service.list(request.auth, request.query.testType);
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async create(request, response, next) {
      try {
        const { error, value } = readTest(request.body);
        if (error) return response.status(400).json({ message: error });
        const test = await service.create(request.auth, value);
        return response.status(201).json({ message: "Lab test added.", test });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createLabTestsController };
