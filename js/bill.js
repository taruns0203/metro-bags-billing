(function () {
  "use strict";

  const App = window.BillingApp;
  let itemsMaster = [];
  let parties = [];
  let billItems = [];
  let selectedItemIndex = null;
  let editingExistingBill = false;

  const elements = {};

  function cacheElements() {
    [
      "billForm",
      "partyName",
      "partyOptions",
      "address",
      "estimateNo",
      "transport",
      "billDate",
      "itemSelect",
      "qty",
      "rate",
      "discount",
      "itemTotal",
      "addItemBtn",
      "updateItemBtn",
      "removeItemBtn",
      "billItemsTable",
      "packingCharges",
      "gstPercent",
      "subTotal",
      "totalDiscount",
      "packingTotal",
      "gstTotal",
      "grandTotal",
      "previewBillBtn",
      "printBillBtn",
      "downloadPdfBtn",
      "saveBillBtn",
      "newBillBtn",
      "previewModal",
      "previewContent",
      "modalPrintBtn",
      "modalPdfBtn",
      "settingsForm",
      "companyName",
      "companyTagline",
      "companyAddress",
      "defaultPacking",
      "defaultGst",
      "metricBills",
      "metricSales",
      "metricParties",
      "metricEstimate"
    ].forEach((id) => {
      elements[id] = document.getElementById(id);
    });
  }

  function refreshMasterData() {
    itemsMaster = App.getItems();
    parties = App.getParties();
    renderItemOptions();
    renderPartyOptions();
    renderDashboard();
  }

  function renderItemOptions() {
    const selectedValue = elements.itemSelect.value;
    elements.itemSelect.innerHTML = `<option value="">Select item</option>`;
    itemsMaster.forEach((item) => {
      const option = document.createElement("option");
      option.value = String(item.id);
      option.textContent = item.name;
      elements.itemSelect.appendChild(option);
    });
    elements.itemSelect.value = selectedValue;
  }

  function renderPartyOptions() {
    elements.partyOptions.innerHTML = "";
    parties.forEach((party) => {
      const option = document.createElement("option");
      option.value = party.name;
      option.label = [party.address, party.transport].filter(Boolean).join(" | ");
      elements.partyOptions.appendChild(option);
    });
  }

  function renderDashboard() {
    const bills = App.getBills();
    const settings = App.getSettings();
    const totalSales = bills.reduce((sum, bill) => sum + App.normalizeNumber(bill.totals?.grandTotal), 0);
    elements.metricBills.textContent = String(bills.length);
    elements.metricSales.textContent = App.formatMoney(totalSales);
    elements.metricParties.textContent = String(parties.length);
    elements.metricEstimate.textContent = editingExistingBill
      ? elements.estimateNo.value
      : App.peekEstimateNo(elements.billDate.value || App.todayISO());

    elements.companyName.value = settings.companyName;
    elements.companyTagline.value = settings.companyTagline;
    elements.companyAddress.value = settings.companyAddress;
    elements.defaultPacking.value = settings.defaultPacking;
    elements.defaultGst.value = settings.defaultGst;
  }

  function resetBillForm() {
    const settings = App.getSettings();
    editingExistingBill = false;
    billItems = [];
    selectedItemIndex = null;

    elements.billForm.reset();
    elements.billDate.value = App.todayISO();
    elements.estimateNo.value = App.peekEstimateNo(elements.billDate.value);
    elements.packingCharges.value = settings.defaultPacking;
    elements.gstPercent.value = settings.defaultGst;
    elements.itemTotal.value = App.formatMoney(0);

    renderBillItems();
    updateTotals();
    updateItemButtons();
    renderDashboard();
  }

  function findPartyByName(name) {
    const normalized = String(name || "").trim().toLowerCase();
    return parties.find((party) => party.name.toLowerCase() === normalized);
  }

  function handlePartyInput() {
    const party = findPartyByName(elements.partyName.value);
    if (!party) return;
    elements.address.value = party.address;
    elements.transport.value = party.transport;
  }

  function handleItemSelect() {
    const item = itemsMaster.find((entry) => String(entry.id) === elements.itemSelect.value);
    if (!item) {
      calculateCurrentItemTotal();
      return;
    }
    elements.rate.value = item.defaultRate;
    elements.discount.value = item.defaultDiscount;
    if (!elements.qty.value) {
      elements.qty.value = 1;
    }
    calculateCurrentItemTotal();
  }

  function calculateCurrentItemTotal() {
    const totals = App.calculateLineTotal(elements.qty.value, elements.rate.value, elements.discount.value);
    elements.itemTotal.value = App.formatMoney(totals.total);
  }

  function readItemLine() {
    const selectedItem = itemsMaster.find((item) => String(item.id) === elements.itemSelect.value);
    const qty = App.normalizeNumber(elements.qty.value);
    const rate = App.normalizeNumber(elements.rate.value);
    const discount = App.normalizeNumber(elements.discount.value);

    if (!selectedItem) {
      App.showToast("Select an item name.", "error");
      return null;
    }
    if (qty <= 0) {
      App.showToast("Quantity must be greater than zero.", "error");
      return null;
    }
    if (rate < 0 || discount < 0 || discount > 100) {
      App.showToast("Check rate and discount values.", "error");
      return null;
    }

    const totals = App.calculateLineTotal(qty, rate, discount);
    return {
      itemId: selectedItem.id,
      name: selectedItem.name,
      qty,
      rate: App.roundMoney(rate),
      discount: App.roundMoney(discount),
      ...totals
    };
  }

  function clearItemEntry() {
    selectedItemIndex = null;
    elements.itemSelect.value = "";
    elements.qty.value = "";
    elements.rate.value = "";
    elements.discount.value = "";
    elements.itemTotal.value = App.formatMoney(0);
    updateItemButtons();
    renderBillItems();
  }

  function addItem() {
    const itemLine = readItemLine();
    if (!itemLine) return;
    billItems.push(itemLine);
    clearItemEntry();
    renderBillItems();
    updateTotals();
  }

  function selectItemRow(index) {
    const item = billItems[index];
    if (!item) return;

    selectedItemIndex = index;
    elements.itemSelect.value = String(item.itemId);
    elements.qty.value = item.qty;
    elements.rate.value = item.rate;
    elements.discount.value = item.discount;
    elements.itemTotal.value = App.formatMoney(item.total);
    updateItemButtons();
    renderBillItems();
  }

  function updateItem() {
    if (selectedItemIndex === null) return;
    const itemLine = readItemLine();
    if (!itemLine) return;

    billItems[selectedItemIndex] = itemLine;
    clearItemEntry();
    renderBillItems();
    updateTotals();
  }

  function removeItem() {
    if (selectedItemIndex === null) return;
    billItems.splice(selectedItemIndex, 1);
    clearItemEntry();
    renderBillItems();
    updateTotals();
  }

  function updateItemButtons() {
    const isEditing = selectedItemIndex !== null;
    elements.updateItemBtn.disabled = !isEditing;
    elements.removeItemBtn.disabled = !isEditing;
    elements.addItemBtn.disabled = isEditing;
  }

  function renderBillItems() {
    const tbody = elements.billItemsTable.querySelector("tbody");
    if (!billItems.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state">No items added yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = billItems.map((item, index) => `
      <tr class="${selectedItemIndex === index ? "selected-row" : ""}" data-index="${index}">
        <td>${index + 1}</td>
        <td>${App.escapeHTML(item.name)}</td>
        <td>${App.formatNumber(item.qty)}</td>
        <td>${App.formatMoney(item.rate)}</td>
        <td>${App.formatNumber(item.discount)}</td>
        <td>${App.formatMoney(item.total)}</td>
      </tr>
    `).join("");

    tbody.querySelectorAll("tr[data-index]").forEach((row) => {
      row.addEventListener("click", () => selectItemRow(Number(row.dataset.index)));
    });
  }

  function getCurrentTotals() {
    return App.calculateBillTotals(billItems, elements.packingCharges.value, elements.gstPercent.value);
  }

  function updateTotals() {
    const totals = getCurrentTotals();
    elements.subTotal.textContent = App.formatMoney(totals.subTotal);
    elements.totalDiscount.textContent = App.formatMoney(totals.totalDiscount);
    elements.packingTotal.textContent = App.formatMoney(totals.packingCharges);
    elements.gstTotal.textContent = App.formatMoney(totals.gstAmount);
    elements.grandTotal.textContent = App.formatMoney(totals.grandTotal);
  }

  function validateBill() {
    if (!elements.partyName.value.trim()) {
      App.showToast("Party name is required.", "error");
      elements.partyName.focus();
      return false;
    }
    if (!elements.address.value.trim()) {
      App.showToast("Address is required.", "error");
      elements.address.focus();
      return false;
    }
    if (!elements.billDate.value) {
      App.showToast("Date is required.", "error");
      elements.billDate.focus();
      return false;
    }
    if (!billItems.length) {
      App.showToast("Add at least one item.", "error");
      return false;
    }
    return true;
  }

  function buildBill({ validate = true } = {}) {
    if (validate && !validateBill()) return null;

    const totals = getCurrentTotals();
    return {
      estimateNo: elements.estimateNo.value,
      partyName: elements.partyName.value.trim(),
      address: elements.address.value.trim(),
      transport: elements.transport.value.trim(),
      date: elements.billDate.value,
      packingCharges: totals.packingCharges,
      gstPercent: totals.gstPercent,
      items: billItems.map((item) => ({ ...item })),
      totals
    };
  }

  function persistCurrentBill() {
    const bill = buildBill({ validate: true });
    if (!bill) return null;

    App.commitEstimateNo(bill.estimateNo);
    const savedBill = App.upsertBill(bill);
    editingExistingBill = true;
    renderDashboard();
    return savedBill;
  }

  function saveBill() {
    const savedBill = persistCurrentBill();
    if (!savedBill) return;
    App.showToast(`${savedBill.estimateNo} saved.`);
  }

  function previewBill() {
    const bill = buildBill({ validate: true });
    if (!bill) return;

    elements.previewContent.innerHTML = App.renderInvoiceHTML(bill);
    elements.previewModal.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closePreview() {
    elements.previewModal.hidden = true;
    document.body.classList.remove("modal-open");
  }

  function printBill() {
    const savedBill = persistCurrentBill();
    if (!savedBill) return;
    App.printInvoice(savedBill);
  }

  function downloadPdf() {
    const savedBill = persistCurrentBill();
    if (!savedBill) return;
    App.downloadInvoicePdf(savedBill);
  }

  function loadExistingBill(estimateNo) {
    const bill = App.getBills().find((entry) => entry.estimateNo === estimateNo);
    if (!bill) {
      App.showToast("Selected bill was not found.", "error");
      resetBillForm();
      return;
    }

    editingExistingBill = true;
    billItems = App.normalizeBillItems(bill.items);
    selectedItemIndex = null;

    elements.partyName.value = bill.partyName || "";
    elements.address.value = bill.address || "";
    elements.transport.value = bill.transport || "";
    elements.billDate.value = bill.date || App.todayISO();
    elements.estimateNo.value = bill.estimateNo;
    elements.packingCharges.value = App.normalizeNumber(bill.packingCharges ?? bill.totals?.packingCharges);
    elements.gstPercent.value = App.normalizeNumber(bill.gstPercent ?? bill.totals?.gstPercent);

    renderBillItems();
    updateTotals();
    updateItemButtons();
    renderDashboard();
    App.showToast(`${bill.estimateNo} opened.`);
  }

  function handleDateChange() {
    if (!editingExistingBill) {
      elements.estimateNo.value = App.peekEstimateNo(elements.billDate.value);
      renderDashboard();
    }
  }

  function saveSettings(event) {
    event.preventDefault();
    const settings = App.saveSettings({
      companyName: elements.companyName.value,
      companyTagline: elements.companyTagline.value,
      companyAddress: elements.companyAddress.value,
      defaultPacking: elements.defaultPacking.value,
      defaultGst: elements.defaultGst.value
    });

    if (!editingExistingBill) {
      elements.packingCharges.value = settings.defaultPacking;
      elements.gstPercent.value = settings.defaultGst;
      updateTotals();
    }

    App.showToast("Settings saved.");
  }

  function attachEvents() {
    elements.partyName.addEventListener("input", handlePartyInput);
    elements.itemSelect.addEventListener("change", handleItemSelect);
    [elements.qty, elements.rate, elements.discount].forEach((input) => {
      input.addEventListener("input", calculateCurrentItemTotal);
    });
    [elements.packingCharges, elements.gstPercent].forEach((input) => {
      input.addEventListener("input", updateTotals);
    });

    elements.addItemBtn.addEventListener("click", addItem);
    elements.updateItemBtn.addEventListener("click", updateItem);
    elements.removeItemBtn.addEventListener("click", removeItem);
    elements.saveBillBtn.addEventListener("click", saveBill);
    elements.previewBillBtn.addEventListener("click", previewBill);
    elements.printBillBtn.addEventListener("click", printBill);
    elements.downloadPdfBtn.addEventListener("click", downloadPdf);
    elements.modalPrintBtn.addEventListener("click", printBill);
    elements.modalPdfBtn.addEventListener("click", downloadPdf);
    elements.newBillBtn.addEventListener("click", resetBillForm);
    elements.billDate.addEventListener("change", handleDateChange);
    elements.settingsForm.addEventListener("submit", saveSettings);

    document.querySelectorAll("[data-close-preview]").forEach((button) => {
      button.addEventListener("click", closePreview);
    });

    window.addEventListener("storage", refreshMasterData);
    window.addEventListener("metrobags:storage", (event) => {
      if ([App.STORAGE_KEYS.items, App.STORAGE_KEYS.parties, App.STORAGE_KEYS.bills, App.STORAGE_KEYS.settings].includes(event.detail.key)) {
        refreshMasterData();
        updateTotals();
      }
    });
  }

  function init() {
    cacheElements();
    refreshMasterData();
    resetBillForm();
    attachEvents();

    const params = new URLSearchParams(window.location.search);
    const estimateNo = params.get("estimateNo");
    if (estimateNo) {
      loadExistingBill(estimateNo);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
