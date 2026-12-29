function createBillingController(billingService) {
  return {
    async patients(request, response, next) {
      try {
        const data = await billingService.searchPatients(request.billingActor, request.query.search);
        response.json({ data });
      } catch (error) {
        next(error);
      }
    },

    async options(request, response, next) {
      try {
        const data = await billingService.options(request.billingActor);
        response.json({ data });
      } catch (error) {
        next(error);
      }
    },

    async integrations(request, response, next) {
      try {
        const data = await billingService.integrations(request.billingActor, request.params.patientId);
        response.json({ data });
      } catch (error) {
        next(error);
      }
    },

    async dashboard(request, response, next) {
      try {
        const data = await billingService.dashboard(request.billingActor, request.query);
        response.json({ data });
      } catch (error) {
        next(error);
      }
    },

    async reports(request, response, next) {
      try {
        const data = await billingService.reports(request.billingActor, request.query);
        response.json({ data });
      } catch (error) {
        next(error);
      }
    },

    async refunds(request, response, next) {
      try {
        const data = await billingService.refunds(request.billingActor, request.query);
        response.json({ data });
      } catch (error) {
        next(error);
      }
    },

    async list(request, response, next) {
      try {
        const data = await billingService.list(request.billingActor, request.query);
        response.json({ data });
      } catch (error) {
        next(error);
      }
    },

    async get(request, response, next) {
      try {
        const data = await billingService.get(request.billingActor, request.params.id);
        if (!data) return response.status(404).json({ message: "Bill was not found." });
        response.json({ data });
      } catch (error) {
        next(error);
      }
    },

    async create(request, response, next) {
      try {
        const data = await billingService.create(request.billingActor, request.body || {});
        response.status(201).json({ message: "Bill created.", data });
      } catch (error) {
        next(error);
      }
    },

    async appendItems(request, response, next) {
      try {
        const data = await billingService.appendItems(request.billingActor, request.params.id, request.body || {});
        response.json({ message: "Billing items added.", data });
      } catch (error) {
        next(error);
      }
    },

    async collectPayment(request, response, next) {
      try {
        const data = await billingService.collectPayment(request.billingActor, request.params.id, request.body || {});
        response.json({ message: "Payment collected.", data });
      } catch (error) {
        next(error);
      }
    },

    async cancel(request, response, next) {
      try {
        const data = await billingService.cancel(request.billingActor, request.params.id, request.body || {});
        response.json({ message: "Bill cancelled.", data });
      } catch (error) {
        next(error);
      }
    },

    async finalizeAdmission(request, response, next) {
      try {
        const data = await billingService.finalizeAdmission(request.billingActor, request.body || {});
        response.json({ message: "Inpatient final invoice generated.", data });
      } catch (error) {
        next(error);
      }
    },

    async requestRefund(request, response, next) {
      try {
        const data = await billingService.requestRefund(request.billingActor, request.params.id, request.body || {});
        response.status(201).json({ message: "Refund request submitted for approval.", data });
      } catch (error) {
        next(error);
      }
    },

    async reviewRefund(request, response, next) {
      try {
        const data = await billingService.reviewRefund(request.billingActor, request.params.id, request.body || {});
        response.json({ message: `Refund ${data.status}.`, data });
      } catch (error) {
        next(error);
      }
    },

    async processRefund(request, response, next) {
      try {
        const data = await billingService.processRefund(request.billingActor, request.params.id);
        response.json({ message: "Refund processed.", data });
      } catch (error) {
        next(error);
      }
    },
  };
}

module.exports = { createBillingController };
