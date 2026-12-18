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
    touch: "Auto",
    arc: "Auto",
    landing: "Auto",
    vocal: "Answer gaps",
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
    p.sections[2].landing = "Lead in";
    p.sections[3].link = p.sections[0].id;
    p.sections[4].link = p.sections[3].id;
    p.sections[4].landing = "Ring out";
  }
  arrange(p, 4, 173);
  return p;
}
function guideSlice(p, s, kind, held = false) {
  const g = p.guides[kind];
  if (!g) return [];
  const begin = startOf(p, s) - (g.offset || 0),
    end = begin + lengthOf(s),
    result = [];
  const step = g.loop ? Math.max(120, g.end) : Infinity;
  let base = g.loop ? Math.floor(begin / step) * step : 0;
  if (held && g.loop && begin > base) base -= step;
  for (; base < end; base += step) {
    for (const n of g.notes) {
      const t = n.tick + base - begin;
      if (t >= lengthOf(s)) break;
      if (t >= 0) result.push({ ...n, t });
      else if (held && n.duration + t > 0) result.push({ ...n, t: 0, duration: n.duration + t });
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
function detectChords(g, s, p) {
  const notes = guideSlice(p, s, "harmony", true),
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
