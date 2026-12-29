function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDateTime(value) {
  if (!value) return "—";
  const normalized = typeof value === "string" && value.includes(" ") && !value.includes("T")
    ? value.replace(" ", "T")
    : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function parseResults(raw) {
  if (Array.isArray(raw)) return raw;
  if (!raw) return [];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function printLabReport(record) {
  if (!record) return false;
  const patientName = record.patientName
    || [record.patientFirstName, record.patientLastName].filter(Boolean).join(" ")
    || "Patient";
  const results = parseResults(record.resultValues);
  const summary = record.sampleResultSummary || record.resultSummary || "";
  const isCritical = Boolean(record.isCriticalValue);

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Lab Report - ${escapeHtml(record.patientId || record.patientCode || "Report")}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; font-size: 12px; line-height: 1.45; }
    .sheet { border: 1px solid #cbd5e1; border-radius: 14px; overflow: hidden; }
    .header {
      background: linear-gradient(120deg, #082B59 0%, #085A8C 60%, #00877F 100%);
      color: #ffffff;
      padding: 20px 24px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header h1 { margin: 0; font-size: 20px; font-weight: 800; }
    .sub { margin-top: 3px; font-size: 11px; color: #ccf4ed; }
    .badge {
      display: inline-block;
      margin-top: 6px;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      background: rgba(255,255,255,0.18);
      border: 1px solid rgba(255,255,255,0.35);
    }
    .critical {
      background: #fee2e2;
      color: #b91c1c;
      border: 1px solid #fca5a5;
      padding: 8px 14px;
      border-radius: 8px;
      font-weight: 800;
      font-size: 11.5px;
      margin-bottom: 14px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      padding: 16px 24px;
      background: #f4f8fc;
      border-bottom: 1px solid #e2e8f0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 14px; }
    .card-title { font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.12em; color: #00877F; font-weight: 800; margin-bottom: 5px; }
    .line { font-size: 11.5px; margin: 2px 0; color: #334155; }
    .line strong { color: #082B59; }
    .content { padding: 18px 24px 22px; }
    .test-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 14px;
      border-radius: 10px;
      background: #eefaf7;
      border: 1px solid #99e6db;
      margin-bottom: 14px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    thead th {
      background: #082B59;
      color: #fff;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      padding: 9px 10px;
      text-align: left;
      border-bottom: 3px solid #00A99D;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    tbody td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11.5px; }
    .flag-normal { color: #0f7a4f; font-weight: 700; }
    .flag-high, .flag-low { color: #b45309; font-weight: 800; }
    .flag-critical { color: #b91c1c; font-weight: 900; }
    .summary { margin-top: 14px; padding: 12px 14px; border: 1px solid #cbd5e1; border-radius: 10px; background: #f8fafc; }
    .footer {
      margin-top: 24px;
      padding-top: 12px;
      border-top: 1px dashed #94a3b8;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
      font-size: 10.5px;
      color: #475569;
    }
    .sig { text-align: center; min-width: 180px; }
    .sig-line { border-top: 1px solid #082B59; margin-top: 26px; padding-top: 4px; font-weight: 700; color: #082B59; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <h1>${escapeHtml(record.hospitalName || "Hospital Diagnostic Laboratory")}</h1>
        <div class="sub">Clinical Laboratory &amp; Diagnostic Report</div>
        <span class="badge">${escapeHtml(record.sampleType || record.testCategory || "Laboratory")} Report</span>
      </div>
      <div style="text-align:right;">
        <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.12em;color:#99f6e4;font-weight:700;">Container / Sample ID</div>
        <div style="font-family:monospace;font-size:15px;font-weight:800;margin-top:3px;">${escapeHtml(record.containerId || "—")}</div>
        <div style="font-size:10.5px;margin-top:3px;color:#e2e8f0;">Status: ${escapeHtml(record.status || "Completed")}</div>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <div class="card-title">Patient &amp; Doctor</div>
        <div class="line">Patient: <strong>${escapeHtml(patientName)}</strong> (${escapeHtml(record.patientId || record.patientCode || "—")})</div>
        <div class="line">Referred By: <strong>${escapeHtml(record.doctorName || "—")}</strong> (${escapeHtml(record.doctorId || record.doctorCode || "—")})</div>
        <div class="line">Lab Technician: <strong>${escapeHtml(record.labTechnicianName || "—")}</strong></div>
      </div>
      <div class="card">
        <div class="card-title">Specimen Details</div>
        <div class="line">Volume Collected: <strong>${record.sampleVolumeMl ? `${escapeHtml(record.sampleVolumeMl)} mL` : "—"}</strong>${record.containerType ? ` · ${escapeHtml(record.containerType)}` : ""}</div>
        <div class="line">Collected Date: <strong>${escapeHtml(formatDateTime(record.collectedAt))}</strong></div>
        <div class="line">Result Date: <strong>${escapeHtml(formatDateTime(record.resultDate))}</strong></div>
        ${record.fastingStatus ? `<div class="line">Fasting Status: <strong>${escapeHtml(record.fastingStatus)}</strong> · Quality: ${escapeHtml(record.sampleQuality || "Adequate")}</div>` : ""}
      </div>
    </div>

    <div class="content">
      ${isCritical ? `<div class="critical">⚠ CRITICAL VALUE ALERT: Please notify the referring doctor immediately.</div>` : ""}

      <div class="test-banner">
        <div>
          <div style="font-size:9.5px;text-transform:uppercase;letter-spacing:0.12em;color:#00877F;font-weight:800;">Investigation</div>
          <div style="font-size:15px;font-weight:800;color:#082B59;margin-top:2px;">${escapeHtml(record.testName || record.parameter || "Lab Test")}</div>
        </div>
        <div style="text-align:right;font-size:11px;color:#334155;">
          Storage: <strong>${escapeHtml(record.storageLocation || "—")}</strong>
        </div>
      </div>

      ${results.length > 0 ? `
        <table>
          <thead>
            <tr>
              <th>Parameter</th>
              <th>Observed Value</th>
              <th>Unit</th>
              <th>Reference Range</th>
              <th>Flag</th>
            </tr>
          </thead>
          <tbody>
            ${results.map((row) => {
              const flagKey = String(row.flag || "Normal").toLowerCase();
              const flagClass = flagKey === "critical" ? "flag-critical" : (flagKey === "high" || flagKey === "low") ? `flag-${flagKey}` : "flag-normal";
              return `
                <tr>
                  <td><strong>${escapeHtml(row.parameter || "—")}</strong></td>
                  <td><strong>${escapeHtml(row.value || "—")}</strong></td>
                  <td>${escapeHtml(row.unit || "—")}</td>
                  <td>${escapeHtml(row.referenceRange || "—")}</td>
                  <td class="${flagClass}">${escapeHtml(row.flag || "Normal")}</td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      ` : ""}

      ${summary ? `
        <div class="summary">
          <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#082B59;font-weight:800;margin-bottom:4px;">Clinical Summary / Remarks</div>
          <div style="white-space:pre-wrap;color:#334155;">${escapeHtml(summary)}</div>
        </div>
      ` : ""}

      <div class="footer">
        <div>
          ${record.handoverStatus === "Handed Over" ? `<div><strong>Handed Over To:</strong> ${escapeHtml(record.receivedByName || "Patient")} (${escapeHtml(record.receivedByRelation || "Self")}) on ${escapeHtml(formatDateTime(record.handedOverAt))}</div>` : `<div>This is an electronically generated laboratory report.</div>`}
          <div style="margin-top:3px;color:#64748b;">Admin: ${escapeHtml(record.adminName || "—")}</div>
        </div>
        <div class="sig">
          <div class="sig-line">Lab Technician Signature</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const win = window.open("", "_blank", "width=920,height=780");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  window.setTimeout(() => {
    try {
      win.print();
    } catch {
      // ignore print abort
    }
  }, 220);
  return true;
}
