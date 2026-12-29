export function getDiagnosticKind(sampleType) {
  const normalized = String(sampleType || "").trim().toLowerCase().replace(/[^a-z]/g, "");
  if (normalized === "scan") return "scan";
  if (normalized === "xray") return "xray";
  if (normalized === "ecg") return "ecg";
  return "";
}

export function getDiagnosticLabel(kind) {
  return {
    scan: "Scan",
    xray: "X-ray",
    ecg: "ECG",
  }[kind] || "";
}

export function createDiagnosticDetails(item) {
  const testName = String(item?.testName || item?.parameter || "").trim();
  const modality = /^(ultrasound|ct|mri)\b/i.exec(testName)?.[1]?.toUpperCase() || "";
  return {
    modality: modality === "ULTRASOUND" ? "Ultrasound" : modality,
    bodyRegion: "",
    projection: "",
    ecgType: testName || "12-Lead ECG",
    acquisitionQuality: "Adequate",
    studyReference: "",
  };
}

export function formatDiagnosticDetails(kind, details) {
  const rows = {
    scan: [
      ["Modality", details.modality === "Other" ? details.otherModality : details.modality],
      ["Body region", details.bodyRegion],
      ["Study / PACS reference", details.studyReference],
    ],
    xray: [
      ["Body region", details.bodyRegion],
      ["View / projection", details.projection],
      ["Study / PACS reference", details.studyReference],
    ],
    ecg: [
      ["ECG type", details.ecgType],
      ["Acquisition quality", details.acquisitionQuality],
      ["Tracing reference", details.studyReference],
    ],
  }[kind] || [];

  if (!rows.length) return "";
  return [
    "Acquisition details:",
    ...rows.filter(([, value]) => String(value || "").trim())
      .map(([label, value]) => `${label}: ${String(value).trim()}`),
  ].join("\n");
}
