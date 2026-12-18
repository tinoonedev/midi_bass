"use strict";
const $ = (id) => document.getElementById(id);
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const icons = {
  play: "M6 4L20 12 6 20Z",
  stop: "M5 5H19V19H5Z",
  back: "M5 5V19M19 5L8 12 19 19Z",
  loop: "M4 13V9Q4 6 7 6H20L16 2M20 11V15Q20 18 17 18H4L8 22",
  mixer: "M5 3V8M5 13V21M2 9H8M12 3V14M12 18V21M9 15H15M19 3V6M19 10V21M16 7H22",
  save: "M4 3H17L21 7V21H3V3ZM8 3V9H16V3M7 21V14H17V21",
  download: "M12 2V15M7 10L12 15 17 10M3 16V21H21V16",
  upload: "M12 16V3M7 8L12 3 17 8M3 16V21H21V16",
  undo: "M9 5L3 11 9 17M3 11H14Q21 11 21 19",
  redo: "M15 5L21 11 15 17M21 11H10Q3 11 3 19",
  plus: "M4 12H20M12 4V20",
  close: "M5 5L19 19M19 5L5 19",
  left: "M15 5L8 12 15 19",
  right: "M9 5L16 12 9 19",
  edit: "M4 15L16 3 21 8 9 20 3 21ZM13 6L18 11",
  star: "M12 2L15 9 22 9 17 14 18 21 12 17 6 21 7 14 2 9 9 9Z",
  more: "M4 12h1m6 0h1m6 0h1",
  spark: "M10 4Q10 13 2 13Q10 13 10 22Q10 13 18 13Q10 13 10 4ZM19 2V8M16 5H22",
  lock: "M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10",
  folder: "M2 6V4H10L13 7H22V20H2Z",
  keys: "M2 5H22V19H2ZM7 5V19M12 5V19M17 5V19",
  wave: "M2 12H5L8 4 12 20 16 7 19 12H22",
  grid: "M3 4H10V10H3ZM14 4H21V10H14ZM3 14H10V20H3ZM14 14H21V20H14Z",
  check: "M4 12L9 17 20 6",
  trash: "M3 6H21M6 6L7 21H17L18 6M9 6V3H15V6",
  heart: "M12 20L4 12A5 5 0 0 1 12 5A5 5 0 0 1 20 12Z",
};
const ic = (k, size = 16, fill = false) =>
  '<svg width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="' +
  (fill || ["play", "stop"].includes(k) ? "currentColor" : "none") +
  '" stroke="currentColor" stroke-width="' +
  (k === "more" ? 3 : 1.75) +
  '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[k] +
  '"/></svg>';
document.querySelectorAll("[data-i]").forEach((n) => n.insertAdjacentHTML("afterbegin", ic(n.dataset.i)));
let project = song(),
  index = 1,
  selected = null,
  range = [0, 0],
  page = 0,
  zoom = 4,
  snap = 240,
  view,
  tab = "Players",
  lane = "Velocity",
  personal = [],
  libraryFilter = "",
  historyBack = [],
  historyNext = [],
  saved = "Local session",
  timer;
const current = () => project.sections[index],
  take = () => active(current()),
  selectedNote = () => take()?.notes.find((n) => n.id === selected);
function toast(msg) {
  clearTimeout(timer);
  if ($("modal").open) {
    $("err").textContent = msg;
    return;
  }
  $("toast").textContent = msg;
  timer = setTimeout(() => ($("toast").textContent = ""), 3800);
}
const opt = (arr, v) =>
  arr
    .map(
      (x, i) =>
        '<option value="' +
        esc(typeof v === "number" ? i : x) +
        '" ' +
        ((typeof v === "number" ? i : x) === v ? "selected" : "") +
        ">" +
        esc(x) +
        "</option>",
    )
    .join("");
const btn = (a, icon = "", text = "", title = "", cls = "") =>
  `<button data-a="${esc(a)}" class="${text ? "" : "icon "}${cls}" title="${esc(title || text)}">${icon ? ic(icon) : ""}${esc(text)}</button>`;
const field = (label, content) => '<label class="field">' + esc(label) + content + "</label>";
const select = (id, arr, v) => `<select id="${id}">${opt(arr, v)}</select>`;
const num = (id, v, min, max) => `<input type="number" id="${id}" min="${min}" max="${max}" value="${v}">`;
function slider(key, label, value, min = 0, max = 100) {
  return `<label class="slider"><span class="spread">${esc(label)}<output>${value}</output></span><input data-slider="${key}" value="${value}" min="${min}" max="${max}" type="range" style="--pct:${(100 * (value - min)) / (max - min)}%"></label>`;
}
function wave(n) {
  const data = [
    [8, 15, 20, 13, 7],
    [9, 17, 11, 22, 12],
    [13, 7, 22, 9, 16],
    [5, 11, 16, 22, 12],
    [6, 16, 9, 16, 6],
    [20, 12, 17, 9, 5],
    [11, 22, 7, 16, 10],
  ][n % 7];
  return (
    '<span class="avatar" style="--c:' +
    roster[n % 7].color +
    '"><svg width="25" height="25" viewBox="0 0 26 26">' +
    data
      .map(
        (v, i) =>
          `<rect fill="currentColor" x="${2 + i * 5}" y="${13 - v / 2}" rx="1.25" width="2.5" height="${v}"/>`,
      )
      .join("") +
    "</svg></span>"
  );
}
function mini(s, t) {
  return (
    '<svg class="mini" viewBox="0 0 140 24" preserveAspectRatio="none">' +
    (t?.notes || [])
      .slice(0, 100)
      .map(
        (n) =>
          `<rect x="${(n.t * 140) / lengthOf(s)}" y="${21 - (n.p - 36) * 0.85}" width="${Math.max(1.3, (139 * n.d) / lengthOf(s))}" height="2.6" rx=".8" fill="currentColor" opacity="${0.4 + n.v / 210}"/>`,
      )
      .join("") +
    "</svg>"
  );
}
function renderLeft() {
  const s = current(),
    pl = project.players[s.player];
  $("left").innerHTML =
    `<div class="spread"><h2>Library</h2>${btn("library", "folder", "", "Personal library")}</div>
 <div class="tabs">${["Players", "Phrases", "Saved"].map((x) => btn("tab:" + x, "", x, "", tab === x ? "on" : "")).join("")}</div>
 <div id="items"></div><hr><div class="stack">${btn("forms", "grid", "Song forms")}${btn("riff", "wave", "Riff Lab")}${btn("rig", "mixer", "Prime Bass")}</div>`;
  if (tab === "Players")
    $("items").innerHTML =
      project.players
        .map(
          (a, i) =>
            `<button data-a="player:${i}" class="railitem ${s.player === i ? "active" : ""}">${wave(i)}<span class="grow"><b>${esc(a.name)}</b><small>${esc(a.style)}</small></span>${s.player === i ? ic("check", 14) : ""}</button>`,
        )
        .join("") +
      `<div class="box pad spaced"><div class="spread"><b>${esc(pl.name)}</b>${btn("playerEdit", "edit", "", "Edit player")}</div><p class="sub">${esc(pl.bio)}</p></div>`;
  else if (tab === "Phrases")
    (($("items").innerHTML =
      `<div class="stack">${field("Filter by style", select("libStyle", ["All styles", ...roster.map((a) => a.style)], libraryFilter || "All styles"))}<input id="search" placeholder="Search phrases…"></div><div id="phraseList" class="spaced"></div>`),
      renderPhrases());
  else
    $("items").innerHTML =
      personal
        .map(
          (t, i) =>
            `<button class="railitem" data-a="recall:${i}">${ic("star")}<span>${esc(t.name)}<small>${t.s.bars} bars · ${esc(t.s.meter)}</small></span></button>`,
        )
        .join("") || "<p>Save a take from its menu to reuse it across projects.</p>";
}
function renderPhrases() {
  const q = $("search").value.toLowerCase();
  $("phraseList").innerHTML = roster
    .map((pl, k) =>
      libraryFilter && libraryFilter !== "All styles" && libraryFilter !== pl.style
        ? ""
        : phraseNames
            .map((x, i) =>
              [x, pl.style, i < 3 ? "Groove" : i < 5 ? "Riff" : "Fill"].join(" ").toLowerCase().includes(q)
                ? `<button class="railitem" data-a="phrase:${k}:${i}">${wave(k)}<span>${x}<small>${pl.style} · ${i < 3 ? "Groove" : i < 5 ? "Riff" : "Fill"}</small></span></button>`
                : "",
            )
            .join(""),
    )
    .join("");
}
function renderRight() {
  const s = current(),
    pl = project.players[s.player],
    sel = (k, arr) => `<select data-param="${k}">${opt(arr, s[k] ?? arr[0])}</select>`;
  const ctrl = (k, l, min, max) => slider(k, l, s[k], min, max);
  $("right").innerHTML =
    `<div class="spread"><h2>Performance</h2>${btn("reset", "undo", "", "Reset settings")}</div>
 <div class="stack spaced">${field(
   "Style",
   sel(
     "style",
     roster.map((p) => p.style),
   ),
 )}${field("Bass role", sel("role", roles))}${field("Drum relationship", sel("relation", relations))}</div>
 ${s.hook ? '<div class="memory spread"><span>Hook · ' + esc(s.hook.source) + " · " + esc(s.hook.mode) + "</span>" + btn("clearHook", "close", "", "Release hook") + "</div>" : ""}
 ${s.feelMap ? '<div class="memory spread"><span>Feel · ' + esc(s.feelMap.name) + "</span>" + btn("clearFeel", "close", "", "Release learned feel") + "</div>" : ""}
 <hr><div class="eyebrow">Groove</div>
 ${ctrl("energy", "Energy")}${ctrl("density", "Density")}${ctrl("melody", "Melodic movement")}${ctrl("kick", "Kick lock")}${ctrl("expression", "Expression")}
 <details><summary>Feel & phrasing</summary>
 <div class="stack spaced">${field("Drummer feel", sel("touch", touches))}${field("Energy curve", sel("arc", arcs))}${field("Ending", sel("landing", landings))}${project.guides.vocal ? field("Under vocals", sel("vocal", vocalModes)) : ""}</div>
 ${ctrl("sync", "Syncopation")}${ctrl("fills", "Turnarounds")}${ctrl("risk", "Chromatic approach")}${ctrl("pocket", "Pocket · ticks", -60, 60)}${ctrl("gate", "Note length", 15, 100)}${ctrl("human", "Humanise")}${btn("range", "keys", "Playing range")}</details>
 <details><summary>Expression preferences</summary>${techniques
   .slice(1)
   .map((x) => slider("fx:" + x, x, s.weights[x] ?? 100))
   .join("")}</details>
 <div class="sticky stack">${btn("generate", "spark", "Generate takes", "", "primary wide")}${btn("variation", "wave", "Develop take", "", "wide")}<small>Applies to new takes · ${esc(pl.name)}</small></div>`;
}
function render() {
  const s = current(),
    t = take();
  $("tempo").value = +project.tempos[0].bpm.toFixed(2);
  $("project").innerHTML =
    `<div class="spread"><div class="grow"><div class="row"><h1>${esc(project.title)}</h1>${btn("projectMenu", "more", "", "Project menu")}</div><div class="sub"><span class="dot"></span><span id="saved">${esc(saved)}</span> · ${project.sections.reduce((a, s) => a + s.bars, 0)} bars · ${esc(profiles[project.rig.profile])}</div></div>
 ${btn("guides", "upload", Object.keys(project.guides).length ? "MIDI guides · " + Object.keys(project.guides).length : "Import MIDI")}${btn("open", "folder", "", "Open project")}</div>`;
  $("arrangement").innerHTML =
    `<div class="sectionHead"><span class="eyebrow">Arrangement</span><div class="row">${btn("all", "spark", "", "Generate full arrangement")}${btn("add", "plus", "Section", "", "plain compact")}</div></div>
 <div class="strip">${project.sections.map((a, i) => `<button data-a="section:${i}" class="clip ${i === index ? "active" : ""}" style="--c:${["#85c5fb", "#c7b0ff", "#ffbf83", "#c3e69a", "#eda4d6"][i % 5]};flex-grow:${Math.sqrt(a.bars)}"><b>${esc(a.name)}</b><small>${a.bars} bars · ${esc(a.meter)}${a.stale ? " · edited" : ""}</small>${mini(a, active(a))}</button>`).join("")}</div>`;
  const strip = document.querySelector(".strip"),
    card = strip.children[index];
  strip.scrollLeft = Math.max(0, card.offsetLeft + (card.clientWidth - strip.clientWidth) / 2);
  renderLeft();
  renderRight();
  $("editor").innerHTML =
    `<div class="tools row"><h2>${esc(s.name)}</h2>${btn("edit", "edit", "", "Edit section and chords")}${btn("chords", "keys", "Chords")}${btn("lock", "lock", "", "Lock or unlock selected bars", s.locks.includes(range[0]) ? "lit" : "")}<span class="grow"></span>
 <select id="snap" title="Grid snap">${[960, 480, 320, 240, 160, 120, 60, 1].map((n, i) => `<option value="${n}" ${n === snap ? "selected" : ""}>${["1/4", "1/8", "1/8T", "1/16", "1/16T", "1/32", "1/64", "Free"][i]}</option>`).join("")}</select>
 <select id="zoom" title="Visible bars">${[1, 2, 4, 8].map((n) => `<option value="${n}" ${n === zoom ? "selected" : ""}>${n} bar${n > 1 ? "s" : ""}</option>`).join("")}</select>
 ${btn("prev", "left", "", "Previous bars")}<small id="pages"></small>${btn("next", "right", "", "Next bars")}</div>
 <div id="roll"><canvas id="piano" aria-label="Bass piano roll"></canvas><div id="cursor" hidden></div></div><div class="row" id="noteBar"></div>`;
  $("takes").innerHTML =
    `<div class="tools row"><h2>Takes</h2><small>${s.takes.length}</small><span class="grow"></span>${btn("hook", "wave", "Keep hook", "Develop the selected bars")}${btn("landing", "right", "Ending")}${btn("takeMenu", "more", "Take options")}${btn("takeMidi", "download", "", "Download active take")}</div>
 <div class="takeStrip">${s.takes.map((a, i) => `<div role="button" tabindex="0" data-a="take:${i}" title="${esc(directionNotes[a.direction] || a.name)}" class="take ${t === a ? "active" : ""}"><div class="spread"><b>${String(i + 1).padStart(2, "0")} · ${esc(a.name)}</b><button class="icon ${a.star ? "star" : ""}" data-a="star:${i}" title="Favourite">${ic("star", 14, a.star)}</button></div>${mini(s, a)}</div>`).join("")}</div>`;
  const row = document.querySelector(".takeStrip"),
    choice = row.querySelector(".active");
  if (choice) row.scrollLeft = Math.max(0, choice.offsetLeft + (choice.clientWidth - row.clientWidth) / 2);
  document.querySelector("[data-a=undo]").disabled = !historyBack.length;
  document.querySelector("[data-a=redo]").disabled = !historyNext.length;
  noteBar();
  draw();
}
function noteBar() {
  const n = selectedNote(),
    s = current();
  $("noteBar").innerHTML = n
    ? `<b class="green">${keyName(n.p + project.rig.offset)}</b>${btn("down", "", "−", "Lower semitone")}${btn("up", "", "+", "Raise semitone")} Vel ${num("velocity", n.v, 1, 127)} Length ${num("duration", n.d, 1, lengthOf(s) - n.t)} ${select("fx", techniques, n.fx)}
 ${btn("pin", "lock", "", "Lock note", n.lock ? "lit" : "")}${btn("fxLock", "", "FX lock", "Lock expression", n.fxLock ? "lit" : "")}${btn("delete", "trash", "", "Delete note")}${btn("deselect", "close", "", "Deselect")}`
    : `${select("lane", ["Velocity", "Expression"], lane)}<span class="sub grow">Click to draw · Drag to move or resize · Shift-click bars to select</span><b>Bars ${range[0] + 1}–${range[1] + 1}</b>`;
}
function draw() {
  const canvas = $("piano");
  if (!canvas) return;
  const s = current(),
    a = take(),
    w = canvas.clientWidth,
    h = canvas.clientHeight,
    ratio = devicePixelRatio || 1;
  if (!w || !h) return;
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  const c = canvas.getContext("2d");
  c.scale(ratio, ratio);
  const rect = (x, y, b, d, color) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.ceil(b), Math.ceil(d));
  };
  const label = (txt, x, y, color = "#91999f", font = "10px -apple-system, sans-serif") => {
    c.font = font;
    c.fillStyle = color;
    c.fillText(txt, x, y);
  };
  const bar = barTicks(s);
  page = clamp(page, 0, Math.ceil(s.bars / zoom) - 1);
  const start = page * zoom * bar,
    end = Math.min(lengthOf(s), start + bar * zoom),
    left = 43,
    top = 46,
    bottom = h - 55;
  const x = (t) => left + ((t - start) / (end - start)) * (w - left),
    tick = (z) => Math.round(start + ((z - left) / (w - left)) * (end - start));
  const rows = s.high - s.low + 1,
    unit = (bottom - top) / rows,
    y = (p) => top + (s.high - p) * unit;
  view = {
    start,
    end,
    x,
    tick,
    top,
    bottom,
    left,
    unit,
    y,
    pitch: (b) => s.high - Math.floor((b - top) / unit),
    w,
    h,
  };
  $("pages").textContent = page + 1 + "/" + Math.ceil(s.bars / zoom);
  rect(0, 0, w, h, "#15171a");
  for (let p = s.low; p <= s.high; p++) {
    const yy = y(p),
      key = keyName(p + project.rig.offset),
      black = key.includes("#");
    rect(0, yy, w, unit, black ? "#15171a" : "#1b1e22");
    rect(0, yy, left, unit, black ? "#212429" : "#30343a");
    rect(0, yy, w, 1, key.startsWith("C") && !black ? "#373c42" : "#22252a");
    if (unit >= 11 || (!black && (unit > 8 || key[0] === "C" || key[0] === "G")))
      label(
        key,
        10,
        yy + unit * 0.5 + 3,
        black ? "#9ca1aa" : "#d0d5da",
        Math.min(11, Math.max(8, unit - 1)) + "px monospace",
      );
  }
  const beat = 3840 / s.meter.split("/")[1];
  for (let t = start; t < end; t += 120) {
    const pos = x(t),
      bt = t % bar;
    if (bt % beat === 0 || (bt % 240 === 0 && zoom <= 4) || zoom === 1)
      rect(pos, top, 1, h - top, bt === 0 ? "#545962" : bt % beat === 0 ? "#34383f" : "#25292e");
    if (bt === 0) {
      const b = t / bar,
        locked = s.locks.includes(b);
      if (b >= range[0] && b <= range[1]) rect(pos, 0, x(t + bar) - pos, 20, "#2c3828");
      label(
        b + 1 + (locked ? "  • locked" : ""),
        pos + 6,
        14,
        locked ? "#ffbf83" : "#c3cad1",
        "bold 10px sans-serif",
      );
    } else if (bt % beat === 0 && x(t + beat) - pos > 35)
      label(String(bt / beat + 1), pos + 5, 14, "#777e87");
  }
  harmony(s).forEach((ch, i, all) => {
    const finish = all[i + 1]?.t ?? lengthOf(s);
    if (ch.t >= end || finish <= start) return;
    const xx = x(Math.max(start, ch.t));
    rect(xx, 21, x(Math.min(finish, end)) - xx - 1, 24, "#282d32");
    label(ch.symbol, xx + 6, 37, "#d7e1eb", "bold 11px sans-serif");
  });
  rect(0, bottom, w, 1, "#363a40");
  label("KICK", 6, bottom + 11);
  label(lane === "Velocity" ? "VEL" : "FX", 7, h - 14);
  for (const hit of drumNotes(project, s))
    if (hit.role === "kick" && hit.t >= start && hit.t < end) rect(x(hit.t) + 1, bottom + 5, 5, 6, "#efaa75");
  if (project.guides.vocal)
    for (const phrase of vocalPhrases(project, s)) {
      if (phrase.end <= start || phrase.t >= end) continue;
      const left = x(Math.max(start, phrase.t));
      rect(left, top - 3, x(Math.min(end, phrase.end)) - left, 3, "#f7a7c7");
    }
  rect(0, bottom + 15, w, 1, "#2c3036");
  for (const n of a?.notes || []) {
    if (n.t >= end || n.t + n.d <= start) continue;
    const pos = x(Math.max(n.t, start)) + 1,
      yy = y(n.p) + 1,
      b = Math.max(2, x(Math.min(end, n.t + n.d)) - pos - 1),
      height = Math.max(3, unit - 1.6);
    const col = n.id === selected ? "#fff" : n.lock ? "#f0c276" : n.fx === "Dead" ? "#86ac7a" : "#b7f582";
    c.globalAlpha = n.id === selected ? 1 : 0.53 + n.v / 275;
    c.fillStyle = col;
    c.beginPath();
    c.roundRect(pos, yy, b, height, Math.min(2, height / 2));
    c.fill();
    c.globalAlpha = 1;
    if (height > 11 && b > 28)
      label(keyName(n.p + project.rig.offset), pos + 3, yy + height * 0.5 + 3, "#233c1c", "9px monospace");
    if (n.fx !== "Open") rect(pos, yy, Math.min(b, 4), height, "#ffb486");
    if (lane === "Velocity") {
      const v = (n.v / 127) * 32;
      rect(pos, h - v - 3, Math.max(2, Math.min(b, 6)), v, col);
    } else if (n.fx !== "Open") label(n.fx, pos, h - 14, "#f9b37c");
  }
}
let drag = null;
function pos(e) {
  const r = $("piano").getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
}
function pointer(e) {
  if (e.target.id !== "piano" || !take()) return;
  const [x, y] = pos(e),
    s = current(),
    v = view,
    t = v.tick(x),
    bar = barTicks(s);
  if (x < v.left) return;
  if (y < v.top) {
    if (y >= 20) {
      panel("edit");
      return;
    }
    const i = clamp(Math.floor(t / bar), 0, s.bars - 1);
    range = e.shiftKey ? [Math.min(range[0], i), Math.max(range[0], i)] : [i, i];
    selected = null;
    draw();
    noteBar();
    return;
  }
  const laneHit = y >= v.bottom,
    p = v.pitch(y);
  let n = take().notes.findLast((n) =>
    laneHit ? Math.abs(v.x(n.t) - x) < 8 : n.p === p && n.t <= t && t <= n.t + n.d + 8,
  );
  if (!n && laneHit) return;
  if (e.button === 2) {
    if (n) {
      selected = n.id;
      run("delete");
    }
    return;
  }
  const snapshot = JSON.stringify(project);
  if (!n) {
    if (s.locks.includes(Math.floor(t / bar))) return;
    const at = clamp(Math.floor(t / snap) * snap, 0, lengthOf(s) - 1);
    n = { t: at, p, d: Math.min(Math.max(120, snap), lengthOf(s) - at), v: 97, fx: "Open", id: uid() };
    take().notes.push(n);
  }
  selected = n.id;
  noteBar();
  draw();
  if (n.lock || s.locks.includes(Math.floor(n.t / bar))) return;
  e.target.setPointerCapture(e.pointerId);
  drag = {
    n,
    orig: copy(n),
    snapshot,
    x,
    y,
    mode: laneHit ? "velocity" : Math.abs(x - v.x(n.t + n.d)) < 6 ? "resize" : "move",
  };
}
document.addEventListener("pointerdown", pointer);
document.addEventListener("contextmenu", (e) => {
  if (e.target.id === "piano") e.preventDefault();
});
document.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const [x, y] = pos(e),
    { n, orig, mode } = drag,
    s = current(),
    delta = Math.round((view.tick(x) - view.tick(drag.x)) / snap) * snap;
  if (mode === "velocity") n.v = clamp(Math.round(((view.h - y) * 127) / 38), 1, 127);
  else if (mode === "resize") n.d = clamp(orig.d + delta, 1, lengthOf(s) - n.t);
  else {
    const t = clamp(orig.t + delta, 0, lengthOf(s) - n.d);
    if (!s.locks.includes(Math.floor(t / barTicks(s)))) n.t = t;
    n.p = clamp(view.pitch(y), s.low, s.high);
  }
  noteBar();
  draw();
});
function finishDrag() {
  if (!drag) return;
  const { n, snapshot } = drag;
  drag = null;
  if (snapshot === JSON.stringify(project)) return;
  const list = take().notes;
  if (list.some((x) => x !== n && x.t === n.t)) {
    project = JSON.parse(snapshot);
    toast("A note already starts here.");
    render();
    return;
  }
  list.sort((a, b) => a.t - b.t);
  remember(snapshot);
  persist();
  render();
}
document.addEventListener("pointerup", finishDrag);
document.addEventListener("pointercancel", finishDrag);
window.addEventListener("resize", draw);
