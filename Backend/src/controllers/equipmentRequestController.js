function createEquipmentRequestController(service) {
  return {
    async departments(request, response, next) {
      try {
        response.json({
          data: await service.departments(request.equipmentAccess, request.query.hospitalId),
        });
      } catch (error) {
        next(error);
      }
    },

    async options(request, response, next) {
      try {
        response.json({ data: await service.options(request.equipmentAccess) });
      } catch (error) {
        next(error);
      }
    },

    async list(request, response, next) {
      try {
        response.json(await service.list(request.equipmentAccess, request.query));
      } catch (error) {
        next(error);
      }
    },

    async get(request, response, next) {
      try {
        const result = await service.get(request.equipmentAccess, request.params.id);
        if (!result) return response.status(404).json({ message: "Equipment request was not found." });
        response.json({ data: result });
      } catch (error) {
        next(error);
      }
    },

    async create(request, response, next) {
      try {
        const result = await service.create(request.equipmentAccess, request.body || {});
        response.status(201).json({ message: "Equipment request submitted.", data: result });
      } catch (error) {
        next(error);
      }
    },

    async update(request, response, next) {
      try {
        const result = await service.update(
          request.equipmentAccess,
          request.params.id,
          request.body || {},
        );
        response.json({ message: "Equipment request updated.", data: result });
      } catch (error) {
        next(error);
      }
    },

    async cancel(request, response, next) {
      try {
        const result = await service.cancel(request.equipmentAccess, request.params.id);
        response.json({ message: "Equipment request cancelled.", data: result });
      } catch (error) {
        next(error);
      }
    },

    async review(request, response, next) {
      try {
        const result = await service.review(
          request.equipmentAccess,
          request.params.id,
          request.body || {},
        );
        response.json({ message: "Equipment request review saved.", data: result });
      } catch (error) {
        next(error);
      }
    },

    async linkItem(request, response, next) {
      try {
        const result = await service.linkItem(
          request.equipmentAccess,
          request.params.id,
          request.params.itemId,
          request.body || {},
        );
        response.json({ message: "Equipment item matched to Equipment Master.", data: result });
      } catch (error) {
        next(error);
      }
    },

    async markReady(request, response, next) {
      try {
        const result = await service.markReady(request.equipmentAccess, request.params.id);
        response.json({ message: "Request marked ready to issue.", data: result });
      } catch (error) {
        next(error);
      }
    },

    async issue(request, response, next) {
      try {
        const result = await service.issue(
          request.equipmentAccess,
          request.params.id,
          request.body || {},
        );
        response.json({ message: "Equipment issuance recorded.", data: result });
      } catch (error) {
        next(error);
      }
    },

    async confirmReceipt(request, response, next) {
      try {
        const result = await service.confirmReceipt(request.equipmentAccess, request.params.id);
        response.json({ message: "Equipment receipt confirmed.", data: result });
      } catch (error) {
        next(error);
      }
    },

    async notifications(request, response, next) {
      try {
        response.json({ data: await service.notifications(request.equipmentAccess, request.query) });
      } catch (error) {
        next(error);
      }
    },

    async markNotificationRead(request, response, next) {
      try {
        await service.markNotificationRead(request.equipmentAccess, request.params.notificationId);
        response.json({ message: "Notification marked as read." });
      } catch (error) {
        next(error);
      }
    },
  };
}

module.exports = { createEquipmentRequestController };
