function createFinanceController(financeService) {
  return {
    async summary(request, response, next) {
      try {
        const summary = await financeService.getSummary(request.auth, request.query || {});
        return response.json(summary);
      } catch (error) {
        return next(error);
      }
    },

    async listFunds(request, response, next) {
      try {
        const result = await financeService.listFunds(request.auth, request.query || {});
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async createFund(request, response, next) {
      try {
        const fund = await financeService.createFund(request.auth, request.body || {});
        return response.status(201).json({ message: "Fund entry added.", fund });
      } catch (error) {
        return next(error);
      }
    },

    async updateFund(request, response, next) {
      try {
        const fund = await financeService.updateFund(request.auth, request.params.id, request.body || {});
        return response.json({ message: "Fund entry updated.", fund });
      } catch (error) {
        return next(error);
      }
    },

    async cancelFund(request, response, next) {
      try {
        const fund = await financeService.cancelFund(request.auth, request.params.id);
        return response.json({ message: "Fund entry cancelled.", fund });
      } catch (error) {
        return next(error);
      }
    },

    async listExpenses(request, response, next) {
      try {
        const result = await financeService.listExpenses(request.auth, request.query || {});
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async createExpense(request, response, next) {
      try {
        const expense = await financeService.createExpense(request.auth, request.body || {});
        return response.status(201).json({ message: "Transaction recorded.", expense });
      } catch (error) {
        return next(error);
      }
    },

    async updateExpense(request, response, next) {
      try {
        const expense = await financeService.updateExpense(request.auth, request.params.id, request.body || {});
        return response.json({ message: "Transaction updated.", expense });
      } catch (error) {
        return next(error);
      }
    },

    async cancelExpense(request, response, next) {
      try {
        const expense = await financeService.cancelExpense(request.auth, request.params.id);
        return response.json({ message: "Transaction cancelled.", expense });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createFinanceController };
