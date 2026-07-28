const KEY = "mqv4";
let s = load();
const $ = (id) => document.getElementById(id);

function load() {
  try {
    const cur = JSON.parse(localStorage.getItem(KEY) || "null");
    if (cur && Array.isArray(cur.items)) return cur;
    // one-time migration from the previous version, so nothing is lost
    const old = JSON.parse(localStorage.getItem("mqv3") || "null");
    if (old && Array.isArray(old.items)) return old;
  } catch {}
  return { budget: "", items: [] };
}

function persist() { localStorage.setItem(KEY, JSON.stringify(s)); }
function num(v) { return Number(String(v).replace(/[^0-9.]/g, "")) || 0; }
function money(n) { return "$" + (Number(n) || 0).toFixed(2); }

// --- Summary numbers only. Never touches the list DOM, so it is safe to call while typing. ---
function updateSummary() {
  let planned = 0, spent = 0;
  s.items.forEach((it) => {
    const amt = num(it.amount);
    if (it.done) spent += amt; else planned += amt;
  });
  const available = num(s.budget);
  $("leftover").textContent = money(available - spent); // Left Over = Available − Spent (planning never reduces it)
  $("planned").textContent = money(planned);
  $("spent").textContent = money(spent);
}

// --- Build a single card. Handlers update state in place and never rebuild the list. ---
function makeCard(it, i) {
  const card = document.createElement("div");
  card.className = "card item" + (it.done ? " done" : "");

  const top = document.createElement("div");
  top.className = "top";

  const check = document.createElement("label");
  check.className = "check";
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.checked = it.done;
  cb.setAttribute("aria-label", "Mark " + (it.name || "purchase") + " as bought");
  const box = document.createElement("span");
  box.className = "box";
  box.textContent = "\u2713";
  check.append(cb, box);

  const name = document.createElement("input");
  name.className = "name";
  name.value = it.name;
  name.placeholder = "Purchase";
  name.setAttribute("aria-label", "Purchase name");

  top.append(check, name);

  const amountLine = document.createElement("div");
  amountLine.className = "amountline";
  const dollar = document.createElement("span");
  dollar.className = "dollar";
  dollar.textContent = "$";
  const amount = document.createElement("input");
  amount.className = "amount";
  amount.inputMode = "decimal";
  amount.value = it.amount;
  amount.placeholder = "0.00";
  amount.setAttribute("aria-label", "Amount");
  amountLine.append(dollar, amount);

  const actions = document.createElement("div");
  actions.className = "actions";
  const up = document.createElement("button");
  up.type = "button"; up.className = "prio"; up.textContent = "\u2191 Higher";
  const down = document.createElement("button");
  down.type = "button"; down.className = "prio"; down.textContent = "\u2193 Lower";
  const del = document.createElement("button");
  del.type = "button"; del.className = "prio prio--del"; del.textContent = "Remove";
  actions.append(up, down, del);

  card.append(top, amountLine, actions);

  // Checkbox: toggle in place — no rebuild.
  cb.addEventListener("change", () => {
    it.done = cb.checked;
    card.classList.toggle("done", it.done);
    persist();
    updateSummary();
  });
  // Text edits: update data + totals only — the card is left untouched, so focus is never lost.
  name.addEventListener("input", (e) => { it.name = e.target.value; persist(); });
  amount.addEventListener("input", (e) => { it.amount = e.target.value; persist(); updateSummary(); });

  up.addEventListener("click", () => move(i, -1));
  down.addEventListener("click", () => move(i, 1));
  del.addEventListener("click", () => {
    const label = it.name.trim() || "this item";
    if (confirm("Remove " + label + " from the queue?")) {
      s.items.splice(i, 1);
      persist();
      renderList();
    }
  });

  return card;
}

function renderList() {
  const list = $("list");
  list.innerHTML = "";
  s.items.forEach((it, i) => list.appendChild(makeCard(it, i)));
  $("empty").hidden = s.items.length !== 0;
  $("clearAll").hidden = s.items.length === 0;
  updateSummary();
}

function move(i, d) {
  const j = i + d;
  if (j < 0 || j >= s.items.length) return;
  [s.items[i], s.items[j]] = [s.items[j], s.items[i]];
  persist();
  renderList(); // reorder is a deliberate tap, never mid-typing, so a rebuild here is fine
}

$("budget").addEventListener("input", (e) => { s.budget = e.target.value; persist(); updateSummary(); });

$("clearAll").addEventListener("click", () => {
  if (s.items.length === 0) return;
  const n = s.items.length;
  if (confirm("Clear the whole queue? This removes all " + n + " item" + (n === 1 ? "" : "s") + ". Your Available to Spend stays.")) {
    s.items = [];
    persist();
    renderList();
  }
});

$("addBtn").addEventListener("click", () => {
  const n = $("newName").value.trim();
  if (!n) { $("newName").focus(); return; }
  s.items.push({ name: n, amount: $("newAmount").value.trim() || "", done: false });
  $("newName").value = "";
  $("newAmount").value = "";
  persist();
  renderList();
  $("newName").focus();
});

// Enter to move along quickly
$("newName").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("newAmount").focus(); } });
$("newAmount").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("addBtn").click(); } });

$("budget").value = s.budget;
renderList();
