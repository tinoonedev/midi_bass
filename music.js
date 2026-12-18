"use strict";
const uid = () => Math.random().toString(36).slice(2, 11),
  mod = (n, d) => ((n % d) + d) % d;
function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const meters = ["4/4", "3/4", "5/4", "6/8", "7/8", "9/8", "11/8", "12/8"];
const groups = ["2+2", "3", "3+2", "3+3", "2+2+3", "3+3+3", "3+3+3+2", "3+3+3+3"];
const names = "C C# D D# E F F# G G# A A# B".split(" ");
const keyName = (n) => names[mod(n, 12)] + (Math.floor(n / 12) - 2);
function pc(s) {
  return mod(names.indexOf(s[0].toUpperCase()) + (s[1] === "#" ? 1 : s[1] === "b" ? -1 : 0), 12);
}
const barTicks = (s) => {
    const [n, d] = s.meter.split("/");
    return (3840 * n) / d;
  },
  lengthOf = (s) => barTicks(s) * s.bars;
const startOf = (p, s) => p.sections.slice(0, p.sections.indexOf(s)).reduce((a, b) => a + lengthOf(b), 0);
const active = (s) => s.takes.find((t) => t.id === s.active) || s.takes[0];
function chord(symbol) {
  if (["-", "N.C.", "NC"].includes(symbol)) return { symbol, rest: true };
  const m = symbol
    .replaceAll("♯", "#")
    .replaceAll("♭", "b")
    .match(
      /^([A-Ga-g][b#]?)(maj|min|m|M|dim|aug|sus2|sus4|sus|ø|°|\+|-)?(5|6|7|9|11|13|add9)?(b5|#5|b9|#9)?(?:\/([A-Ga-g][b#]?))?$/,
    );
  if (!m) throw Error("Unknown chord “" + symbol + "”. Try Am7, C/E, Dsus4 or – (use a hyphen for silence).");
  const [, r, q = "", ext, alt, bass] = m,
    root = pc(r),
    dim = ["dim", "°", "ø"].includes(q);
  const fifth = dim || alt === "b5" ? 6 : ["aug", "+"].includes(q) || alt === "#5" ? 8 : 7;
  const third = dim || ["m", "min", "-"].includes(q) ? 3 : q === "sus2" ? 2 : q.startsWith("sus") ? 5 : 4;
  const tones = ext === "5" ? [0, fifth] : [0, third, fifth];
  if (ext === "6") tones.push(9);
  if (["7", "9", "11", "13"].includes(ext) || q === "ø")
    tones.push(["M", "maj"].includes(q) ? 11 : dim && q !== "ø" ? 9 : 10);
  if (["9", "11", "13", "add9"].includes(ext) || alt?.endsWith("9"))
    tones.push(alt === "b9" ? 1 : alt === "#9" ? 3 : 2);
  if (["11", "13"].includes(ext)) tones.push(5);
  if (ext === "13") tones.push(9);
  return { root, tones, fifth, third, symbol, bass: bass ? pc(bass) : root };
}
function harmony(s) {
  const txt = s.chords.trim().replace(/\s*[x×]\d+\s*$/i, "");
  const bars = txt
    .split("|")
    .map((v) => v.trim())
    .filter(Boolean);
  if (!bars.length) throw Error("Add at least one chord or a hyphen for silence.");
  const ticks = barTicks(s),
    unit = 3840 / +s.meter.split("/")[1];
  const patterns = bars.map((str) => {
    const parts = str.split(/\s+/);
    let prev = -1;
    return parts.map((value, i) => {
      const [label, beat] = value.split("@"),
        t = Math.round(beat ? (Number(beat) - 1) * unit : (i * ticks) / parts.length);
      if (!Number.isFinite(t) || t <= prev || (!i && t) || t >= ticks)
        throw Error("Check chord beats in " + str);
      prev = t;
      return { ...chord(label), t };
    });
  });
  return Array.from({ length: s.bars }, (_, i) =>
    patterns[i % patterns.length].map((c) => ({ ...c, t: c.t + i * ticks })),
  ).flat();
}
const roles = [
  "Groove",
  "Foundation",
  "Driver",
  "Riff",
  "Pedal",
  "Countermelody",
  "Atmosphere",
  "Walking",
  "Lead",
  "Improvisation",
  "Guitar unison",
  "Simplify guitar",
  "Answer guitar",
];
const relations = ["Adaptive", "Locked", "Interlocking", "Conversational", "Independent", "Unison"];
const roster = [
  [
    "Minimalist",
    "Alternative",
    "Low hooks, clipped verses and wide-open choruses",
    "#baf577",
    0.8,
    0.22,
    "Muted Slide_down",
    [0, 0, 2, 0, -1],
  ],
  [
    "Architect",
    "Progressive",
    "Displaced accents and octave jumps in odd groups",
    "#a6afff",
    1.14,
    0.66,
    "Legato High_fret Slide_in",
    [0, 2, 3, 1, 0],
  ],
  [
    "Groovemaster",
    "Funk rock",
    "Sixteenth-note gaps, dead strokes and punchy replies",
    "#ffad73",
    1.08,
    0.54,
    "Dead Dead Slap Pop",
    [0, 3, 0, 2, 1],
  ],
  [
    "Melodist",
    "Indie",
    "Singing counterlines and driving pick rhythms",
    "#f7a7c7",
    1,
    0.75,
    "Legato Muted",
    [0, 1, 2, 1, 3],
  ],
  [
    "Alchemist",
    "Psychedelic",
    "Modal pedals, shifting accents and floating tails",
    "#82e1dd",
    0.72,
    0.44,
    "Harmonic Slide_in Vibrato",
    [0, 0, 3, 2, 0],
  ],
  [
    "Bluesman",
    "Blues rock",
    "Swung answers and chromatic turnarounds",
    "#f3d16f",
    0.94,
    0.52,
    "Bend Legato Slide_down",
    [0, 1, 2, 4, 2],
  ],
  [
    "Improviser",
    "Jazz rock",
    "Chromatic targets and fluid chord extensions",
    "#d5a5f8",
    1.12,
    0.84,
    "Legato Slide_up High_fret",
    [0, 1, 2, 4, -1],
  ],
].map(([name, style, bio, color, density, move, gestures, shape]) => ({
  name,
  style,
  bio,
  color,
  density,
  move,
  gestures: gestures.split(" ").map((g) => g.replace("_", " ")),
  shape,
}));
const grooves = [
  ["0 4 8 12", "0 2 6 8 10 14", "0 3 6 11", "0 2 3 8 12", "0 6 8 14", "0 8 12 14 15", "0 4 9 10 14"],
  [
    "0 3 6 9 12",
    "0 2 6 10 14",
    "0 4 7 11 13",
    "0 3 5 8 10 13",
    "0 2 5 7 10 12",
    "0 6 9 12 13 14",
    "0 4 8 11 15",
  ],
  [
    "0 3 6 8 11 14",
    "0 2 3 7 10 14",
    "0 4 6 9 11 15",
    "0 3 5 6 10 12 15",
    "0 2 6 7 11 14",
    "0 7 10 12 14 15",
    "0 3 6 9 12 13",
  ],
  [
    "0 2 4 6 8 10 12 14",
    "0 4 6 10 12",
    "0 2 8 10 14",
    "0 3 4 8 11 12",
    "0 2 6 8 12 15",
    "0 4 8 10 12 14",
    "0 2 4 8 13 14",
  ],
  ["0 6 12", "0 3 8 11", "0 8", "0 2 7 10 12", "0 5 10 15", "0 6 11 14", "0 8 11 12 15"],
  [
    "0 2 4 6 8 10 12 14",
    "0 4 6 8 12 14",
    "0 2 4 8 10 12",
    "0 4 7 8 12",
    "0 2 6 8 12 14",
    "0 4 8 10 12 14 15",
    "0 6 8 12 14",
  ],
  [
    "0 4 8 12",
    "0 3 6 10 12 14",
    "0 2 7 8 10 14",
    "0 3 5 8 11 15",
    "0 4 6 9 12 14",
    "0 4 6 8 11 13 14",
    "0 3 6 8 12 14 15",
  ],
].map((row) => row.map((str) => str.split(" ").map(Number)));
const phraseNames = ["Pulse", "Backbeat", "Space", "Hook", "Displacement", "Turnaround", "Pickup"];
const forms = [
  ["Quiet / loud", "Em | C | G | D", 108, "4/4", "Intro Verse Chorus Verse Chorus Bridge Chorus"],
  ["Shifting ground", "Dm | Bb | Gm | A7", 118, "7/8", "Intro Verse Build Chorus Solo Chorus"],
  ["Pocket change", "E7 | E7 | A7 | B7", 104, "4/4", "Intro Verse Chorus Breakdown Solo Chorus"],
  ["Night drive", "D | A | Bm | G", 132, "4/4", "Intro Verse Build Chorus Verse Chorus Outro"],
  ["Slow orbit", "Am | Am | D | G", 88, "6/8", "Intro Verse Chorus Breakdown Solo Outro"],
  [
    "Twelve bars",
    "A7 | D7 | A7 | A7 | D7 | D7 | A7 | A7 | E7 | D7 | A7 | E7",
    98,
    "4/4",
    "Verse Verse Solo Verse",
  ],
  ["After hours", "Dm9 | G13 | Cmaj7 | A7", 124, "4/4", "Intro Verse Bridge Verse Solo Outro"],
];
function section(name = "Verse", bars = 4, chords = "Am7 | Fmaj7 | C | G", meter = "4/4", player = 0) {
  return {
    id: uid(),
    name,
    bars,
    chords,
    meter,
    group: groups[meters.indexOf(meter)],
    player,
    style: player,
    role:
      name === "Intro" ? "Riff" : name.includes("Chorus") ? "Driver" : name === "Solo" ? "Walking" : "Groove",
    relation: "Adaptive",
    energy: name.includes("Chorus") ? 84 : 60,
    density: 57,
    melody: 54,
    kick: 72,
    expression: 66,
    human: 32,
    gate: 81,
    sync: 42,
    risk: 26,
    fills: 48,
    pocket: 0,
    low: 36,
    high: 59,
    locks: [],
    takes: [],
    active: null,
    phrase: -1,
    weights: {},
  };
}
function song(form = -1) {
  const f = forms[form],
    p = {
      version: 1,
      title: f ? f[0] : "Midnight Run",
      rig: copy(defaultRig),
      players: copy(roster),
      guides: {},
      tempos: [{ tick: 0, bpm: f ? f[2] : 112 }],
    };
  p.sections = f
    ? f[4].split(" ").map((n) => section(n, form === 5 ? 12 : n === "Intro" ? 4 : 8, f[1], f[3], form))
    : [
        section("Intro", 4, "Am7"),
        section("Verse", 8),
        section("Build", 4, "Dm | F | G | E7", "7/8", 1),
        section("Chorus", 8, "Am | F | C | G"),
        section("Final Chorus", 8, "Am | F | C | G"),
      ];
  if (!f) {
    p.sections[1].player = 2;
    p.sections[1].style = 2;
    p.sections[4].link = p.sections[3].id;
  }
  for (const s of p.sections) {
    s.takes = generate(p, s, 4, 173 + p.sections.indexOf(s));
    s.active = s.takes[0].id;
  }
  return p;
}
function guideSlice(p, s, kind) {
  const g = p.guides[kind];
  if (!g) return [];
  const begin = startOf(p, s) - (g.offset || 0),
    end = begin + lengthOf(s),
    result = [];
  const step = g.loop ? Math.max(120, g.end) : Infinity;
  let base = g.loop ? Math.floor(begin / step) * step : 0;
  for (; base < end; base += step) {
    for (const n of g.notes) {
      const t = n.tick + base - begin;
      if (t >= lengthOf(s)) break;
      if (t >= 0) result.push({ ...n, t });
    }
    if (!g.loop) break;
  }
  return result;
}
function drumNotes(p, s) {
  const g = p.guides.drums;
  if (g)
    return guideSlice(p, s, "drums").map((n) => ({
      ...n,
      role: n.pitch === g.kick ? "kick" : n.pitch === g.snare ? "snare" : n.pitch === g.hat ? "hat" : "kit",
    }));
  const list = [],
    bar = barTicks(s);
  for (let i = 0; i < s.bars; i++) {
    const add = (t, role, velocity) => list.push({ t: i * bar + t, role, velocity });
    for (let t = 0; t < bar; t += 480) add(t, "hat", t % 960 ? 42 : 66);
    for (let t = 0; t < bar; t += 1920) {
      add(t, "kick", 104);
      if (t + 960 < bar) add(t + 960, "snare", 93);
    }
    if (bar >= 3360) add(i % 2 ? 2640 : 1440, "kick", 82);
  }
  return list;
}
const atTime = (list, t) => list.findLast((x) => x.t <= t) || list[0];
function fit(pcVal, target, s) {
  let best,
    score = Infinity;
  for (let i = s.low; i <= s.high; i++)
    if (mod(i - pcVal, 12) === 0 && Math.abs(i - target) < score) {
      score = Math.abs(i - target);
      best = i;
    }
  if (best == null) throw Error("Pitch range must span at least an octave.");
  return best;
}
function perform(s, player, notes, seed) {
  const rand = rng(seed);
  return notes
    .map((n, i) => {
      if (n.lock || n.fxLock || s.locks.includes(Math.floor(n.t / barTicks(s)))) return n;
      const prev = notes[i - 1],
        next = notes[i + 1],
        gap = (next?.t ?? lengthOf(s)) - n.t;
      let fx = "Open";
      if (rand() < s.expression / 155) {
        const palette = [
          ...player.gestures,
          ...player.gestures,
          "Muted",
          "Slide in",
          "Legato",
          "Vibrato",
          "Dead",
          "Slide down",
          "Bend",
          "Harmonic",
          "Slap",
          "Pop",
          "High fret",
          "Slide up",
        ];
        const allowed = palette.filter((x) => {
          if ((s.weights[x] ?? 100) <= rand() * 100) return false;
          if (x === "Legato")
            return prev && n.p !== prev.p && Math.abs(n.p - prev.p) <= 3 && n.t - prev.t < 800;
          if (x === "Dead") return n.t % 960 && gap <= 480 && !n.anchor;
          if (x === "Slide in") return prev && n.p !== prev.p;
          if (x === "Harmonic") return n.p >= 48;
          if (x === "Pop" || x === "Slap") return s.style === 2 && n.t > 0;
          if (["Vibrato", "Bend", "Slide up", "Slide down"].includes(x)) return gap >= 720;
          return true;
        });
        if (allowed.length) fx = allowed[Math.floor(rand() * allowed.length)];
      }
      return {
        ...n,
        fx,
        d: Math.max(
          1,
          Math.min(
            n.max || gap,
            gap,
            Math.round(gap * (fx === "Dead" ? 0.22 : fx === "Muted" ? 0.55 : s.gate / 100)),
          ),
        ),
        v: clamp(
          Math.round(
            43 + s.energy * 0.58 + (n.anchor ? 14 : 0) + (rand() - 0.5) * 18 - (fx === "Dead" ? 35 : 0),
          ),
          1,
          127,
        ),
        shift: Math.round(
          (rand() - 0.5) * s.human * 0.65 + s.pocket + (s.style === 5 && n.t % 960 === 480 ? 155 : 0),
        ),
      };
    })
    .map((n, i, a) =>
      a[i + 1]?.fx === "Legato" && !n.lock && !s.locks.includes(Math.floor(n.t / barTicks(s)))
        ? { ...n, d: a[i + 1].t - n.t }
        : n,
    );
}
function generate(p, s, count = 4, seed = Math.floor(Math.random() * 4294967296), mode = "new") {
  const chords = harmony(s),
    player = p.players[s.player],
    bar = barTicks(s),
    end = lengthOf(s),
    old = active(s);
  const drums = drumNotes(p, s),
    kicks = drums.filter((n) => n.role === "kick"),
    guitar = guideSlice(p, s, "guitar");
  const parent = p.sections.find((item) => item.id === s.link),
    linked = parent && active(parent),
    input = old?.notes || [];
  const motif = mode === "rhythm" ? input : linked?.notes;
  const guideByBar = Array.from({ length: s.bars }, (_, i) => {
    const hits = drums.filter((n) => Math.floor(n.t / bar) === i);
    const tail = hits.filter((n) => n.t % bar >= bar - 960 && ["snare", "kit"].includes(n.role));
    return {
      fill: tail.length >= 3,
      backbeats: hits.filter((n) => n.role === "snare" && n.velocity >= 70),
      kicks: hits.filter((n) => n.role === "kick"),
    };
  });
  const candidates = [],
    seen = new Set();
  if (s.role.toLowerCase().includes("guitar") && !guitar.length && mode !== "performance")
    throw Error("Load a guitar guide for this section first.");
  if (mode === "performance" || mode === "notes") {
    if (!old) throw Error("Pick a take first.");
    let notes = copy(input);
    if (mode === "notes") {
      const random = rng(seed);
      notes = notes.map((n, i) => {
        const target = n.t + (random() > 0.5 ? 120 : -120),
          c = atTime(chords, n.t);
        return n.lock ||
          n.fxLock ||
          s.locks.includes(Math.floor(n.t / bar)) ||
          n.t % bar === 0 ||
          target < 0 ||
          target >= end ||
          atTime(chords, target) !== c ||
          target <= (input[i - 1]?.t ?? -1) + 120 ||
          target >= (input[i + 1]?.t ?? end) - 120
          ? n
          : { ...n, t: target };
      });
    }
    return [
      {
        id: uid(),
        seed,
        name: mode === "notes" ? "New rhythm" : "New performance",
        notes: perform(s, player, notes, seed),
      },
    ];
  }
  const accents = [0];
  for (const g of s.group.split("+").map(Number))
    accents.push(accents.at(-1) + (g * 3840) / Number(s.meter.split("/")[1]));
  const nextSec = p.sections[p.sections.indexOf(s) + 1],
    nextChord = nextSec ? harmony(nextSec)[0] : chords[0];
  for (let k = 0; k < (count === 1 ? 4 : 24); k++) {
    const rand = rng(seed + k * 7919),
      variant = k % 4;
    const idx =
      s.phrase >= 0
        ? s.phrase
        : mode === "similar" && old?.pattern != null
          ? old.pattern
          : [1, 3, 2, 4, 0, 5, 6][(variant + Math.floor(k / 4)) % 7];
    const pattern = grooves[s.style][idx],
      slots = new Set(),
      fixed = input.filter((n) => n.lock || n.fxLock || s.locks.includes(Math.floor(n.t / bar)));
    const linkedPitch = new Map();
    const add = (t) => {
      if (t >= 0 && t < end && !atTime(chords, t).rest) slots.add(t);
    };
    const drive = s.role === "Driver",
      thin = ["Atmosphere", "Foundation"].includes(s.role);
    for (let i = 0; i < s.bars; i++) {
      const a = i * bar,
        b = a + bar;
      const { kicks: hit, fill, backbeats } = guideByBar[i];
      const relationship = s.relation === "Adaptive" ? (i % 4 === 3 ? "Interlocking" : "Locked") : s.relation;
      if (mode !== "rhythm" && s.role.toLowerCase().includes("guitar")) {
        const attacks = guitar.filter((n) => n.t >= a && n.t < b);
        let last = -Infinity;
        if (s.role !== "Guitar unison") chords.filter((c) => c.t >= a && c.t < b).forEach((c) => add(c.t));
        for (const n of attacks) {
          if (s.role === "Guitar unison") add(n.t);
          if (
            s.role === "Simplify guitar" &&
            n.t - last >= 480 &&
            (n.velocity >= 80 || n.t % 960 < 80 || last === -Infinity)
          ) {
            add(n.t);
            last = n.t;
          }
          if (s.role === "Answer guitar") {
            const response = n.t + (variant % 2 ? 480 : 240);
            if (response < b && !attacks.some((x) => Math.abs(x.t - response) < 180)) add(response);
          }
        }
        continue;
      }
      if (motif) {
        const from = mode === "rhythm" ? s : parent;
        motif
          .filter((n) => Math.floor(n.t / barTicks(from)) === i % from.bars)
          .forEach((n) => {
            const at = a + Math.round(((n.t % barTicks(from)) * bar) / barTicks(from));
            add(at);
            if (mode !== "rhythm") linkedPitch.set(at, n.p);
          });
        if (mode === "rhythm" || i < s.bars - 1) continue;
      }
      if (relationship === "Unison" && kicks.length) {
        hit.forEach((n) => add(n.t));
        continue;
      }
      chords.filter((c) => c.t >= a && c.t < b).forEach((c) => add(c.t));
      if (s.meter !== "4/4") accents.slice(0, -1).forEach((t) => add(a + t));
      const base = drive
        ? Array.from({ length: bar / 480 }, (_, j) => j * 2)
        : s.role === "Walking"
          ? [0, 4, 8, 12, 16, 20]
          : thin
            ? [0, 8]
            : pattern.concat(pattern.filter((x) => (x + 16) * 240 < bar).map((x) => x + 16));
      for (const step of base) {
        if (step * 240 >= bar || rand() > (0.46 + s.density / 103) * player.density) continue;
        const t = a + step * 240;
        if (relationship === "Interlocking" && [...hit, ...backbeats].some((n) => Math.abs(n.t - t) < 100))
          continue;
        add(t);
      }
      if (!thin && s.role !== "Walking") {
        for (let t = 240; t < bar; t += 240)
          if (rand() < (s.density / 100) ** 2 * (t % 480 ? s.sync / 150 : 0.44)) add(a + t);
      }
      if (relationship !== "Independent" && (!thin || s.kick > 80)) {
        hit.forEach((n) => {
          if (rand() > (s.kick / 100) * (0.6 + n.velocity / 200)) return;
          const t =
            n.t +
            (["Interlocking", "Conversational"].includes(relationship)
              ? relationship === "Conversational"
                ? 480
                : 240
              : 0);
          if (t < b) {
            for (const x of slots) if (Math.abs(x - t) < 95 && x % bar !== 0) slots.delete(x);
            add(t);
          }
        });
      }
      if (fill && s.relation === "Adaptive") {
        for (const t of slots) if (t > b - 960 && t < b && !chords.some((c) => c.t === t)) slots.delete(t);
      } else if ((i % 4 === 3 || i === s.bars - 1) && rand() < s.fills / 100) {
        add(b - 480);
        if (!thin) add(b - 240);
      }
    }
    const times = [...slots]
      .sort((a, b) => a - b)
      .filter(
        (t, i, arr) =>
          !s.locks.includes(Math.floor(t / bar)) &&
          !fixed.some((n) => Math.abs(n.t - t) < 100) &&
          (mode === "rhythm" || !i || t - arr[i - 1] >= 80),
      );
    let prev = s.low + 5,
      score = 0,
      local = 0;
    let notes = times.map((t, i) => {
      const c = atTime(chords, t),
        dest = chords[chords.indexOf(c) + 1] || nextChord;
      if (t % bar === 0) local = 0;
      const anchor = c.t === t || t % bar === 0,
        kick = kicks.some((n) => Math.abs(n.t - t) < 70);
      let pitch = c.bass;
      const step = player.shape[(local + variant) % player.shape.length];
      const move =
        player.move * 0.52 +
        s.melody / 125 +
        (["Lead", "Improvisation", "Countermelody"].includes(s.role) ? 0.35 : 0);
      let octave = false;
      if (!anchor && s.role === "Pedal") pitch = chords.find((x) => !x.rest)?.bass ?? pitch;
      else if (!anchor && s.role !== "Foundation" && rand() < move) {
        const tone =
          s.role === "Walking"
            ? local % 4
            : s.role === "Riff"
              ? step
              : rand() < 0.72
                ? step
                : Math.floor(rand() * 5);
        pitch = c.root + ([0, c.third, c.fifth, 0, c.tones[3] ?? c.fifth][tone] ?? c.fifth);
        if (!c.tones.includes(mod(pitch - c.root, 12))) pitch = c.root;
        octave = tone === 3;
        if (!dest.rest && (dest.t > t ? dest.t : end) - t <= 480 && rand() < s.risk / 100)
          pitch = dest.bass + (rand() < 0.5 ? -1 : 1);
      }
      if (s.scale && s.role === "Riff" && !anchor)
        pitch = c.root + s.scale[mod(step + variant, s.scale.length)];
      if (linkedPitch.has(t) && !anchor && variant === 0) {
        const ref = linkedPitch.get(t);
        const options = c.tones.map((step) => fit(c.root + step, ref, s));
        pitch = options.sort((a, b) => Math.abs(a - ref) - Math.abs(b - ref))[0];
        octave = false;
      }
      if (mode !== "rhythm" && (s.role === "Guitar unison" || s.role === "Simplify guitar"))
        pitch = guitar.find((n) => n.t === t)?.pitch ?? pitch;
      const target = anchor ? s.low + 5 : octave ? s.high - 2 : prev * 0.6 + (s.low + 7 + variant) * 0.4;
      const pitchOut = fit(pitch, linkedPitch.has(t) && variant === 0 ? linkedPitch.get(t) : target, s);
      score += kick && s.relation !== "Independent" ? s.kick / 100 : 0;
      score -= Math.max(0, Math.abs(prev - pitchOut) - 9) * 0.13;
      prev = pitchOut;
      local++;
      return {
        id: uid(),
        p: pitchOut,
        t,
        anchor: anchor || kick,
        max: (chords.find((x) => x.t > t)?.t ?? end) - t,
      };
    });
    notes = notes.concat(copy(fixed)).sort((a, b) => a.t - b.t);
    const signature = notes.map((n) => n.t + "_" + n.p).join(",");
    if (seen.has(signature)) continue;
    seen.add(signature);
    score =
      score / Math.max(1, notes.length) -
      Math.abs(notes.length / s.bars - (thin ? 2 : 3 + s.density / 17)) * 0.07 +
      rand() * 0.1 +
      (linked && variant === 0 ? 0.45 : 0);
    candidates.push({
      id: uid(),
      pattern: idx,
      seed: seed + k * 7919,
      score,
      name: phraseNames[idx],
      notes: perform(s, player, notes, seed + k * 7919),
    });
  }
  const takes = [];
  while (takes.length < count && candidates.length) {
    const rank = (c) =>
      c.score -
      takes.reduce(
        (v, t) =>
          v +
          (t.pattern === c.pattern ? 0.65 : 0) +
          t.notes.filter((n, i) => n.t === c.notes[i]?.t && n.p === c.notes[i]?.p).length /
            Math.max(1, t.notes.length),
        0,
      );
    candidates.sort((a, b) => rank(b) - rank(a));
    takes.push(candidates.shift());
  }
  return takes;
}
function detectChords(g, s, p) {
  const notes = guideSlice(p, s, "harmony"),
    bar = barTicks(s);
  return Array.from({ length: s.bars }, (_, i) => {
    const t = i * bar,
      heard = notes.filter((n) => n.t < t + bar && n.t + n.duration > t).map((n) => n.pitch);
    if (!heard.length) return "-";
    const bass = Math.min(...heard) % 12,
      pcs = [...new Set(heard.map((n) => n % 12))];
    const options = pcs.flatMap((root) =>
      ["", "m", "7", "maj7", "m7", "dim", "sus4", "5"].map((q) => {
        const c = chord(names[root] + q),
          matches = c.tones.filter((n) => pcs.includes((n + root) % 12)).length;
        return {
          score: matches * 3 - c.tones.length + (root === bass ? 0.75 : 0),
          label: c.symbol + (root === bass ? "" : "/" + names[bass]),
        };
      }),
    );
    return options.sort((a, b) => b.score - a.score)[0].label;
  }).join(" | ");
}
