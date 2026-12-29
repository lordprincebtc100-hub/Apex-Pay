"use strict";
const icons = {
  "layout-dashboard":
    '<rect width="7" height="9" x="3" y="3" rx="1" />\n  <rect width="7" height="5" x="14" y="3" rx="1" />\n  <rect width="7" height="9" x="14" y="12" rx="1" />\n  <rect width="7" height="5" x="3" y="16" rx="1" />',
  wallet:
    '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />\n  <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />',
  "arrow-left-right":
    '<path d="M8 3 4 7l4 4" />\n  <path d="M4 7h16" />\n  <path d="m16 21 4-4-4-4" />\n  <path d="M20 17H4" />',
  "arrow-up-right": '<path d="M7 7h10v10" />\n  <path d="M7 17 17 7" />',
  "arrow-down-left": '<path d="M17 7 7 17" />\n  <path d="M17 17H7V7" />',
  "receipt-text":
    '<path d="M13 16H8" />\n  <path d="M14 8H8" />\n  <path d="M16 12H8" />\n  <path d="M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z" />',
  smartphone:
    '<rect x="6" y="2" width="12" height="20" rx="2" ry="2" />\n  <path d="M12 18h.01" />',
  settings:
    '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />\n  <circle cx="12" cy="12" r="3" />',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />\n  <circle cx="12" cy="12" r="3" />',
  "eye-off":
    '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49" />\n  <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />\n  <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />\n  <path d="m2 2 20 20" />',
  "chart-no-axes-combined":
    '<path d="M12 16v5" />\n  <path d="M16 14.639V21" />\n  <path d="M20 10.656V21" />\n  <path d="m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15" />\n  <path d="M4 18.463V21" />\n  <path d="M8 14.656V21" />',
  "chevron-right": '<path d="m9 18 6-6-6-6" />',
  "chevron-down": '<path d="m6 9 6 6 6-6" />',
  "arrow-down-up":
    '<path d="m3 16 4 4 4-4" />\n  <path d="M7 20V4" />\n  <path d="m21 8-4-4-4 4" />\n  <path d="M17 4v16" />',
  download:
    '<path d="M12 15V3" />\n  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />\n  <path d="m7 10 5 5 5-5" />',
  search: '<path d="m21 21-4.34-4.34" />\n  <circle cx="11" cy="11" r="8" />',
  x: '<path d="M18 6 6 18" />\n  <path d="m6 6 12 12" />',
  snowflake:
    '<path d="m10 20-1.25-2.5L6 18" />\n  <path d="M10 4 8.75 6.5 6 6" />\n  <path d="m14 20 1.25-2.5L18 18" />\n  <path d="m14 4 1.25 2.5L18 6" />\n  <path d="m17 21-3-6h-4" />\n  <path d="m17 3-3 6 1.5 3" />\n  <path d="M2 12h6.5L10 9" />\n  <path d="m20 10-1.5 2 1.5 2" />\n  <path d="M22 12h-6.5L14 15" />\n  <path d="m4 10 1.5 2L4 14" />\n  <path d="m7 21 3-6-1.5-3" />\n  <path d="m7 3 3 6h4" />',
  sparkles:
    '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" />\n  <path d="M20 2v4" />\n  <path d="M22 4h-4" />\n  <circle cx="4" cy="20" r="2" />',
  "refresh-cw":
    '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />\n  <path d="M21 3v5h-5" />\n  <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />\n  <path d="M8 16H3v5" />',
  history:
    '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />\n  <path d="M3 3v5h5" />\n  <path d="M12 7v5l4 2" />',
  plus: '<path d="M5 12h14" />\n  <path d="M12 5v14" />',
  check: '<path d="M20 6 9 17l-5-5" />',
  "arrow-right": '<path d="M5 12h14" />\n  <path d="m12 5 7 7-7 7" />',
  "move-down": '<path d="m8 18 4 4 4-4" />\n  <path d="M12 2v20" />',
  globe:
    '<circle cx="12" cy="12" r="10" />\n  <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />\n  <path d="M2 12h20" />',
  activity:
    '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" />',
  "circle-help":
    '<circle cx="12" cy="12" r="10" />\n  <path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5" />\n  <path d="M12 17h.01" />',
  "arrow-up-down":
    '<path d="m21 16-4 4-4-4" />\n  <path d="M17 20V4" />\n  <path d="m3 8 4-4 4 4" />\n  <path d="M7 4v16" />',
  "credit-card":
    '<rect width="20" height="14" x="2" y="5" rx="2" />\n  <line x1="2" x2="22" y1="10" y2="10" />\n  <path d="M6 14h2" />',
  landmark:
    '<path d="M10 18v-7" />\n  <path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z" />\n  <path d="M14 18v-7" />\n  <path d="M18 18v-7" />\n  <path d="M3 22h18" />\n  <path d="M6 18v-7" />',
  "shield-check":
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />\n  <path d="m9 12 2 2 4-4" />',
  "lock-keyhole":
    '<circle cx="12" cy="16" r="1" />\n  <rect x="3" y="10" width="18" height="12" rx="2" />\n  <path d="M7 10V7a5 5 0 0 1 10 0v3" />',
  menu: '<path d="M4 5h16" />\n  <path d="M4 12h16" />\n  <path d="M4 19h16" />',
  "chart-pie":
    '<path d="M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z" />\n  <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />',
  "arrow-up": '<path d="m5 12 7-7 7 7" />\n  <path d="M12 19V5" />',
  "arrow-down": '<path d="M12 5v14" />\n  <path d="m19 12-7 7-7-7" />',
  "clock-3": '<circle cx="12" cy="12" r="10" />\n  <path d="M12 6v6h4" />',
  send: '<path d="M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z" />\n  <path d="M20.7 3.3 9.34 14.66" />',
  "sliders-horizontal":
    '<path d="M10 5H3" />\n  <path d="M12 19H3" />\n  <path d="M14 3v4" />\n  <path d="M16 17v4" />\n  <path d="M21 12h-9" />\n  <path d="M21 19h-5" />\n  <path d="M21 5h-7" />\n  <path d="M8 10v4" />\n  <path d="M8 12H3" />',
};
const modal = document.getElementById("modal"),
  $ = (id) => modal.querySelector("#" + id) || document.getElementById(id),
  esc = (x) =>
    String(x).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const icon = (n) =>
  '<svg class="i" aria-hidden="true" viewBox="0 0 24 24">' +
  icons[n] +
  "</svg>";
const names = [
    "Nigerian naira",
    "US dollar",
    "British pound",
    "Euro",
    "Bitcoin",
    "Tether",
    "Ethereum",
  ],
  codes = ["NGN", "USD", "GBP", "EUR", "BTC", "USDT", "ETH"],
  symbols = ["₦", "$", "£", "€", "₿", "₮", "Ξ"],
  colors = [
    "#189764",
    "#4572af",
    "#8055bc",
    "#3546ad",
    "#e6912c",
    "#289d8c",
    "#6175bd",
  ];
const cats = [
    "Transfers",
    "Deposits",
    "Shopping",
    "Utilities",
    "Airtime",
    "Rewards",
    "Exchange",
    "Fees",
    "Other",
  ],
  key = "apexpay.v1",
  pages = ["Overview", "Wallets", "Activity", "Insights", "Settings"],
  navicons = [
    "layout-dashboard",
    "wallet",
    "history",
    "chart-no-axes-combined",
    "settings",
  ];
const scale = (c) => (c === 4 || c === 6 ? 8 : c === 5 ? 6 : 2),
  unit = (c) => 10n ** BigInt(scale(c)),
  max = 9007199254740991n;
const option = (a, s) =>
  a
    .map(
      (x, i) =>
        '<option value="' +
        i +
        '" ' +
        (i == s ? "selected" : "") +
        ">" +
        x +
        "</option>",
    )
    .join("");
function parse(v, c) {
  let [a, b = ""] = v.split(".");
  if (!/^\d{1,16}(\.\d{1,8})?$/.test(v) || b.length > scale(c))
    throw Error(
      "Enter a positive amount with up to " + scale(c) + " decimal places.",
    );
  let n = BigInt(a + b.padEnd(scale(c), "0"));
  if (n <= 0n || n > max) throw Error("Amount outside the allowed range.");
  return n;
}
function decimal(n, c) {
  n = BigInt(n);
  return (
    String(n / unit(c)) +
    "." +
    String(n % unit(c))
      .padStart(scale(c), "0")
      .replace(/0+$/, "")
      .padEnd(2, "0")
  );
}
function money(n, c) {
  n = BigInt(n);
  let [a, b] = decimal(n < 0n ? -n : n, c).split(".");
  return (
    (n < 0n ? "−" : "") +
    symbols[c] +
    BigInt(a).toLocaleString("en-US") +
    "." +
    b
  );
}
const now = () => Date.now(),
  date = (t) =>
    new Date(t).toLocaleString("en-GB", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
function seed() {
  let log = [
    ["Send", "Amara Okafor", 0, -2250000, 0],
    ["Deposit", "Wallet funding", 1, 35000, 1],
    ["Bill", "Electricity", 0, -1250000, 3],
    ["Send", "Daniel Lee", 1, -7200, 0],
    ["Deposit", "Wallet funding", 0, 12500000, 1],
  ].map(([kind, label, c, n, cat], i) => ({
    kind,
    label,
    c,
    n: String(n),
    cat,
    time: now() - (i * 23 + 2) * 3600000,
    id: 5 - i,
  }));
  return {
    log,
    balances: [
      "75000000",
      "150000",
      "0",
      "0",
      "4500000",
      "250000000",
      "25000000",
    ],
    rates: [1, 1500, 1900, 1650, 97500000, 1500, 4800000].map((x) =>
      String(x * 1000000),
    ),
    stamp: 0,
    frozen: false,
  };
}
let raw = null,
  state,
  hidden = false,
  page = 0,
  base = 0,
  selected = -1;
try {
  raw = localStorage.getItem(key);
  if (!raw) {
    raw = JSON.stringify(seed());
    localStorage.setItem(key, raw);
  }
  state = JSON.parse(raw);
} catch {
  state = seed();
  warn("Browser storage is unavailable. Changes cannot be saved.");
}
function warn(s) {
  $("alert").hidden = false;
  $("alert").textContent = s;
}
function commit(next) {
  if (localStorage.getItem(key) !== raw)
    throw Error("This wallet changed. Reload before continuing.");
  let json = JSON.stringify(next);
  localStorage.setItem(key, json);
  raw = json;
  state = next;
  modal.close();
  render();
}
window.addEventListener("storage", (e) => {
  if (e.key === key || e.key === null) {
    modal.close();
    warn("Your wallet changed in another tab. Reload for the latest balances.");
  }
});
const bal = (c) => BigInt(state.balances[c]),
  rate = (c) => BigInt(state.rates[c]);
function convert(n, a, b) {
  let den = unit(a) * rate(b);
  return (n * rate(a) * unit(b) + den / 2n) / den;
}
const total = (c) => codes.reduce((v, _, i) => v + convert(bal(i), i, c), 0n);
const amount = (n, c) => (hidden ? "••••••" : money(n, c));
const coin = (c) =>
  '<span class="coin" style="--bg:' + colors[c] + '">' + symbols[c] + "</span>";
const rateLabel = () =>
  state.stamp ? "Quotes fetched " + date(state.stamp) : "Illustrative rates";
const btn = (name, ico, action, style = "") =>
  '<button type="button" class="' +
  style +
  '" data-click="' +
  action +
  '">' +
  (ico ? icon(ico) : "") +
  name +
  "</button>";
const link = (name, action) =>
  '<button type="button" class="link" data-click="' +
  action +
  '">' +
  name +
  icon("chevron-right") +
  "</button>";
const heading = (name, side = "") =>
  '<div class="heading"><h2>' + name + "</h2>" + side + "</div>";
function go(n, c = -1) {
  modal.close();
  page = n;
  selected = c;
  render();
  window.scrollTo(0, 0);
}
function show(title, body, submit, fn) {
  modal.innerHTML =
    "<form>" +
    heading(
      '<span id="heading">' + title + "</span>",
      '<button type="button" aria-label="Close" data-click="close">' +
        icon("x") +
        "</button>",
    ) +
    body +
    '<div class="error" role="alert"></div>' +
    (submit ? '<button class="solid wide">' + submit + "</button>" : "") +
    "</form>";
  modal.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    if (!fn) return;
    try {
      fn(Object.fromEntries(new FormData(e.target)));
    } catch (err) {
      modal.querySelector(".error").textContent = err.message;
    }
  };
  if (!modal.open) modal.showModal();
}
const fields = (pairs) =>
  '<div class="detail">' +
  pairs
    .map(
      ([a, b]) =>
        '<div class="spread"><p>' + a + "</p><b>" + esc(b) + "</b></div>",
    )
    .join("") +
  "</div>";
const art =
  '<svg class="art" viewBox="0 0 600 245" preserveAspectRatio="none" aria-hidden="true">' +
  Array.from(
    { length: 40 },
    (_, i) =>
      '<path d="M ' +
      (115 + i * 6) +
      " 270 Q " +
      (345 + i * 5) +
      " " +
      (245 - i * 6) +
      " " +
      (445 + i * 3) +
      " " +
      (145 - i * 4) +
      " T 660 " +
      (12 + i * 4) +
      '" fill="none" stroke="#cafb82" opacity="' +
      (0.08 + i * 0.006) +
      '" stroke-width="1"/>',
  ).join("") +
  "</svg>";
function hero() {
  return (
    '<section class="hero">' +
    art +
    '<div class="spread"><div class="flex muted">Total balance<button aria-label="Toggle balance visibility" data-click="toggleBalance">' +
    icon(hidden ? "eye-off" : "eye") +
    '</button></div><div class="currency"><select aria-label="Display currency" data-change="changeCurrency">' +
    option(codes.slice(0, 4), base) +
    "</select></div></div><h2>" +
    amount(total(base), base) +
    '</h2><div class="muted">Across 7 wallets · ' +
    rateLabel() +
    '</div><div class="actions">' +
    btn("Send", "arrow-up-right", "pay(0)") +
    btn("Deposit", "plus", "pay(1)") +
    btn("Swap", "arrow-left-right", "swapDialog()", "swap") +
    "</div></section>"
  );
}
function wallets(all = false) {
  return (
    "<section>" +
    heading("My wallets", all ? "" : link("View all", "go(1)")) +
    "<div>" +
    [0, 1, 4, 5, 6, 2, 3]
      .slice(0, all ? 7 : 4)
      .map(
        (c) =>
          '<button type="button" class="row" data-click="wallet(' +
          c +
          ')">' +
          coin(c) +
          '<div class="grow">' +
          codes[c] +
          "<small>" +
          names[c] +
          '</small></div><div class="end">' +
          amount(bal(c), c) +
          "</div>" +
          icon("chevron-right") +
          "</button>",
      )
      .join("") +
    "</div></section>"
  );
}
function wallet(c) {
  show(
    names[c],
    '<div class="big">' +
      amount(bal(c), c) +
      "</div><p>" +
      codes[c] +
      ' wallet</p><div class="actions" style="margin:20px 0">' +
      btn("Send", "arrow-up-right", "pay(0," + c + ")", "solid") +
      btn("Deposit", "plus", "pay(1," + c + ")", "secondary") +
      btn("Swap", "", "swapDialog(" + c + ")", "secondary") +
      "</div>" +
      link("Wallet activity", "go(2," + c + ")"),
  );
}
const txIcons = {
  Send: "arrow-up-right",
  Deposit: "arrow-down-left",
  Bill: "receipt-text",
  Airtime: "smartphone",
  Cashback: "plus",
  Swap: "arrow-left-right",
  Fee: "receipt-text",
};
function entries(list) {
  return (
    list
      .map(
        (t) =>
          '<button type="button" class="row" data-click="receipt(' +
          t.id +
          ')"><span class="round ' +
          (t.kind === "Bill" ? "orange" : t.kind === "Send" ? "purple" : "") +
          '">' +
          icon(txIcons[t.kind]) +
          '</span><div class="grow">' +
          esc(t.label) +
          "<small>" +
          t.kind +
          " · " +
          date(t.time) +
          '</small></div><div class="end ' +
          (BigInt(t.n) > 0 ? "plus" : "") +
          '">' +
          (!hidden && BigInt(t.n) > 0 ? "+" : "") +
          amount(t.n, t.c) +
          "<small>" +
          cats[t.cat] +
          "</small></div></button>",
      )
      .join("") || "<p>No matching transactions.</p>"
  );
}
function quick() {
  return (
    "<section>" +
    heading("Quick actions") +
    '<div class="quick">' +
    [
      ["Pay bills", "receipt-text", "pay(2)"],
      ["Airtime", "smartphone", "pay(3)"],
      ["Rates", "globe", "rates()"],
      ["Assistant", "sparkles", "assistant()"],
    ]
      .map(([s, i, a]) =>
        btn(s, "", a).replace(
          ">" + s,
          '><span class="round">' + icon(i) + "</span>" + s,
        ),
      )
      .join("") +
    "</div></section>"
  );
}
function swapBox(a = 0) {
  return (
    '<div class="box"><small>You pay</small><div class="spread"><input aria-label="Swap amount" id="qty" inputmode="decimal" value="' +
    (a === 0 ? "15000" : "1") +
    '" data-input="quote()"><select aria-label="From currency" id="from" data-change="quote()">' +
    option(codes, a) +
    '</select></div></div><button type="button" class="flip" aria-label="Reverse currencies" data-click="reverse()">' +
    icon("arrow-down-up") +
    '</button><div class="box"><small>You receive</small><div class="spread"><input id="out" aria-label="You receive" readonly><select id="to" aria-label="To currency" data-change="quote()">' +
    option(codes, a === 1 ? 0 : 1) +
    '</select></div></div><p class="quote" id="quote"></p><button type="button" class="solid wide" id="swap" data-click="doSwap()">Review swap</button>'
  );
}
function quote() {
  let a = +$("from").value,
    b = +$("to").value;
  $("swap").disabled = true;
  $("out").value = "";
  try {
    if (a === b) throw Error("Select two different currencies.");
    let n = parse($("qty").value, a),
      v = convert(n, a, b);
    if (!v) throw Error("Amount too small to convert.");
    $("out").value = decimal(v, b);
    let h = rate(a) > rate(b) ? a : b,
      l = h === a ? b : a;
    $("quote").textContent =
      "1 " +
      codes[h] +
      " = " +
      money(convert(unit(h), h, l), l) +
      " · " +
      rateLabel();
    if (n > bal(a)) throw Error("Insufficient " + codes[a] + " balance.");
    if (bal(b) + v > max) throw Error("Destination balance limit exceeded.");
    $("swap").disabled = false;
    return [a, b, n, v];
  } catch (e) {
    $("quote").textContent = e.message;
  }
}
function reverse() {
  let v = $("out").value;
  [$("from").value, $("to").value] = [$("to").value, $("from").value];
  if (v) $("qty").value = v;
  quote();
}
function swapDialog(c = 0) {
  if (page < 2) {
    modal.close();
    $("from").value = c;
    $("to").value = c === 1 ? 0 : 1;
    quote();
    $("qty").focus();
    $("qty").select();
    return;
  }
  show("Swap currencies", swapBox(c));
  quote();
}
function doSwap() {
  let r = quote();
  if (!r) return;
  let [a, b, n, v] = r;
  confirmTx("Swap " + codes[a] + " to " + codes[b], [
    entry("Swap", "To " + codes[b], a, -n, 6),
    entry("Swap", "From " + codes[a], b, v, 6),
  ]);
}
function entry(kind, label, c, n, cat) {
  return { kind, label, c, n: String(n), cat };
}
function pay(k, c = 0) {
  let kind = ["Send", "Deposit", "Bill", "Airtime"][k];
  if (state.frozen) return frozen();
  let dest = [
    "Recipient alias",
    "Deposit source",
    "Biller name",
    "Demo phone alias",
  ][k];
  show(
    ["Send money", "Deposit funds", "Pay a bill", "Buy airtime"][k],
    "<p>Only use fictional details. No real money moves.</p><label>Wallet<select name=c id=currency>" +
      option(k < 2 ? codes : ["NGN"], k < 2 ? c : 0) +
      "</select></label><label>" +
      dest +
      '<input required name=target maxlength=45 autocomplete=off placeholder="Demo name" ' +
      (k === 1 ? 'value="Wallet funding"' : "") +
      '></label><label>Amount<input required name=value inputmode=decimal placeholder="0.00"></label>' +
      (k === 0
        ? '<label>Demo transfer fee<input name=fee value="0" inputmode=decimal></label>'
        : k === 3
          ? "<p>3% cashback credited to your NGN wallet.</p>"
          : ""),
    "Review " + kind.toLowerCase(),
    (f) => {
      let c = +f.c,
        n = parse(f.value, c),
        label = f.target.trim();
      if (!label) throw Error("Enter a fictional name.");
      let lines = [entry(kind, label, c, k === 1 ? n : -n, [0, 1, 3, 4][k])];
      if (k === 0 && !/^0(\.0+)?$/.test(f.fee))
        lines.push(entry("Fee", "Transfer fee", c, -parse(f.fee, c), 7));
      if (k === 3) {
        let v = (3n * n + 50n) / 100n;
        if (v) lines.push(entry("Cashback", "Airtime cashback", 0, v, 5));
      }
      confirmTx(kind + " · " + esc(label), lines);
    },
  );
}
function frozen() {
  show(
    "Wallet frozen",
    "<p>Enable demo transactions in Settings to continue.</p>" +
      link("Settings", "go(4)"),
  );
}
function confirmTx(title, lines) {
  if (state.frozen) return frozen();
  let next = structuredClone(state),
    time = now(),
    ref = state.log.length + 1;
  for (let t of lines) {
    let n = BigInt(next.balances[t.c]) + BigInt(t.n);
    if (n < 0n)
      throw Error("Insufficient " + codes[t.c] + " balance including fees.");
    if (n > max) throw Error("Balance exceeds the wallet limit.");
    next.balances[t.c] = String(n);
    next.log.push({ ...t, id: next.log.length + 1, ref, time });
  }
  next.log.sort((a, b) => b.id - a.id);
  show(
    title,
    '<div class="notice">Demo transaction · No real funds</div>' +
      fields(
        lines
          .map((t) => [t.kind + " · " + codes[t.c], money(t.n, t.c)])
          .concat(
            [...new Set(lines.map((t) => t.c))].map((c) => [
              "New " + codes[c] + " balance",
              money(next.balances[c], c),
            ]),
          ),
      ),
    "Confirm demo transaction",
    () => {
      commit(next);
      receipt(ref);
    },
  );
}
function download(name, text) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function record(t) {
  return [
    "DEMO ONLY · No real payment",
    "APX-" + (t.ref || t.id),
    new Date(t.time).toISOString(),
    t.kind,
    t.label,
    codes[t.c],
    money(t.n, t.c),
    cats[t.cat],
  ];
}
function receipt(id) {
  let t = state.log.find((x) => x.id === id),
    ref = t.ref || id,
    list = state.log.filter((x) => (x.ref || x.id) === ref);
  show(
    "Demo receipt",
    '<div class="notice">Simulation only · Not proof of payment</div>' +
      fields([
        ["Reference", "APX-" + ref],
        ["Date", date(t.time)],
        ...list.map((x) => [esc(x.kind + " · " + x.label), money(x.n, x.c)]),
      ]) +
      "<label>Category · " +
      esc(t.kind) +
      "<select name=cat>" +
      option(cats, t.cat) +
      "</select></label><button type=button class=link id=dl>" +
      icon("download") +
      "Download receipt</button>",
    "Save category",
    (f) => {
      let next = structuredClone(state);
      next.log.find((x) => x.id === id).cat = +f.cat;
      commit(next);
    },
  );
  $("dl").onclick = () =>
    download(
      "DEMO-APX-" + ref + ".txt",
      list.map((x) => record(x).join("\n")).join("\n\n"),
    );
}
function filtered() {
  return state.log.filter(
    (t) =>
      (+$("filter").value === -1 || t.c === +$("filter").value) &&
      [t.label, t.kind, cats[t.cat], "APX-" + (t.ref || t.id)]
        .join(" ")
        .toLowerCase()
        .includes($("query").value.toLowerCase()),
  );
}
function filterRows() {
  $("feed").innerHTML = entries(filtered());
}
function csv() {
  download(
    "Apex-demo.csv",
    "Demo,Reference,Date,Type,Description,Currency,Amount,Category\r\n" +
      filtered()
        .map((x) =>
          record(x)
            .map(
              (v) =>
                '"' +
                (/^[\s]*[=+@-]/.test(v) ? "'" : "") +
                v.replaceAll('"', '""') +
                '"',
            )
            .join(","),
        )
        .join("\r\n"),
  );
}
function rates() {
  show(
    "Exchange rates",
    "<p>NGN per unit · " +
      rateLabel() +
      "</p>" +
      fields(
        codes
          .slice(1)
          .map((v, i) => [v, money(convert(unit(i + 1), i + 1, 0), 0)]),
      ) +
      '<p id=rateInfo>Refresh requests public rates from ExchangeRate-API and CoinGecko. No wallet data is sent.</p><br><button type=button class="solid wide" id=refresh data-click="refreshRates()">Refresh quotes</button>',
  );
}
let retryAfter = 0;
let retryReason = "Rate limit reached";
async function readQuote(response) {
  const raw = response.headers.get("Retry-After");
  if (response.status === 429 || (response.status === 503 && raw !== null)) {
    const now = Date.now();
    const delay = raw && /^\d+$/.test(raw) ? Number(raw) * 1000 : Date.parse(raw) - now;
    // Even an unusually large numeric header must not disable quotes indefinitely.
    const bounded = Math.min(86400000, Math.max(60000, Number.isNaN(delay) ? 60000 : delay));
    const next = now + bounded;
    if (next >= retryAfter) {
      retryAfter = next;
      retryReason = response.status === 429 ? "Rate limit reached" : "Quote service temporarily unavailable";
    }
  }
  if (!response.ok) throw Error("Quote provider unavailable");
  return response.json();
}
function quoteCooldownMessage() {
  const seconds = Math.ceil((retryAfter - Date.now()) / 1000);
  return seconds > 0 ? retryReason + ". Try again in " + seconds + " seconds." : "";
}
async function refreshRates() {
  let b = $("refresh"),
    info = $("rateInfo");
  const cooldown = quoteCooldownMessage();
  if (cooldown) {
    info.textContent = cooldown;
    return;
  }
  b.disabled = true;
  info.textContent = "Fetching public quotes…";
  try {
    let [fiat, crypto] = document.body.dataset.quotes
      ? await fetch("/quotes", { signal: AbortSignal.timeout(12000) }).then(
          readQuote,
        )
      : await Promise.allSettled(
          [
            "https://open.er-api.com/v6/latest/USD",
            "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,tether&vs_currencies=ngn",
          ].map(async (u) => {
            let r = await fetch(u, {
              signal: AbortSignal.timeout(9000),
              credentials: "omit",
              referrerPolicy: "no-referrer",
            });
            return readQuote(r);
          }),
        ).then((results) => {
          // Wait for both requests before showing the longest reported cooldown.
          if (results.some((result) => result.status === "rejected")) throw Error("Quote provider unavailable");
          return results.map((result) => result.value);
        });
    const inputs = [fiat.rates.NGN, fiat.rates.GBP, fiat.rates.EUR,
      crypto.bitcoin.ngn, crypto.tether.ngn, crypto.ethereum.ngn];
    if (fiat.base_code !== "USD" || inputs.some(v => !Number.isFinite(v) || v <= 0))
      throw Error("Invalid provider data");
    let f = fiat.rates,
      values = [
        1,
        f.NGN,
        f.NGN / f.GBP,
        f.NGN / f.EUR,
        crypto.bitcoin.ngn,
        crypto.tether.ngn,
        crypto.ethereum.ngn,
      ];
    let rates = values.map((v) => {
      let n = Math.round(v * 1e6);
      if (!Number.isSafeInteger(n) || n <= 0) throw Error();
      return String(n);
    });
    if (!b.isConnected || !modal.open) return;
    commit({ ...state, rates, stamp: now() });
    show(
      "Quotes refreshed",
      "<p>Wallet units are unchanged. Rates are indicative and may be delayed.</p>",
    );
  } catch {
    info.textContent =
      ["Refresh unavailable.", quoteCooldownMessage(), "Your previous rates and balances are unchanged."].filter(Boolean).join(" ");
    b.disabled = false;
  }
}
function assistant() {
  show(
    "Wallet assistant",
    '<p>Offline answers from this demo ledger.</p><label>Question<input id=ask placeholder="Balance, spending, or last transaction"></label><div id=answer class=box>Ask about balance, spending, recent activity or rates.</div><br>',
    "Ask assistant",
    () => {
      let q = $("ask").value.toLowerCase(),
        t = state.log[0];
      $("answer").textContent = /balance|worth/.test(q)
        ? "Total estimated value: " +
          amount(total(base), base) +
          " · " +
          rateLabel()
        : /spend|spent|expense/.test(q)
          ? "Recorded debits excluding swaps: " +
            amount(
              expenses().reduce((a, b) => a + b, 0n),
              base,
            )
          : /last|recent/.test(q)
            ? t.kind + " · " + t.label + " · " + amount(t.n, t.c)
            : /rate/.test(q)
              ? "1 USD = " + money(convert(100n, 1, 0), 0) + " · " + rateLabel()
              : "Try “What is my balance?” or “How much did I spend?”";
    },
  );
}
function expenses() {
  return cats.map((_, i) =>
    state.log.reduce(
      (s, t) =>
        s +
        (t.cat === i && BigInt(t.n) < 0n && t.kind !== "Swap"
          ? convert(-BigInt(t.n), t.c, base)
          : 0n),
      0n,
    ),
  );
}
function updateScenario() {
  let [u, v, r, s, m] = [
    [45000, 150, 1.8, 40000, 15000],
    [180000, 200, 2, 120000, 60000],
    [450000, 280, 2.2, 350000, 180000],
  ][+$("scenario").value];
  let rev = (u * v * r) / 100 + s + m,
    usd = (x) => "$" + x.toLocaleString("en-US");
  $("projection").innerHTML =
    fields([
      ["Active users", u.toLocaleString("en-US")],
      ["Volume per user", usd(v)],
      ["Commission", r + "%"],
      ["Subscriptions + merchants", usd(s + m)],
      ["Monthly revenue", usd(rev)],
      ["Six-month projection", usd(rev * 6)],
    ]) + "<small>Assumes constant activity. Monthly target $500,000.</small>";
}
function settings() {
  return (
    "<section>" +
    heading("Demo settings") +
    "<p>Fictional balances and activity, stored on this device. No bank account is connected. Do not enter personal or payment information.</p><br><div class=actions>" +
    btn(
      state.frozen ? "Unfreeze wallet" : "Freeze wallet",
      "snowflake",
      "freeze()",
      "solid",
    ) +
    btn("Public rates", "globe", "rates()", "secondary") +
    btn("Wallet assistant", "sparkles", "assistant()", "secondary") +
    btn("Reset demo", "refresh-cw", "resetDemo()", "danger") +
    "</div></section>"
  );
}
function freeze() {
  show(
    state.frozen ? "Unfreeze wallet?" : "Freeze wallet?",
    "<p>This affects all simulated payments, deposits and swaps. It is a demo control only.</p><br>",
    "Confirm",
    () => commit({ ...state, frozen: !state.frozen }),
  );
}
function resetDemo() {
  show(
    "Reset demo?",
    "<p>All local transactions and settings will be replaced with the example data.</p><br>",
    "Reset permanently",
    () => {
      commit(seed());
      hidden = false;
      base = 0;
      go(0);
    },
  );
}
function render() {
  $("nav").innerHTML = pages
    .map((p, i) =>
      btn(
        "<span>" + p + "</span>",
        navicons[i],
        "go(" + i + ")",
        page === i ? "active" : "",
      ),
    )
    .join("");
  $("aux").innerHTML =
    '<div class="help">' +
    icon("sparkles") +
    "<h3>Wallet assistant</h3><p>Ask about your spending or balances.</p>" +
    link("Ask a question", "assistant()") +
    "</div>" +
    btn(
      "<span>" + (state.frozen ? "Unfreeze" : "Freeze wallet") + "</span>",
      "snowflake",
      "freeze()",
    );
  $("title").textContent =
    page === 0 && innerWidth <= 790 ? "Apex Pay" : pages[page];
  let body = "";
  if (page === 0)
    body =
      '<div class="layout"><div class="stack">' +
      hero() +
      quick() +
      "<section>" +
      heading("Recent activity", link("View all", "go(2)")) +
      "<div>" +
      entries(state.log.slice(0, 5)) +
      '</div></section></div><div class="stack"><section>' +
      heading("Currency swap", link("Rates", "rates()")) +
      swapBox() +
      "</section>" +
      wallets() +
      "</div></div>";
  if (page === 1)
    body =
      '<div class="layout">' +
      wallets(true) +
      "<div class=stack><section>" +
      heading("Currency swap", link("Rates", "rates()")) +
      swapBox() +
      "</section>" +
      quick() +
      "</div></div>";
  if (page === 2)
    body =
      '<section><div class=tabs><input type=search id=query aria-label="Search activity" placeholder="Search activity" data-input="filterRows()"><select id=filter aria-label="Wallet filter" data-change="filterRows()"><option value="-1">All wallets</option>' +
      option(codes, selected) +
      "</select>" +
      btn("Export CSV", "download", "csv()", "secondary") +
      "</div><div id=feed></div></section>";
  if (page === 3) {
    let vals = expenses(),
      sum = vals.reduce((a, b) => a + b, 0n);
    body =
      "<div class=layout><section>" +
      heading("Spending by category") +
      "<div class=big>" +
      amount(sum, base) +
      "</div><small>All demo debits excluding swaps · " +
      rateLabel() +
      "</small>" +
      vals
        .map((v, i) =>
          v
            ? "<br><div class=spread>" +
              cats[i] +
              "<b>" +
              amount(v, base) +
              '</b></div><div class=bar><i style="width:' +
              Number((v * 10000n) / sum) / 100 +
              '%"></i></div>'
            : "",
        )
        .join("") +
      "</section><section>" +
      heading("Business scenarios") +
      '<p>Hypothetical projections, separate from your wallet.</p><label>Growth scenario<select id=scenario data-change="updateScenario()">' +
      option(["Conservative", "Base", "Aggressive"], 1) +
      "</select></label><div id=projection></div></section></div>";
  }
  if (page === 4) body = settings();
  $("content").innerHTML =
    (state.frozen
      ? "<div class=notice>Wallet frozen. Transactions are paused.</div>"
      : "") + body;
  if (page < 2) quote();
  if (page === 2) filterRows();
  if (page === 3) updateScenario();
}
render();

// Dispatch only known UI actions. No attribute is executed as JavaScript.
const controls = new Map(Object.entries({
  go, pay, wallet, receipt, swapDialog, rates, assistant, reverse, doSwap,
  refreshRates, freeze, resetDemo, csv, quote, filterRows, updateScenario,
  close:()=>modal.close(),
  toggleBalance:()=>{hidden=!hidden;render()}
}));
for(const kind of ["click","change","input"]){
  document.addEventListener(kind,event=>{
    const target=event.target.closest("[data-"+kind+"]");
    if(!target)return;
    const command=target.dataset[kind];
    if(command==="changeCurrency"){base=Number(target.value);render();return}
    const parts=/^([a-zA-Z]+)(?:\((\d+(?:,\d+)?)?\))?$/.exec(command);
    if(!parts)return;
    const args=parts[2]?parts[2].split(",").map(Number):[];
    controls.get(parts[1])?.(...args);
  });
}
