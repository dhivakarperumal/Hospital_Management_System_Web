function createAppointmentController(service) {
  const actorId = (request) => request.auth?.user_id;
  return {
    async list(request, response, next) {
      try {
        response.json(await service.list(actorId(request), request.query));
      } catch (error) {
        next(error);
      }
    },
    async get(request, response, next) {
      try {
        const appointment = await service.get(request.params.id, actorId(request));
        if (!appointment) return response.status(404).json({ message: "Appointment not found." });
        return response.json({ appointment });
      } catch (error) {
        next(error);
      }
    },
    async create(request, response, next) {
      try {
        const appointment = await service.create(request.body, actorId(request));
        response.status(201).json({ message: "Appointment booked successfully.", appointment });
      } catch (error) {
        next(error);
      }
    },
    async update(request, response, next) {
      try {
        const appointment = await service.update(request.params.id, request.body, actorId(request));
        if (!appointment) return response.status(404).json({ message: "Appointment not found." });
        return response.json({ message: "Appointment updated successfully.", appointment });
      } catch (error) {
        next(error);
      }
    },
    async status(request, response, next) {
      try {
        const appointment = await service.setStatus(
          request.params.id,
          request.body?.status,
          actorId(request),
          request.body?.notes,
        );
        if (!appointment) return response.status(404).json({ message: "Appointment not found." });
        return response.json({ message: "Appointment status updated.", appointment });
      } catch (error) {
        next(error);
      }
    },
    async remove(request, response, next) {
      try {
        const result = await service.remove(request.params.id, actorId(request));
        if (!result) return response.status(404).json({ message: "Appointment not found." });
        return response.json({ message: "Appointment cancelled.", ...result });
      } catch (error) {
        next(error);
      }
    },
    async availableSlots(request, response, next) {
      try {
        response.json(await service.availableSlots(actorId(request), request.query));
      } catch (error) {
        next(error);
      }
    },
    async schedules(request, response, next) {
      try {
        response.json({ schedules: await service.schedules(actorId(request), request.query.doctorId) });
      } catch (error) {
        next(error);
      }
    },
    async saveSchedules(request, response, next) {
      try {
        response.json({
          message: "Doctor availability saved.",
          ...await service.saveSchedules(actorId(request), request.body),
        });
      } catch (error) {
        next(error);
      }
    },
    async doctors(request, response, next) {
      try {
        response.json({ doctors: await service.doctors(actorId(request), request.query.departmentId || "") });
      } catch (error) {
        next(error);
      }
    },
    async departments(request, response, next) {
      try {
        response.json({ departments: await service.departments(actorId(request)) });
      } catch (error) {
        next(error);
      }
    },
    async context(request, response, next) {
      try {
        response.json({ branch: await service.context(actorId(request)) });
      } catch (error) {
        next(error);
      }
    },
    async today(request, response, next) {
      try {
        response.json({ appointments: await service.today(actorId(request)) });
      } catch (error) {
        next(error);
      }
    },
    async dashboard(request, response, next) {
      try {
        response.json({ summary: await service.dashboard(actorId(request)) });
      } catch (error) {
        next(error);
      }
    },
    async onlineHospitals(request, response, next) {
      try {
        response.json({ hospitals: await service.onlineHospitals() });
      } catch (error) {
        next(error);
      }
    },
    async onlineDepartments(request, response, next) {
      try {
        response.json({ departments: await service.onlineDepartments(request.query.hospitalId) });
      } catch (error) {
        next(error);
      }
    },
    async onlineDoctors(request, response, next) {
      try {
        response.json({
          doctors: await service.onlineDoctors(request.query.hospitalId, request.query.departmentId),
        });
      } catch (error) {
        next(error);
      }
    },
    async onlineSlots(request, response, next) {
      try {
        response.json(await service.onlineSlots(request.query));
      } catch (error) {
        next(error);
      }
    },
    async createOnline(request, response, next) {
      try {
        const appointment = await service.createOnline(request.body, actorId(request));
        response.status(201).json({ message: "Appointment booked successfully.", appointment });
      } catch (error) {
        next(error);
      }
    },
  };
}

module.exports = { createAppointmentController };
