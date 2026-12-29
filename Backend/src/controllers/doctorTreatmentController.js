const { TREATMENT_STATUSES } = require("../modules/doctorTreatmentService");

const FREQUENCIES = new Set(["morning", "afternoon", "evening", "night"]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function isNumericTreatmentId(value) {
  const treatmentId = String(value || "");
  return /^[1-9]\d*$/.test(treatmentId) && Number.isSafeInteger(Number(treatmentId));
}

function text(value, label, { required = false, max = 5000 } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) throw validationError(`${label} is required.`);
    return null;
  }
  if (typeof value !== "string") throw validationError(`${label} must be text.`);
  const result = value.trim();
  if (!result && required) throw validationError(`${label} is required.`);
  if (result.length > max) throw validationError(`${label} must be ${max} characters or fewer.`);
  return result || null;
}

function date(value, label, { required = false } = {}) {
  if ((value === undefined || value === null || value === "") && !required) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw validationError(`${label} must be a date in YYYY-MM-DD format.`);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw validationError(`${label} must be a valid calendar date.`);
  }
  return value;
}

function positiveNumber(value, label, { min = 0, max, integer = false, optional = true } = {}) {
  if (value === "" || value === undefined || value === null) {
    if (optional) return null;
    throw validationError(`${label} is required.`);
  }
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max || (integer && !Number.isSafeInteger(number))) {
    throw validationError(`${label} must be a valid number${integer ? " with no decimals" : ""}.`);
  }
  return number;
}

function temperatureInCelsius(value) {
  const temperature = positiveNumber(value, "Temperature", { max: 1000 });
  if (temperature === null) return null;
  const celsius = temperature > 50 ? (temperature - 32) * 5 / 9 : temperature;
  if (celsius < 25 || celsius > 50) {
    throw validationError("Temperature must be between 25 and 50 °C, or 77 and 122 °F.");
  }
  return Number(celsius.toFixed(1));
}

function normalizeVitals(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw validationError("Patient vitals must be an object.");
  }
  return {
    systolicPressure: positiveNumber(value.systolicPressure, "Systolic pressure", { min: 40, max: 300, integer: true }),
    diastolicPressure: positiveNumber(value.diastolicPressure, "Diastolic pressure", { min: 20, max: 200, integer: true }),
    pulse: positiveNumber(value.pulse, "Pulse", { min: 20, max: 300, integer: true }),
    temperatureC: temperatureInCelsius(value.temperatureC),
    respiratoryRate: positiveNumber(value.respiratoryRate, "Respiratory rate", { min: 1, max: 100, integer: true }),
    oxygenSaturation: positiveNumber(value.oxygenSaturation, "Oxygen saturation", { min: 1, max: 100 }),
    heightCm: positiveNumber(value.heightCm, "Height", { min: 20, max: 250 }),
    weightKg: positiveNumber(value.weightKg, "Weight", { min: 1, max: 500 }),
  };
}

function normalizeDiagnosis(value, label, required = false) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    if (required) throw validationError(`${label} is required.`);
    return null;
  }
  const name = text(value.name, label, { required, max: 191 });
  if (!name) return null;
  return {
    name,
    code: text(value.code, `${label} code`, { max: 64 }),
    notes: text(value.notes, `${label} notes`, { max: 2000 }),
  };
}

function normalizePrescription(value, isDraft) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw validationError("Prescription details must be an object.");
  }
  if (!Array.isArray(value.medicines) || value.medicines.length > 50) {
    throw validationError("Prescription medicines must be a list of no more than 50 items.");
  }
  const medicines = [];
  const draftItems = [];
  for (const [index, item] of value.medicines.entries()) {
    const label = `Medicine ${index + 1}`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw validationError(`${label} must be a medicine object.`);
    }
    const hasContent = [
      item.medicineId, item.medicineName, item.strength, item.dosage, item.route, item.foodTiming,
      item.durationDays, item.quantity, item.startDate, item.endDate, item.instructions,
    ].some((field) => field !== undefined && field !== null && String(field).trim() !== "") ||
      (Array.isArray(item.frequency) && item.frequency.length > 0);
    if (!hasContent) continue;
    if (item.frequency !== undefined && !Array.isArray(item.frequency)) {
      throw validationError(`Select valid daily times for ${label.toLowerCase()}.`);
    }
    const frequency = [...new Set(item.frequency || [])];
    if (frequency.some((time) => !FREQUENCIES.has(time))) {
      throw validationError(`Select valid daily times for ${label.toLowerCase()}.`);
    }
    const durationDays = positiveNumber(item.durationDays, `${label} duration`, {
      max: 3650,
      integer: true,
    });
    if (durationDays === 0) throw validationError(`${label} duration must be at least one day.`);
    const startDate = date(item.startDate, `${label} start date`);
    const calculatedEnd = startDate && durationDays
      ? new Date(`${startDate}T00:00:00.000Z`)
      : null;
    if (calculatedEnd) calculatedEnd.setUTCDate(calculatedEnd.getUTCDate() + durationDays - 1);
    const endDate = date(item.endDate, `${label} end date`) ||
      (calculatedEnd ? calculatedEnd.toISOString().slice(0, 10) : null);
    if (endDate && startDate && endDate < startDate) {
      throw validationError(`${label} end date must be on or after its start date.`);
    }
    const enteredQuantity = positiveNumber(item.quantity, `${label} quantity`, {
      max: 100000,
      integer: true,
    });
    if (enteredQuantity === 0) throw validationError(`${label} quantity must be at least one.`);
    const quantity = enteredQuantity || (
      durationDays && frequency.length ? durationDays * frequency.length : null
    );
    const normalized = {
      medicineId: text(item.medicineId, `${label} selection`, { max: 64 }),
      medicineName: text(item.medicineName, `${label} name`, { max: 191 }),
      strength: text(item.strength, `${label} strength`, { max: 100 }),
      dosage: text(item.dosage, `${label} dosage`, { max: 191 }),
      route: text(item.route, `${label} route`, { max: 100 }),
      frequency,
      foodTiming: text(item.foodTiming, `${label} food timing`, { max: 64 }),
      durationDays,
      startDate,
      endDate,
      quantity,
      instructions: text(item.instructions, `${label} instructions`, { max: 2000 }),
    };
    const complete = Boolean(
      normalized.medicineId && normalized.dosage && normalized.frequency.length &&
      normalized.durationDays && normalized.startDate && normalized.endDate && normalized.quantity,
    );
    if (!complete) {
      if (!isDraft) throw validationError("Complete each medicine row or remove it before completing treatment.");
      draftItems.push(normalized);
      continue;
    }
    medicines.push(normalized);
  }

  return {
    date: date(value.date, "Prescription date") || new Date().toISOString().slice(0, 10),
    notes: text(value.notes, "Prescription notes", { max: 5000 }),
    medicines,
    draftItems,
  };
}

function normalizeTreatment(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw validationError("Treatment details are required.");
  }
  const patientId = text(body.patientId, "Patient", { required: true, max: 36 });
  if (!UUID_PATTERN.test(patientId)) throw validationError("Select a valid patient.");
  const appointmentId = text(body.appointmentId, "Appointment", { max: 20 });
  if (appointmentId && (!/^[1-9]\d*$/.test(appointmentId) || !Number.isSafeInteger(Number(appointmentId)))) {
    throw validationError("Select a valid appointment.");
  }
  if (body.isDraft !== undefined && typeof body.isDraft !== "boolean") {
    throw validationError("Treatment draft status is invalid.");
  }
  const isDraft = body.isDraft !== false;
  const status = body.status || (isDraft ? "Under Consultation" : "Treatment Started");
  if (typeof status !== "string" || !TREATMENT_STATUSES.includes(status)) {
    throw validationError("Select a valid treatment status.");
  }
  const secondary = body.diagnoses?.secondary;
  if (secondary !== undefined && (!Array.isArray(secondary) || secondary.length > 20)) {
    throw validationError("Add no more than 20 secondary diagnoses.");
  }
  const followUpDate = date(body.followUp?.date, "Follow-up date");
  if (!isDraft && !String(body.chiefComplaints || "").trim()) {
    throw validationError("Chief complaints are required to complete a treatment.");
  }
  if (!isDraft && !String(body.treatmentPlan || "").trim()) {
    throw validationError("A treatment plan is required to complete a treatment.");
  }
  return {
    patientId,
    appointmentId,
    chiefComplaints: text(body.chiefComplaints, "Chief complaints", { required: !isDraft }),
    symptoms: text(body.symptoms, "Symptoms"),
    medicalHistory: text(body.medicalHistory, "Medical history"),
    allergies: text(body.allergies, "Allergies"),
    examinationFindings: text(body.examinationFindings, "Clinical examination findings"),
    treatmentPlan: text(body.treatmentPlan, "Treatment plan"),
    instructions: text(body.instructions, "Treatment instructions"),
    status,
    isDraft,
    vitals: normalizeVitals(body.vitals || {}),
    diagnoses: {
      primary: normalizeDiagnosis(body.diagnoses?.primary, "Primary diagnosis", !isDraft),
      secondary: (secondary || [])
        .map((item, index) => normalizeDiagnosis(item, `Secondary diagnosis ${index + 1}`))
        .filter(Boolean),
    },
    prescription: normalizePrescription(body.prescription, isDraft),
    followUp: followUpDate
      ? {
        date: followUpDate,
        instructions: text(body.followUp?.instructions, "Follow-up instructions"),
      }
      : null,
  };
}

function createDoctorTreatmentController(service) {
  return {
    async todayAppointments(request, response, next) {
      try {
        const result = await service.todayAppointments(request.auth.user_id);
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async context(request, response, next) {
      try {
        const result = await service.context(request.auth.user_id, request.params.patientId);
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async create(request, response, next) {
      try {
        const result = await service.create(request.auth.user_id, normalizeTreatment(request.body));
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        return response.status(201).json({ message: "Treatment saved.", ...result });
      } catch (error) {
        if (error.status === 400) return response.status(400).json({ message: error.message });
        return next(error);
      }
    },

    async update(request, response, next) {
      try {
        if (!isNumericTreatmentId(request.params.treatmentId)) {
          return response.status(400).json({ message: "Select a valid treatment record." });
        }
        const result = await service.update(
          request.auth.user_id,
          request.params.treatmentId,
          normalizeTreatment(request.body),
        );
        if (result.error) return response.status(result.status || 400).json({ message: result.error });
        return response.json({ message: "Treatment updated.", ...result });
      } catch (error) {
        if (error.status === 400) return response.status(400).json({ message: error.message });
        return next(error);
      }
    },
  };
}

module.exports = { createDoctorTreatmentController, normalizeTreatment };
