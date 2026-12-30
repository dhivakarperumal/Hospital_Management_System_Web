function createPatientController(service) {
  return {
    async list(request, response, next) {
      try {
        const actorUserId = request.auth.user_id;
        if (!actorUserId) {
          return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
        }
        const result = await service.list(actorUserId, {
          search: request.query.q,
          patientType: request.query.patientType,
          status: request.query.status,
          clinicalStatuses: request.query.clinicalStatuses,
          page: request.query.page,
          pageSize: request.query.pageSize,
        });
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        response.json(result);
      } catch (error) {
        next(error);
      }
    },
    async get(request, response, next) {
      try {
        const actorUserId = request.auth.user_id;
        if (!actorUserId) {
          return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
        }
        const result = await service.get(request.params.id, actorUserId);
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        if (!result) return response.status(404).json({ message: "Patient not found." });
        response.json({ patient: result });
      } catch (error) {
        next(error);
      }
    },
    async getByBarcode(request, response, next) {
      try {
        const result = await service.getByBarcode(request.params.barcode, request.auth.user_id);
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        if (!result) return response.status(404).json({ message: "Patient not found." });
        return response.json({ patient: result });
      } catch (error) {
        return next(error);
      }
    },
    async getForDoctor(request, response, next) {
      try {
        const result = await service.get(request.params.id, request.auth.user_id, { assignedDoctorOnly: true });
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        if (!result) return response.status(404).json({ message: "Assigned patient not found." });
        return response.json({ patient: result });
      } catch (error) {
        return next(error);
      }
    },
    async update(request, response, next) {
      try {
        const actorUserId = request.auth.user_id;
        if (!actorUserId) {
          return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
        }
        const result = await service.update(request.params.id, request.body || {}, actorUserId);
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        if (!result) return response.status(404).json({ message: "Patient not found." });
        return response.json({ message: "Patient updated successfully.", patient: result.patient });
      } catch (error) {
        return next(error);
      }
    },
    async updateForDoctor(request, response, next) {
      try {
        const result = await service.update(
          request.params.id,
          request.body || {},
          request.auth.user_id,
          { assignedDoctorOnly: true },
        );
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        if (!result) return response.status(404).json({ message: "Assigned patient not found." });
        return response.json({ message: "Patient updated successfully.", patient: result.patient });
      } catch (error) {
        return next(error);
      }
    },
    async assignDoctor(request, response, next) {
      try {
        const actorUserId = request.auth.user_id;
        if (!actorUserId) {
          return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
        }
        const result = await service.assignDoctor(request.params.id, request.body || {}, actorUserId);
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        if (!result) return response.status(404).json({ message: "Patient not found." });
        return response.json({ message: "Doctor assigned successfully.", patient: result.patient });
      } catch (error) {
        return next(error);
      }
    },
    async remove(request, response, next) {
      try {
        const actorUserId = request.auth.user_id;
        if (!actorUserId) {
          return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
        }
        const result = await service.remove(request.params.id, actorUserId);
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        if (!result) return response.status(404).json({ message: "Patient not found." });
        return response.json({ message: "Patient deleted successfully." });
      } catch (error) {
        return next(error);
      }
    },
    async removeForDoctor(request, response, next) {
      try {
        const result = await service.remove(
          request.params.id,
          request.auth.user_id,
          { assignedDoctorOnly: true },
        );
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        if (!result) return response.status(404).json({ message: "Assigned patient not found." });
        return response.json({ message: "Patient deleted successfully." });
      } catch (error) {
        return next(error);
      }
    },
    async create(request, response, next) {
      try {
        const actorUserId = request.auth.user_id;
        if (!actorUserId) {
          return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
        }
        const result = await service.create(request.body || {}, actorUserId);
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        response.status(201).json({ message: "Patient registered successfully.", patient: result.patient });
      } catch (error) {
        next(error);
      }
    },
    async createForDoctor(request, response, next) {
      try {
        const actorUserId = request.auth.user_id;
        if (!actorUserId) {
          return response.status(401).json({ message: "Your account ID is missing. Sign in again." });
        }
        const result = await service.createForDoctor(request.body || {}, actorUserId);
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        response.status(201).json({ message: "Patient registered successfully.", patient: result.patient });
      } catch (error) {
        next(error);
      }
    },
  };
}

module.exports = { createPatientController };
