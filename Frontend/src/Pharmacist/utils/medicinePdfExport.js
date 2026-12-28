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
  const num = Number(value);
  return Number.isFinite(num) ? `₹${num.toFixed(2)}` : "₹0.00";
}

function getStatusClass(status) {
  if (status === "Active") return "status-active";
  if (status === "Low Stock") return "status-low";
  if (status === "Expired") return "status-expired";
  return "status-inactive";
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

  const totalUnits = medicines.reduce((sum, item) => sum + Number(item.stock || 0), 0);
  const inStockCount = medicines.filter((item) => Number(item.stock || 0) > 0).length;
  const lowStockCount = medicines.filter((item) => item.status === "Low Stock").length;
  const expiredCount = medicines.filter((item) => item.status === "Expired").length;

  const activeFilters = [
    filters.query ? `Search: "${filters.query}"` : null,
    filters.category ? `Category: ${filters.category}` : null,
    filters.type ? `Type: ${filters.type}` : null,
    filters.status ? `Status: ${filters.status}` : null,
    filters.sort && filters.sort !== "recent" ? `Sort: ${filters.sort}` : null,
  ].filter(Boolean);

  const tableRows = medicines.length
    ? medicines
        .map(
          (medicine, index) => `
          <tr>
            <td class="col-num">${index + 1}</td>
            <td>
              <div class="med-name">${escapeHtml(medicine.name)}</div>
              ${medicine.code ? `<div class="med-code">${escapeHtml(medicine.code)}</div>` : ""}
            </td>
            <td>${escapeHtml(medicine.generic || "—")}</td>
            <td>${escapeHtml(medicine.category || "—")}</td>
            <td>${escapeHtml(medicine.type || "—")}</td>
            <td class="col-center">${escapeHtml(medicine.strength || "—")}</td>
            <td class="col-right ${Number(medicine.stock || 0) < 20 ? "stock-low" : "stock-ok"}">${Number(medicine.stock || 0)}</td>
            <td class="col-right price-cell">${formatMoney(medicine.price)}</td>
            <td class="col-center">${escapeHtml(formatDate(medicine.expiryDate))}</td>
            <td class="col-center">
              <span class="status-pill ${getStatusClass(medicine.status)}">${escapeHtml(medicine.status)}</span>
            </td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="10" class="empty-row">No medicine records match the current selection.</td></tr>`;

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Medicine Inventory Report</title>
    <style>
      @page {
        size: A4 landscape;
        margin: 12mm 12mm 14mm 12mm;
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
        padding-bottom: 12px;
        border-bottom: 3px solid #082B59;
      }

      .letterhead-brand {
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .brand-logo {
        height: 48px;
        width: auto;
        object-fit: contain;
        flex-shrink: 0;
      }

      .brand-kicker {
        margin: 0 0 3px 0;
        font-size: 9px;
        font-weight: 700;
        letter-spacing: 0.18em;
        text-transform: uppercase;
        color: #00877F;
      }

      .report-title {
        margin: 0;
        font-size: 22px;
        font-weight: 800;
        letter-spacing: -0.02em;
        color: #082B59;
      }

      .report-subtitle {
        margin: 3px 0 0 0;
        font-size: 11px;
        color: #64748b;
      }

      .meta-block {
        text-align: right;
        font-size: 10px;
        line-height: 1.55;
        color: #475569;
      }

      .meta-block strong {
        color: #082B59;
        font-size: 13px;
        display: block;
        margin-bottom: 2px;
      }

      .filters-bar {
        margin-top: 10px;
        padding: 6px 10px;
        background: #f1f5f9;
        border-left: 3px solid #00877F;
        font-size: 9.5px;
        color: #334155;
      }

      .summary-grid {
        display: table;
        width: 100%;
        table-layout: fixed;
        border-collapse: separate;
        border-spacing: 8px 0;
        margin: 12px -8px 14px -8px;
      }

      .summary-cell {
        display: table-cell;
        padding: 8px 12px;
        border: 1px solid #cbd5e1;
        border-top: 3px solid #082B59;
        background: #f8fafc;
      }

      .summary-cell.accent-teal { border-top-color: #00877F; }
      .summary-cell.accent-blue { border-top-color: #1d4ed8; }
      .summary-cell.accent-amber { border-top-color: #d97706; }
      .summary-cell.accent-rose { border-top-color: #be123c; }

      .summary-label {
        font-size: 8.5px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #64748b;
      }

      .summary-value {
        margin-top: 3px;
        font-size: 16px;
        font-weight: 800;
        color: #0f172a;
      }

      table.data-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 9.5px;
      }

      table.data-table thead {
        display: table-header-group;
      }

      table.data-table tr {
        page-break-inside: avoid;
      }

      table.data-table th {
        background: #082B59;
        color: #ffffff;
        padding: 8px 7px;
        font-size: 8.5px;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        text-align: left;
        border-bottom: 2px solid #00877F;
      }

      table.data-table td {
        padding: 7px;
        border-bottom: 1px solid #e2e8f0;
        vertical-align: middle;
        color: #334155;
      }

      table.data-table tbody tr:nth-child(even) td {
        background: #f8fafc;
      }

      .col-num {
        width: 28px;
        text-align: center !important;
        color: #64748b;
        font-weight: 600;
      }

      .col-center {
        text-align: center !important;
      }

      .col-right {
        text-align: right !important;
      }

      .med-name {
        font-weight: 700;
        color: #0f172a;
      }

      .med-code {
        margin-top: 1px;
        font-size: 7.5px;
        font-family: Consolas, "Courier New", monospace;
        color: #64748b;
      }

      .stock-ok {
        font-weight: 700;
        color: #0f172a;
      }

      .stock-low {
        font-weight: 700;
        color: #b45309;
      }

      .price-cell {
        font-weight: 700;
        color: #082B59;
        white-space: nowrap;
      }

      .status-pill {
        display: inline-block;
        padding: 2px 7px;
        border-radius: 3px;
        font-size: 8px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        white-space: nowrap;
      }

      .status-active {
        background: #dcfce7;
        color: #166534;
        border: 1px solid #86efac;
      }

      .status-low {
        background: #fef3c7;
        color: #92400e;
        border: 1px solid #fcd34d;
      }

      .status-expired {
        background: #ffe4e6;
        color: #9f1239;
        border: 1px solid #fda4af;
      }

      .status-inactive {
        background: #f1f5f9;
        color: #475569;
        border: 1px solid #cbd5e1;
      }

      .empty-row {
        padding: 28px !important;
        text-align: center;
        color: #64748b;
        font-style: italic;
      }

      .report-footer {
        margin-top: 16px;
        padding-top: 8px;
        border-top: 1px solid #cbd5e1;
        display: flex;
        justify-content: space-between;
        font-size: 8.5px;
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
            <h1 class="report-title">Medicine Inventory Report</h1>
            <p class="report-subtitle">Official catalogue snapshot exported from pharmacy records</p>
          </div>
        </div>
        <div class="meta-block">
          <strong>${medicines.length} ${medicines.length === 1 ? "Record" : "Records"}</strong>
          <div>Generated: ${escapeHtml(generatedAt)}</div>
          <div>Format: A4 Landscape</div>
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
        <div class="summary-cell accent-amber">
          <div class="summary-label">Low Stock (&lt; 20)</div>
          <div class="summary-value">${lowStockCount}</div>
        </div>
        <div class="summary-cell accent-rose">
          <div class="summary-label">Expired</div>
          <div class="summary-value">${expiredCount}</div>
        </div>
      </section>

      <table class="data-table">
        <thead>
          <tr>
            <th class="col-num">#</th>
            <th>Medicine Name &amp; Code</th>
            <th>Generic Name</th>
            <th>Category</th>
            <th>Type</th>
            <th class="col-center">Units / Pack</th>
            <th class="col-right">Stock Units</th>
            <th class="col-right">Price / Pack</th>
            <th class="col-center">Expiry Date</th>
            <th class="col-center">Status</th>
          </tr>
        </thead>
        <tbody>
          ${tableRows}
        </tbody>
      </table>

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
    frameWindow.addEventListener("afterprint", cleanup, { once: true });
    frameWindow.focus();
    const logoImage = frameWindow.document.querySelector(".brand-logo");
    const triggerPrint = () => {
      window.setTimeout(() => {
        frameWindow.print();
      }, 120);
      window.setTimeout(cleanup, 60000);
    };
    if (logoImage && !logoImage.complete) {
      logoImage.addEventListener("load", triggerPrint, { once: true });
      logoImage.addEventListener("error", triggerPrint, { once: true });
    } else {
      triggerPrint();
    }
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
