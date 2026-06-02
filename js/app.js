(function () {
  "use strict";

  const STORAGE_KEYS = {
    items: "metrobags.items",
    parties: "metrobags.parties",
    bills: "metrobags.bills",
    estimateSeq: "metrobags.estimateSequence",
    settings: "metrobags.settings"
  };

  const DEFAULT_ITEMS = [
    {
      id: 1,
      name: "BAGS",
      defaultRate: 210,
      defaultDiscount: 4
    }
  ];

  const DEFAULT_SETTINGS = {
    companyName: "METRO BAGS",
    companyTagline: "Manufacturer & Wholesaler",
    companyAddress: "",
    defaultPacking: 0,
    defaultGst: 0
  };

  const memoryStore = {};
  const canUseStorage = (() => {
    try {
      const testKey = "__metrobags_test__";
      localStorage.setItem(testKey, "1");
      localStorage.removeItem(testKey);
      return true;
    } catch (error) {
      return false;
    }
  })();

  function getRaw(key) {
    return canUseStorage ? localStorage.getItem(key) : memoryStore[key] || null;
  }

  function setRaw(key, value) {
    if (canUseStorage) {
      localStorage.setItem(key, value);
    } else {
      memoryStore[key] = value;
    }
  }

  function readStore(key, fallback) {
    const raw = getRaw(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch (error) {
      console.warn("Invalid local data for", key, error);
      return fallback;
    }
  }

  function writeStore(key, value) {
    setRaw(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent("metrobags:storage", { detail: { key, value } }));
  }

  function normalizeNumber(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function roundMoney(value) {
    return Math.round((normalizeNumber(value) + Number.EPSILON) * 100) / 100;
  }

  function formatMoney(value) {
    return "Rs. " + roundMoney(value).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function formatNumber(value) {
    return roundMoney(value).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function todayISO() {
    const date = new Date();
    const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return offsetDate.toISOString().slice(0, 10);
  }

  function normalizeItem(item) {
    return {
      id: normalizeNumber(item.id, Date.now()),
      name: String(item.name || "").trim(),
      defaultRate: roundMoney(item.defaultRate),
      defaultDiscount: roundMoney(item.defaultDiscount)
    };
  }

  function getItems() {
    const stored = readStore(STORAGE_KEYS.items, null);
    if (!Array.isArray(stored) || stored.length === 0) {
      writeStore(STORAGE_KEYS.items, DEFAULT_ITEMS);
      return DEFAULT_ITEMS.slice();
    }
    return stored.map(normalizeItem).filter((item) => item.name);
  }

  function saveItems(items) {
    const cleanItems = items.map(normalizeItem).filter((item) => item.name);
    writeStore(STORAGE_KEYS.items, cleanItems);
    return cleanItems;
  }

  function normalizeParty(party) {
    return {
      id: normalizeNumber(party.id, Date.now()),
      name: String(party.name || "").trim(),
      address: String(party.address || "").trim(),
      transport: String(party.transport || "").trim()
    };
  }

  function getParties() {
    const stored = readStore(STORAGE_KEYS.parties, []);
    return Array.isArray(stored) ? stored.map(normalizeParty).filter((party) => party.name) : [];
  }

  function saveParties(parties) {
    const cleanParties = parties.map(normalizeParty).filter((party) => party.name);
    writeStore(STORAGE_KEYS.parties, cleanParties);
    return cleanParties;
  }

  function getBills() {
    const stored = readStore(STORAGE_KEYS.bills, []);
    return Array.isArray(stored) ? stored : [];
  }

  function saveBills(bills) {
    writeStore(STORAGE_KEYS.bills, Array.isArray(bills) ? bills : []);
  }

  function upsertBill(bill) {
    const bills = getBills();
    const index = bills.findIndex((savedBill) => savedBill.estimateNo === bill.estimateNo);
    const timestamp = new Date().toISOString();
    const nextBill = {
      ...bill,
      createdAt: index >= 0 ? bills[index].createdAt || timestamp : timestamp,
      updatedAt: timestamp
    };

    if (index >= 0) {
      bills[index] = nextBill;
    } else {
      bills.push(nextBill);
    }
    saveBills(bills);
    return nextBill;
  }

  function deleteBill(estimateNo) {
    const bills = getBills().filter((bill) => bill.estimateNo !== estimateNo);
    saveBills(bills);
  }

  function getSettings() {
    return { ...DEFAULT_SETTINGS, ...readStore(STORAGE_KEYS.settings, {}) };
  }

  function saveSettings(settings) {
    const cleanSettings = {
      ...DEFAULT_SETTINGS,
      ...settings,
      companyName: String(settings.companyName || DEFAULT_SETTINGS.companyName).trim(),
      companyTagline: String(settings.companyTagline || "").trim(),
      companyAddress: String(settings.companyAddress || "").trim(),
      defaultPacking: roundMoney(settings.defaultPacking),
      defaultGst: roundMoney(settings.defaultGst)
    };
    writeStore(STORAGE_KEYS.settings, cleanSettings);
    return cleanSettings;
  }

  function nextId(collection) {
    const maxId = collection.reduce((max, item) => Math.max(max, normalizeNumber(item.id)), 0);
    return maxId + 1;
  }

  function yearFromDate(dateValue) {
    const date = dateValue ? new Date(dateValue + "T00:00:00") : new Date();
    const year = date.getFullYear();
    return Number.isFinite(year) ? year : new Date().getFullYear();
  }

  function getEstimateSequence() {
    const stored = readStore(STORAGE_KEYS.estimateSeq, {});
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  }

  function parseEstimateNo(estimateNo) {
    const match = String(estimateNo || "").match(/^EST-(\d{4})-(\d{4,})$/);
    if (!match) return null;
    return {
      year: match[1],
      number: normalizeNumber(match[2])
    };
  }

  function peekEstimateNo(dateValue) {
    const year = String(yearFromDate(dateValue));
    const sequence = getEstimateSequence();
    const nextNumber = normalizeNumber(sequence[year]) + 1;
    return `EST-${year}-${String(nextNumber).padStart(4, "0")}`;
  }

  function commitEstimateNo(estimateNo) {
    const parsed = parseEstimateNo(estimateNo);
    if (!parsed) return;

    const sequence = getEstimateSequence();
    sequence[parsed.year] = Math.max(normalizeNumber(sequence[parsed.year]), parsed.number);
    writeStore(STORAGE_KEYS.estimateSeq, sequence);
  }

  function calculateLineTotal(qty, rate, discount) {
    const grossTotal = roundMoney(normalizeNumber(qty) * normalizeNumber(rate));
    const discountAmount = roundMoney((grossTotal * normalizeNumber(discount)) / 100);
    const total = roundMoney(grossTotal - discountAmount);
    return { grossTotal, discountAmount, total };
  }

  function normalizeBillItems(items) {
    return (Array.isArray(items) ? items : []).map((item) => {
      const qty = normalizeNumber(item.qty);
      const rate = normalizeNumber(item.rate);
      const discount = normalizeNumber(item.discount);
      return {
        itemId: item.itemId ?? item.id ?? "",
        name: String(item.name || "").trim(),
        qty,
        rate: roundMoney(rate),
        discount: roundMoney(discount),
        ...calculateLineTotal(qty, rate, discount)
      };
    }).filter((item) => item.name);
  }

  function calculateBillTotals(items, packingCharges, gstPercent) {
    const cleanItems = normalizeBillItems(items);
    const subTotal = roundMoney(cleanItems.reduce((sum, item) => sum + normalizeNumber(item.grossTotal), 0));
    const totalDiscount = roundMoney(cleanItems.reduce((sum, item) => sum + normalizeNumber(item.discountAmount), 0));
    const taxableTotal = roundMoney(subTotal - totalDiscount);
    const packing = roundMoney(packingCharges);
    const gstAmount = roundMoney(((taxableTotal + packing) * normalizeNumber(gstPercent)) / 100);
    const grandTotal = roundMoney(taxableTotal + packing + gstAmount);

    return {
      subTotal,
      totalDiscount,
      taxableTotal,
      packingCharges: packing,
      gstPercent: roundMoney(gstPercent),
      gstAmount,
      grandTotal
    };
  }

  function showToast(message, type = "success") {
    let container = document.querySelector(".toast-container");
    if (!container) {
      container = document.createElement("div");
      container.className = "toast-container";
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    window.setTimeout(() => {
      toast.classList.add("is-hiding");
      window.setTimeout(() => toast.remove(), 250);
    }, 2800);
  }

  function renderSidebar() {
    const sidebar = document.querySelector("[data-sidebar]");
    if (!sidebar) return;

    const page = document.body.dataset.page || "bill";
    const navItems = [
      { key: "dashboard", label: "Dashboard", href: "index.html#dashboard" },
      { key: "bill", label: "Create Bill", href: "index.html#create-bill" },
      { key: "items", label: "Item Master", href: "item-master.html" },
      { key: "parties", label: "Party Master", href: "party-master.html" },
      { key: "history", label: "Bill History", href: "history.html" },
      { key: "settings", label: "Settings", href: "index.html#settings" }
    ];

    sidebar.innerHTML = `
      <div class="brand-block">
        <span class="brand-mark">MB</span>
        <div>
          <strong>Metro Bags</strong>
          <small>Billing System</small>
        </div>
      </div>
      <nav class="side-nav" aria-label="Main navigation">
        ${navItems.map((item) => `
          <a class="${item.key === page
            || (page === "bill" && item.key === "dashboard" && location.hash === "#dashboard")
            || (page === "bill" && item.key === "settings" && location.hash === "#settings")
              ? "active"
              : ""}" href="${item.href}">
            ${item.label}
          </a>
        `).join("")}
      </nav>
    `;
  }

  function renderInvoiceHTML(bill) {
    const settings = getSettings();
    const items = normalizeBillItems(bill.items);
    const totals = bill.totals || calculateBillTotals(items, bill.packingCharges, bill.gstPercent);
    const dateLabel = bill.date ? new Date(bill.date + "T00:00:00").toLocaleDateString("en-IN") : "";

    return `
      <article class="invoice-sheet">
        <header class="invoice-header">
          <div class="invoice-company">
            <h1>${escapeHTML(settings.companyName)}</h1>
            ${settings.companyTagline ? `<p>${escapeHTML(settings.companyTagline)}</p>` : ""}
            ${settings.companyAddress ? `<p>${escapeHTML(settings.companyAddress)}</p>` : ""}
          </div>
          <div class="invoice-badge">
            <span>Estimate</span>
            <strong>${escapeHTML(bill.estimateNo)}</strong>
          </div>
        </header>

        <section class="invoice-meta">
          <div class="invoice-party">
            <span>Party Name</span>
            <strong>${escapeHTML(bill.partyName)}</strong>
            <p>${escapeHTML(bill.address).replace(/\n/g, "<br>")}</p>
          </div>
          <div class="invoice-facts">
            <div><span>Estimate No</span><strong>${escapeHTML(bill.estimateNo)}</strong></div>
            <div><span>Date</span><strong>${escapeHTML(dateLabel)}</strong></div>
            <div><span>Transport</span><strong>${escapeHTML(bill.transport || "-")}</strong></div>
          </div>
        </section>

        <table class="invoice-table">
          <thead>
            <tr>
              <th>S.No</th>
              <th>Item Name</th>
              <th>Qty</th>
              <th>Rate/Per</th>
              <th>Dis%</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((item, index) => `
              <tr>
                <td>${index + 1}</td>
                <td>${escapeHTML(item.name)}</td>
                <td>${formatNumber(item.qty)}</td>
                <td>${formatNumber(item.rate)}</td>
                <td>${formatNumber(item.discount)}</td>
                <td>${formatNumber(item.total)}</td>
              </tr>
            `).join("")}
            ${items.length === 0 ? `<tr><td colspan="6">No items added.</td></tr>` : ""}
          </tbody>
        </table>

        <section class="invoice-footer">
          <div class="invoice-note">
            <strong>Terms</strong>
            <p>Goods once sold will not be taken back. Please verify quantity and amount before payment.</p>
          </div>
          <div class="invoice-total-box">
            <div><span>Sub Total</span><strong>${formatNumber(totals.subTotal)}</strong></div>
            <div><span>Total Discount</span><strong>${formatNumber(totals.totalDiscount)}</strong></div>
            <div><span>Packing</span><strong>${formatNumber(totals.packingCharges)}</strong></div>
            <div><span>GST (${formatNumber(totals.gstPercent)}%)</span><strong>${formatNumber(totals.gstAmount)}</strong></div>
            <div class="invoice-grand"><span>Grand Total</span><strong>${formatNumber(totals.grandTotal)}</strong></div>
          </div>
        </section>

        <footer class="invoice-signature">
          <span>For ${escapeHTML(settings.companyName)}</span>
          <strong>Authorized Signatory</strong>
        </footer>
      </article>
    `;
  }

  function ensurePrintArea() {
    let printArea = document.getElementById("printArea");
    if (!printArea) {
      printArea = document.createElement("div");
      printArea.id = "printArea";
      printArea.setAttribute("aria-hidden", "true");
      document.body.appendChild(printArea);
    }
    return printArea;
  }

  function printInvoice(bill) {
    const printArea = ensurePrintArea();
    printArea.innerHTML = renderInvoiceHTML(bill);
    document.body.classList.add("is-printing");

    const cleanup = () => {
      document.body.classList.remove("is-printing");
      window.removeEventListener("afterprint", cleanup);
    };

    window.addEventListener("afterprint", cleanup);
    window.print();
    window.setTimeout(cleanup, 1200);
  }

  async function downloadInvoicePdf(bill) {
    if (!window.html2pdf) {
      showToast("PDF library is not loaded. Check your internet connection and try again.", "error");
      return;
    }

    const host = document.createElement("div");
    host.className = "pdf-render-host";
    host.innerHTML = renderInvoiceHTML(bill);
    document.body.appendChild(host);

    const options = {
      margin: [8, 8, 8, 8],
      filename: `${bill.estimateNo || "estimate"}.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
    };

    try {
      await window.html2pdf().set(options).from(host.firstElementChild).save();
      showToast("PDF downloaded.");
    } catch (error) {
      console.error(error);
      showToast("Unable to create PDF. Please try print instead.", "error");
    } finally {
      host.remove();
    }
  }

  function initAppShell() {
    renderSidebar();
  }

  window.BillingApp = {
    STORAGE_KEYS,
    DEFAULT_ITEMS,
    DEFAULT_SETTINGS,
    calculateBillTotals,
    calculateLineTotal,
    commitEstimateNo,
    deleteBill,
    downloadInvoicePdf,
    escapeHTML,
    formatMoney,
    formatNumber,
    getBills,
    getItems,
    getParties,
    getSettings,
    nextId,
    normalizeNumber,
    normalizeBillItems,
    peekEstimateNo,
    printInvoice,
    renderInvoiceHTML,
    roundMoney,
    saveItems,
    saveParties,
    saveSettings,
    showToast,
    todayISO,
    upsertBill,
    writeStore
  };

  document.addEventListener("DOMContentLoaded", initAppShell);
})();
