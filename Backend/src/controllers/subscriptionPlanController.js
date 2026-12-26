function createSubscriptionPlanController(service) {
  return {
    async list(request, response, next) {
      try {
        const page = Math.max(Math.floor(Number(request.query.page || 1) || 1), 1);
        const pageSize = Math.min(Math.max(Math.floor(Number(request.query.pageSize || 10) || 10), 1), 100);
        response.json(await service.list({
          page,
          pageSize,
          search: String(request.query.search || "").trim(),
          status: request.query.status || "all",
          planType: String(request.query.planType || "all").toLowerCase(),
        }));
      } catch (error) {
        next(error);
      }
    },
    async create(request, response, next) {
      try {
        const result = await service.create(request.body);
        if (result.error) return response.status(result.error.includes("required") ? 400 : 404).json({ message: result.error });
        response.status(201).json({ message: "Subscription plan created.", plan: result.plan });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") return response.status(409).json({ message: "A plan with this code already exists." });
        next(error);
      }
    },
    async get(request, response, next) {
      try {
        const plan = await service.get(request.params.id);
        if (!plan) return response.status(404).json({ message: "Subscription plan was not found." });
        response.json({ plan });
      } catch (error) {
        next(error);
      }
    },
    async update(request, response, next) {
      try {
        const result = await service.update(request.params.id, request.body);
        if (result.error) return response.status(result.error.includes("required") ? 400 : 404).json({ message: result.error });
        response.json({ message: "Subscription plan updated.", plan: result.plan });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") return response.status(409).json({ message: "A plan with this code already exists." });
        next(error);
      }
    },
    async status(request, response, next) {
      try {
        const status = await service.setStatus(request.params.id, request.body?.status);
        if (!status) return response.status(404).json({ message: "Subscription plan was not found." });
        response.json({ message: `Subscription plan ${status}.`, status });
      } catch (error) {
        next(error);
      }
    },
    async duplicate(request, response, next) {
      try {
        const plan = await service.duplicate(request.params.id);
        if (!plan) return response.status(404).json({ message: "Subscription plan was not found." });
        response.status(201).json({ message: "Subscription plan duplicated.", plan });
      } catch (error) {
        next(error);
      }
    },
    async remove(request, response, next) {
      try {
        if (!await service.remove(request.params.id)) return response.status(404).json({ message: "Subscription plan was not found." });
        response.json({ message: "Subscription plan deleted." });
      } catch (error) {
        next(error);
      }
    },
  };
}

module.exports = { createSubscriptionPlanController };
