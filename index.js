const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

document.documentElement.classList.add("js");

// Navigation menu on small screens
const menu = $("#menu");
const menuButton = $("#menu-button");
function setMenu(open) {
  menu.classList.toggle("is-open", open);
  menuButton.setAttribute("aria-expanded", String(open));
}
menuButton.addEventListener("click", () => setMenu(!menu.classList.contains("is-open")));
menu.addEventListener("click", (event) => event.target.closest("a") && setMenu(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.classList.contains("is-open")) {
    setMenu(false);
    menuButton.focus();
  }
});

// Copy buttons
const status = $("#status");
let statusTimer;
$$("[data-copy-from]").forEach((button) => {
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($(`#${button.dataset.copyFrom}`).textContent);
      status.textContent = "Copied";
    } catch {
      status.textContent = "Copy failed. Select the text and copy it manually.";
    }
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { status.textContent = ""; }, 2500);
  });
});

// Tabs, with arrow keys
function setupTabs(list, onSelect) {
  const tabs = $$('[role="tab"]', list);
  const select = (tab) => {
    tabs.forEach((item) => {
      item.setAttribute("aria-selected", String(item === tab));
      item.tabIndex = item === tab ? 0 : -1;
    });
    onSelect(tab);
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = tabs[(index + step + tabs.length) % tabs.length];
      next.focus();
      select(next);
    });
  });
}
setupTabs($("#quickstart .tabs"), (tab) => {
  $$('#quickstart [role="tabpanel"]').forEach((panel) => {
    panel.hidden = panel.id !== tab.getAttribute("aria-controls");
  });
});

// Day sheet. Records returned by the API for 10 December 2026.
// Row: [index in results, Time, Impact, Currency, Event, Actual, Forecast, Previous, ID]
const samples = {
  forex: {
    path: "/api/forex/daily",
    total: 17,
    rows: [
      [2, "02:50", "low", "JPY", "PPI y/y", "7.7%", "7.1%", "7.4%", "149945"],
      [4, "10:00", "low", "EUR", "German Final CPI m/m", "-0.5%", "-0.5%", "-0.5%", "151218"],
      [6, "11:30", "high", "CHF", "SNB Policy Rate", "0.00%", "0.00%", "0.00%", "147414"],
      [12, "16:30", "high", "USD", "CPI y/y", "3.7%", "3.7%", "3.7%", "148355"],
      [13, "16:30", "low", "USD", "Unemployment Claims", "193K", "192K", "181K", "147027"],
      [14, "18:30", "low", "USD", "Natural Gas Storage", "-23B", "-27B", "-24B", "148782"],
    ],
    start: 3,
  },
  crypto: {
    path: "/api/cryptocraft/daily",
    total: 8,
    rows: [
      [1, "11:30", "low", "n/a", "SZ SNB Policy Rate", "0.00%", "0.00%", "0.00%", "147414"],
      [3, "16:30", "high", "n/a", "US Core CPI m/m", "0.2%", "0.2%", "0.3%", "148370"],
      [5, "16:30", "high", "n/a", "US CPI m/m", "-0.1%", "-0.1%", "0.4%", "148341"],
      [6, "16:30", "high", "n/a", "US CPI y/y", "3.7%", "3.7%", "3.7%", "148355"],
      [7, "16:30", "low", "n/a", "US Unemployment Claims", "193K", "192K", "181K", "147027"],
    ],
    start: 1,
  },
  energy: {
    path: "/api/energyexch/daily",
    total: 10,
    rows: [
      [1, "11:30", "low", "n/a", "SZ SNB Policy Rate", "0.00%", "0.00%", "0.00%", "147414"],
      [4, "16:30", "high", "n/a", "US Core CPI m/m", "0.2%", "0.2%", "0.3%", "148370"],
      [7, "16:30", "high", "n/a", "US CPI y/y", "3.7%", "3.7%", "3.7%", "148355"],
      [8, "16:30", "low", "n/a", "US Unemployment Claims", "193K", "192K", "181K", "147027"],
      [9, "18:30", "high", "n/a", "US Natural Gas Storage", "-23B", "-27B", "-24B", "148782"],
    ],
    start: 4,
  },
  metals: {
    path: "/api/metalsmine/daily",
    total: 14,
    rows: [
      [3, "12:00", "medium", "n/a", "SZ SNB Press Conference", "n/a", "n/a", "n/a", "147415"],
      [4, "12:00", "medium", "n/a", "UK LME Copper Inventories", "-5450", "n/a", "-2400", "151993"],
      [6, "14:00", "low", "n/a", "SA Manufacturing Production m/m", "0.8%", "0.8%", "0.2%", "150351"],
      [7, "16:00", "low", "n/a", "RU International Reserves", "689B", "n/a", "678B", "149456"],
      [11, "16:30", "high", "n/a", "US CPI y/y", "3.7%", "3.7%", "3.7%", "148355"],
    ],
    start: 1,
  },
};

const tbody = $("#calendar-rows");

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function showRecord(row, tr) {
  const [index, time, impact, currency, event, actual, forecast, previous, id] = row;
  const record = {
    Actual: actual, Currency: currency, Event: event, Forecast: forecast,
    ID: id, Impact: impact, Previous: previous, Time: `10/12/2026 ${time}`,
  };
  $$("tr", tbody).forEach((item) => {
    item.classList.toggle("is-selected", item === tr);
    $("button", item).setAttribute("aria-pressed", String(item === tr));
  });
  $("#record-path").textContent = `results[${index}]`;
  const output = $("#record-json");
  output.replaceChildren("{\n");
  Object.entries(record).forEach(([key, value], i, all) => {
    output.append(
      "  ", element("span", "key", JSON.stringify(key)), ": ",
      element("span", "string", JSON.stringify(value)), i < all.length - 1 ? ",\n" : "\n",
    );
  });
  output.append("}");
}

function showSource(name) {
  const { path, total, rows, start } = samples[name];
  $$("[data-source]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.source === name));
  });
  $("#calendar-caption").textContent = `${rows.length} of the ${total} events returned. Choose one to see its record.`;
  $("#record-request").textContent = `GET ${path}?day=10&month=12&year=2026`;
  tbody.replaceChildren(...rows.map((row) => {
    const [, time, impact, currency, event, ...values] = row;
    const tr = element("tr");
    const impactCell = element("td");
    impactCell.append(element("span", `impact impact-${impact}`, impact));
    const eventCell = element("td");
    const button = element("button", "", currency === "n/a" ? event : `${currency} ${event}`);
    button.type = "button";
    button.addEventListener("click", () => showRecord(row, tr));
    eventCell.append(button);
    tr.append(element("td", "", time), impactCell, eventCell);
    values.slice(0, 3).forEach((value, i) => {
      const cell = element("td", value === "n/a" ? "empty" : "", value);
      cell.dataset.label = ["Actual", "Forecast", "Previous"][i];
      tr.append(cell);
    });
    return tr;
  }));
  showRecord(rows[start], tbody.children[start]);
}

$$("[data-source]").forEach((button) => {
  button.addEventListener("click", () => showSource(button.dataset.source));
});
showSource("forex");

// Request builder. Rules and messages mirror src/routes/common_helpers.py,
// src/routes/bundle_routes.py, and src/routes/sitemap_routes.py with default limits.
const BASE_URL = "http://localhost:5000";
const MAX_BUNDLE_DAYS = 31;
const MAX_SITEMAP_PAGES = 100;
const builder = $("#builder");
let language = "curl";

function pagingError(name, value, max) {
  if (value === "") return null;
  if (!/^[+-]?\d+$/.test(value)) return `Parameter '${name}' must be an integer`;
  if (Number(value) < 0) return `Parameter '${name}' must be >= 0`;
  if (Number(value) > max) return `Parameter '${name}' exceeds maximum allowed ${name} of ${max}`;
  return null;
}

function buildRequest() {
  const data = new FormData(builder);
  const path = data.get("endpoint");
  const kind = path.endsWith("/daily") ? "daily" : path.endsWith("/bundle") ? "bundle" : "sitemaps";
  const params = [];
  const add = (name, value) => value !== "" && params.push([name, String(value)]);
  let error = null;

  if (kind === "daily") {
    const [year, month, day] = data.get("date").split("-").map(Number);
    if (!day) {
      error = { error: "Missing one or more required parameters: day, month, year" };
    } else {
      add("day", day);
      add("month", month);
      add("year", year);
      if (year < 1900 || year > 2100) error = { error: "Parameters out of reasonable range" };
    }
  } else {
    const start = data.get("start_date");
    const end = data.get("end_date");
    const days = (Date.parse(end) - Date.parse(start)) / 86400000;
    const bundle = kind === "bundle";
    if (bundle) add("sources", data.getAll("sources").join(","));
    add("start_date", start);
    add("end_date", end);
    if (bundle && (!start || !end)) {
      error = {
        error: "Missing required parameters",
        message: "Both 'start_date' and 'end_date' are required in YYYY-MM-DD format.",
      };
    } else {
      const message = days < 0
        ? "Parameter 'start_date' must be <= 'end_date'"
        : bundle && days > MAX_BUNDLE_DAYS
          ? `Date range exceeds maximum allowed span of ${MAX_BUNDLE_DAYS} days`
          : null;
      if (message) error = bundle ? { error: "Invalid date parameters", message } : { error: message };
    }
  }

  const paging = pagingError("limit", data.get("limit"), 500) || pagingError("offset", data.get("offset"), 100000);
  if (paging && !error) {
    error = kind === "bundle" ? { error: "Invalid paging parameters", message: paging } : { error: paging };
  }
  if (kind === "sitemaps") {
    const pages = data.get("max_pages");
    add("max_pages", pages);
    if (!error && pages !== "" && !(Number.isInteger(Number(pages)) && pages >= 1 && pages <= MAX_SITEMAP_PAGES)) {
      error = { error: `Parameter 'max_pages' must be a positive integer between 1 and ${MAX_SITEMAP_PAGES}` };
    }
  }
  add("limit", data.get("limit"));
  add("offset", data.get("offset"));
  return { path, kind, params, error, auth: data.has("auth") };
}

function requestCode({ path, params, auth }) {
  if (language === "python") {
    return [
      "import os", "import requests", "",
      "response = requests.get(", `    "${BASE_URL}${path}",`, "    params={",
      ...params.map(([name, value]) => `        "${name}": "${value}",`), "    },",
      ...(auth ? ['    headers={"X-API-Key": os.environ["FFS_API_KEY"]},'] : []),
      "    timeout=60,", ")", "response.raise_for_status()", 'events = response.json()["results"]',
    ].filter((line) => auth || line !== "import os").join("\n");
  }
  if (language === "javascript") {
    return [
      "const params = new URLSearchParams({",
      ...params.map(([name, value]) => `  ${name}: "${value}",`), "});",
      auth
        ? `const response = await fetch(\`${BASE_URL}${path}?\${params}\`, {\n  headers: { "X-API-Key": process.env.FFS_API_KEY },\n});`
        : `const response = await fetch(\`${BASE_URL}${path}?\${params}\`);`,
      "if (!response.ok) throw new Error(`HTTP ${response.status}`);",
      "const { results } = await response.json();",
    ].join("\n");
  }
  const query = params.map(([name, value]) => `${name}=${value}`).join("&");
  return `curl ${auth ? '-H "X-API-Key: $FFS_API_KEY" \\\n  ' : ""}"${BASE_URL}${path}${query ? `?${query}` : ""}"`;
}

function updateBuilder() {
  const request = buildRequest();
  $$("[data-for]", builder).forEach((field) => {
    const target = field.dataset.for;
    field.hidden = target !== request.kind && !(target === "range" && request.kind !== "daily");
  });
  $("#request-code").textContent = requestCode(request);
  const result = $("#request-check");
  result.classList.toggle("is-error", Boolean(request.error));
  result.textContent = request.error
    ? `The API would return 400: ${JSON.stringify(request.error)}`
    : "Parameters are valid.";
}

setupTabs($("#playground .tabs"), (tab) => {
  language = tab.dataset.lang;
  $("#request-panel").setAttribute("aria-labelledby", tab.id);
  updateBuilder();
});
builder.addEventListener("input", updateBuilder);
builder.addEventListener("submit", (event) => event.preventDefault());
updateBuilder();
