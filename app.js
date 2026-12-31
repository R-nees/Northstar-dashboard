(() => {
  "use strict";

  const STORAGE_KEY = "northstar-dashboard-v1";
  const GOAL_USD = 50000;
  const DEFAULT_RATE = 129;
  const BUCKETS = [
    { id: "investments", name: "Investments & Wealth", symbol: "◈", color: "#b6ec81", target: 0 },
    { id: "travel", name: "International Travel", symbol: "✈", color: "#91c8e8", target: 250000 },
    { id: "giving", name: "Giving / Black Tax", symbol: "♡", color: "#c3a9ff", target: 50000 },
    { id: "lifestyle", name: "Pizza & Lifestyle", symbol: "✳", color: "#f0c77b", target: 30000 }
  ];
  const TYPE_LABELS = { income: "Income", passive: "Passive income", deposit: "Bucket move", spending: "Spending" };
  const TYPE_SYMBOLS = { income: "↗", passive: "✳", deposit: "＋", spending: "−" };
  const $ = (selector) => document.querySelector(selector);
  let state = loadState();
  let currency = "KES";
  let toastTimer;

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return { entries: [], exchangeRate: DEFAULT_RATE };
      const parsed = JSON.parse(saved);
      if (!parsed || !Array.isArray(parsed.entries)) throw new Error("The saved dashboard data is invalid.");
      return {
        entries: parsed.entries.filter(isValidEntry),
        exchangeRate: Number.isFinite(parsed.exchangeRate) && parsed.exchangeRate > 0 ? parsed.exchangeRate : DEFAULT_RATE
      };
    } catch (error) {
      console.error("Could not load dashboard data:", error);
      return { entries: [], exchangeRate: DEFAULT_RATE };
    }
  }

  function isValidEntry(entry) {
    return entry && typeof entry.id === "string" && typeof entry.description === "string" &&
      Number.isFinite(entry.amount) && entry.amount > 0 && Number.isFinite(Date.parse(entry.date)) &&
      ["income", "passive", "deposit", "spending"].includes(entry.type) &&
      (entry.bucket === null || BUCKETS.some((bucket) => bucket.id === entry.bucket));
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error("Could not save dashboard data:", error);
      showToast("Couldn't save. Check browser storage space or permissions.");
      return false;
    }
    return true;
  }

  function formatMoney(amount, digits = 0) {
    const shown = currency === "USD" ? amount / state.exchangeRate : amount;
    const locale = currency === "USD" ? "en-US" : "en-KE";
    return `${currency} ${new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(shown)}`;
  }

  function monthKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  }

  function entryDate(entry) {
    return new Date(`${entry.date}T12:00:00`);
  }

  function localDateString(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  function currentMonthEntries(type) {
    const current = monthKey(new Date());
    return state.entries.filter((entry) => entry.type === type && monthKey(entryDate(entry)) === current);
  }

  function bucketBalance(bucketId) {
    return state.entries.reduce((balance, entry) => {
      if (entry.bucket !== bucketId) return balance;
      if (entry.type === "deposit") return balance + entry.amount;
      if (entry.type === "spending") return balance - entry.amount;
      return balance;
    }, 0);
  }

  function renderMetrics() {
    const today = new Date(`${localDateString()}T12:00:00`);
    const since = new Date(today);
    since.setFullYear(since.getFullYear() - 1);
    const annualIncome = state.entries
      .filter((entry) => (entry.type === "income" || entry.type === "passive") && entryDate(entry) >= since && entryDate(entry) <= today)
      .reduce((sum, entry) => sum + entry.amount, 0);
    const goal = GOAL_USD * state.exchangeRate;
    const progress = Math.min(100, annualIncome / goal * 100);
    const monthly = currentMonthEntries("income");
    const passive = currentMonthEntries("passive");
    const monthlyTotal = monthly.reduce((sum, entry) => sum + entry.amount, 0);
    const passiveTotal = passive.reduce((sum, entry) => sum + entry.amount, 0);
    const invested = Math.max(0, bucketBalance("investments"));

    $("#annual-income").textContent = formatMoney(annualIncome);
    $("#goal-target").textContent = formatMoney(goal);
    $("#goal-percent").textContent = `${progress < 10 ? progress.toFixed(1) : Math.round(progress)}% of goal`;
    $("#goal-remaining").textContent = `${formatMoney(Math.max(0, goal - annualIncome))} to go`;
    $("#goal-progress").style.width = `${progress}%`;
    $(".goal-track").setAttribute("aria-valuenow", String(Math.round(progress)));
    $("#monthly-income").textContent = formatMoney(monthlyTotal);
    $("#income-entry-count").textContent = monthly.length ? `${monthly.length} income ${monthly.length === 1 ? "entry" : "entries"} this month` : "No income logged this month";
    $("#passive-income").textContent = formatMoney(passiveTotal);
    $("#passive-coverage").textContent = passive.length ? `${passive.length} passive income ${passive.length === 1 ? "entry" : "entries"} this month` : "Log passive income to track it";
    $("#invested-capital").textContent = formatMoney(invested);
  }

  function renderBuckets() {
    $("#bucket-list").innerHTML = BUCKETS.map((bucket) => {
      const balance = bucketBalance(bucket.id);
      const isSavings = bucket.target > 0;
      const isMonthlyCap = bucket.id === "giving" || bucket.id === "lifestyle";
      const monthlySpent = isMonthlyCap
        ? state.entries.filter((entry) => entry.bucket === bucket.id && entry.type === "spending" && monthKey(entryDate(entry)) === monthKey(new Date())).reduce((sum, entry) => sum + entry.amount, 0)
        : 0;
      const progress = isMonthlyCap
        ? Math.max(0, Math.min(100, monthlySpent / bucket.target * 100))
        : (isSavings ? Math.max(0, Math.min(100, balance / bucket.target * 100)) : (balance > 0 ? 100 : 0));
      const amountLabel = isMonthlyCap ? Math.max(0, bucket.target - monthlySpent) : balance;
      const subline = isMonthlyCap ? "remaining this month" : (isSavings ? `of ${formatMoney(bucket.target)}` : "Current balance");
      const status = balance < 0 ? "Needs review" : (isSavings && progress >= 100 ? "On target" : "Active");
      return `<div class="bucket-row">
        <span class="bucket-symbol" style="--bucket-color:${bucket.color};color:${bucket.color}">${bucket.symbol}</span>
        <div class="bucket-meta">
          <div class="bucket-name-line"><span class="bucket-name">${escapeHtml(bucket.name)}</span><span class="bucket-status${balance < 0 ? " muted-status" : ""}">${status}</span></div>
          <div class="progress-track bucket-progress" style="--bucket-color:${bucket.color}"><div class="progress-fill" style="width:${progress}%"></div></div>
        </div>
        <div class="bucket-amount">${formatMoney(amountLabel)}<span class="bucket-target">${subline}</span></div>
      </div>`;
    }).join("");
  }

  function renderChart() {
    const now = new Date();
    const months = [];
    for (let offset = 5; offset >= 0; offset--) {
      const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = monthKey(date);
      const income = state.entries
        .filter((entry) => (entry.type === "income" || entry.type === "passive") && monthKey(entryDate(entry)) === key)
        .reduce((sum, entry) => sum + entry.amount, 0);
      months.push({ label: new Intl.DateTimeFormat("en", { month: "short" }).format(date), income });
    }
    const max = Math.max(1, ...months.map((month) => month.income));
    $("#income-chart").innerHTML = months.map((month) => `<div class="chart-column" title="${escapeHtml(month.label)}: ${escapeHtml(formatMoney(month.income))}">
      <div class="chart-bar-wrap"><div class="chart-bar" style="height:${month.income ? Math.max(4, month.income / max * 100) : 3}%"></div></div>
      <span class="chart-month">${month.label}</span></div>`).join("");
  }

  function renderActivity() {
    const sorted = [...state.entries].sort((a, b) => entryDate(b) - entryDate(a) || b.createdAt - a.createdAt).slice(0, 8);
    $("#activity-rows").innerHTML = sorted.map((entry) => {
      const bucket = BUCKETS.find((item) => item.id === entry.bucket);
      const amountPrefix = entry.type === "spending" ? "−" : (entry.type === "income" || entry.type === "passive" ? "+" : "");
      const dateLabel = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(entryDate(entry));
      return `<tr>
        <td><div class="activity-entry"><span class="activity-symbol">${TYPE_SYMBOLS[entry.type]}</span><span class="activity-title" title="${escapeHtml(entry.description)}">${escapeHtml(entry.description)}</span></div></td>
        <td><span class="type-pill ${entry.type}">${TYPE_LABELS[entry.type]}</span></td>
        <td>${bucket ? escapeHtml(bucket.name) : "—"}</td>
        <td>${dateLabel}</td>
        <td class="amount">${amountPrefix}${formatMoney(entry.amount)}</td>
        <td><button class="delete-entry" type="button" data-delete="${entry.id}" aria-label="Delete ${escapeHtml(entry.description)}" title="Delete entry">×</button></td>
      </tr>`;
    }).join("");
    $("#activity-empty").hidden = state.entries.length > 0;
  }

  function render() {
    renderMetrics();
    renderBuckets();
    renderChart();
    renderActivity();
    document.querySelectorAll(".currency-option").forEach((button) => {
      const selected = button.dataset.currency === currency;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 3000);
  }

  function populateBucketSelect() {
    $("#entry-bucket").innerHTML = BUCKETS.map((bucket) => `<option value="${bucket.id}">${escapeHtml(bucket.name)}</option>`).join("");
  }

  function updateEntryForm() {
    const type = $("#entry-type").value;
    const requiresBucket = type === "deposit" || type === "spending";
    $("#entry-bucket-wrap").hidden = !requiresBucket;
    $("#entry-bucket").required = requiresBucket;
    $("#entry-hint").textContent = type === "spending"
      ? "Spending reduces the selected bucket balance; balances can go below zero."
      : (requiresBucket ? "This moves money between your tracked buckets and doesn't count as new income." : "The amount is stored in KES. Display currency can be changed anytime.");
  }

  function openDialog(id) {
    const dialog = $(`#${id}`);
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  document.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", () => {
    const dialog = $(`#${button.dataset.close}`);
    if (dialog.close) dialog.close();
    else dialog.removeAttribute("open");
  }));
  ["add-entry-button", "activity-add-button", "empty-add-button", "bucket-entry-button"].forEach((id) => {
    $(`#${id}`).addEventListener("click", () => {
      if (id === "bucket-entry-button") {
        $("#entry-type").value = "deposit";
        updateEntryForm();
      }
      openDialog("entry-dialog");
    });
  });
  $("#entry-type").addEventListener("change", updateEntryForm);
  $("#entry-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get("amount"));
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast("Enter an amount greater than zero.");
      return;
    }
    const type = String(form.get("type"));
    const entry = {
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      type,
      description: String(form.get("description")).trim(),
      amount,
      date: String(form.get("date")),
      bucket: type === "deposit" || type === "spending" ? String(form.get("bucket")) : null,
      createdAt: Date.now()
    };
    if (!entry.description || !entry.date || !isValidEntry(entry)) {
      showToast("Check the entry details and try again.");
      return;
    }
    state.entries.push(entry);
    if (!saveState()) {
      state.entries.pop();
      return;
    }
    event.currentTarget.reset();
    event.currentTarget.elements.date.value = localDateString();
    updateEntryForm();
    $("#entry-dialog").close();
    render();
    showToast("Entry saved on this device.");
  });
  $("#activity-rows").addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete]");
    if (!button) return;
    const oldEntries = state.entries;
    state.entries = state.entries.filter((entry) => entry.id !== button.dataset.delete);
    if (!saveState()) {
      state.entries = oldEntries;
      return;
    }
    render();
    showToast("Entry deleted.");
  });
  document.querySelectorAll(".currency-option").forEach((button) => button.addEventListener("click", () => {
    currency = button.dataset.currency;
    render();
  }));
  $("#settings-button").addEventListener("click", () => {
    $("#exchange-rate").value = String(state.exchangeRate);
    openDialog("settings-dialog");
  });
  $("#settings-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const rate = Number(new FormData(event.currentTarget).get("exchangeRate"));
    if (!Number.isFinite(rate) || rate <= 0) {
      showToast("Enter a valid exchange rate greater than zero.");
      return;
    }
    const previousRate = state.exchangeRate;
    state.exchangeRate = rate;
    if (!saveState()) {
      state.exchangeRate = previousRate;
      return;
    }
    $("#settings-dialog").close();
    render();
    showToast("Exchange rate updated.");
  });
  $("#backup-button").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), ...state }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `northstar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Backup downloaded.");
  });
  $("#restore-button").addEventListener("click", () => $("#restore-file").click());
  $("#restore-file").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || !Array.isArray(data.entries) || !data.entries.every(isValidEntry) ||
          !Number.isFinite(data.exchangeRate) || data.exchangeRate <= 0) {
        throw new Error("Backup data has an unexpected format.");
      }
      const previousState = state;
      state = { entries: data.entries, exchangeRate: data.exchangeRate };
      if (!saveState()) {
        state = previousState;
        return;
      }
      render();
      showToast("Backup restored on this device.");
    } catch (error) {
      console.error("Could not restore dashboard backup:", error);
      showToast("Couldn't restore that file. Choose a valid Northstar backup.");
    } finally {
      event.target.value = "";
    }
  });
  document.querySelectorAll(".nav-item[href^='#']").forEach((link) => link.addEventListener("click", (event) => {
    const target = document.querySelector(link.getAttribute("href"));
    if (target) {
      event.preventDefault();
      target.scrollIntoView({ behavior: "smooth" });
    }
  }));

  populateBucketSelect();
  $("#entry-form").elements.date.value = localDateString();
  updateEntryForm();
  render();
})();
