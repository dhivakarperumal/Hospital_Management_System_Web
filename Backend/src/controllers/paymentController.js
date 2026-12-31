function createPaymentController(paymentService) {
  return {
    async overview(request, response, next) {
      try {
        const data = await paymentService.overview({
          shopType: String(request.query.shopType || "all"),
          startDate: String(request.query.startDate || "").trim(),
          endDate: String(request.query.endDate || "").trim(),
          planId: String(request.query.planId || ""),
          status: String(request.query.status || ""),
        });
        response.json({ data });
      } catch (error) {
        next(error);
      }
    },

    async list(request, response, next) {
      try {
        const data = await paymentService.list({
          page: request.query.page,
          limit: request.query.limit,
          search: String(request.query.search || "").trim(),
          status: String(request.query.status || ""),
          planId: String(request.query.planId || ""),
          paymentMethod: String(request.query.paymentMethod || ""),
          paymentDate: String(request.query.paymentDate || "").trim(),
          startDate: String(request.query.startDate || "").trim(),
          endDate: String(request.query.endDate || "").trim(),
          shopType: String(request.query.shopType || "all"),
          sortBy: String(request.query.sortBy || "id"),
          sortOrder: String(request.query.sortOrder || "DESC"),
        });
        response.json({ data });
      } catch (error) {
        next(error);
      }
    },

    async get(request, response, next) {
      try {
        const data = await paymentService.get(request.params.id);
        if (!data) return response.status(404).json({ message: "Payment record was not found." });
        response.json({ data });
      } catch (error) {
        next(error);
      }
    },

    async approve(request, response, next) {
      try {
        const result = await paymentService.approve(request.params.id, request.body || {}, request.auth?.user_id || null);
        if (!result) return response.status(404).json({ message: "Payment record was not found." });
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        response.json({
          message: "Payment approved and subscription activated.",
          data: result.payment,
        });
      } catch (error) {
        next(error);
      }
    },

    async reject(request, response, next) {
      try {
        const result = await paymentService.reject(request.params.id, request.body || {});
        if (!result) return response.status(404).json({ message: "Payment record was not found." });
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        response.json({
          message: "Payment rejected.",
          data: result.payment,
        });
      } catch (error) {
        next(error);
      }
    },

    async renew(request, response, next) {
      try {
        const result = await paymentService.renewBranchSubscription(request.params.id, request.body || {}, request.auth?.user_id || null);
        if (!result) return response.status(404).json({ message: "Hospital branch was not found." });
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        response.status(201).json({
          message: "Subscription renewal order created for payment verification.",
          data: result,
        });
      } catch (error) {
        next(error);
      }
    },

    async createAdminCheckoutOrder(request, response, next) {
      try {
        const result = await paymentService.createAdminCheckoutOrder(
          request.body || {},
          request.auth?.id || null,
        );
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        response.status(201).json({
          message: "Razorpay checkout order created.",
          data: result,
        });
      } catch (error) {
        next(error);
      }
    },

    async verifyAdminCheckout(request, response, next) {
      try {
        const result = await paymentService.verifyAdminCheckout(
          request.body || {},
          request.auth?.id || null,
        );
        if (result?.error) return response.status(result.status || 400).json({ message: result.error });
        response.json({
          message: "Payment verified and hospital subscription activated.",
          data: { paymentRecordId: result.paymentRecordId },
        });
      } catch (error) {
        next(error);
      }
    },
  };
}

module.exports = { createPaymentController };
