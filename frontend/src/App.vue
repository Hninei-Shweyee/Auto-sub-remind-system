<script setup>
import { computed, ref } from "vue";

const API_URL = "http://localhost:3001/api/followups";

const sheetLink = ref("");
const selectedDate = ref("");
const selectedFile = ref(null);
const customers = ref([]);
const searchText = ref("");
const message = ref("");
const isError = ref(false);
const isLoading = ref(false);

const formattedResult = computed(() => {
  return filteredCustomers.value.map(formatCustomerMessage).join("\n\n");
});

const filteredCustomers = computed(() => {
  const search = searchText.value.trim().toLowerCase();

  if (!search) {
    return customers.value;
  }

  return customers.value.filter((customer) => {
    return (
      customer.facebookName.toLowerCase().includes(search) ||
      customer.type.toLowerCase().includes(search)
    );
  });
});

function handleFileChange(event) {
  selectedFile.value = event.target.files[0] || null;
}

async function generateFollowups() {
  message.value = "";
  isError.value = false;
  customers.value = [];

  if (!selectedDate.value) {
    showError("Please select a follow-up date.");
    return;
  }

  if (!sheetLink.value.trim() && !selectedFile.value) {
    showError("Please paste a sheet link or upload an Excel/CSV file.");
    return;
  }

  isLoading.value = true;

  try {
    // FormData lets the same API receive text fields and an optional file.
    const formData = new FormData();
    formData.append("selectedDate", selectedDate.value);
    formData.append("sheetLink", sheetLink.value.trim());

    if (selectedFile.value) {
      formData.append("sheetFile", selectedFile.value);
    }

    const response = await fetch(API_URL, {
      method: "POST",
      body: formData
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Could not generate follow-up list.");
    }

    customers.value = result.customers;
    message.value = result.count
      ? `Found ${result.count} customer${result.count === 1 ? "" : "s"} for ${selectedDate.value}.`
      : `No customers need follow-up on ${selectedDate.value}.`;
  } catch (error) {
    showError(error.message);
  } finally {
    isLoading.value = false;
  }
}

function exportText() {
  if (!filteredCustomers.value.length) {
    showError("There is no data to export.");
    return;
  }

  const blob = new Blob([formattedResult.value], { type: "text/plain;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `followups-${selectedDate.value}.txt`;
  link.click();

  URL.revokeObjectURL(url);
}

function formatCustomerMessage(customer) {
  const typeLine = customer.duration
    ? `${customer.type}(${customer.duration})`
    : customer.type;

  return [
    typeLine,
    `Customer name-${customer.facebookName}`,
    `Due date-${formatDisplayDate(customer.dueDate)}`,
    `Due in-${customer.dueIn}`
  ].join("\n");
}

function formatDisplayDate(value) {
  const parts = value.split("-");

  if (parts.length !== 3) {
    return value;
  }

  const [year, month, day] = parts;
  return `${Number(day)}/${Number(month)}/${year}`;
}

function showError(errorMessage) {
  message.value = errorMessage;
  isError.value = true;
}
</script>

<template>
  <main class="page-shell">
    <section class="toolbar">
      <div>
        <p class="eyebrow">Subscription Follow-up</p>
        <h1>Generate monthly reminder lists</h1>
      </div>

      <div class="form-grid">
        <label>
          <span>Excel or Google Sheets link</span>
          <input
            v-model="sheetLink"
            type="url"
            placeholder="https://docs.google.com/spreadsheets/..."
          />
        </label>

        <label>
          <span>Upload Excel or CSV</span>
          <input
            type="file"
            accept=".xlsx,.csv"
            @change="handleFileChange"
          />
        </label>

        <label>
          <span>Follow-up date</span>
          <input v-model="selectedDate" type="date" />
        </label>

        <button class="primary-button" :disabled="isLoading" @click="generateFollowups">
          {{ isLoading ? "Generating..." : "Generate Follow-up List" }}
        </button>
      </div>
    </section>

    <section class="results-panel">
      <div class="results-actions">
        <label class="search-label">
          <span>Search Facebook name or type</span>
          <input v-model="searchText" type="search" placeholder="Search follow-ups" />
        </label>

        <button class="secondary-button" @click="exportText">Export TXT</button>
      </div>

      <p v-if="message" :class="['status-message', { error: isError }]">
        {{ message }}
      </p>

      <div class="message-wrap">
        <pre v-if="filteredCustomers.length">{{ formattedResult }}</pre>
        <p v-else class="empty-cell">No follow-up customers to show.</p>
      </div>
    </section>
  </main>
</template>
