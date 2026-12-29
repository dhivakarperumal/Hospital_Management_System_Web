export const UNIT_OPTIONS = [
  "tablet",
  "capsule",
  "strip",
  "bottle",
  "tube",
  "piece",
  "vial",
  "ampoule",
  "sachet",
  "box",
  "unit",
];

export function suggestUnitLabel(medicineType = "") {
  const normalized = String(medicineType || "").trim().toLowerCase();
  if (!normalized) return "unit";
  if (normalized.includes("tablet") || normalized.includes("tab")) return "tablet";
  if (normalized.includes("capsule") || normalized.includes("cap")) return "capsule";
  if (normalized.includes("feeding") || normalized.includes("baby") || normalized.includes("device") || normalized.includes("bandage") || normalized.includes("syringe")) {
    return "piece";
  }
  if (normalized.includes("tonic") || normalized.includes("syrup") || normalized.includes("suspension") || normalized.includes("liquid") || normalized.includes("drop") || normalized.includes("lotion") || normalized.includes("wash") || normalized.includes("mouthwash")) {
    return "bottle";
  }
  if (normalized.includes("ointment") || normalized.includes("cream") || normalized.includes("gel") || normalized.includes("balm") || normalized.includes("paste")) {
    return "tube";
  }
  if (normalized.includes("ampoule")) return "ampoule";
  if (normalized.includes("injection") || normalized.includes("vial") || normalized.includes("insulin")) return "vial";
  if (normalized.includes("sachet") || normalized.includes("powder") || normalized.includes("granule")) return "sachet";
  if (normalized.includes("strip")) return "strip";
  if (normalized.includes("inhaler") || normalized.includes("spray") || normalized.includes("nebul")) return "unit";
  return "unit";
}

export function suggestMeasurePlaceholder(medicineType = "", unitLabel = "") {
  const key = `${String(medicineType || "").toLowerCase()} ${String(unitLabel || "").toLowerCase()}`;
  if (key.includes("tablet") || key.includes("capsule")) return "e.g. 500 mg";
  if (key.includes("tonic") || key.includes("syrup") || key.includes("feeding") || key.includes("bottle")) return "e.g. 100 ml";
  if (key.includes("drop")) return "e.g. 10 ml";
  if (key.includes("ointment") || key.includes("cream") || key.includes("gel") || key.includes("tube")) return "e.g. 30 g";
  if (key.includes("sachet") || key.includes("powder")) return "e.g. 10 g";
  if (key.includes("vial") || key.includes("injection") || key.includes("ampoule")) return "e.g. 5 ml";
  return "e.g. 500 mg / 100 ml / 30 g";
}

export function pluralizeUnit(unitLabel = "unit", count = 2) {
  const base = String(unitLabel || "unit").trim() || "unit";
  if (Number(count) === 1) return base;
  if (base.endsWith("s")) return base;
  if (base.endsWith("x") || base.endsWith("ch") || base.endsWith("sh")) return `${base}es`;
  return `${base}s`;
}

export function formatUnitCount(quantity, unitLabel = "unit") {
  const num = Number(quantity || 0);
  return `${num.toLocaleString("en-IN")} ${pluralizeUnit(unitLabel, num)}`;
}

export function formatUnitLabelSummary(medicine) {
  const unit = String(medicine?.unitLabel || "unit").trim() || "unit";
  const measure = String(medicine?.unitMeasure || "").trim();
  if (measure) return `${measure} / ${unit}`;
  if (medicine?.packSize && Number(medicine.packSize) > 0 && unit === "unit") {
    return `${medicine.packSize} units`;
  }
  return unit;
}

export function effectiveUnitPrice(medicine) {
  if (!medicine) return 0;
  for (const candidate of [medicine.sellingPrice, medicine.mrp, medicine.unitPrice, medicine.packPrice]) {
    if (candidate !== null && candidate !== undefined && candidate !== "" && Number.isFinite(Number(candidate))) {
      return Number(candidate);
    }
  }
  return 0;
}

export function formatUnitMoney(value, unitLabel = "unit") {
  if (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))) {
    return "—";
  }
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value));
  return `${formatted} / ${String(unitLabel || "unit").trim() || "unit"}`;
}
