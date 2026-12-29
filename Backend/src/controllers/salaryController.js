function createSalaryController(salaryService) {
  return {
    async details(request, response, next) {
      try {
        const data = await salaryService.getSalaryDetails(request.auth, request.query || {});
        return response.json({ success: true, data });
      } catch (error) {
        return next(error);
      }
    },

    async history(request, response, next) {
      try {
        const result = await salaryService.listHistory(request.auth, request.query || {});
        return response.json({ success: true, ...result });
      } catch (error) {
        return next(error);
      }
    },

    async pay(request, response, next) {
      try {
        const result = await salaryService.paySalary(request.auth, request.body || {});
        return response.status(201).json({ success: true, ...result });
      } catch (error) {
        return next(error);
      }
    },

    async update(request, response, next) {
      try {
        const result = await salaryService.updateSalary(request.auth, request.params.id, request.body || {});
        return response.json({ success: true, ...result });
      } catch (error) {
        return next(error);
      }
    },

    async remove(request, response, next) {
      try {
        const result = await salaryService.deleteSalary(request.auth, request.params.id);
        return response.json({ success: true, ...result });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createSalaryController };
