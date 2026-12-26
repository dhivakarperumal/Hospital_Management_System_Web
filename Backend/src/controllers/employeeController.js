function createEmployeeController(service) {
  return {
    async list(request, response, next) {
      try {
        const actorUserId = request.auth.user_id;
        if (!actorUserId) {
          return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
        }
        response.json({ employees: await service.list(actorUserId) });
      } catch (error) {
        next(error);
      }
    },
    async create(request, response, next) {
      try {
        if (!String(request.body?.firstName || "").trim()) {
          return response.status(400).json({ message: "First name is required." });
        }
        const actorUserId = request.auth.user_id;
        if (!actorUserId) {
          return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
        }
        const result = await service.create(request.body, actorUserId);
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        response.status(201).json({ message: "Employee created.", employee: result.employee, user_id: result.user_id });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "Employee code or login email already exists." });
        }
        next(error);
      }
    },
  };
}

module.exports = { createEmployeeController };
