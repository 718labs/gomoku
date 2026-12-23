import "./pwa.js?v=20261223-gomo001";
import {
  SIZE, EMPTY, BLACK, WHITE,
  createGame, applyMove, undo, stoneCounts, notation, serialize, deserialize,
} from "./engine.js";

const SAVE_KEY = "gomoku-save-v1";
const PREFS_KEY = "gomoku-prefs-v1";
const STATS_KEY = "gomoku-stats-v1";
const THEMES = ["dark", "felt", "light"];
const HOSHI = new Set(["3,3", "3,11", "11,3", "11,11", "7,7", "3,7", "7,3", "7,11", "11,7"]);

const $ = (id) => document.getElementById(id);
const boardEl = $("board");
const cellsEl = $("cells");

let state = createGame();
let countedResult = null; // "black" | "white" | "draw" once stats recorded
let prefs = { names: { black: "Black", white: "White" }, theme: "dark", sound: true };
let stats = { games: 0, blackWins: 0, whiteWins: 0, draws: 0 };

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch { return fallback; }
}
function saveJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

// --- Sound (Web Audio, no assets) ---
let audioCtx = null;
function tone(freq, dur = 0.09, type = "sine", gain = 0.12, delay = 0) {
  if (!prefs.sound) return;
  try {
    audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch {}
}
const sounds = {
  place: (color) => tone(color === BLACK ? 320 : 440, 0.08, "triangle", 0.16),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, "sine", 0.14, i * 0.11)),
  draw: () => [392, 392].forEach((f, i) => tone(f, 0.14, "sine", 0.12, i * 0.14)),
  undo: () => tone(240, 0.07, "sine", 0.08),
};

// --- Board cells (built once; Pointer Events unify mouse/trackpad/touch/pen) ---
const cellEls = [];
for (let row = 0; row < SIZE; row++) {
  for (let col = 0; col < SIZE; col++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cell empty";
    btn.dataset.row = row;
    btn.dataset.col = col;
    btn.setAttribute("role", "gridcell");
    btn.setAttribute("aria-label", notation(row, col) + " empty");
    if (HOSHI.has(row + "," + col)) {
      const dot = document.createElement("span");
      dot.className = "hoshi";
      btn.appendChild(dot);
    }
    const ghost = document.createElement("span");
    ghost.className = "ghost";
    btn.appendChild(ghost);
    btn.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      play(row, col);
    });
    btn.addEventListener("keydown", (event) => {
      const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        play(row, col);
      } else if (moves[event.key]) {
        event.preventDefault();
        const [dr, dc] = moves[event.key];
        const r = Math.min(SIZE - 1, Math.max(0, row + dr));
        const c = Math.min(SIZE - 1, Math.max(0, col + dc));
        cellEls[r * SIZE + c].focus();
      }
    });
    cellsEl.appendChild(btn);
    cellEls.push(btn);
  }
}

function nameOf(color) {
  return (color === BLACK ? prefs.names.black : prefs.names.white) || (color === BLACK ? "Black" : "White");
}

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.hidden = true; }, 2400);
}

function recordStats(result, delta) {
  stats.games += delta;
  if (result === "black") stats.blackWins += delta;
  else if (result === "white") stats.whiteWins += delta;
  else if (result === "draw") stats.draws += delta;
  saveJSON(STATS_KEY, stats);
}

function resultOf(s) {
  if (s.winner === BLACK) return "black";
  if (s.winner === WHITE) return "white";
  if (s.draw) return "draw";
  return null;
}

function play(row, col) {
  const next = applyMove(state, row, col);
  if (!next) return;
  state = next;
  sounds.place(state.history[state.history.length - 1].color);
  const result = resultOf(state);
  if (result && !countedResult) {
    countedResult = result;
    recordStats(result, +1);
    if (result === "draw") sounds.draw(); else sounds.win();
  }
  persist();
  render();
}

function persist() {
  saveJSON(SAVE_KEY, { game: serialize(state), countedResult });
}

function render() {
  const last = state.history[state.history.length - 1];
  const winSet = new Set(state.winLine.map((p) => p.row + "," + p.col));
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const el = cellEls[row * SIZE + col];
      const value = state.board[row][col];
      el.classList.toggle("empty", value === EMPTY);
      el.classList.toggle("last", !!last && last.row === row && last.col === col);
      el.classList.toggle("win", winSet.has(row + "," + col));
      let stone = el.querySelector(".stone");
      if (value === EMPTY) {
        stone?.remove();
        el.setAttribute("aria-label", notation(row, col) + " empty");
      } else {
        const cls = "stone " + (value === BLACK ? "black" : "white");
        if (!stone) {
          stone = document.createElement("span");
          el.appendChild(stone);
        }
        if (stone.className !== cls) stone.className = cls;
        el.setAttribute("aria-label", notation(row, col) + (value === BLACK ? " black" : " white"));
      }
    }
  }

  const counts = stoneCounts(state);
  $("score-black").textContent = counts.black;
  $("score-white").textContent = counts.white;
  const over = !!resultOf(state);
  boardEl.dataset.turn = state.turn === BLACK ? "black" : "white";
  boardEl.dataset.over = String(over);
  $("card-black").classList.toggle("active", !over && state.turn === BLACK);
  $("card-white").classList.toggle("active", !over && state.turn === WHITE);
  $("turn-label").textContent = over
    ? state.draw ? "Draw" : nameOf(state.winner) + " wins"
    : nameOf(state.turn) + " to move";
  $("undo-btn").disabled = state.history.length === 0;

  // History in move pairs.
  const historyEl = $("history");
  historyEl.innerHTML = "";
  for (let i = 0; i < state.history.length; i += 2) {
    const li = document.createElement("li");
    const pair = document.createElement("span");
    pair.className = "pair";
    const b = state.history[i];
    const w = state.history[i + 1];
    pair.innerHTML =
      '<span class="mv-black">' + notation(b.row, b.col) + "</span>" +
      (w ? '<span class="mv-white">' + notation(w.row, w.col) + "</span>" : "");
    li.appendChild(pair);
    historyEl.appendChild(li);
  }
  $("move-count").textContent = state.history.length ? "(" + state.history.length + ")" : "";
  historyEl.scrollTop = historyEl.scrollHeight;

  // Game-over overlay.
  const overlay = $("over-overlay");
  if (over && !render.reviewing) {
    $("over-title").textContent = state.draw ? "Draw" : nameOf(state.winner) + " wins!";
    $("over-detail").textContent = state.draw
      ? "The board is full with no five in a row."
      : "Five in a row in " + state.history.length + " moves.";
    overlay.hidden = false;
  } else {
    overlay.hidden = true;
  }
}
render.reviewing = false;

function newGame() {
  state = createGame();
  countedResult = null;
  render.reviewing = false;
  persist();
  render();
}

// --- Controls ---
$("undo-btn").addEventListener("click", () => {
  if (state.history.length === 0) return;
  if (countedResult) {
    recordStats(countedResult, -1); // un-count a finished game
    countedResult = null;
  }
  state = undo(state);
  render.reviewing = false;
  sounds.undo();
  persist();
  render();
});
$("restart-btn").addEventListener("click", () => { newGame(); toast("New game — " + nameOf(BLACK) + " to move"); });
$("rematch-btn").addEventListener("click", newGame);
$("review-btn").addEventListener("click", () => { render.reviewing = true; render(); });

for (const color of ["black", "white"]) {
  $("name-" + color).addEventListener("input", (event) => {
    prefs.names[color] = event.target.value.trim();
    saveJSON(PREFS_KEY, prefs);
    render();
  });
}

$("theme-btn").addEventListener("click", () => {
  const next = THEMES[(THEMES.indexOf(prefs.theme) + 1) % THEMES.length];
  prefs.theme = next;
  document.documentElement.dataset.theme = next;
  saveJSON(PREFS_KEY, prefs);
  toast("Theme: " + next);
});
$("sound-btn").addEventListener("click", () => {
  prefs.sound = !prefs.sound;
  $("sound-btn").setAttribute("aria-pressed", String(prefs.sound));
  saveJSON(PREFS_KEY, prefs);
  toast(prefs.sound ? "Sound on" : "Sound off");
  if (prefs.sound) sounds.place(BLACK);
});
$("rules-btn").addEventListener("click", () => $("rules-dialog").showModal());
$("stats-btn").addEventListener("click", () => {
  $("stats-body").innerHTML =
    '<dl class="stats-grid">' +
    "<dt>Games finished</dt><dd>" + stats.games + "</dd>" +
    "<dt>" + nameOf(BLACK) + " (Black) wins</dt><dd>" + stats.blackWins + "</dd>" +
    "<dt>" + nameOf(WHITE) + " (White) wins</dt><dd>" + stats.whiteWins + "</dd>" +
    "<dt>Draws</dt><dd>" + stats.draws + "</dd>" +
    "</dl>";
  $("stats-dialog").showModal();
});
document.querySelectorAll("[data-close]").forEach((btn) =>
  btn.addEventListener("click", () => btn.closest("dialog").close())
);

// --- Init: prefs, stats, saved game ---
prefs = loadJSON(PREFS_KEY, prefs);
prefs.names = { black: "Black", white: "White", ...(prefs.names || {}) };
stats = loadJSON(STATS_KEY, stats);
document.documentElement.dataset.theme = THEMES.includes(prefs.theme) ? prefs.theme : "dark";
$("name-black").value = prefs.names.black;
$("name-white").value = prefs.names.white;
$("sound-btn").setAttribute("aria-pressed", String(prefs.sound));

const saved = loadJSON(SAVE_KEY, null);
if (saved && saved.game) {
  const restored = deserialize(saved.game);
  if (restored && restored.history.length > 0) {
    state = restored;
    countedResult = saved.countedResult ?? resultOf(state);
    if (resultOf(state)) render.reviewing = true; // don't re-pop overlay on reload
  }
}
render();
