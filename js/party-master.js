(function () {
  "use strict";

  const App = window.BillingApp;
  let parties = [];

  const form = document.getElementById("partyForm");
  const partyId = document.getElementById("partyId");
  const partyNameInput = document.getElementById("partyNameInput");
  const partyAddress = document.getElementById("partyAddress");
  const partyTransport = document.getElementById("partyTransport");
  const savePartyBtn = document.getElementById("savePartyBtn");
  const cancelPartyEditBtn = document.getElementById("cancelPartyEditBtn");
  const partySearch = document.getElementById("partySearch");
  const tableBody = document.querySelector("#partiesTable tbody");

  function loadParties() {
    parties = App.getParties();
    renderParties();
  }

  function clearForm() {
    form.reset();
    partyId.value = "";
    savePartyBtn.textContent = "Add Party";
    cancelPartyEditBtn.hidden = true;
  }

  function validateParty(name, address, id) {
    if (!name) {
      App.showToast("Party name is required.", "error");
      partyNameInput.focus();
      return false;
    }
    if (!address) {
      App.showToast("Address is required.", "error");
      partyAddress.focus();
      return false;
    }
    const duplicate = parties.some((party) => party.name.toLowerCase() === name.toLowerCase() && String(party.id) !== String(id));
    if (duplicate) {
      App.showToast("A party with this name already exists.", "error");
      return false;
    }
    return true;
  }

  function saveParty(event) {
    event.preventDefault();

    const id = partyId.value;
    const name = partyNameInput.value.trim();
    const address = partyAddress.value.trim();
    const transport = partyTransport.value.trim();
    if (!validateParty(name, address, id)) return;

    if (id) {
      parties = parties.map((party) => String(party.id) === String(id)
        ? { ...party, name, address, transport }
        : party);
      App.showToast("Party updated.");
    } else {
      parties.push({
        id: App.nextId(parties),
        name,
        address,
        transport
      });
      App.showToast("Party added.");
    }

    App.saveParties(parties);
    clearForm();
    loadParties();
  }

  function editParty(id) {
    const party = parties.find((entry) => String(entry.id) === String(id));
    if (!party) return;

    partyId.value = party.id;
    partyNameInput.value = party.name;
    partyAddress.value = party.address;
    partyTransport.value = party.transport;
    savePartyBtn.textContent = "Update Party";
    cancelPartyEditBtn.hidden = false;
    partyNameInput.focus();
  }

  function deleteParty(id) {
    const party = parties.find((entry) => String(entry.id) === String(id));
    if (!party) return;
    if (!confirm(`Delete party "${party.name}"?`)) return;

    parties = parties.filter((entry) => String(entry.id) !== String(id));
    App.saveParties(parties);
    clearForm();
    loadParties();
    App.showToast("Party deleted.");
  }

  function filteredParties() {
    const query = partySearch.value.trim().toLowerCase();
    if (!query) return parties;
    return parties.filter((party) => {
      return party.name.toLowerCase().includes(query)
        || party.address.toLowerCase().includes(query)
        || party.transport.toLowerCase().includes(query);
    });
  }

  function renderParties() {
    const visibleParties = filteredParties();
    if (!visibleParties.length) {
      tableBody.innerHTML = `<tr><td colspan="5" class="empty-state">No parties found.</td></tr>`;
      return;
    }

    tableBody.innerHTML = visibleParties.map((party, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${App.escapeHTML(party.name)}</td>
        <td>${App.escapeHTML(party.address).replace(/\n/g, "<br>")}</td>
        <td>${App.escapeHTML(party.transport || "-")}</td>
        <td class="table-actions">
          <button type="button" class="btn btn-small btn-secondary" data-action="edit" data-id="${party.id}">Edit</button>
          <button type="button" class="btn btn-small btn-danger" data-action="delete" data-id="${party.id}">Delete</button>
        </td>
      </tr>
    `).join("");
  }

  tableBody.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    if (button.dataset.action === "edit") {
      editParty(button.dataset.id);
    }
    if (button.dataset.action === "delete") {
      deleteParty(button.dataset.id);
    }
  });

  form.addEventListener("submit", saveParty);
  cancelPartyEditBtn.addEventListener("click", clearForm);
  partySearch.addEventListener("input", renderParties);
  window.addEventListener("storage", loadParties);
  window.addEventListener("metrobags:storage", (event) => {
    if (event.detail.key === App.STORAGE_KEYS.parties) loadParties();
  });

  document.addEventListener("DOMContentLoaded", loadParties);
})();
