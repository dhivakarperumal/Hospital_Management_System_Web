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

export function createDiagnosticPaymentDetails(item) {
  return {
    reportAmount: item?.reportAmount != null ? String(item.reportAmount) : "",
    amountPaid: item?.amountPaid != null ? String(item.amountPaid) : "",
    paymentMethod: item?.paymentMethod || "Cash",
    paymentReference: item?.paymentReference || "",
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

export function parseDiagnosticSummary(summary) {
  const text = String(summary || "");
  const [detailsBlock, ...summaryBlocks] = text.split(/\r?\n\r?\n/);
  const lines = detailsBlock.startsWith("Acquisition details:")
    ? detailsBlock.split(/\r?\n/).slice(1)
    : [];
  const values = {};
  lines.forEach((line) => {
    const separator = line.indexOf(":");
    if (separator > 0) values[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
  });
  return {
    modality: values.Modality || "",
    bodyRegion: values["Body region"] || "",
    projection: values["View / projection"] || "",
    ecgType: values["ECG type"] || "",
    acquisitionQuality: values["Acquisition quality"] || "",
    studyReference: values["Study / PACS reference"] || values["Tracing reference"] || "",
    additionalSummary: lines.length ? summaryBlocks.join("\n\n").trim() : text.trim(),
  };
}
