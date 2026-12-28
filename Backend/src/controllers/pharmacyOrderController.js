const PAYMENT_METHODS = new Set(["cash", "upi", "card", "other"]);
const MAX_AMOUNT = 9999999999.99;

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function readText(value, label, { required = false, max = 191 } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) throw validationError(`${label} is required.`);
    return null;
  }
  if (typeof value !== "string") throw validationError(`${label} must be text.`);
  const text = value.trim();
  if ((!text && required) || text.length > max) {
    throw validationError(`${label} is required and must be ${max} characters or fewer.`);
  }
  return text || null;
}

function readAmount(value, label, { allowZero = false } = {}) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount > MAX_AMOUNT || amount < 0 || (!allowZero && amount === 0)) {
    throw validationError(`${label} must be a ${allowZero ? "non-negative" : "positive"} amount.`);
  }
  return Number(amount.toFixed(2));
}

function readPaymentDetails(body, { allowZero = false } = {}) {
  const amount = readAmount(body.amount, "Payment amount", { allowZero });
  const method = body.paymentMethod || null;
  if (amount > 0 && !PAYMENT_METHODS.has(method)) {
    throw validationError("Select cash, UPI, card, or other as the payment method.");
  }
  return {
    amount,
    method: amount > 0 ? method : null,
    reference: readText(body.transactionReference, "Transaction reference", { max: 191 }),
  };
}

function createPharmacyOrderController(service) {
  return {
    async list(request, response, next) {
      try {
        return response.json({ orders: await service.list() });
      } catch (error) {
        return next(error);
      }
    },

    async getByPrescription(request, response, next) {
      try {
        const order = await service.getByPrescription(request.params.prescriptionId);
        return response.json({ order });
      } catch (error) {
        return next(error);
      }
    },

    async createDraft(request, response, next) {
      try {
        const prescriptionId = readText(request.body?.prescriptionId, "Prescription ID", { required: true, max: 36 });
        const customer = {
          name: readText(request.body?.customerName, "Customer name", { required: true }),
          phone: readText(request.body?.customerPhone, "Customer phone", { max: 32 }),
        };
        const result = await service.createDraft(
          prescriptionId,
          customer,
          request.auth.user_id,
          request.auth.id,
        );
        return response.status(result.created ? 201 : 200).json({
          message: result.created ? "Billing draft created." : "A bill already exists for this prescription.",
          order: result.order,
        });
      } catch (error) {
        if ([400, 404, 409].includes(error.status)) {
          return response.status(error.status).json({ message: error.message });
        }
        return next(error);
      }
    },

    async confirm(request, response, next) {
      try {
        const payment = readPaymentDetails(request.body || {}, { allowZero: true });
        const order = await service.confirm(
          request.params.id,
          payment.amount,
          payment.method,
          payment.reference,
          request.auth.user_id,
        );
        return response.json({ message: "Bill confirmed and stock updated.", order });
      } catch (error) {
        if ([400, 404, 409].includes(error.status)) {
          return response.status(error.status).json({ message: error.message });
        }
        return next(error);
      }
    },

    async addPayment(request, response, next) {
      try {
        const payment = readPaymentDetails(request.body || {});
        const order = await service.addPayment(
          request.params.id,
          payment.amount,
          payment.method,
          payment.reference,
          request.auth.user_id,
        );
        return response.status(201).json({ message: "Payment recorded.", order });
      } catch (error) {
        if ([400, 404, 409].includes(error.status)) {
          return response.status(error.status).json({ message: error.message });
        }
        return next(error);
      }
    },
  };
}

module.exports = { createPharmacyOrderController };
