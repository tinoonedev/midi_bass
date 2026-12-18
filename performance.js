"use strict";

const touches = ["Auto", "Tight", "Behind", "Let ring"];
const arcs = ["Auto", "Steady", "Build", "Ease back"];
const vocalModes = ["Answer gaps", "Leave room", "Ignore"];
const landings = ["Auto", "Lead in", "Walk up", "Leave space", "Stop together", "Ring out"];
const hookModes = ["Repeat", "Answer", "Lift an octave"];
const protectedNote = (s, n) => n.lock || n.fxLock || s.locks.includes(Math.floor(n.t / barTicks(s)));

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
}

// Keep the score on the grid and the drummer's actual offsets in a second timeline.
function drumFeel(p, s) {
  const hits = drumNotes(p, s),
    bar = barTicks(s);
  const hats = hits.filter((h) => h.role === "hat");
  const offbeats = hats.map((h) => ((h.t % bar) % 960) - 480).filter((d) => Math.abs(d) <= 190);
  const measured = median(offbeats);
  const swing = measured > 58 && offbeats.length >= 2 ? measured : 0;
  const bars = Array.from({ length: s.bars }, () => ({ kicks: [], snares: [], fill: false, tail: 0 }));
  const kicks = new Map(),
    offsets = new Map(),
    counts = new Map(),
    hatsByStep = new Map();
  for (const hit of hits) {
    const b = Math.floor(hit.t / bar),
      local = hit.t % bar;
    let pos = Math.round(local / 240) * 240;
    const eighth = Math.floor(local / 960) * 960 + 480;
    if (swing && Math.abs(local - eighth - swing) < 70) pos = eighth;
    if (pos >= bar && b === s.bars - 1) continue;
    const t = b * bar + pos,
      group = bars[Math.floor(t / bar)];
    const delta = hit.t - t,
      n = { ...hit, t, delta };
    if (hit.role === "kick") {
      if (!kicks.has(t) || kicks.get(t).velocity < hit.velocity) kicks.set(t, n);
    } else if (hit.role === "snare" && hit.velocity >= 65) group.snares.push(n);
    else if (hit.role === "hat") {
      offsets.set(t, delta);
      const key = (t % bar) % 960;
      if (!hatsByStep.has(key)) hatsByStep.set(key, []);
      hatsByStep.get(key).push(delta);
    }
    if (t % bar >= bar - 960 && ["snare", "kit"].includes(hit.role)) group.tail++;
  }
  for (const n of kicks.values()) {
    bars[Math.floor(n.t / bar)].kicks.push(n);
    const step = n.t % bar;
    counts.set(step, 1 + (counts.get(step) || 0));
  }
  for (const b of bars) {
    b.fill = b.tail >= 3;
    for (const n of b.kicks)
      n.strong = n.velocity >= 95 || (n.velocity >= 70 && counts.get(n.t % bar) >= Math.max(2, s.bars / 2));
  }
  const typical = new Map([...hatsByStep].map(([step, ds]) => [step, median(ds)]));
  return {
    bars,
    kicks,
    shift(t) {
      const pos = (t % bar) % 960;
      if (!p.guides.drums && s.style === 5 && pos === 480) return 155;
      return kicks.get(t)?.delta ?? offsets.get(t) ?? typical.get(pos) ?? 0;
    },
  };
}

function vocalPhrases(p, s) {
  const spans = [];
  for (const n of guideSlice(p, s, "vocal", true)) {
    const end = Math.min(n.t + n.duration, lengthOf(s)),
      last = spans.at(-1);
    if (last && last.end + 240 >= n.t) last.end = Math.max(last.end, end);
    else spans.push({ t: n.t, end });
  }
  return spans;
}

// A personal feel stores timing, dynamics and releases by subdivision, never absolute pitches.
function learnFeel(source, range, name, traits) {
  const bar = barTicks(source),
    notes = active(source).notes;
  const cells = {},
    values = [];
  for (const [i, n] of notes.entries()) {
    const b = Math.floor(n.t / bar);
    if (b < range[0] || b > range[1] || n.fx === "Dead") continue;
    const step = Math.round((n.t % bar) / 240),
      gap = (notes[i + 1]?.t ?? lengthOf(source)) - n.t;
    const cell = {
      v: n.v,
      shift: clamp((n.t % bar) - step * 240 + (n.shift || 0), -180, 180),
      gate: clamp(n.d / Math.max(1, gap), 0.12, 1),
    };
    (cells[step] ??= []).push(cell);
    values.push(cell);
  }
  if (!values.length) throw Error("Select bars with pitched notes to learn their feel.");
  if (!traits.length) throw Error("Choose timing, accents or lengths.");
  const average = (a, k) => a.reduce((sum, n) => sum + n[k], 0) / a.length;
  const mean = average(values, "v");
  const stats = (rows) => ({
    shift: Math.round(average(rows, "shift")),
    accent: Math.round(average(rows, "v") - mean),
    gate: average(rows, "gate"),
  });
  for (const [step, rows] of Object.entries(cells)) cells[step] = stats(rows);
  return { name, traits, cells, average: stats(values), steps: bar / 240 };
}

function dynamicCurve(s, b) {
  const progress = b / Math.max(1, s.bars - 1);
  const arc =
    !s.arc || s.arc === "Auto"
      ? /build|pre.?chorus/i.test(s.name)
        ? "Build"
        : /outro/i.test(s.name)
          ? "Ease back"
          : "Steady"
      : s.arc;
  return (arc === "Build" ? 1 : arc === "Ease back" ? -1 : 0) * (progress - 0.5);
}

function gesture(s, player, n, prev, next, gap, rand, used, disabled) {
  if (!s.expression || used >= Math.ceil(s.expression / 60) || n.target) return "Open";
  const distance = prev ? Math.abs(prev.p - n.p) : 0;
  const connected =
    prev &&
    n.t - prev.t <= 720 &&
    !protectedNote(s, prev) &&
    prev.fx === "Open" &&
    prev.d >= n.t - prev.t - 90;
  const choices = [];
  function allow(fx, eligible, weight = 1) {
    if (!eligible || disabled.includes(fx)) return;
    const chance = (weight * (player.gestures.includes(fx) ? 3 : 1) * (s.weights[fx] ?? 100)) / 100;
    if (chance > 0) choices.push([fx, chance]);
  }
  const short = gap <= 480,
    reply = !n.anchor && !n.groupStart;
  allow("Muted", reply && short, 2);
  allow("Dead", reply && gap <= 300 && next?.anchor && !n.hookNote && !n.approach, 1.7);
  allow("Legato", reply && connected && distance > 0 && distance <= 3, 2);
  allow("Slide in", prev && distance >= 3 && distance <= 12 && n.anchor && n.t - prev.t <= 960 && gap >= 480);
  allow("High fret", n.p >= 48 && distance >= 5 && gap >= 480);
  allow("Harmonic", n.p >= 48 && gap >= 960 && reply);
  allow("Pop", s.style === 2 && n.p >= 48 && distance >= 7 && !n.groupStart);
  allow("Slap", s.style === 2 && prev && n.anchor && short);
  allow("Vibrato", gap >= 1120 && s.gate > 60);
  allow("Bend", gap >= 960 && reply && [5, 6].includes(s.style));
  for (const fx of ["Slide up", "Slide down"])
    allow(fx, gap >= 960 && next && Math.abs(next.p - n.p) >= 4 && (fx === "Slide up") === next.p > n.p, 0.6);
  if (!choices.length || rand() > s.expression / 320) return "Open";
  let choice = rand() * choices.reduce((a, x) => a + x[1], 0);
  return choices.find((x) => (choice -= x[1]) <= 0)?.[0] || "Open";
}

function perform(s, player, notes, seed, drums, disabled = []) {
  const bar = barTicks(s),
    end = lengthOf(s),
    chart = harmony(s),
    learned = s.feelMap;
  const rand = rng(seed ^ 0x9241765),
    fxRand = rng(seed ^ 0x145cb73);
  const touch =
    !s.touch || s.touch === "Auto"
      ? /chorus/i.test(s.name) || s.role === "Atmosphere"
        ? "Let ring"
        : "Tight"
      : s.touch;
  const used = Array(s.bars).fill(0);
  const out = [];
  for (const [i, n] of notes.entries()) {
    if (protectedNote(s, n)) {
      out.push(n);
      continue;
    }
    const b = Math.floor(n.t / bar),
      beat = n.t % bar,
      prev = out.at(-1),
      next = notes[i + 1];
    const independent = s.relation === "Independent";
    const hit = independent ? null : drums.kicks.get(n.t),
      curve = dynamicCurve(s, b);
    const limit = (chart.find((c) => c.t > n.t)?.t ?? end) - n.t;
    const gap = Math.min(limit, (next?.t ?? end) - n.t);
    const cell = learned && (learned.cells[Math.round((beat / bar) * learned.steps)] || learned.average);
    const use = (key) => learned?.traits.includes(key);
    const accent = !!hit || !beat || n.groupStart || n.anchor;
    const timing = use("timing") ? cell.shift : independent ? 0 : drums.shift(n.t);
    const base = hit ? hit.delta : timing + (touch === "Behind" ? 29 : 0) + (rand() - 0.5) * s.human * 0.46;
    const afterRest = chart.some((c, j) => c.t === n.t && chart[j - 1]?.rest);
    const shift = clamp(
      Math.round(base + s.pocket),
      afterRest ? 0 : -Math.min(n.t, 180),
      Math.min(210, gap - 1),
    );
    const fx =
      n.dead && s.expression > 0 && !disabled.includes("Dead") && s.weights.Dead !== 0
        ? "Dead"
        : gesture(s, player, n, prev, next, gap, fxRand, used[b], disabled);
    if (fx !== "Open") used[b]++;
    const snare = drums.bars[b].snares.find((h) => h.t > n.t && h.t <= n.t + gap);
    let gate = use("lengths")
      ? cell.gate
      : clamp(s.gate / 100 + (touch === "Let ring" ? 0.16 : 0) + curve * 0.17, 0.12, 1);
    if (fx === "Muted") gate = Math.min(gate, 0.54);
    if (fx === "Dead") gate = 0.22;
    let d = Math.round(gap * gate);
    if (!independent && snare && touch === "Tight" && !use("lengths"))
      d = Math.min(d, Math.max(60, snare.t + snare.delta - n.t - shift - 85));
    if (n.hookNote) d = Math.min(d, n.hookLength);
    if (n.ring) d = gap - 1;
    d = clamp(d, 1, Math.max(1, gap - Math.max(0, shift)));
    const emphasis = use("accents") ? cell.accent : (n.hookAccent ?? (accent ? 12 : beat % 480 ? -7 : 0));
    const v = clamp(
      Math.round(
        45 +
          s.energy * 0.59 +
          emphasis +
          curve * 25 +
          (rand() - 0.5) * s.human * 0.18 -
          (fx === "Dead" ? 38 : 0),
      ),
      1,
      127,
    );
    out.push({ ...n, d, v, fx, shift, max: limit });
  }
  return out;
}
