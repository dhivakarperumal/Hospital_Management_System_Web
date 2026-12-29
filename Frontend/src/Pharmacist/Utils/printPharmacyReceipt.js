import { resolveMediaUrl } from "../../utils/media";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function money(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(value) || 0);
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildThermalHtml(order, settings, logoSrc) {
  const items = Array.isArray(order.items) ? order.items : [];
  const payments = Array.isArray(order.payments) ? order.payments : [];
  const metaRows = [
    ["Invoice", order.invoiceNumber],
    ["Date", formatDateTime(order.orderDate || order.createdAt)],
    ["Customer", order.customerName || "—"],
    order.customerPhone ? ["Phone", order.customerPhone] : null,
    settings.showPrescriptionId && order.prescriptionId ? ["Rx ID", order.prescriptionId] : null,
    settings.showPharmacistName && (order.pharmacistName || settings.pharmacistName)
      ? ["Pharmacist", order.pharmacistName || settings.pharmacistName]
      : null,
  ].filter(Boolean);

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt - ${escapeHtml(order.invoiceNumber)}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 8px;
      font-family: "Courier New", Courier, monospace;
      color: #111827;
      width: 72mm;
      font-size: 11px;
      line-height: 1.38;
    }
    .center { text-align: center; }
    .logo { max-height: 44px; max-width: 140px; object-fit: contain; margin: 0 auto 6px; display: block; }
    h1 { font-size: 14px; margin: 0; font-weight: 800; letter-spacing: 0.02em; }
    .muted { color: #4b5563; font-size: 10px; }
    .divider { border-top: 1px dashed #6b7280; margin: 8px 0; }
    .row { display: flex; justify-content: space-between; gap: 8px; margin: 2px 0; }
    .bold { font-weight: 800; }
    table { width: 100%; border-collapse: collapse; margin: 4px 0; }
    th { text-align: left; font-size: 10px; border-bottom: 1px dashed #6b7280; padding: 3px 0; }
    th.right, td.right { text-align: right; }
    td { padding: 4px 0; vertical-align: top; font-size: 10.5px; border-bottom: 1px dotted #d1d5db; }
    .total { font-size: 13px; font-weight: 900; }
    .badge { display: inline-block; border: 1px solid #111827; padding: 1px 6px; font-size: 9px; font-weight: 700; text-transform: uppercase; margin-top: 4px; }
    .qr-box { border: 1px dashed #4b5563; padding: 6px; margin-top: 6px; text-align: center; font-size: 10px; }
    .footer { margin-top: 8px; font-size: 9.5px; text-align: center; color: #374151; }
    @media print { body { width: auto; padding: 0; } }
  </style>
</head>
<body>
  <div class="center">
    ${settings.showLogo && logoSrc ? `<img class="logo" src="${escapeHtml(logoSrc)}" alt="Logo" />` : ""}
    <h1>${escapeHtml(settings.pharmacyName || "Pharmacy")}</h1>
    ${settings.tagline ? `<div class="muted">${escapeHtml(settings.tagline)}</div>` : ""}
    ${settings.address ? `<div class="muted" style="margin-top:3px;">${escapeHtml(settings.address)}</div>` : ""}
    ${settings.phone ? `<div class="muted">Ph: ${escapeHtml(settings.phone)}</div>` : ""}
    ${settings.email ? `<div class="muted">${escapeHtml(settings.email)}</div>` : ""}
    ${settings.showGstNumber && settings.gstin ? `<div class="bold" style="font-size:10px;margin-top:3px;">GSTIN: ${escapeHtml(settings.gstin)}</div>` : ""}
    ${settings.showDlNumber && settings.dlNumber ? `<div class="bold" style="font-size:10px;">DL No: ${escapeHtml(settings.dlNumber)}</div>` : ""}
    <div class="badge">${escapeHtml(order.orderStatus || "invoice")} · ${escapeHtml(order.paymentStatus || "unpaid")}</div>
  </div>

  <div class="divider"></div>
  ${metaRows.map(([k, v]) => `<div class="row"><span class="muted">${escapeHtml(k)}:</span><span class="bold">${escapeHtml(v)}</span></div>`).join("")}

  <div class="divider"></div>
  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th class="right">Qty</th>
        <th class="right">Rate</th>
        <th class="right">Amt</th>
      </tr>
    </thead>
    <tbody>
      ${items.map((item) => `
        <tr>
          <td>
            <div class="bold">${escapeHtml(item.medicineName || item.name || "Medicine")}</div>
            ${item.dosage ? `<div class="muted">${escapeHtml(item.dosage)}</div>` : ""}
          </td>
          <td class="right">${Number(item.quantity || 0)}</td>
          <td class="right">${Number(item.unitPrice ?? item.pricePerTablet ?? 0).toFixed(2)}</td>
          <td class="right bold">${Number(item.lineTotal ?? 0).toFixed(2)}</td>
        </tr>
      `).join("")}
    </tbody>
  </table>

  <div class="divider"></div>
  <div class="row"><span>Subtotal</span><span>${escapeHtml(money(order.subtotal))}</span></div>
  ${Number(order.discountTotal || 0) > 0 ? `<div class="row"><span>Discount</span><span>- ${escapeHtml(money(order.discountTotal))}</span></div>` : ""}
  ${Number(order.taxTotal || 0) > 0 ? `<div class="row"><span>Tax</span><span>${escapeHtml(money(order.taxTotal))}</span></div>` : ""}
  <div class="divider"></div>
  <div class="row total"><span>TOTAL</span><span>${escapeHtml(money(order.totalAmount))}</span></div>
  <div class="row"><span>Paid</span><span>${escapeHtml(money(order.amountPaid))}</span></div>
  <div class="row bold"><span>Balance</span><span>${escapeHtml(money(order.balanceDue))}</span></div>

  ${settings.showPaymentHistory && payments.length > 0 ? `
    <div class="divider"></div>
    <div class="bold" style="font-size:10px;margin-bottom:3px;">PAYMENTS</div>
    ${payments.map((p) => `<div class="row muted"><span>${escapeHtml(String(p.method || "cash").toUpperCase())}</span><span>${escapeHtml(money(p.amount))}</span></div>`).join("")}
  ` : ""}

  ${settings.showUpiQr && settings.upiId ? `
    <div class="qr-box">
      <div class="bold">UPI PAYMENT</div>
      <div style="margin-top:2px;">${escapeHtml(settings.upiId)}</div>
    </div>
  ` : ""}

  <div class="divider"></div>
  ${settings.terms ? `<div class="muted" style="font-size:9px;margin-bottom:4px;">${escapeHtml(settings.terms)}</div>` : ""}
  <div class="footer">
    ${settings.footerNote ? `<div>${escapeHtml(settings.footerNote)}</div>` : ""}
    ${settings.website ? `<div class="bold" style="margin-top:3px;">${escapeHtml(settings.website)}</div>` : ""}
  </div>
</body>
</html>`;
}

function buildA4Html(order, settings, logoSrc) {
  const items = Array.isArray(order.items) ? order.items : [];
  const payments = Array.isArray(order.payments) ? order.payments : [];

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Pharmacy Invoice - ${escapeHtml(order.invoiceNumber)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Segoe UI", Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.45;
    }
    .sheet {
      border: 1px solid #cbd5e1;
      border-radius: 14px;
      overflow: hidden;
    }
    .header {
      background: linear-gradient(120deg, #082B59 0%, #085A8C 60%, #00877F 100%);
      color: #ffffff;
      padding: 22px 24px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 18px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .brand { display: flex; gap: 14px; align-items: center; }
    .logo-wrap {
      width: 60px;
      height: 60px;
      border-radius: 12px;
      background: rgba(255,255,255,0.96);
      padding: 5px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .logo-wrap img { max-width: 100%; max-height: 100%; object-fit: contain; }
    .brand h1 { margin: 0; font-size: 20px; font-weight: 800; }
    .brand .tagline { margin-top: 2px; font-size: 11px; color: #ccf4ed; }
    .brand .contact { margin-top: 6px; font-size: 10.5px; color: #e2e8f0; max-width: 380px; }
    .invoice-box { text-align: right; }
    .invoice-box .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.14em; color: #99f6e4; font-weight: 700; }
    .invoice-box .num { font-size: 15px; font-weight: 800; margin-top: 3px; font-family: monospace; }
    .pill {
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
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      padding: 16px 24px;
      background: #f4f8fc;
      border-bottom: 1px solid #e2e8f0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .meta-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 14px; }
    .meta-title { font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.12em; color: #00877F; font-weight: 800; margin-bottom: 4px; }
    .meta-line { font-size: 11.5px; margin: 2px 0; color: #334155; }
    .meta-line strong { color: #082B59; }
    .content { padding: 18px 24px 22px; }
    table { width: 100%; border-collapse: collapse; margin-top: 4px; }
    thead th {
      background: #082B59;
      color: #ffffff;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      padding: 9px 10px;
      text-align: left;
      border-bottom: 3px solid #00A99D;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    thead th.right, tbody td.right { text-align: right; }
    tbody td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11.5px; vertical-align: top; }
    tbody tr:nth-child(even) { background: #f8fafc; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .subtext { font-size: 10px; color: #64748b; margin-top: 2px; }
    .summary-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 18px; margin-top: 18px; }
    .left-notes { flex: 1; font-size: 10.5px; color: #475569; }
    .upi-card {
      margin-top: 10px;
      display: inline-block;
      border: 1px dashed #00877F;
      background: #f0fdfa;
      border-radius: 10px;
      padding: 10px 14px;
      color: #082B59;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .totals {
      width: 260px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 12px 14px;
      background: #f8fafc;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .totals .line { display: flex; justify-content: space-between; margin: 4px 0; font-size: 11.5px; color: #334155; }
    .totals .grand {
      border-top: 2px solid #082B59;
      margin-top: 7px;
      padding-top: 7px;
      font-size: 14px;
      font-weight: 900;
      color: #082B59;
    }
    .totals .paid { color: #00877F; font-weight: 700; }
    .totals .due { color: #087EBD; font-weight: 800; }
    .payments { margin-top: 16px; border-top: 1px solid #e2e8f0; padding-top: 12px; }
    .footer {
      margin-top: 18px;
      padding-top: 12px;
      border-top: 1px dashed #94a3b8;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
      font-size: 10.5px;
      color: #475569;
    }
    .sig { text-align: right; min-width: 170px; }
    .sig-line { border-top: 1px solid #082B59; margin-top: 28px; padding-top: 4px; font-weight: 700; color: #082B59; font-size: 10.5px; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        ${settings.showLogo && logoSrc ? `<div class="logo-wrap"><img src="${escapeHtml(logoSrc)}" alt="Logo" /></div>` : ""}
        <div>
          <h1>${escapeHtml(settings.pharmacyName || "Hospital Pharmacy")}</h1>
          ${settings.tagline ? `<div class="tagline">${escapeHtml(settings.tagline)}</div>` : ""}
          <div class="contact">
            ${settings.address ? `${escapeHtml(settings.address)}<br/>` : ""}
            ${[settings.phone ? `Ph: ${settings.phone}` : "", settings.email || "", settings.website || ""].filter(Boolean).map(escapeHtml).join(" · ")}
          </div>
          <div class="contact" style="margin-top:4px;font-weight:700;color:#ffffff;">
            ${[
              settings.showGstNumber && settings.gstin ? `GSTIN: ${settings.gstin}` : "",
              settings.showDlNumber && settings.dlNumber ? `DL No: ${settings.dlNumber}` : "",
            ].filter(Boolean).map(escapeHtml).join("  |  ")}
          </div>
        </div>
      </div>
      <div class="invoice-box">
        <div class="label">Pharmacy Tax Invoice</div>
        <div class="num">${escapeHtml(order.invoiceNumber)}</div>
        <div style="font-size:10.5px;margin-top:3px;color:#e2e8f0;">${escapeHtml(formatDateTime(order.orderDate || order.createdAt))}</div>
        <span class="pill">${escapeHtml(order.orderStatus || "draft")} · ${escapeHtml(order.paymentStatus || "unpaid")}</span>
      </div>
    </div>

    <div class="meta-grid">
      <div class="meta-card">
        <div class="meta-title">Billed To</div>
        <div class="meta-line"><strong>${escapeHtml(order.customerName || "Walk-in Customer")}</strong></div>
        <div class="meta-line">Phone: ${escapeHtml(order.customerPhone || "—")}</div>
      </div>
      <div class="meta-card">
        <div class="meta-title">Reference Details</div>
        ${settings.showPrescriptionId ? `<div class="meta-line">Prescription: <strong>${escapeHtml(order.prescriptionId || "Counter Sale")}</strong></div>` : ""}
        ${settings.showPharmacistName ? `<div class="meta-line">Pharmacist: <strong>${escapeHtml(order.pharmacistName || settings.pharmacistName || "—")}</strong></div>` : ""}
        ${settings.hospitalName ? `<div class="meta-line">Hospital: <strong>${escapeHtml(settings.hospitalName)}</strong></div>` : ""}
      </div>
    </div>

    <div class="content">
      <table>
        <thead>
          <tr>
            <th style="width:36px;">#</th>
            <th>Medicine</th>
            <th>Dosage / Frequency</th>
            <th class="right" style="width:68px;">Qty</th>
            <th class="right" style="width:92px;">Unit Price</th>
            <th class="right" style="width:104px;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((item, idx) => `
            <tr>
              <td>${idx + 1}</td>
              <td>
                <strong style="color:#082B59;">${escapeHtml(item.medicineName || item.name || "Medicine")}</strong>
                ${item.genericName ? `<div class="subtext">${escapeHtml(item.genericName)}</div>` : ""}
              </td>
              <td>
                ${escapeHtml(item.dosage || "—")}
                ${(item.frequency || []).length ? `<div class="subtext" style="color:#00877F;text-transform:capitalize;">${escapeHtml((item.frequency || []).join(", "))}</div>` : ""}
              </td>
              <td class="right">${Number(item.quantity || 0).toLocaleString("en-IN")}</td>
              <td class="right">${escapeHtml(money(item.unitPrice ?? item.pricePerTablet))}</td>
              <td class="right"><strong>${escapeHtml(money(item.lineTotal ?? Number(item.quantity || 0) * Number(item.pricePerTablet || 0)))}</strong></td>
            </tr>
          `).join("")}
        </tbody>
      </table>

      <div class="summary-row">
        <div class="left-notes">
          ${settings.terms ? `<div style="font-weight:700;color:#082B59;margin-bottom:3px;">Terms &amp; Conditions</div><div>${escapeHtml(settings.terms)}</div>` : ""}
          ${settings.showUpiQr && settings.upiId ? `
            <div class="upi-card">
              <div style="font-size:9.5px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#00877F;">UPI Payment ID</div>
              <div style="font-family:monospace;font-size:12px;font-weight:800;margin-top:2px;">${escapeHtml(settings.upiId)}</div>
            </div>
          ` : ""}
        </div>

        <div class="totals">
          <div class="line"><span>Subtotal</span><span>${escapeHtml(money(order.subtotal))}</span></div>
          <div class="line"><span>Discount</span><span>${escapeHtml(money(order.discountTotal))}</span></div>
          <div class="line"><span>Tax</span><span>${escapeHtml(money(order.taxTotal))}</span></div>
          <div class="line grand"><span>Grand Total</span><span>${escapeHtml(money(order.totalAmount))}</span></div>
          <div class="line paid"><span>Amount Paid</span><span>${escapeHtml(money(order.amountPaid))}</span></div>
          <div class="line due"><span>Balance Due</span><span>${escapeHtml(money(order.balanceDue))}</span></div>
        </div>
      </div>

      ${settings.showPaymentHistory && payments.length > 0 ? `
        <div class="payments">
          <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.12em;color:#082B59;margin-bottom:6px;">Payment History</div>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Method</th>
                <th>Reference</th>
                <th class="right">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${payments.map((payment) => `
                <tr>
                  <td>${escapeHtml(formatDateTime(payment.paidAt))}</td>
                  <td style="text-transform:uppercase;font-weight:700;color:#00877F;">${escapeHtml(payment.method || "—")}</td>
                  <td>${escapeHtml(payment.transactionReference || "—")}</td>
                  <td class="right"><strong>${escapeHtml(money(payment.amount))}</strong></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      ` : ""}

      <div class="footer">
        <div>
          <div style="font-style:italic;color:#334155;">${escapeHtml(settings.footerNote || "Thank you for your visit!")}</div>
          ${settings.website ? `<div style="margin-top:3px;font-weight:700;color:#082B59;">${escapeHtml(settings.website)}</div>` : ""}
        </div>
        <div class="sig">
          <div class="sig-line">Authorized Pharmacist Signature</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function printPharmacyReceipt(order, receiptSettings = null) {
  if (!order) return false;
  const settings = {
    pharmacyName: "Hospital Pharmacy",
    tagline: "Quality Medicines · Trusted Care",
    phone: "",
    email: "",
    website: "",
    gstin: "",
    dlNumber: "",
    address: "",
    footerNote: "Thank you for visiting our pharmacy. Wishing you good health!",
    terms: "",
    logoUrl: "",
    paperSize: "A4",
    showLogo: true,
    showGstNumber: true,
    showDlNumber: true,
    showPharmacistName: true,
    showPrescriptionId: true,
    showPaymentHistory: true,
    showUpiQr: false,
    upiId: "",
    ...(receiptSettings || {}),
  };

  const logoSrc = settings.logoUrl ? resolveMediaUrl(settings.logoUrl) : "";
  const html = settings.paperSize === "THERMAL_80"
    ? buildThermalHtml(order, settings, logoSrc)
    : buildA4Html(order, settings, logoSrc);

  const printWindow = window.open("", "_blank", "width=920,height=780");
  if (!printWindow) {
    return false;
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();

  const triggerPrint = () => {
    try {
      printWindow.print();
    } catch {
      // ignore print dialog abort errors
    }
  };

  const images = printWindow.document.images;
  if (images.length > 0) {
    let loaded = 0;
    const onDone = () => {
      loaded += 1;
      if (loaded >= images.length) {
        window.setTimeout(triggerPrint, 180);
      }
    };
    Array.from(images).forEach((img) => {
      if (img.complete) onDone();
      else {
        img.addEventListener("load", onDone, { once: true });
        img.addEventListener("error", onDone, { once: true });
      }
    });
  } else {
    window.setTimeout(triggerPrint, 220);
  }

  return true;
}
