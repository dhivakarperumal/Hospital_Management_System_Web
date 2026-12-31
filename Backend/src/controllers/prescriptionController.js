const FREQUENCIES = new Set(["morning", "afternoon", "evening", "night"]);
const GENDERS = new Set(["female", "male", "other", "prefer_not_to_say"]);
const BLOOD_GROUPS = new Set(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "UNKNOWN"]);
const MAX_TOTAL_AMOUNT = 9999999999.99;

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

function readPositiveNumber(value, label, { integer = false, required = true, max = 9999999999.99 } = {}) {
  if ((value === undefined || value === null || value === "") && !required) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0 || number > max || (integer && !Number.isInteger(number))) {
    throw validationError(`${label} must be a positive ${integer ? "integer" : "number"}.`);
  }
  return number;
}

function readDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw validationError("Prescription date must be a valid date.");
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw validationError("Prescription date must be a valid date.");
  }
  return value;
}

function readPatientAge(value) {
  if (value === undefined || value === null || value === "" || typeof value === "boolean") {
    throw validationError("Patient age is required.");
  }
  const age = Number(value);
  if (!Number.isInteger(age) || age < 0 || age > 150) {
    throw validationError("Patient age must be a whole number between 0 and 150.");
  }
  return age;
}

function parseItems(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 50) {
    throw validationError("Add between 1 and 50 medicine rows.");
  }
  return value.map((item, index) => {
    const label = `Medicine ${index + 1}`;
    const medicineId = readText(item?.medicineId, `${label} ID`, { required: true, max: 64 });
    if (!Array.isArray(item.frequency) || item.frequency.some((time) => !FREQUENCIES.has(time))) {
      throw validationError(`${label} frequency must use the available time options.`);
    }
    if (item.frequency.length === 0) {
      throw validationError(`Select at least one frequency for ${label.toLowerCase()}.`);
    }
    if (!Array.isArray(item.instructions) || item.instructions.length > 20) {
      throw validationError(`${label} instructions must be an array with no more than 20 entries.`);
    }
    const instructions = item.instructions.map((instruction) => {
      const text = readText(instruction, `${label} instruction`, { max: 1000 });
      return text;
    }).filter(Boolean);
    return {
      medicineId,
      dosage: readText(item.dosage, `${label} dosage`, { required: true }),
      frequency: [...new Set(item.frequency)],
      route: readText(item.route, `${label} route`, { max: 191 }),
      duration: readPositiveNumber(item.duration, `${label} duration`, { integer: true, max: 4294967295 }),
      quantity: readPositiveNumber(item.quantity, `${label} quantity`, { integer: true, max: 4294967295 }),
      timing: readText(item.timing, `${label} timing`, { max: 191 }),
      instructions,
      tabletsPerDose: readPositiveNumber(item.tabletsPerDose, `${label} tablets per dose`, { integer: true, max: 4294967295 }),
      pricePerTablet: readPositiveNumber(item.pricePerTablet, `${label} price per tablet`),
    };
  });
}

function parseRow(row) {
  const items = typeof row.medicine_items === "string" ? JSON.parse(row.medicine_items) : row.medicine_items;
  return {
    id: row.id,
    prescriptionId: row.prescription_code,
    date: row.prescription_date,
    image: row.prescription_image,
    patientName: row.patient_name,
    patientId: row.patient_id,
    patientAge: row.patient_age,
    patientGender: row.patient_gender,
    patientMobile: row.patient_mobile,
    patientBloodGroup: row.patient_blood_group,
    medicines: items,
    pharmacistId: row.pharmacist_id,
    pharmacistName: row.pharmacist_name,
    doctorName: row.doctor_name || null,
    doctorId: row.doctor_id || null,
    doctorPrescriptionId: row.doctor_prescription_id || null,
    source: row.source || (row.doctor_prescription_id ? "doctor" : "pharmacist"),
    isDoctorPrescription: Boolean(row.is_doctor_prescription),
    hasManualItems: Boolean(row.has_manual_items),
    notes: row.notes || null,
    totalAmount: row.total_amount,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
    superadminId: row.superadmin_id,
    billingOrder: row.billing_order_id ? {
      id: row.billing_order_id,
      invoiceNumber: row.billing_invoice_number,
      orderStatus: row.billing_order_status,
      paymentStatus: row.billing_payment_status,
    } : null,
  };
}

function createPrescriptionController(service) {
  return {
    async list(request, response, next) {
      try {
        const prescriptions = await service.list(request.auth);
        return response.json({ prescriptions: prescriptions.map(parseRow) });
      } catch (error) {
        return next(error);
      }
    },

    async getById(request, response, next) {
      try {
        const row = await service.getById(request.params.id, request.auth);
        return response.json({ prescription: parseRow(row) });
      } catch (error) {
        if ([400, 404].includes(error.status)) {
          return response.status(error.status).json({ message: error.message });
        }
        return next(error);
      }
    },

    async createFromDoctor(request, response, next) {
      try {
        const doctorPrescriptionId = readText(
          request.params.doctorPrescriptionId,
          "Doctor prescription ID",
          { required: true, max: 36 },
        );
        const result = await service.createFromDoctor(
          doctorPrescriptionId,
          request.auth.user_id,
          request.auth.id,
        );
        return response.status(result.created ? 201 : 200).json({
          message: result.created
            ? "Doctor prescription ready for billing."
            : "This doctor prescription is already linked for billing.",
          prescription: parseRow(result.row),
        });
      } catch (error) {
        if ([400, 404, 409].includes(error.status)) {
          return response.status(error.status).json({ message: error.message });
        }
        return next(error);
      }
    },

    async create(request, response, next) {
      try {
        const body = request.body || {};
        const patientName = readText(body.patientName, "Patient name", { required: true });
        const patientId = readText(body.patientId, "Patient ID", { required: true, max: 64 });
        const patientAge = readPatientAge(body.patientAge);
        const patientGender = readText(body.patientGender, "Patient gender", { required: true, max: 32 });
        if (!GENDERS.has(patientGender)) {
          throw validationError("Select a valid patient gender.");
        }
        const patientMobile = readText(body.patientMobile, "Patient mobile number", { required: true, max: 32 });
        if (!/^\+?[0-9][0-9\s()-]{5,30}$/.test(patientMobile)) {
          throw validationError("Enter a valid patient mobile number.");
        }
        const patientBloodGroup = readText(body.patientBloodGroup, "Patient blood group", { required: true, max: 8 }).toUpperCase();
        if (!BLOOD_GROUPS.has(patientBloodGroup)) {
          throw validationError("Select a valid patient blood group.");
        }
        const image = readText(body.image, "Prescription image", { max: 512 });
        const medicineItems = parseItems(body.medicines);
        const rawTotal = medicineItems.reduce(
          (total, item) => total + item.quantity * item.pricePerTablet,
          0,
        );
        if (!Number.isFinite(rawTotal) || rawTotal > MAX_TOTAL_AMOUNT) {
          throw validationError("Prescription total exceeds the allowed amount.");
        }
        const totalAmount = Number(rawTotal.toFixed(2));
        const prescription = {
          date: readDate(body.date),
          image,
          patientName,
          patientId,
          patientAge,
          patientGender,
          patientMobile,
          patientBloodGroup,
          medicineItems,
          totalAmount,
        };
        const row = await service.create(prescription, request.auth.user_id, request.auth.id);
        return response.status(201).json({
          message: "Prescription created.",
          prescription: parseRow(row),
        });
      } catch (error) {
        if (error.status === 400) return response.status(400).json({ message: error.message });
        return next(error);
      }
    },
  };
}

module.exports = { createPrescriptionController };
