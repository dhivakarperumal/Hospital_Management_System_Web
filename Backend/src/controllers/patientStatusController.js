function createPatientStatusController(service) {
  return {
    async list(request, response, next) {
      try {
        const result = await service.list(request.auth.user_id, {
          search: request.query.q,
          status: request.query.status,
          statuses: request.query.statuses,
          fromDate: request.query.fromDate,
          toDate: request.query.toDate,
          page: request.query.page,
          pageSize: request.query.pageSize,
        });
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async history(request, response, next) {
      try {
        const result = await service.history(request.auth.user_id, request.params.patientId);
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        if (!result) return response.status(404).json({ message: "Assigned patient not found." });
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async followups(request, response, next) {
      try {
        const result = await service.followups(request.auth.user_id, {
          view: request.query.view,
          search: request.query.search,
          fromDate: request.query.fromDate,
          toDate: request.query.toDate,
          page: request.query.page,
          pageSize: request.query.pageSize,
        });
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async updateFollowupStatus(request, response, next) {
      try {
        const result = await service.updateFollowupStatus(
          request.auth.user_id,
          request.params.followupId,
          request.body || {},
        );
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        if (!result) return response.status(404).json({ message: "Follow-up record not found." });
        return response.json({
          message: "Follow-up marked completed.",
          followup: result.followup,
        });
      } catch (error) {
        return next(error);
      }
    },

    async update(request, response, next) {
      try {
        const result = await service.update(
          request.auth.user_id,
          request.params.patientId,
          request.body || {},
        );
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        if (!result) return response.status(404).json({ message: "Assigned patient not found." });
        return response.json({
          message: result.followup
            ? "Patient status updated and next follow-up scheduled successfully."
            : "Patient status updated successfully.",
          patient: result.patient,
          followup: result.followup,
        });
      } catch (error) {
        return next(error);
      }
    },

    async updateForHospitalUser(request, response, next) {
      try {
        const result = await service.updateForHospitalUser(
          request.auth.user_id,
          request.params.patientId,
          request.body || {},
          request.auth.role,
        );
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        if (!result) return response.status(404).json({ message: "Patient not found." });
        return response.json({ message: "Patient status updated successfully.", patient: result.patient });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createPatientStatusController };
