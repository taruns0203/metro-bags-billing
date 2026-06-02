(function () {
  "use strict";

  const App = window.BillingApp;
  let items = [];

  const form = document.getElementById("itemForm");
  const itemId = document.getElementById("itemId");
  const itemName = document.getElementById("itemName");
  const defaultRate = document.getElementById("defaultRate");
  const defaultDiscount = document.getElementById("defaultDiscount");
  const saveItemBtn = document.getElementById("saveItemBtn");
  const cancelEditBtn = document.getElementById("cancelEditBtn");
  const itemSearch = document.getElementById("itemSearch");
  const tableBody = document.querySelector("#itemsTable tbody");

  function loadItems() {
    items = App.getItems();
    renderItems();
  }

  function clearForm() {
    form.reset();
    itemId.value = "";
    saveItemBtn.textContent = "Add Item";
    cancelEditBtn.hidden = true;
  }

  function validateItem(name, rate, discount, id) {
    if (!name) {
      App.showToast("Item name is required.", "error");
      itemName.focus();
      return false;
    }
    if (rate < 0 || discount < 0 || discount > 100) {
      App.showToast("Default rate and discount values are invalid.", "error");
      return false;
    }
    const duplicate = items.some((item) => item.name.toLowerCase() === name.toLowerCase() && String(item.id) !== String(id));
    if (duplicate) {
      App.showToast("An item with this name already exists.", "error");
      return false;
    }
    return true;
  }

  function saveItem(event) {
    event.preventDefault();

    const id = itemId.value;
    const name = itemName.value.trim();
    const rate = App.roundMoney(defaultRate.value);
    const discount = App.roundMoney(defaultDiscount.value);
    if (!validateItem(name, rate, discount, id)) return;

    if (id) {
      items = items.map((item) => String(item.id) === String(id)
        ? { ...item, name, defaultRate: rate, defaultDiscount: discount }
        : item);
      App.showToast("Item updated.");
    } else {
      items.push({
        id: App.nextId(items),
        name,
        defaultRate: rate,
        defaultDiscount: discount
      });
      App.showToast("Item added.");
    }

    App.saveItems(items);
    clearForm();
    loadItems();
  }

  function editItem(id) {
    const item = items.find((entry) => String(entry.id) === String(id));
    if (!item) return;

    itemId.value = item.id;
    itemName.value = item.name;
    defaultRate.value = item.defaultRate;
    defaultDiscount.value = item.defaultDiscount;
    saveItemBtn.textContent = "Update Item";
    cancelEditBtn.hidden = false;
    itemName.focus();
  }

  function deleteItem(id) {
    const item = items.find((entry) => String(entry.id) === String(id));
    if (!item) return;
    if (!confirm(`Delete item "${item.name}"?`)) return;

    items = items.filter((entry) => String(entry.id) !== String(id));
    App.saveItems(items);
    clearForm();
    loadItems();
    App.showToast("Item deleted.");
  }

  function filteredItems() {
    const query = itemSearch.value.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) => item.name.toLowerCase().includes(query));
  }

  function renderItems() {
    const visibleItems = filteredItems();
    if (!visibleItems.length) {
      tableBody.innerHTML = `<tr><td colspan="5" class="empty-state">No items found.</td></tr>`;
      return;
    }

    tableBody.innerHTML = visibleItems.map((item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${App.escapeHTML(item.name)}</td>
        <td>${App.formatMoney(item.defaultRate)}</td>
        <td>${App.formatNumber(item.defaultDiscount)}</td>
        <td class="table-actions">
          <button type="button" class="btn btn-small btn-secondary" data-action="edit" data-id="${item.id}">Edit</button>
          <button type="button" class="btn btn-small btn-danger" data-action="delete" data-id="${item.id}">Delete</button>
        </td>
      </tr>
    `).join("");
  }

  tableBody.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    if (button.dataset.action === "edit") {
      editItem(button.dataset.id);
    }
    if (button.dataset.action === "delete") {
      deleteItem(button.dataset.id);
    }
  });

  form.addEventListener("submit", saveItem);
  cancelEditBtn.addEventListener("click", clearForm);
  itemSearch.addEventListener("input", renderItems);
  window.addEventListener("storage", loadItems);
  window.addEventListener("metrobags:storage", (event) => {
    if (event.detail.key === App.STORAGE_KEYS.items) loadItems();
  });

  document.addEventListener("DOMContentLoaded", loadItems);
})();
