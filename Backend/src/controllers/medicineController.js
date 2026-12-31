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
  const normalized = value.trim();
  if (!normalized) {
    if (required) throw validationError(`${label} is required.`);
    return null;
  }
  if (normalized.length > max) {
    throw validationError(`${label} must be ${max} characters or fewer.`);
  }
  return normalized;
}

function readDate(value, label, { required = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) throw validationError(`${label} is required.`);
    return null;
  }
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw validationError(`${label} must be a valid date.`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw validationError(`${label} must be a valid date.`);
  }
  return value;
}

function readNumber(value, label, { max = Number.MAX_SAFE_INTEGER, integer = false } = {}) {
  if (value === undefined || value === null || value === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > max || (integer && !Number.isInteger(number))) {
    throw validationError(`${label} must be a valid non-negative ${integer ? "integer" : "number"}.`);
  }
  return number;
}

function readStringArray(value, label, maxCount, maxLength) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > maxCount) {
    throw validationError(`${label} must be an array with no more than ${maxCount} entries.`);
  }
  return value
    .map((item) => {
      if (typeof item !== "string") throw validationError(`${label} entries must be text.`);
      const normalized = item.trim();
      if (normalized.length > maxLength) {
        throw validationError(`${label} entries must be ${maxLength} characters or fewer.`);
      }
      return normalized;
    })
    .filter(Boolean);
}

function toMedicine(row) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    genericName: row.generic_name,
    status: row.status,
    hospitalId: row.hospital_id,
    hospitalName: row.hospital_name,
    brandName: row.brand_name,
    category: row.category,
    medicineType: row.medicine_type,
    unitLabel: row.unit_label || "unit",
    unitMeasure: row.unit_measure,
    unitPrice: row.unit_price,
    packSize: row.pack_size,
    packPrice: row.pack_price,
    stockQuantity: row.stock_quantity,
    description: row.description,
    manufacturingDate: row.manufacturing_date,
    expiryDate: row.expiry_date,
    purchaseDate: row.purchase_date,
    supplierName: row.supplier_name,
    prescriptionRequired: Boolean(row.prescription_required),
    sideEffects: typeof row.side_effects === "string" ? JSON.parse(row.side_effects) : row.side_effects,
    dosageInstruction: row.dosage_instruction,
    images: typeof row.images === "string" ? JSON.parse(row.images) : row.images,
    mrp: row.mrp,
    offerPercentage: row.offer_percentage,
    sellingPrice: row.selling_price,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
    superadminId: row.superadmin_id,
  };
}

function readMedicinePayload(body = {}) {
  const status = body.status === undefined ? "active" : body.status;
  if (!["active", "inactive"].includes(status)) {
    throw validationError("Status must be active or inactive.");
  }
  if (body.prescriptionRequired !== undefined && typeof body.prescriptionRequired !== "boolean") {
    throw validationError("Prescription required must be true or false.");
  }
  const offerPercentage = readNumber(body.offerPercentage, "Offer percentage", { max: 100 });
  const medicine = {
    name: readText(body.name, "Medicine name", { required: true }),
    genericName: readText(body.genericName, "Generic name"),
    status,
    hospitalId: readText(body.hospitalId, "Hospital ID", { max: 64 }),
    hospitalName: readText(body.hospitalName, "Hospital name"),
    brandName: readText(body.brandName, "Brand name"),
    category: readText(body.category, "Category", { required: true }),
    medicineType: readText(body.medicineType, "Medicine type", { required: true }),
    unitLabel: readText(body.unitLabel, "Unit type", { max: 40 }) || "unit",
    unitMeasure: readText(body.unitMeasure, "Size / strength", { max: 64 }),
    unitPrice: readNumber(body.unitPrice, "Unit price", { max: 9999999999.99 }),
    packSize: readNumber(body.packSize, "Units per pack", { max: 4294967295, integer: true }),
    packPrice: readNumber(body.packPrice, "Pack price", { max: 9999999999.99 }),
    stockQuantity: 0,
    description: readText(body.description, "Description", { max: 65535 }),
    manufacturingDate: readDate(body.manufacturingDate, "Manufacturing date"),
    expiryDate: readDate(body.expiryDate, "Expiry date"),
    purchaseDate: readDate(body.purchaseDate, "Purchase date"),
    supplierName: readText(body.supplierName, "Supplier name"),
    prescriptionRequired: body.prescriptionRequired === true,
    sideEffects: readStringArray(body.sideEffects, "Side effects", 100, 191),
    dosageInstruction: readText(body.dosageInstruction, "Dosage instruction", { max: 65535 }),
    images: readStringArray(body.images, "Images", 10, 512),
    mrp: readNumber(body.mrp, "MRP", { max: 9999999999.99 }),
    offerPercentage,
    sellingPrice: readNumber(body.sellingPrice, "Selling price", { max: 9999999999.99 }),
  };
  if (medicine.expiryDate && medicine.manufacturingDate && medicine.expiryDate <= medicine.manufacturingDate) {
    throw validationError("Expiry date must be after the manufacturing date.");
  }
  return medicine;
}

function createMedicineController(service) {
  return {
    async list(request, response, next) {
      try {
        const medicines = await service.list();
        return response.json({ medicines: medicines.map(toMedicine) });
      } catch (error) {
        return next(error);
      }
    },

    async getById(request, response, next) {
      try {
        const row = await service.getById(request.params.id);
        return response.json({ medicine: toMedicine(row) });
      } catch (error) {
        if (error.status === 404) return response.status(404).json({ message: error.message });
        return next(error);
      }
    },

    async listBatches(request, response, next) {
      try {
        const batches = await service.listBatches(request.query.medicineId || null);
        return response.json({ batches });
      } catch (error) {
        return next(error);
      }
    },

    async updateBatch(request, response, next) {
      try {
        const payload = {
          status: request.body?.status,
          expiryDate: readDate(request.body?.expiryDate, "Expiry date"),
          remainingQuantity: request.body?.remainingQuantity === undefined
            ? undefined
            : readNumber(request.body.remainingQuantity, "Remaining quantity", {
              max: 4294967295,
              integer: true,
            }),
        };
        const batch = await service.updateBatch(request.params.id, payload, request.auth.user_id);
        return response.json({ message: "Batch updated.", batch });
      } catch (error) {
        if (error.status === 400 || error.status === 404) {
          return response.status(error.status).json({ message: error.message });
        }
        return next(error);
      }
    },

    async create(request, response, next) {
      try {
        const medicine = readMedicinePayload(request.body || {});
        const row = await service.create(medicine, request.auth.user_id, request.auth.id);
        return response.status(201).json({
          message: "Medicine created.",
          medicine: toMedicine(row),
        });
      } catch (error) {
        if (error.status === 400) return response.status(400).json({ message: error.message });
        return next(error);
      }
    },

    async update(request, response, next) {
      try {
        const medicine = readMedicinePayload(request.body || {});
        const row = await service.update(
          request.params.id,
          medicine,
          request.auth.user_id,
          request.auth.id,
        );
        return response.json({
          message: "Medicine updated.",
          medicine: toMedicine(row),
        });
      } catch (error) {
        if (error.status === 400 || error.status === 404) {
          return response.status(error.status).json({ message: error.message });
        }
        return next(error);
      }
    },

    async remove(request, response, next) {
      try {
        const deleted = await service.remove(request.params.id);
        return response.json({
          message: `Medicine ${deleted.code} deleted.`,
          medicineId: deleted.id,
        });
      } catch (error) {
        if (error.status === 404) return response.status(404).json({ message: error.message });
        return next(error);
      }
    },

    async updateStock(request, response, next) {
      try {
        const batch = {
          quantity: readNumber(request.body?.quantity, "Quantity", {
            max: 4294967295,
            integer: true,
          }),
          batchNumber: readText(request.body?.batchNumber, "Batch/Lot number", { max: 64 }),
          expiryDate: readDate(request.body?.expiryDate, "Expiry date"),
          manufacturingDate: readDate(request.body?.manufacturingDate, "Manufacturing date"),
          purchaseDate: readDate(request.body?.purchaseDate, "Purchase date"),
          supplierName: readText(request.body?.supplierName, "Supplier name"),
          purchasePrice: readNumber(request.body?.purchasePrice, "Purchase price", { max: 9999999999.99 }),
        };
        if (batch.quantity === null || batch.quantity < 1) {
          throw validationError("Quantity must be a positive integer.");
        }
        if (!batch.batchNumber) {
          throw validationError("Batch/Lot number is required.");
        }
        if (!batch.expiryDate) {
          throw validationError("Batch expiry date is required.");
        }
        const row = await service.addStock(request.params.id, batch, request.auth.user_id);
        return response.json({
          message: "Stock updated.",
          medicine: toMedicine(row),
        });
      } catch (error) {
        if (error.status === 400 || error.status === 404) {
          return response.status(error.status).json({ message: error.message });
        }
        return next(error);
      }
    },
  };
}

module.exports = { createMedicineController };
