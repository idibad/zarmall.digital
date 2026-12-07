import { Order } from '../types';
import { formatDateTime, formatPhoneDisplay, formatPKR } from './format';

export type SlipLayout = 'two-per-a4' | 'one-per-a4' | 'thermal-4x6';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSingleSlip(order: Order, index: number, totalCount: number): string {
  const itemRows = order.items
    .map(
      (item) => `
      <tr>
        <td class="col-item">
          <div class="item-name">${escapeHtml(item.name)}</div>
          <div class="item-meta">SKU: ${escapeHtml(item.sku)}${
        item.colorName ? ` · Glaze: <strong>${escapeHtml(item.colorName)}</strong>` : ''
      }</div>
        </td>
        <td class="col-qty">${item.quantity}</td>
        <td class="col-amt">${escapeHtml(formatPKR(item.price * item.quantity))}</td>
      </tr>`
    )
    .join('');

  const totalPieces = order.items.reduce((s, i) => s + i.quantity, 0);

  return `
    <section class="slip">
      <div class="slip-header">
        <div>
          <div class="brand">ZARMALL</div>
          <div class="brand-sub">zarmall.digital · +92 341 8126442</div>
        </div>
        <div class="fragile-pill">FRAGILE · CERAMIC CROCKERY</div>
        <div class="order-meta">
          <div class="order-id">${escapeHtml(order.orderNumber)}</div>
          <div class="order-date">${escapeHtml(formatDateTime(order.createdAt))} · #${
    index + 1
  }/${totalCount}</div>
        </div>
      </div>

      <div class="addr-grid">
        <div class="addr-box">
          <div class="label">DELIVER TO (CONSIGNEE)</div>
          <div class="cust-name">${escapeHtml(order.customerName)}</div>
          <div class="cust-phone">${escapeHtml(formatPhoneDisplay(order.phone))}</div>
          <div class="cust-addr">${escapeHtml(order.address)}</div>
          <div class="cust-city">${escapeHtml(order.city)}, Pakistan</div>
          ${
            order.deliveryNote
              ? `<div class="note"><strong>Note:</strong> ${escapeHtml(order.deliveryNote)}</div>`
              : ''
          }
        </div>

        <div class="cod-col">
          <div class="cod-box">
            <div class="cod-label">CASH ON DELIVERY (COLLECT)</div>
            <div class="cod-amount">${escapeHtml(formatPKR(order.total))}</div>
            <div class="cod-sub">${totalPieces} item(s) · ${
    order.deliveryFee === 0 ? 'Free Delivery' : `Incl. ${escapeHtml(formatPKR(order.deliveryFee))} shipping`
  }</div>
          </div>
          ${
            order.courierName || order.trackingNumber
              ? `<div class="courier-box">
                  <span>Courier: <strong>${escapeHtml(order.courierName || 'Standard')}</strong></span>
                  ${
                    order.trackingNumber
                      ? `<span class="cn">CN: ${escapeHtml(order.trackingNumber)}</span>`
                      : ''
                  }
                </div>`
              : ''
          }
        </div>
      </div>

      <table class="items-table">
        <thead>
          <tr>
            <th>Item Description</th>
            <th class="col-qty">Qty</th>
            <th class="col-amt">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>

      <div class="slip-footer">
        <span>Shipper: ZARMALL · Handle With Care${
          order.couponCode && order.discountAmount
            ? ` · Coupon ${escapeHtml(order.couponCode)} (−${escapeHtml(
                formatPKR(order.discountAmount)
              )})`
            : ' — Double Bubble-Wrapped'
        }</span>
        <span><strong>COD Payable: ${escapeHtml(formatPKR(order.total))}</strong></span>
      </div>
    </section>
  `;
}

/**
 * Opens a clean print/PDF document containing all selected COD packing slips
 * formatted with crisp page breaks (2 per A4, 1 per A4, or 4x6 Thermal Label).
 * Users can print directly or choose "Save as PDF" to download one combined PDF.
 */
export function openBatchCodSlipsPdf(orders: Order[], layout: SlipLayout = 'two-per-a4'): void {
  if (orders.length === 0) return;

  const isThermal = layout === 'thermal-4x6';
  const isTwoPerPage = layout === 'two-per-a4';

  // Group into pages cleanly so slips never split across pages
  let pagesHtml = '';
  if (isTwoPerPage) {
    for (let i = 0; i < orders.length; i += 2) {
      const first = renderSingleSlip(orders[i], i, orders.length);
      const second = orders[i + 1]
        ? `<div class="cut-line"><span>✂ CUT HERE</span></div>${renderSingleSlip(
            orders[i + 1],
            i + 1,
            orders.length
          )}`
        : '';
      pagesHtml += `<div class="print-page">${first}${second}</div>`;
    }
  } else {
    pagesHtml = orders
      .map((ord, idx) => `<div class="print-page">${renderSingleSlip(ord, idx, orders.length)}</div>`)
      .join('');
  }

  const totalCod = orders.reduce((s, o) => s + o.total, 0);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>ZARMALL COD Packing Slips (${orders.length} Orders)</title>
  <style>
    @page {
      size: ${isThermal ? '4in 6in' : 'A4 portrait'};
      margin: ${isThermal ? '4mm' : '8mm'};
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
      color: #111;
      background: #eceae4;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: #2e2e2e;
      color: #f6f4f0;
      padding: 12px 20px;
      font-size: 13px;
    }
    .toolbar-btn {
      background: #345837;
      color: #fff;
      border: 0;
      border-radius: 999px;
      padding: 9px 18px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .toolbar-btn:hover { background: #3a8241; }
    .container {
      max-width: ${isThermal ? '4.2in' : '210mm'};
      margin: 16px auto 40px;
    }
    .print-page {
      background: #fff;
      padding: ${isThermal ? '6px' : '10mm'};
      margin-bottom: 16px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.08);
      page-break-after: always;
      break-after: page;
    }
    .print-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .slip {
      border: 1.8px solid #1a1a1a;
      border-radius: 6px;
      padding: ${isThermal ? '8px' : '12px 14px'};
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .slip-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      border-bottom: 1.5px solid #1a1a1a;
      padding-bottom: 8px;
      flex-wrap: wrap;
    }
    .brand {
      font-family: Georgia, serif;
      font-size: ${isThermal ? '17px' : '22px'};
      font-weight: 700;
      letter-spacing: 3px;
    }
    .brand-sub { font-size: 10px; color: #444; }
    .fragile-pill {
      border: 1.5px solid #1a1a1a;
      padding: 3px 8px;
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.8px;
      text-transform: uppercase;
    }
    .order-meta { text-align: right; }
    .order-id { font-family: monospace; font-size: ${isThermal ? '12px' : '14px'}; font-weight: 800; }
    .order-date { font-size: 10px; color: #444; }
    .addr-grid {
      display: grid;
      grid-template-columns: ${isThermal ? '1fr' : '1.45fr 1fr'};
      gap: 10px;
      padding: 10px 0;
      border-bottom: 1px solid #ccc;
    }
    .label { font-size: 9px; font-weight: 700; letter-spacing: 0.8px; color: #555; }
    .cust-name { font-size: 14px; font-weight: 700; margin-top: 2px; }
    .cust-phone { font-family: monospace; font-size: 12px; font-weight: 700; margin-top: 2px; }
    .cust-addr { font-size: 11.5px; line-height: 1.35; margin-top: 3px; }
    .cust-city { font-size: 12px; font-weight: 700; margin-top: 2px; }
    .note { margin-top: 5px; font-size: 10.5px; background: #f3f3f3; padding: 4px 6px; border-radius: 4px; }
    .cod-col { display: flex; flex-direction: column; justify-content: space-between; gap: 6px; }
    .cod-box {
      border: 2px solid #111;
      border-radius: 4px;
      padding: 7px 10px;
      text-align: right;
      background: #fafafa;
    }
    .cod-label { font-size: 9px; font-weight: 800; letter-spacing: 0.6px; }
    .cod-amount { font-size: ${isThermal ? '18px' : '21px'}; font-weight: 800; margin-top: 2px; }
    .cod-sub { font-size: 10px; color: #444; }
    .courier-box {
      display: flex;
      justify-content: space-between;
      font-size: 10.5px;
      border: 1px dashed #666;
      padding: 4px 8px;
      border-radius: 4px;
    }
    .cn { font-family: monospace; font-weight: 700; }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
      font-size: 11px;
    }
    .items-table th {
      text-align: left;
      font-size: 9.5px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 1px solid #1a1a1a;
      padding: 4px 2px;
    }
    .items-table td {
      padding: 5px 2px;
      border-bottom: 1px solid #e2e2e2;
      vertical-align: top;
    }
    .item-name { font-weight: 600; }
    .item-meta { font-size: 9.5px; color: #555; }
    .col-qty { text-align: center !important; width: 42px; font-weight: 700; }
    .col-amt { text-align: right !important; width: 88px; font-weight: 600; }
    .slip-footer {
      margin-top: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10px;
      color: #333;
      gap: 8px;
    }
    .cut-line {
      margin: 14px 0;
      border-top: 1.5px dashed #888;
      text-align: center;
      position: relative;
      height: 1px;
    }
    .cut-line span {
      position: relative;
      top: -8px;
      background: #fff;
      padding: 0 10px;
      font-size: 9px;
      letter-spacing: 1px;
      color: #666;
    }
    @media print {
      body { background: #fff; }
      .toolbar { display: none !important; }
      .container { margin: 0; max-width: none; }
      .print-page { padding: 0; margin: 0; box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <strong>ZARMALL Batch COD Slips</strong> · ${orders.length} order(s) · Total COD: <strong>${escapeHtml(
    formatPKR(totalCod)
  )}</strong>
      <span style="opacity:.75;margin-left:8px;">(Choose "Save as PDF" in the print dialog for one combined PDF)</span>
    </div>
    <button class="toolbar-btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="container">
    ${pagesHtml}
  </div>
  <script>
    window.addEventListener('load', function() {
      setTimeout(function() { window.print(); }, 250);
    });
  </script>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (!win) {
    alert('Please allow pop-ups for zarmall.digital to open the combined COD slips PDF.');
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

/**
 * Generates a consolidated Warehouse Pick List PDF aggregating total sets/quantities
 * across all selected orders so packers can pull crockery stock in one pass.
 */
export function openBatchPickListPdf(orders: Order[]): void {
  if (orders.length === 0) return;

  const grouped = new Map<
    string,
    { sku: string; name: string; color: string; qty: number; orderNumbers: string[] }
  >();

  for (const ord of orders) {
    for (const item of ord.items) {
      const key = `${item.sku}::${item.colorName || 'Standard'}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.qty += item.quantity;
        existing.orderNumbers.push(ord.orderNumber);
      } else {
        grouped.set(key, {
          sku: item.sku,
          name: item.name,
          color: item.colorName || 'Standard',
          qty: item.quantity,
          orderNumbers: [ord.orderNumber],
        });
      }
    }
  }

  const rows = Array.from(grouped.values()).sort((a, b) => b.qty - a.qty);
  const totalPieces = rows.reduce((s, r) => s + r.qty, 0);
  const totalCod = orders.reduce((s, o) => s + o.total, 0);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>ZARMALL Warehouse Pick List (${orders.length} Orders)</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color: #111; margin: 0; padding: 20px; }
    .top { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #111; padding-bottom: 10px; }
    .brand { font-family: Georgia, serif; font-size: 24px; font-weight: 700; letter-spacing: 3px; }
    .meta { text-align: right; font-size: 12px; color: #444; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
    th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.7px; border-bottom: 1.5px solid #111; padding: 8px 6px; }
    td { padding: 8px 6px; border-bottom: 1px solid #ddd; vertical-align: top; }
    .check { width: 28px; text-align: center; }
    .box { display: inline-block; width: 14px; height: 14px; border: 1.5px solid #111; border-radius: 3px; }
    .qty { text-align: center; font-size: 15px; font-weight: 800; width: 64px; }
    .orders { font-family: monospace; font-size: 10px; color: #444; }
    .summary { margin-top: 16px; display: flex; justify-content: space-between; font-size: 13px; font-weight: 700; }
    .btn { background: #345837; color: #fff; border: 0; border-radius: 999px; padding: 9px 18px; font-weight: 600; cursor: pointer; margin-bottom: 14px; }
    @media print { .btn { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <button class="btn" onclick="window.print()">Print / Save Pick List PDF</button>
  <div class="top">
    <div>
      <div class="brand">ZARMALL</div>
      <div style="font-size:12px;color:#444;">Warehouse Packing &amp; Pick Summary</div>
    </div>
    <div class="meta">
      <div>Generated: ${escapeHtml(formatDateTime(new Date().toISOString()))}</div>
      <div>Orders: <strong>${orders.length}</strong> · Total Sets: <strong>${totalPieces}</strong></div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th class="check">Done</th>
        <th>SKU</th>
        <th>Product</th>
        <th>Glaze / Color</th>
        <th class="qty">Pull Qty</th>
        <th>Order IDs</th>
      </tr>
    </thead>
    <tbody>
      ${rows
        .map(
          (r) => `
        <tr>
          <td class="check"><span class="box"></span></td>
          <td style="font-family:monospace;font-size:11px;">${escapeHtml(r.sku)}</td>
          <td><strong>${escapeHtml(r.name)}</strong></td>
          <td>${escapeHtml(r.color)}</td>
          <td class="qty">${r.qty}</td>
          <td class="orders">${escapeHtml(r.orderNumbers.join(', '))}</td>
        </tr>`
        )
        .join('')}
    </tbody>
  </table>
  <div class="summary">
    <span>Total Crockery Sets to Pull: ${totalPieces}</span>
    <span>Batch COD Value: ${escapeHtml(formatPKR(totalCod))}</span>
  </div>
  <script>
    window.addEventListener('load', function() {
      setTimeout(function() { window.print(); }, 250);
    });
  </script>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (!win) {
    alert('Please allow pop-ups for zarmall.digital to open the Pick List PDF.');
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
