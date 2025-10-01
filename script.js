
const STORAGE_KEY = "harpenden-u13s-selector-glitch-v1";

const state = {
  players: {}, // id -> {id, name, role}
  pools: { forward: [], back: [] }, // arrays of ids
  teams: { A: {}, B: {}, Dev: {} }, // slot -> id
  na: []
};

function makeId(name) {
  return "p_" + Math.random().toString(36).slice(2, 9);
}

function initPlayers() {
  const defaults = window.DEFAULT_PLAYERS || [];
  for (const name of defaults) {
    const id = makeId(name);
    state.players[id] = { id, name, role: "forward" };
    state.pools.forward.push(id);
  }
}

function makeEmptySlots(target) {
  for (let i = 1; i <= 14; i++) target[String(i)] = null;
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function load() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return false;
  try {
    const data = JSON.parse(raw);
    if (!data || !data.players) return false;
    Object.assign(state, data);
    return true;
  } catch { return false; }
}

function reset() {
  state.players = {};
  state.pools = { forward: [], back: [] };
  state.teams = { A: {}, B: {}, Dev: {} };
  makeEmptySlots(state.teams.A);
  makeEmptySlots(state.teams.B);
  makeEmptySlots(state.teams.Dev);
  state.na = [];
  initPlayers();
  save();
  render();
}

function ensureUniquePlacement(id) {
  // remove from pools
  state.pools.forward = state.pools.forward.filter(x => x !== id);
  state.pools.back = state.pools.back.filter(x => x !== id);
  // remove from teams
  for (const t of ["A","B","Dev"]) {
    for (const k of Object.keys(state.teams[t])) {
      if (state.teams[t][k] === id) state.teams[t][k] = null;
    }
  }
  // remove from NA
  state.na = state.na.filter(x => x !== id);
}

function playerEl(player) {
  const el = document.createElement("div");
  el.className = "player";
  el.draggable = true;
  el.id = player.id;
  el.dataset.playerId = player.id;
  el.innerHTML = `<span class="name">${player.name}</span><button class="remove" title="Send back to pool">✕</button>`;
  el.addEventListener("dragstart", (e) => {
    e.dataTransfer.setData("text/plain", player.id);
  });
  el.querySelector(".remove").addEventListener("click", () => {
    ensureUniquePlacement(player.id);
    // send back to its role pool
    const role = state.players[player.id].role || "forward";
    state.pools[role].push(player.id);
    save(); render();
  });
  return el;
}

function dropzone(el, onDrop) {
  el.addEventListener("dragover", (e) => { e.preventDefault(); el.classList.add("over"); });
  el.addEventListener("dragleave", () => el.classList.remove("over"));
  el.addEventListener("drop", (e) => {
    e.preventDefault();
    el.classList.remove("over");
    const id = e.dataTransfer.getData("text/plain");
    if (!id) return;
    onDrop(id);
    save(); render();
  });
}

function renderPools() {
  const f = document.getElementById("pool-forward");
  const b = document.getElementById("pool-back");
  f.innerHTML = ""; b.innerHTML = "";
  for (const id of state.pools.forward) f.appendChild(playerEl(state.players[id]));
  for (const id of state.pools.back) b.appendChild(playerEl(state.players[id]));
  dropzone(f, (id) => { ensureUniquePlacement(id); state.players[id].role = "forward"; state.pools.forward.push(id); });
  dropzone(b, (id) => { ensureUniquePlacement(id); state.players[id].role = "back"; state.pools.back.push(id); });
}

function renderNA() {
  const na = document.getElementById("not-available");
  na.innerHTML = "";
  for (const id of state.na) na.appendChild(playerEl(state.players[id]));
  dropzone(na, (id) => { ensureUniquePlacement(id); state.na.push(id); });
}

function renderTeam(key) {
  const root = document.getElementById("team-" + key);
  root.innerHTML = "";
  for (let i = 1; i <= 14; i++) {
    const slot = document.createElement("div");
    slot.className = "slot";
    const n = document.createElement("div"); n.className = "n"; n.textContent = String(i);
    const holder = document.createElement("div"); holder.className = "holder"; holder.id = `slot-${key}-${i}`;
    const pid = state.teams[key][String(i)];
    if (pid) holder.appendChild(playerEl(state.players[pid])); else holder.textContent = "Drop player";
    dropzone(holder, (id) => { ensureUniquePlacement(id); state.teams[key][String(i)] = id; });
    slot.appendChild(n); slot.appendChild(holder);
    root.appendChild(slot);
  }
}

function render() {
  renderPools();
  renderNA();
  renderTeam("A");
  renderTeam("B");
  renderTeam("Dev");
}

function setupUI() {
  document.getElementById("addBtn").addEventListener("click", () => {
    const name = document.getElementById("newName").value.trim();
    const role = document.getElementById("newRole").value;
    if (!name) return;
    const id = makeId(name);
    state.players[id] = { id, name, role };
    state.pools[role].push(id);
    document.getElementById("newName").value = "";
    save(); render();
  });
  document.getElementById("exportBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {type:"application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "harpenden-u13s-teams.json"; a.click();
    URL.revokeObjectURL(url);
  });
  document.getElementById("importFile").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        Object.assign(state, data);
        save(); render();
      } catch(err) { alert("Invalid JSON"); }
    };
    reader.readAsText(file);
  });
  document.getElementById("resetBtn").addEventListener("click", () => {
    if (confirm("Reset to default player list?")) reset();
  });
}

(function main() {
  makeEmptySlots(state.teams.A);
  makeEmptySlots(state.teams.B);
  makeEmptySlots(state.teams.Dev);
  if (!load()) { initPlayers(); save(); }
  setupUI();
  render();
})();
