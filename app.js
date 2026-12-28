let BOARDS = [];
let currentBoard = null;
let activeCategory = "Todas";
let placed = {};
let selectedColor = null;
let combo = 0;
let zoom = 1;
let soundOn = true;
let audioCtx = null;
let isDragging = false;

const canvas = document.getElementById("diamond-canvas");
const ctx = canvas.getContext("2d");

function storageKey(boardId) {
  return `diamond_pastel_v2_${boardId}`;
}

function loadPlaced(boardId) {
  try {
    const raw = localStorage.getItem(storageKey(boardId));
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function savePlaced() {
  if (!currentBoard) return;
  try {
    localStorage.setItem(storageKey(currentBoard.id), JSON.stringify(placed));
  } catch (e) {}
}

// Utilidad para convertir hex a rgba suave
function hexToRgba(hex, alpha) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Audio sintetizado con Web Audio API
function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
}

function playClick(stepCombo) {
  if (!soundOn) return;
  ensureAudio();
  const now = audioCtx.currentTime;
  const baseFreq = 460 + Math.min(stepCombo, 10) * 32;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(baseFreq, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.22, now + 0.055);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.14, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}

function playBurst() {
  if (!soundOn) return;
  ensureAudio();
  const now = audioCtx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + i * 0.06);
    gain.gain.setValueAtTime(0.001, now + i * 0.06);
    gain.gain.exponentialRampToValueAtTime(0.16, now + i * 0.06 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.34);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now + i * 0.06);
    osc.stop(now + i * 0.06 + 0.35);
  });
}

function playWrong() {
  if (!soundOn) return;
  ensureAudio();
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(190, now);
  osc.frequency.linearRampToValueAtTime(140, now + 0.11);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.13);
}

function showBurstLabel(text) {
  const layer = document.getElementById("fx-layer");
  const el = document.createElement("div");
  el.className = "burst-label";
  el.textContent = text;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function triggerDopamine(message) {
  playBurst();
  showBurstLabel(message);
  if (typeof confetti === "function") {
    confetti({
      particleCount: 55,
      spread: 72,
      origin: { y: 0.58 },
      colors: ["#7fa99b", "#e07a5f", "#f2cc8f", "#6ec1e4", "#ffc8dd"]
    });
  }
}

function getBoardStats(board = currentBoard, map = placed) {
  let total = 0;
  let done = 0;
  const perColorTotal = {};
  const perColorDone = {};

  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      const code = String(board.grid[r][c]);
      if (code === "0") continue;
      total++;
      perColorTotal[code] = (perColorTotal[code] || 0) + 1;
      if (map[`${r},${c}`]) {
        done++;
        perColorDone[code] = (perColorDone[code] || 0) + 1;
      }
    }
  }
  return { total, done, perColorTotal, perColorDone };
}

// Dibuja una miniatura de cualquier lámina desde el JSON
function drawThumbnail(targetCanvas, board) {
  const tctx = targetCanvas.getContext("2d");
  const w = targetCanvas.width;
  const h = targetCanvas.height;
  tctx.clearRect(0, 0, w, h);
  const cw = w / board.cols;
  const ch = h / board.rows;
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      const code = String(board.grid[r][c]);
      if (code === "0") continue;
      const info = board.palette[code];
      tctx.fillStyle = info ? info.hex : "#ccc";
      tctx.beginPath();
      tctx.arc(c * cw + cw / 2, r * ch + ch / 2, Math.min(cw, ch) * 0.44, 0, Math.PI * 2);
      tctx.fill();
    }
  }
}

function renderCategoryTabs() {
  const tabsEl = document.getElementById("category-tabs");
  const cats = ["Todas", ...new Set(BOARDS.map(b => b.category))];
  tabsEl.innerHTML = "";
  cats.forEach(cat => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cat-tab" + (activeCategory === cat ? " active" : "");
    btn.textContent = cat;
    btn.addEventListener("click", () => {
      activeCategory = cat;
      renderCategoryTabs();
      renderGalleryList();
    });
    tabsEl.appendChild(btn);
  });
}

function renderGalleryList() {
  const listEl = document.getElementById("gallery-list");
  listEl.innerHTML = "";
  const filtered = activeCategory === "Todas"
    ? BOARDS
    : BOARDS.filter(b => b.category === activeCategory);

  filtered.forEach(board => {
    const savedMap = board.id === currentBoard?.id ? placed : loadPlaced(board.id);
    const { total, done } = getBoardStats(board, savedMap);
    const pct = total ? Math.round((done / total) * 100) : 0;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gallery-item" + (board.id === currentBoard?.id ? " active" : "");
    btn.innerHTML = `
      <canvas width="44" height="44"></canvas>
      <div class="g-meta">
        <span class="g-title">${board.title}</span>
        <span class="g-sub">${board.category}</span>
        <span class="g-pct">${pct}% completado</span>
      </div>
    `;
    drawThumbnail(btn.querySelector("canvas"), board);
    btn.addEventListener("click", () => {
      loadBoardById(board.id);
      toggleDropdown(false);
    });
    listEl.appendChild(btn);
  });
}

function toggleDropdown(forceState) {
  const panel = document.getElementById("gallery-panel");
  const toggleBtn = document.getElementById("dropdown-toggle");
  const isOpen = typeof forceState === "boolean" ? forceState : panel.hidden;
  panel.hidden = !isOpen;
  toggleBtn.setAttribute("aria-expanded", String(isOpen));
  if (isOpen) {
    renderCategoryTabs();
    renderGalleryList();
  }
}

function renderPalette() {
  const list = document.getElementById("palette-list");
  list.innerHTML = "";
  const { perColorTotal, perColorDone } = getBoardStats();

  Object.keys(currentBoard.palette).forEach(code => {
    const info = currentBoard.palette[code];
    const t = perColorTotal[code] || 0;
    const d = perColorDone[code] || 0;
    if (t === 0) return;

    const isDone = d >= t;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "color-item" + (selectedColor === code ? " active" : "") + (isDone ? " done" : "");
    btn.innerHTML = `
      <span class="swatch" style="background:${info.hex}">${info.symbol}</span>
      <span class="c-meta">
        <span class="c-name">${info.name}</span>
        <span class="c-count">${isDone ? "✓ Listo" : `${d}/${t}`}</span>
      </span>
    `;
    btn.addEventListener("click", () => {
      selectedColor = code;
      renderPalette();
      drawBoard();
    });
    list.appendChild(btn);
  });

  const activePill = document.getElementById("active-color-pill");
  if (activePill && selectedColor && currentBoard.palette[selectedColor]) {
    activePill.textContent = `#${selectedColor} ${currentBoard.palette[selectedColor].name}`;
  }
}

function updateHeaderStats() {
  const { total, done } = getBoardStats();
  const pct = total ? Math.round((done / total) * 100) : 0;
  document.getElementById("progress-text").textContent = `${pct}%`;
  document.getElementById("combo-count").textContent = `${combo}/10`;
}

function getLogicalSize() {
  const wrap = document.getElementById("canvas-scroll");
  const maxW = Math.max(260, Math.min(wrap.clientWidth - 20, 520));
  return Math.round(maxW * zoom);
}

function drawDiamond(cx, cy, radius, hex) {
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = hex;
  ctx.fill();

  ctx.lineWidth = 1.1;
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.stroke();

  // Destello facetado tipo resina
  ctx.beginPath();
  ctx.arc(cx - radius * 0.28, cy - radius * 0.28, radius * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.52)";
  ctx.fill();
}

function drawBoard() {
  if (!currentBoard) return;
  const logical = getLogicalSize();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.style.width = `${logical}px`;
  canvas.style.height = `${logical}px`;
  canvas.width = Math.round(logical * dpr);
  canvas.height = Math.round(logical * dpr);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, logical, logical);

  const cellW = logical / currentBoard.cols;
  const cellH = logical / currentBoard.rows;
  const radius = Math.min(cellW, cellH) * 0.43;

  for (let r = 0; r < currentBoard.rows; r++) {
    for (let c = 0; c < currentBoard.cols; c++) {
      const code = String(currentBoard.grid[r][c]);
      const x = c * cellW;
      const y = r * cellH;
      const cx = x + cellW / 2;
      const cy = y + cellH / 2;

      ctx.fillStyle = (r + c) % 2 === 0 ? "#fbf7f1" : "#f5efe6";
      ctx.fillRect(x, y, cellW, cellH);

      if (code === "0") continue;

      const info = currentBoard.palette[code];
      const isPlaced = !!placed[`${r},${c}`];

      if (isPlaced) {
        drawDiamond(cx, cy, radius, info.hex);
      } else {
        const isSelected = selectedColor === code;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.92, 0, Math.PI * 2);
        // Tinte pastel suave del color real en todas las guías, más intenso si está seleccionado
        ctx.fillStyle = isSelected ? hexToRgba(info.hex, 0.36) : hexToRgba(info.hex, 0.14);
        ctx.fill();
        ctx.lineWidth = isSelected ? 2 : 1;
        ctx.strokeStyle = isSelected ? info.hex : hexToRgba(info.hex, 0.45);
        ctx.stroke();

        ctx.fillStyle = isSelected ? "#2c251f" : "#6c6157";
        ctx.font = `800 ${Math.max(9, Math.floor(radius * 0.98))}px Nunito, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(info.symbol, cx, cy + 0.5);
      }
    }
  }
}

function handlePointerAt(clientX, clientY) {
  if (!currentBoard || !selectedColor) return;
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;

  const c = Math.floor(x / (rect.width / currentBoard.cols));
  const r = Math.floor(y / (rect.height / currentBoard.rows));
  if (r < 0 || r >= currentBoard.rows || c < 0 || c >= currentBoard.cols) return;

  const code = String(currentBoard.grid[r][c]);
  if (code === "0") return;
  const key = `${r},${c}`;
  if (placed[key]) return;

  if (code === selectedColor) {
    placed[key] = true;
    savePlaced();
    combo++;

    if (combo >= 10) {
      combo = 0;
      triggerDopamine("✨ ¡+10 diamantes seguidos!");
    } else {
      playClick(combo);
    }

    const stats = getBoardStats();
    if (stats.done === stats.total && stats.total > 0) {
      triggerDopamine(`🎉 ¡${currentBoard.title} completado!`);
    }

    updateHeaderStats();
    renderPalette();
    drawBoard();
  } else {
    playWrong();
  }
}

canvas.addEventListener("pointerdown", (e) => {
  isDragging = true;
  handlePointerAt(e.clientX, e.clientY);
});
canvas.addEventListener("pointermove", (e) => {
  if (!isDragging) return;
  handlePointerAt(e.clientX, e.clientY);
});
window.addEventListener("pointerup", () => { isDragging = false; });
window.addEventListener("resize", () => drawBoard());

function loadBoardById(id) {
  currentBoard = BOARDS.find(b => b.id === id) || BOARDS[0];
  placed = loadPlaced(currentBoard.id);
  combo = 0;
  selectedColor = Object.keys(currentBoard.palette)[0] || null;
  zoom = 1;
  document.getElementById("zoom-label").textContent = "100%";

  document.getElementById("board-title").textContent = currentBoard.title;
  document.getElementById("board-category").textContent = currentBoard.category;
  document.getElementById("selected-title").textContent = currentBoard.title;
  document.getElementById("selected-cat").textContent = currentBoard.category;
  drawThumbnail(document.getElementById("selected-thumb"), currentBoard);

  updateHeaderStats();
  renderPalette();
  drawBoard();
}

async function init() {
  try {
    const res = await fetch("boards.json");
    if (!res.ok) throw new Error("HTTP " + res.status);
    BOARDS = await res.json();
    loadBoardById(BOARDS[0].id);
  } catch (err) {
    document.getElementById("board-title").textContent = "Abre con Live Server";
  }
}

document.getElementById("dropdown-toggle").addEventListener("click", () => toggleDropdown());
document.getElementById("btn-sound").addEventListener("click", (e) => {
  soundOn = !soundOn;
  e.target.textContent = soundOn ? "🔊" : "🔇";
});
document.getElementById("btn-zoom-in").addEventListener("click", () => {
  zoom = Math.min(2, +(zoom + 0.25).toFixed(2));
  document.getElementById("zoom-label").textContent = `${Math.round(zoom * 100)}%`;
  drawBoard();
});
document.getElementById("btn-zoom-out").addEventListener("click", () => {
  zoom = Math.max(0.75, +(zoom - 0.25).toFixed(2));
  document.getElementById("zoom-label").textContent = `${Math.round(zoom * 100)}%`;
  drawBoard();
});
document.getElementById("btn-reset").addEventListener("click", () => {
  if (!currentBoard) return;
  placed = {};
  combo = 0;
  savePlaced();
  updateHeaderStats();
  renderPalette();
  drawBoard();
});

init();
