const FREQUENCIES = new Set(["morning", "afternoon", "evening", "night"]);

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
  if (!text && required) throw validationError(`${label} is required.`);
  if (text.length > max) throw validationError(`${label} must be ${max} characters or fewer.`);
  return text || null;
}

function readPositiveInteger(value, label, max) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1 || number > max) {
    throw validationError(`${label} must be a whole number between 1 and ${max}.`);
  }
  return number;
}

function readDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw validationError("Prescription date must be in YYYY-MM-DD format.");
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw validationError("Prescription date must be a valid calendar date.");
  }
  return value;
}

function readMedicines(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 50) {
    throw validationError("Add between 1 and 50 medicines.");
  }
  return value.map((item, index) => {
    const label = `Medicine ${index + 1}`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw validationError(`${label} must be a medicine object.`);
    }
    if (!Array.isArray(item.frequency) ||
        item.frequency.length < 1 ||
        item.frequency.some((frequency) => !FREQUENCIES.has(frequency))) {
      throw validationError(`Select at least one valid daily time for ${label.toLowerCase()}.`);
    }
    return {
      medicineId: readText(item.medicineId, `${label} selection`, { required: true, max: 64 }),
      dosage: readText(item.dosage, `${label} dosage`, { required: true, max: 128 }),
      route: readText(item.route, `${label} route`, { max: 128 }),
      frequency: [...new Set(item.frequency)],
      durationDays: readPositiveInteger(item.durationDays, `${label} duration`, 3650),
      quantity: readPositiveInteger(item.quantity, `${label} quantity`, 100000),
      instructions: readText(item.instructions, `${label} instructions`, { max: 1000 }),
    };
  });
}

function createDoctorPrescriptionController(service) {
  return {
    async medicines(request, response, next) {
      try {
        const result = await service.medicines(request.auth.user_id);
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async create(request, response, next) {
      try {
        const body = request.body || {};
        const prescription = {
          patientId: readText(body.patientId, "Patient", { required: true, max: 36 }),
          date: readDate(body.date),
          notes: readText(body.notes, "Prescription notes", { max: 5000 }),
          medicines: readMedicines(body.medicines),
        };
        const result = await service.create(request.auth.user_id, prescription);
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        return response.status(201).json({ message: "Medication prescription saved.", ...result });
      } catch (error) {
        if (error.status === 400) return response.status(400).json({ message: error.message });
        return next(error);
      }
    },
  };
}

module.exports = { createDoctorPrescriptionController };
