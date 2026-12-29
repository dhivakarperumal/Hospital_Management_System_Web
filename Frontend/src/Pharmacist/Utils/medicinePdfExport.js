import { resolveMediaUrl } from "../../utils/media";
import { formatUnitCount, formatUnitLabelSummary } from "./medicineUnits";

function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(value) {
  if (!value) return "—";
  const key = String(value).slice(0, 10);
  const parsed = new Date(`${key}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return key;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

function formatMoney(value) {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  return Number.isFinite(num) ? `₹${num.toFixed(2)}` : "—";
}

function formatPercent(value) {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  return Number.isFinite(num) ? `${num}%` : "—";
}

function formatText(value) {
  if (value === null || value === undefined) return "—";
  const text = String(value).trim();
  return text || "—";
}

function getStatusClass(status) {
  if (status === "Active") return "status-active";
  if (status === "Low Stock") return "status-low";
  if (status === "Expired") return "status-expired";
  return "status-inactive";
}

function renderField(label, value, extraClass = "") {
  return `
    <div class="field-item">
      <div class="field-label">${escapeHtml(label)}</div>
      <div class="field-value ${extraClass}">${escapeHtml(value)}</div>
    </div>`;
}

function renderMedicineCard(medicine, index) {
  const images = Array.isArray(medicine.images)
    ? medicine.images.map((img) => resolveMediaUrl(img)).filter(Boolean)
    : [];
  const sideEffects = Array.isArray(medicine.sideEffects)
    ? medicine.sideEffects.map((item) => String(item || "").trim()).filter(Boolean)
    : [];
  const stock = Number(medicine.stock ?? medicine.stockQuantity ?? 0);
  const primaryImage = images[0] || "";
  const extraImages = images.slice(1, 5);
  const remainingImages = Math.max(0, images.length - 5);

  const imageBlock = primaryImage
    ? `
      <div class="image-main">
        <img class="med-img" src="${escapeHtml(primaryImage)}" alt="${escapeHtml(medicine.name)}" />
      </div>
      ${
        extraImages.length
          ? `<div class="thumb-row">
              ${extraImages
                .map(
                  (src, idx) =>
                    `<div class="thumb-box"><img class="med-img" src="${escapeHtml(src)}" alt="${escapeHtml(medicine.name)} ${idx + 2}" /></div>`,
                )
                .join("")}
              ${remainingImages > 0 ? `<div class="thumb-more">+${remainingImages}</div>` : ""}
            </div>`
          : ""
      }`
    : `
      <div class="image-placeholder">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#00877F" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/>
          <path d="m8.5 8.5 7 7"/>
        </svg>
        <span>No Image</span>
      </div>`;

  const sideEffectsHtml = sideEffects.length
    ? `<div class="tag-list">${sideEffects
        .map((effect) => `<span class="tag-chip">${escapeHtml(effect)}</span>`)
        .join("")}</div>`
    : `<span class="muted-text">No side effects listed.</span>`;

  return `
    <article class="med-card">
      <div class="med-card-header">
        <div class="med-header-left">
          <span class="med-index">#${index + 1}</span>
          <div>
            <div class="med-title">${escapeHtml(medicine.name)}</div>
            <div class="med-sub">
              ${escapeHtml(medicine.genericName || medicine.generic || "Generic name not specified")}
              ${medicine.code ? ` &nbsp;·&nbsp; <span class="med-code">${escapeHtml(medicine.code)}</span>` : ""}
            </div>
          </div>
        </div>
        <div class="med-badges">
          <span class="status-pill ${medicine.prescriptionRequired ? "rx-yes" : "rx-no"}">
            ${medicine.prescriptionRequired ? "Rx Required" : "OTC / No Rx"}
          </span>
          <span class="status-pill ${getStatusClass(medicine.status)}">${escapeHtml(medicine.status)}</span>
        </div>
      </div>

      <div class="med-card-body">
        <div class="media-col">
          ${imageBlock}
        </div>

        <div class="details-col">
          <div class="section-box">
            <div class="section-heading">Catalogue &amp; Inventory Details</div>
            <div class="field-grid">
              ${renderField("Brand Name", formatText(medicine.brandName))}
              ${renderField("Category", formatText(medicine.category))}
              ${renderField("Medicine Type", formatText(medicine.medicineType || medicine.type))}
              ${renderField("Unit / Size", formatText(formatUnitLabelSummary(medicine)))}
              ${renderField("Stock", formatUnitCount(stock, medicine.unitLabel || "unit"), stock < 20 ? "val-warn" : "val-navy")}
              ${renderField("Supplier Name", formatText(medicine.supplierName))}
              ${renderField("Hospital ID", formatText(medicine.hospitalId))}
              ${renderField("Hospital Name", formatText(medicine.hospitalName))}
            </div>
          </div>

          <div class="section-box">
            <div class="section-heading section-heading-teal">Pricing &amp; Dates</div>
            <div class="field-grid">
              ${renderField(`Unit Price (/${medicine.unitLabel || "unit"})`, formatMoney(medicine.unitPrice ?? medicine.packPrice))}
              ${renderField(`MRP (/${medicine.unitLabel || "unit"})`, formatMoney(medicine.mrp))}
              ${renderField("Offer %", formatPercent(medicine.offerPercentage))}
              ${renderField(`Selling Price (/${medicine.unitLabel || "unit"})`, formatMoney(medicine.sellingPrice ?? medicine.price), "val-teal")}
              ${renderField("Manufacturing Date", formatDate(medicine.manufacturingDate))}
              ${renderField("Purchase Date", formatDate(medicine.purchaseDate))}
              ${renderField("Expiry Date", formatDate(medicine.expiryDate), medicine.status === "Expired" ? "val-danger" : "")}
              ${renderField("Record Status", medicine.rawStatus === "inactive" ? "Inactive" : "Active")}
            </div>
          </div>
        </div>
      </div>

      <div class="med-usage-section">
        <div class="section-heading section-heading-navy">Description, Usage &amp; Precautions</div>
        <div class="usage-grid">
          <div class="usage-box">
            <div class="field-label">Description</div>
            <div class="usage-text">${escapeHtml(formatText(medicine.description))}</div>
          </div>
          <div class="usage-box">
            <div class="field-label">Dosage Instruction</div>
            <div class="usage-text">${escapeHtml(formatText(medicine.dosageInstruction))}</div>
          </div>
        </div>
        <div class="side-effects-box">
          <div class="field-label">Side Effects / Precautions</div>
          ${sideEffectsHtml}
        </div>
      </div>
    </article>`;
}

export function exportMedicinesPdf(medicines, filters = {}) {
  const logoUrl = new URL("images/logo.png", document.baseURI).href;
  const generatedAt = new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());

  const totalUnits = medicines.reduce((sum, item) => sum + Number(item.stock ?? item.stockQuantity ?? 0), 0);
  const inStockCount = medicines.filter((item) => Number(item.stock ?? item.stockQuantity ?? 0) > 0).length;
  const lowStockCount = medicines.filter((item) => item.status === "Low Stock").length;
  const expiredCount = medicines.filter((item) => item.status === "Expired").length;

  const activeFilters = [
    filters.query ? `Search: "${filters.query}"` : null,
    filters.category ? `Category: ${filters.category}` : null,
    filters.type ? `Type: ${filters.type}` : null,
    filters.status ? `Status: ${filters.status}` : null,
    filters.sort && filters.sort !== "recent" ? `Sort: ${filters.sort}` : null,
  ].filter(Boolean);

  const cardsHtml = medicines.length
    ? medicines.map((medicine, index) => renderMedicineCard(medicine, index)).join("")
    : `<div class="empty-box">No medicine records match the current selection.</div>`;

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Medicine Catalogue &amp; Usage Report</title>
    <style>
      @page {
        size: A4 portrait;
        margin: 12mm;
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        padding: 0;
        font-family: "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        color: #1e293b;
        background: #ffffff;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .report-shell {
        width: 100%;
      }

      .letterhead {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding-bottom: 11px;
        border-bottom: 3px solid #082B59;
      }

      .letterhead-brand {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .brand-logo {
        height: 44px;
        width: auto;
        object-fit: contain;
        flex-shrink: 0;
      }

      .brand-kicker {
        margin: 0 0 2px 0;
        font-size: 8.5px;
        font-weight: 700;
        letter-spacing: 0.16em;
        text-transform: uppercase;
        color: #00877F;
      }

      .report-title {
        margin: 0;
        font-size: 19px;
        font-weight: 800;
        letter-spacing: -0.02em;
        color: #082B59;
      }

      .report-subtitle {
        margin: 2px 0 0 0;
        font-size: 10px;
        color: #64748b;
      }

      .meta-block {
        text-align: right;
        font-size: 9px;
        line-height: 1.5;
        color: #475569;
      }

      .meta-block strong {
        color: #082B59;
        font-size: 12px;
        display: block;
      }

      .filters-bar {
        margin-top: 9px;
        padding: 6px 10px;
        background: #f1f5f9;
        border-left: 3px solid #00877F;
        font-size: 9px;
        color: #334155;
      }

      .summary-grid {
        display: table;
        width: 100%;
        table-layout: fixed;
        border-collapse: separate;
        border-spacing: 6px 0;
        margin: 10px -6px 12px -6px;
      }

      .summary-cell {
        display: table-cell;
        padding: 7px 10px;
        border: 1px solid #cbd5e1;
        border-top: 3px solid #082B59;
        background: #f8fafc;
      }

      .summary-cell.accent-teal { border-top-color: #00877F; }
      .summary-cell.accent-blue { border-top-color: #087EBD; }

      .summary-label {
        font-size: 7.5px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #64748b;
      }

      .summary-value {
        margin-top: 2px;
        font-size: 14px;
        font-weight: 800;
        color: #082B59;
      }

      .med-card {
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        overflow: hidden;
        margin-bottom: 12px;
        background: #ffffff;
        page-break-inside: avoid;
        break-inside: avoid;
      }

      .med-card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        background: #082B59;
        border-bottom: 2.5px solid #00A99D;
        padding: 8px 12px;
        color: #ffffff;
      }

      .med-header-left {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
      }

      .med-index {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 24px;
        height: 22px;
        padding: 0 6px;
        border-radius: 4px;
        background: #00877F;
        color: #ffffff;
        font-size: 9px;
        font-weight: 800;
      }

      .med-title {
        font-size: 12.5px;
        font-weight: 800;
        letter-spacing: -0.01em;
        color: #ffffff;
      }

      .med-sub {
        margin-top: 1px;
        font-size: 8.5px;
        color: #cbd5e1;
      }

      .med-code {
        font-family: Consolas, "Courier New", monospace;
        color: #7BE9DD;
      }

      .med-badges {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }

      .status-pill {
        display: inline-block;
        padding: 2px 7px;
        border-radius: 3px;
        font-size: 7.5px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        white-space: nowrap;
      }

      .status-active { background: #dcfce7; color: #166534; }
      .status-low { background: #fef3c7; color: #92400e; }
      .status-expired { background: #ffe4e6; color: #9f1239; }
      .status-inactive { background: #e2e8f0; color: #334155; }
      .rx-yes { background: #e0f2fe; color: #075985; }
      .rx-no { background: #ccfbf1; color: #115e59; }

      .med-card-body {
        display: table;
        width: 100%;
        table-layout: fixed;
        border-bottom: 1px solid #e2e8f0;
      }

      .media-col {
        display: table-cell;
        width: 128px;
        vertical-align: top;
        padding: 10px;
        border-right: 1px solid #e2e8f0;
        background: #f8fafc;
      }

      .image-main {
        width: 106px;
        height: 106px;
        border-radius: 6px;
        border: 1px solid #cbd5e1;
        overflow: hidden;
        background: #ffffff;
      }

      .med-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }

      .thumb-row {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 5px;
      }

      .thumb-box {
        width: 24px;
        height: 24px;
        border-radius: 3px;
        border: 1px solid #cbd5e1;
        overflow: hidden;
        background: #ffffff;
      }

      .thumb-more {
        width: 24px;
        height: 24px;
        border-radius: 3px;
        background: #082B59;
        color: #ffffff;
        font-size: 7.5px;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .image-placeholder {
        width: 106px;
        height: 106px;
        border-radius: 6px;
        border: 1px dashed #94a3b8;
        background: #effaf8;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 5px;
        font-size: 8px;
        font-weight: 700;
        color: #00877F;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }

      .details-col {
        display: table-cell;
        vertical-align: top;
        padding: 9px 11px;
      }

      .section-box + .section-box {
        margin-top: 8px;
        padding-top: 7px;
        border-top: 1px solid #e2e8f0;
      }

      .section-heading {
        margin-bottom: 5px;
        font-size: 8px;
        font-weight: 800;
        letter-spacing: 0.09em;
        text-transform: uppercase;
        color: #082B59;
      }

      .section-heading-teal {
        color: #00877F;
      }

      .section-heading-navy {
        color: #082B59;
      }

      .field-grid {
        display: table;
        width: 100%;
        table-layout: fixed;
        border-collapse: collapse;
      }

      .field-item {
        display: inline-block;
        width: 24.5%;
        vertical-align: top;
        padding: 2px 6px 4px 0;
      }

      .field-label {
        font-size: 7px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #64748b;
      }

      .field-value {
        margin-top: 1px;
        font-size: 9px;
        font-weight: 600;
        color: #0f172a;
        word-break: break-word;
      }

      .val-navy { color: #082B59; font-weight: 800; }
      .val-teal { color: #00877F; font-weight: 800; }
      .val-warn { color: #b45309; font-weight: 800; }
      .val-danger { color: #be123c; font-weight: 800; }

      .med-usage-section {
        padding: 9px 12px 10px 12px;
        background: #f8fafc;
      }

      .usage-grid {
        display: table;
        width: 100%;
        table-layout: fixed;
        border-collapse: separate;
        border-spacing: 8px 0;
        margin: 0 -8px;
      }

      .usage-box {
        display: table-cell;
        width: 50%;
        vertical-align: top;
        padding: 6px 8px;
        border: 1px solid #e2e8f0;
        border-radius: 5px;
        background: #ffffff;
      }

      .usage-text {
        margin-top: 2px;
        font-size: 8.5px;
        line-height: 1.45;
        color: #334155;
        white-space: pre-wrap;
        word-break: break-word;
      }

      .side-effects-box {
        margin-top: 6px;
        padding: 6px 8px;
        border: 1px solid #e2e8f0;
        border-radius: 5px;
        background: #ffffff;
      }

      .tag-list {
        margin-top: 4px;
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }

      .tag-chip {
        display: inline-block;
        padding: 2px 7px;
        border-radius: 999px;
        background: #e5f6f3;
        border: 1px solid #b8e4dc;
        color: #006660;
        font-size: 7.5px;
        font-weight: 600;
      }

      .muted-text {
        display: inline-block;
        margin-top: 2px;
        font-size: 8.5px;
        color: #64748b;
        font-style: italic;
      }

      .empty-box {
        padding: 30px;
        border: 1px dashed #cbd5e1;
        border-radius: 8px;
        text-align: center;
        color: #64748b;
        font-size: 11px;
      }

      .report-footer {
        margin-top: 12px;
        padding-top: 7px;
        border-top: 1px solid #cbd5e1;
        display: flex;
        justify-content: space-between;
        font-size: 8px;
        color: #64748b;
      }
    </style>
  </head>
  <body>
    <div class="report-shell">
      <header class="letterhead">
        <div class="letterhead-brand">
          <img class="brand-logo" src="${escapeHtml(logoUrl)}" alt="Q Techx Hospital" />
          <div>
            <p class="brand-kicker">Q Techx Hospital · Pharmacy Department</p>
            <h1 class="report-title">Medicine Details &amp; Usage Report</h1>
            <p class="report-subtitle">Complete inventory records including pricing, dates, dosage, precautions &amp; images</p>
          </div>
        </div>
        <div class="meta-block">
          <strong>${medicines.length} ${medicines.length === 1 ? "Medicine" : "Medicines"}</strong>
          <div>Generated: ${escapeHtml(generatedAt)}</div>
          <div>Format: A4 Portrait</div>
        </div>
      </header>

      <div class="filters-bar">
        <strong>Applied Filters:</strong>
        ${activeFilters.length ? escapeHtml(activeFilters.join("  ·  ")) : "None (All medicines)"}
      </div>

      <section class="summary-grid">
        <div class="summary-cell accent-teal">
          <div class="summary-label">Total Listed</div>
          <div class="summary-value">${medicines.length}</div>
        </div>
        <div class="summary-cell accent-blue">
          <div class="summary-label">In Stock</div>
          <div class="summary-value">${inStockCount}</div>
        </div>
        <div class="summary-cell">
          <div class="summary-label">Total Units</div>
          <div class="summary-value">${totalUnits.toLocaleString("en-IN")}</div>
        </div>
        <div class="summary-cell accent-blue">
          <div class="summary-label">Low Stock (&lt; 20)</div>
          <div class="summary-value">${lowStockCount}</div>
        </div>
        <div class="summary-cell accent-teal">
          <div class="summary-label">Expired</div>
          <div class="summary-value">${expiredCount}</div>
        </div>
      </section>

      ${cardsHtml}

      <footer class="report-footer">
        <span>Q Techx Hospital · Pharmacy Inventory Management</span>
        <span>Internal operational report · Prices shown per complete pack in INR (₹)</span>
      </footer>
    </div>
  </body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  };

  iframe.onload = () => {
    const frameWindow = iframe.contentWindow;
    if (!frameWindow) {
      cleanup();
      return;
    }

    let printed = false;
    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      frameWindow.addEventListener("afterprint", cleanup, { once: true });
      frameWindow.focus();
      window.setTimeout(() => {
        frameWindow.print();
      }, 120);
      window.setTimeout(cleanup, 60000);
    };

    const images = Array.from(frameWindow.document.querySelectorAll("img"));
    const pendingImages = images.filter((img) => !img.complete);
    if (!pendingImages.length) {
      triggerPrint();
      return;
    }

    let remaining = pendingImages.length;
    const onSettled = () => {
      remaining -= 1;
      if (remaining <= 0) triggerPrint();
    };
    pendingImages.forEach((img) => {
      img.addEventListener("load", onSettled, { once: true });
      img.addEventListener("error", onSettled, { once: true });
    });
    window.setTimeout(triggerPrint, 4000);
  };

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    cleanup();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
}
