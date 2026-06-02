(function () {
  "use strict";

  const App = window.BillingApp;
  let bills = [];

  const estimateSearch = document.getElementById("estimateSearch");
  const partySearch = document.getElementById("partySearch");
  const tableBody = document.querySelector("#historyTable tbody");

  function loadBills() {
    bills = App.getBills().sort((a, b) => String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || "")));
    renderBills();
  }

  function filteredBills() {
    const estimateQuery = estimateSearch.value.trim().toLowerCase();
    const partyQuery = partySearch.value.trim().toLowerCase();

    return bills.filter((bill) => {
      const estimateMatches = !estimateQuery || String(bill.estimateNo || "").toLowerCase().includes(estimateQuery);
      const partyMatches = !partyQuery || String(bill.partyName || "").toLowerCase().includes(partyQuery);
      return estimateMatches && partyMatches;
    });
  }

  function openBill(estimateNo) {
    window.location.href = `index.html?estimateNo=${encodeURIComponent(estimateNo)}#create-bill`;
  }

  function printBill(estimateNo) {
    const bill = bills.find((entry) => entry.estimateNo === estimateNo);
    if (!bill) {
      App.showToast("Bill not found.", "error");
      return;
    }
    App.printInvoice(bill);
  }

  function deleteBill(estimateNo) {
    if (!confirm(`Delete bill "${estimateNo}"?`)) return;
    App.deleteBill(estimateNo);
    loadBills();
    App.showToast("Bill deleted.");
  }

  function renderBills() {
    const visibleBills = filteredBills();
    if (!visibleBills.length) {
      tableBody.innerHTML = `<tr><td colspan="6" class="empty-state">No saved bills found.</td></tr>`;
      return;
    }

    tableBody.innerHTML = visibleBills.map((bill) => `
      <tr>
        <td>${App.escapeHTML(bill.estimateNo)}</td>
        <td>${App.escapeHTML(bill.date || "-")}</td>
        <td>${App.escapeHTML(bill.partyName || "-")}</td>
        <td>${App.escapeHTML(bill.transport || "-")}</td>
        <td>${App.formatMoney(bill.totals?.grandTotal || 0)}</td>
        <td class="table-actions">
          <button type="button" class="btn btn-small btn-secondary" data-action="open" data-id="${App.escapeHTML(bill.estimateNo)}">Open</button>
          <button type="button" class="btn btn-small btn-primary" data-action="print" data-id="${App.escapeHTML(bill.estimateNo)}">Print</button>
          <button type="button" class="btn btn-small btn-danger" data-action="delete" data-id="${App.escapeHTML(bill.estimateNo)}">Delete</button>
        </td>
      </tr>
    `).join("");
  }

  tableBody.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const estimateNo = button.dataset.id;
    if (button.dataset.action === "open") openBill(estimateNo);
    if (button.dataset.action === "print") printBill(estimateNo);
    if (button.dataset.action === "delete") deleteBill(estimateNo);
  });

  estimateSearch.addEventListener("input", renderBills);
  partySearch.addEventListener("input", renderBills);
  window.addEventListener("storage", loadBills);
  window.addEventListener("metrobags:storage", (event) => {
    if (event.detail.key === App.STORAGE_KEYS.bills) loadBills();
  });

  document.addEventListener("DOMContentLoaded", loadBills);
})();
