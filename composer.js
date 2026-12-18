"use strict";

const directions = ["Pocket", "Hook", "Melodic", "Adventurous"];
const directionNotes = {
  Pocket: "Shared kick accents and space around the snare",
  Hook: "A recurring figure with a changing answer",
  Melodic: "Chord tones connected by stepwise movement",
  Adventurous: "Displaced accents, octave jumps and pickups",
};

function captureHook(s, t, range, mode = "Repeat") {
  const bar = barTicks(s),
    first = range[0] * bar,
    chart = harmony(s);
  const notes = [];
  for (const n of t.notes) {
    if (n.t < first || n.t >= (range[1] + 1) * bar) continue;
    const c = atTime(chart, n.t);
    if (c.rest) continue;
    const root = fit(c.root, s.low + 5, s);
    notes.push({
      t: n.t - first,
      d: n.d,
      v: n.v,
      p: n.p,
      chord: c.symbol,
      degree: c.tones.indexOf(mod(n.p - c.root, 12)),
      interval: n.p - root,
      bass: mod(n.p - c.bass, 12) === 0,
      dead: n.fx === "Dead",
    });
  }
  if (!notes.length) throw Error("Select at least one note in the hook.");
  return {
    source: s.name,
    sourceId: s.id,
    takeId: t.id,
    start: range[0],
    mode,
    bars: range[1] - range[0] + 1,
    bar,
    notes,
  };
}

function hookSlots(s, hook, i) {
  const bar = barTicks(s),
    rel = i - (s.id === hook.sourceId ? hook.start : 0),
    sourceBar = mod(rel, hook.bars);
  const notes = hook.notes.filter((n) => Math.floor(n.t / hook.bar) === sourceBar);
  const original = s.id === hook.sourceId && rel >= 0 && rel < hook.bars;
  const answer = hook.mode === "Answer" && !original && mod(Math.floor(rel / hook.bars), 2) === 1;
  return notes.map((n, j) => ({
    t: i * bar + Math.min(bar - 1, Math.round(((n.t % hook.bar) * bar) / hook.bar)),
    ref: n,
    lift: hook.mode === "Lift an octave" && !original,
    answer: answer && j === notes.length - 1,
    hookLength: Math.max(1, Math.round((n.d * bar) / hook.bar)),
    hookAccent: clamp(n.v - 84, -22, 27),
  }));
}

function adaptHookPitch(s, c, item) {
  const n = item.ref,
    same = n.chord === c.symbol;
  let pcVal = n.bass ? c.bass : c.root + (c.tones[n.degree] ?? n.interval);
  const goal = same ? n.p : fit(c.root, s.low + 5, s) + n.interval;
  if (item.answer && c.t !== item.t) pcVal = c.root + (n.degree === 2 ? c.tones[1] : c.fifth);
  else if (c.t === item.t && (!same || c.bass !== c.root)) pcVal = c.bass;
  return fit(pcVal, goal + (item.lift ? 12 : 0), s);
}

// Evaluate the reachable string/fret positions of each octave. Prefer a nearby
// hand position on short gaps, but let the player deliberately jump registers.
function fingerings(p) {
  const open = p < 28 ? [23, 28, 33, 38, 43] : [28, 33, 38, 43];
  const options = open.filter((key) => p >= key && p - key <= 24).map((key) => ({ key, fret: p - key }));
  return options.length ? options : [{ key: 43, fret: p - 43 }];
}
function movement(from, to) {
  if (!from) return 0;
  const stringChange = Math.abs(from.key - to.key) / 5;
  const handShift = from.fret && to.fret ? Math.abs(from.fret - to.fret) : 0;
  return Math.max(0, handShift - 3) * 1.5 + Math.max(0, stringChange - 1) * 2 + stringChange * 0.28;
}
function choosePosition(s, pcVal, goal, prev, gap, strict = false) {
  let best;
  for (let p = s.low + mod(pcVal - s.low, 12); p <= s.high; p += 12) {
    if (strict && p !== goal) continue;
    for (const pos of fingerings(p)) {
      const travel = movement(prev?.pos, pos);
      const cost =
        Math.abs(goal - p) + travel * (gap <= 300 ? 0.95 : 0.33) + Math.max(0, pos.fret - 14) * 0.09;
      if (!best || cost < best.cost) best = { p, pos, cost, travel };
    }
  }
  if (!best) throw Error("Check the playing range.");
  return best;
}

function composition(p, s) {
  const bar = barTicks(s),
    end = lengthOf(s),
    chart = harmony(s),
    drums = drumFeel(p, s);
  const vocals = s.vocal === "Ignore" ? [] : vocalPhrases(p, s);
  const singing = (t) => vocals.some((x) => x.t <= t && t < x.end);
  const next = p.sections[p.sections.indexOf(s) + 1],
    first = next && harmony(next)[0];
  const attack = next && active(next)?.notes.find((n) => n.fx !== "Dead");
  const destination =
    first && !first.rest && (!active(next) || attack?.t === 0)
      ? (attack?.p ?? fit(first.bass, s.low + 5, s))
      : null;
  let accent = 0;
  const groups = s.group.split("+").map((v) => {
    const at = accent;
    accent += (Number(v) * 3840) / Number(s.meter.split("/")[1]);
    return at;
  });
  const guitar = guideSlice(p, s, "guitar");
  const parent = p.sections.find((item) => item.id === s.link);
  const linked =
    parent && !s.hook && active(parent)?.notes.length && harmony(parent).some((c) => !c.rest)
      ? captureHook(
          parent,
          active(parent),
          [0, parent.bars - 1],
          /chorus/i.test(s.name) && !/chorus/i.test(parent.name) ? "Lift an octave" : "Answer",
        )
      : null;
  const input = active(s)?.notes || [];
  const fixed = input.filter((n) => protectedNote(s, n));
  return {
    p,
    s,
    bar,
    end,
    chart,
    drums,
    vocals,
    singing,
    groups,
    guitar,
    next,
    destination,
    linked,
    input,
    fixed,
    player: p.players[s.player],
  };
}

function guitarSlots(ctx, add, variant) {
  const { s, chart, guitar, end } = ctx;
  if (!guitar.length) throw Error("Load a guitar guide for this section first.");
  if (s.role !== "Guitar unison") for (const c of chart) add(c.t);
  let last = -Infinity;
  for (const n of guitar) {
    if (
      s.role === "Guitar unison" ||
      (s.role === "Simplify guitar" &&
        n.t - last >= 480 &&
        (n.velocity >= 80 || n.t % 960 < 80 || last === -Infinity))
    ) {
      add(n.t, { guitar: n.pitch });
      last = n.t;
    }
    if (s.role === "Answer guitar") {
      const t = n.t + (variant % 2 ? 480 : 240);
      if (t < end && !guitar.some((x) => Math.abs(x.t - t) < 180)) add(t, { reply: true });
    }
  }
}

// Draw the two halves of a phrase once. The second pair repeats the call
// and changes the answer. Longer sections can vary the final response.
function phraseRhythm(ctx, kind, pattern, seed) {
  const { s, player, bar, groups } = ctx;
  const base = grooves[s.style][pattern];
  const pulse = Array.from({ length: bar / 240 }, (_, j) => j);
  const thin = ["Foundation", "Atmosphere"].includes(s.role);
  const hook = kind === "Hook",
    pocket = kind === "Pocket",
    adventurous = kind === "Adventurous";
  return [0, 1].map((side) => {
    const rand = rng(seed + side * 7919),
      result = new Set();
    const density = clamp(s.density * player.density, 0, 120);
    const add = (step) => {
      if (step >= 0 && step * 240 < bar) result.add(step * 240);
    };
    if (thin) {
      if (s.role === "Foundation" && density > 25) add(8);
      if (density > 75) add(4);
    } else if (s.role === "Walking") {
      for (const step of pulse) if (step % 4 === 0) add(step);
    } else if (hook && s.phrase < 0 && s.meter === "4/4" && s.role !== "Driver") {
      const figures = [
        [0, 6, 7, 8],
        [0, 3, 6, 8],
        [0, 2, 6, 9],
        [0, 4, 7, 8],
      ];
      const figure = figures[pattern % figures.length];
      for (const step of figure) if (!step || density > 21 || step % 4 === 0) add(step);
      if (side && density > 36) add(11);
    } else {
      for (const step of pulse) {
        const onPattern = s.role === "Driver" ? step % 2 === 0 : base.includes(step % 16);
        const chance = onPattern
          ? 0.35 + density / 100
          : (density / 100) ** 2 * (step % 2 ? s.sync / 115 : 0.32);
        if (rand() < chance * (pocket ? 0.64 : adventurous ? 1.26 : 1)) add(step);
      }
      if (adventurous && s.sync > 20) add(side ? 5 : 3);
      if (side && !pocket && s.sync > 35 && s.phrase < 0) add(Math.floor((bar / 240) * 0.7));
    }
    if (s.meter !== "4/4") for (const t of groups) result.add(t);
    return [...result].sort((a, b) => a - b);
  });
}

function writeRhythm(ctx, kind, pattern, seed, mode, variation) {
  const { s, bar, end, chart, drums, singing, vocals, input, fixed, linked } = ctx;
  const slots = new Map(),
    rand = rng(seed ^ 0x153db72);
  const exact = mode === "rhythm";
  const add = (t, meta = {}) => {
    if (t < 0 || t >= end || s.locks.includes(Math.floor(t / bar)) || atTime(chart, t).rest) return;
    if (fixed.some((n) => (exact ? n.t === t : (t >= n.t && t < n.t + n.d) || Math.abs(n.t - t) < 60)))
      return;
    slots.set(t, { ...slots.get(t), t, ...meta });
  };
  const hook = s.hook || (kind === "Hook" && linked);
  const guitar = s.role.toLowerCase().includes("guitar");
  if (exact) input.forEach((n) => add(n.t));
  else if (!s.hook && guitar) guitarSlots(ctx, add, variation);
  else if (!s.hook && s.relation === "Unison" && drums.kicks.size)
    for (const hit of drums.kicks.values()) add(hit.t);
  else if (hook) {
    for (let i = 0; i < s.bars; i++) for (const slot of hookSlots(s, hook, i)) add(slot.t, slot);
  } else {
    const motif = phraseRhythm(ctx, kind, pattern, seed);
    const thin = ["Foundation", "Atmosphere", "Walking"].includes(s.role);
    const varyLast = s.bars >= 8 && !thin && s.fills > 0;
    for (let i = 0; i < s.bars; i++) {
      const a = i * bar,
        b = a + bar,
        part = drums.bars[i],
        cadence = i % 4 === 3 || i === s.bars - 1;
      const relation =
        s.relation === "Adaptive"
          ? cadence && !part.fill && kind !== "Pocket"
            ? "Interlocking"
            : "Locked"
          : s.relation;
      const shared = (t) => part.kicks.some((n) => t === n.t) || part.snares.some((n) => t === n.t);
      const extra = (t, meta = {}) => {
        if (t >= b || t < a || (part.fill && t >= b - 960 && s.relation === "Adaptive")) return;
        if (relation === "Interlocking" && shared(t)) return;
        if (singing(t) && !drums.kicks.get(t)?.strong && !ctx.groups.includes(t - a)) return;
        if (singing(t) && vocals.some((x) => x.t === t) && t !== a && !drums.kicks.get(t)?.strong) return;
        add(t, meta);
      };
      for (const c of chart) if (c.t >= a && c.t < b) add(c.t);
      for (const tick of motif[i % 2]) extra(a + tick);
      if (relation !== "Independent" && (!thin || s.kick > 80))
        for (const hit of part.kicks) {
          if (kind === "Hook" && !hit.strong) continue;
          const chance = (s.kick / 100) * (hit.strong ? 1.45 : 0.73) * (kind === "Pocket" ? 1.5 : 1);
          if (rand() > chance) continue;
          if (relation === "Conversational" && i % 2 === 0) continue;
          const offset = relation === "Interlocking" ? 240 : relation === "Conversational" ? 480 : 0;
          extra(hit.t + offset, { reply: offset > 0 });
        }
      if (cadence && !thin && rand() < s.fills / 100 && kind !== "Pocket") {
        extra(b - 480, { reply: true });
        if (kind === "Adventurous" || i === s.bars - 1) extra(b - 240, { reply: true });
      }
      if (varyLast && i === s.bars - 1 && rand() < s.fills / 65) {
        extra(b - 720, { reply: true });
        extra(b - 240, { reply: true });
      }
      if (dynamicCurve(s, i) > 0.15 && !thin) extra(b - 480, { reply: true });
      if (kind === "Melodic" && !thin)
        for (const c of chart) if (c.t > a + 480 && c.t <= b) extra(c.t - 480, { reply: true });
    }
    if (s.vocal !== "Leave room" && !thin)
      for (const [i, v] of vocals.entries()) {
        const stop = vocals[i + 1]?.t ?? end;
        const start = Math.ceil((v.end + 120) / 240) * 240;
        if (stop - start < 720 || drums.bars[Math.floor(start / bar)]?.fill) continue;
        for (const t of [start, start + 240]) {
          if (s.relation === "Interlocking" && drums.kicks.has(t)) continue;
          add(t, { reply: true });
        }
      }
  }
  const sorted = [...slots.values()].sort((a, b) => a.t - b.t);
  if (exact || hook) return sorted;
  // Preserve the actual chord boundary when a guide event almost coincides with it.
  const result = [];
  for (const item of sorted) {
    if (item.t - result.at(-1)?.t < 80) {
      if (atTime(chart, item.t).t === item.t) result[result.length - 1] = item;
    } else result.push(item);
  }
  return result;
}

function writePitches(ctx, slots, kind, seed, variation) {
  const { s, bar, chart, drums, player, groups, fixed, singing } = ctx;
  let previous,
    local = 0,
    score = 0;
  const first = chart.find((c) => !c.rest);
  const notes = [];
  const shapes = [
    [0, 2, 1, 0, 2, 1],
    [0, 2, 4, 0, 1, 2],
    [0, 1, 2, 3, 2, 1],
  ];
  for (const [i, item] of slots.entries()) {
    const { t } = item,
      c = atTime(chart, t),
      pos = t % bar,
      b = Math.floor(t / bar);
    const change = c.t === t,
      groupStart = groups.includes(pos),
      hit = drums.kicks.get(t);
    const next = slots[i + 1],
      nextChord = chart[chart.indexOf(c) + 1];
    if (change || !pos) local = 0;
    const rand = rng(seed + pos * 9137 + (b % 2) * 7001);
    const root = fit(c.bass, s.low + 5, s);
    const motion = clamp(
      s.melody / 110 +
        player.move * 0.46 +
        (["Lead", "Improvisation", "Countermelody"].includes(s.role) ? 0.3 : 0),
      0,
      1,
    );
    const shape = kind === "Hook" ? shapes[variation % shapes.length] : player.shape;
    let pitch = root,
      goal = root,
      strict = false,
      approach = false;
    const melodic = kind === "Melodic" || s.role === "Walking";
    if (item.ref) {
      pitch = goal = adaptHookPitch(s, c, item);
      strict = true;
    } else if (item.guitar != null) {
      pitch = item.guitar;
      goal = previous?.p ?? root;
    } else if (!change && s.role === "Pedal") {
      pitch = goal = fit(first.bass, s.low + 5, s);
    } else if (!change && s.role !== "Foundation" && !singing(t)) {
      let tone = shape[(local + (kind === "Hook" ? 0 : variation)) % shape.length];
      if (kind === "Pocket" && !item.reply) tone = rand() < 0.72 ? 0 : 2;
      if (melodic) tone = [0, 1, 2, 4, 3, 2, 1, 0][mod(local + (variation % 2 ? 2 : 0), 8)];
      if (kind === "Adventurous" && pos % 480 && rand() < 0.6) tone = 3;
      if (item.reply) tone = local % 2 ? 2 : 1;
      if (rand() > motion && s.role !== "Riff" && !melodic && !item.reply) tone = 0;
      const interval = [0, c.tones[1], c.fifth, 0, c.tones[3] ?? c.fifth][tone] ?? c.fifth;
      pitch = c.root + interval;
      if (s.scale && s.role === "Riff") pitch = c.root + s.scale[mod(tone + variation, s.scale.length)];
      const contour = melodic ? Math.min(local, 4) * 2 : 3;
      goal =
        tone === 3
          ? root + 12
          : tone === 0
            ? root
            : kind === "Hook"
              ? root + (local === 1 ? -4 : 1)
              : (previous?.p ?? root) * 0.55 + (root + contour) * 0.45;
      if (dynamicCurve(s, b) > 0.25 && tone !== 0) goal += 5;
      if (nextChord && !nextChord.rest && next?.t === nextChord.t && next.t - t <= 480) {
        const dest = fit(nextChord.bass, s.low + 5, s);
        if (rand() < s.risk / 100) {
          const direction = (previous?.p ?? root) > dest ? 1 : -1;
          const step = dest + direction;
          pitch = goal = step < s.low || step > s.high ? dest - direction : step;
          approach = true;
        } else if (melodic) {
          const options = c.tones.map((x) => fit(c.root + x, dest, s)).filter((p) => p !== dest);
          pitch = goal = options.sort((a, b) => Math.abs(a - dest) - Math.abs(b - dest))[0] ?? root;
        }
      }
      // A repeated fifth, lower neighbour and landing form the hook's signature.
      if (kind === "Hook" && !s.scale && !["Walking", "Atmosphere"].includes(s.role) && s.phrase < 0) {
        if (pos === 7 * 240 && next?.t === t + 240 && atTime(chart, next.t) === c) {
          const landing = fit(c.bass, root - 2 < s.low ? root + 12 : root, s);
          pitch = goal = landing - (c.tones.includes(10) ? 2 : 1);
          approach = true;
          if (goal < s.low) pitch = goal = landing + 1;
        } else if (pos === 8 * 240 && previous?.t === t - 240 && notes.at(-1)?.approach) {
          pitch = goal = fit(c.bass, previous.p, s);
          strict = true;
        }
      }
    }
    if (kind === "Pocket" && !strict && !approach && !s.scale && item.guitar == null)
      goal = fit(pitch, s.low + 5, s);
    const position = choosePosition(
      s,
      pitch,
      goal,
      previous,
      t - (previous?.t ?? 0),
      strict || (change && item.guitar == null) || approach,
    );
    const leap = previous ? Math.abs(position.p - previous.p) : 0;
    score -= position.travel * 0.09 + Math.max(0, leap - 9) * 0.12;
    if (s.relation === "Interlocking" || s.relation === "Conversational")
      score += item.reply ? 0.7 : hit && !change ? -0.6 : 0;
    else if (s.relation !== "Independent" && hit) score += (s.kick / 100) * (hit.strong ? 1.1 : 0.6);
    if (approach) score += 0.6;
    previous = { ...position, t };
    const note = {
      id: uid(),
      t,
      p: position.p,
      anchor: change || (!!hit && s.relation !== "Independent"),
      groupStart,
      approach,
    };
    if (item.ref)
      Object.assign(note, {
        hookNote: true,
        dead: item.ref.dead,
        hookLength: item.hookLength,
        hookAccent: item.hookAccent,
      });
    notes.push(note);
    local++;
  }
  score /= Math.max(1, notes.length);
  notes.push(...copy(fixed));
  notes.sort((a, b) => a.t - b.t);
  return { notes, score };
}

function landingStyle(ctx) {
  const { s, next, drums, destination } = ctx;
  if (s.landing && s.landing !== "Auto") return s.landing;
  if (!next) return s.role === "Riff" ? null : "Ring out";
  if (destination == null || drums.bars.at(-1).fill) return "Leave space";
  if (/build|pre.?chorus/i.test(s.name) || /chorus/i.test(next.name)) return "Lead in";
  return null;
}

// A manual landing is a surgical edit. Keep the notes before the tail and
// every lock byte-for-byte, even if the performer changes in the meantime.
function changeLanding(ctx, notes, style, manual = false) {
  const { s, end, chart, destination, bar } = ctx;
  const c = chart.at(-1);
  if (!style || c.rest || s.locks.includes(s.bars - 1)) {
    if (manual) throw Error("The last bar is locked or ends in a rest.");
    return notes;
  }
  const lead = style === "Lead in" || style === "Walk up";
  if (lead && destination == null) {
    if (manual) throw Error("The next section needs a sounding entry. Choose a stop or a held ending here.");
    style = "Leave space";
  }
  const span =
    style === "Lead in"
      ? 480
      : style === "Ring out" || style === "Stop together"
        ? Math.min(bar / 2, 1920)
        : 960;
  const from = Math.max(c.t, end - span);
  const locked = notes.some(
    (n) => protectedNote(s, n) && (n.t >= from || n.t + n.d + Math.max(0, n.shift || 0) > from),
  );
  if (locked) {
    if (manual) throw Error("Unlock the ending before replacing it.");
    return notes;
  }
  const result = notes.filter((n) => n.t < from);
  const prev = result.at(-1);
  if (prev && prev.t + prev.d + (prev.shift || 0) > from)
    result[result.length - 1] = { ...prev, d: Math.max(1, from - prev.t - Math.max(0, prev.shift || 0)) };
  const add = (t, p, d, v, ring = false) => {
    if (t < from) return;
    result.push({
      id: uid(),
      t,
      d: Math.max(1, Math.min(d, end - t)),
      p: fit(p, p, s),
      v,
      fx: "Open",
      shift: 0,
      anchor: true,
      target: true,
      ring,
    });
  };
  if (style === "Lead in" || style === "Walk up") {
    const dest = fit(destination, destination, s);
    const root = fit(c.bass, s.low + 5, s);
    const sign = dest === s.low ? 1 : -1;
    // A late chord change still gets its own bass note, even in a short cadence.
    if (c.t === from) {
      add(from, root, end - from - 28, 99);
      return result;
    }
    if (style === "Walk up") {
      const direction = dest - s.low >= 4 ? -1 : 1;
      const scale = c.tones
        .map((x) => fit(c.root + x, dest, s))
        .filter((p) => (p - dest) * direction >= 3 && Math.abs(p - dest) <= 5);
      add(end - 960, scale[0] ?? dest + direction * 4, 380, 86);
      add(end - 480, dest + direction * 2, 192, 87);
      add(end - 240, dest + direction, 215, 93);
    } else {
      const approach = dest + sign;
      const tone = c.tones
        .map((x) => fit(c.root + x, dest, s))
        .filter((x) => x !== dest && Math.abs(x - dest) <= 2)
        .sort((a, b) => Math.abs(a - dest) - Math.abs(b - dest))[0];
      add(from, tone ?? (s.risk > 0 ? approach : root), end - from - 28, 92);
    }
  } else if (style !== "Leave space") {
    const ring = style === "Ring out";
    add(from, fit(c.bass, s.low + 5, s), ring ? end - from - 1 : Math.min(360, end - from), 106, ring);
  }
  return result;
}

function developLine(ctx, mode, seed) {
  const { s, bar, end, input, player, chart, drums, p } = ctx;
  if (!active(s)) throw Error("Pick a take first.");
  const rand = rng(seed);
  let notes = copy(input);
  let settings = s;
  const labels = {
    performance: "New performance",
    notes: "New rhythm",
    space: "More space",
    heavy: "Heavier",
    build: "Build to chorus",
    vocals: "Under vocals",
  };
  if (mode === "notes") {
    let last = -Infinity;
    for (const [i, n] of notes.entries()) {
      const t = n.t + (rand() > 0.5 ? 120 : -120),
        c = atTime(chart, n.t);
      if (
        !protectedNote(s, n) &&
        n.t !== c.t &&
        t > last + 120 &&
        t < (notes[i + 1]?.t ?? end) - 120 &&
        atTime(chart, t) === c &&
        !s.locks.includes(Math.floor(t / bar))
      )
        n.t = t;
      last = n.t;
    }
  }
  if (mode === "space" || mode === "vocals") {
    if (mode === "vocals" && !ctx.vocals.length)
      throw Error("Load a vocal MIDI guide for this section and enable vocal awareness.");
    notes = notes.filter(
      (n) =>
        protectedNote(s, n) ||
        (mode === "vocals" && !ctx.singing(n.t)) ||
        atTime(chart, n.t).t === n.t ||
        drums.kicks.get(n.t)?.strong ||
        ctx.groups.includes(n.t % bar),
    );
    if (mode === "space")
      settings = { ...s, gate: Math.min(68, s.gate), expression: Math.min(32, s.expression) };
  }
  if (mode === "heavy") {
    for (const n of notes) if (!protectedNote(s, n)) n.p = fit(n.p, s.low + 4, s);
    settings = { ...s, energy: Math.max(86, s.energy), touch: "Tight", gate: 88, expression: 30 };
  }
  if (mode === "build") settings = { ...s, arc: "Build" };
  notes = perform(settings, player, notes, seed, drums, p.rig.disabled);
  if (mode === "vocals") {
    const originals = new Map(input.map((n) => [n.id, n]));
    notes = notes.map((n) => (ctx.singing(n.t) ? n : copy(originals.get(n.id))));
  }
  if (mode === "build") notes = changeLanding(ctx, notes, ctx.destination == null ? "Ring out" : "Lead in");
  return { id: uid(), name: labels[mode], seed, notes, parent: active(s).id };
}

function generate(p, s, count = 4, seed = Math.floor(Math.random() * 4294967296), mode = "new") {
  const ctx = composition(p, s),
    old = active(s);
  if (!["new", "similar", "rhythm", "arrange"].includes(mode)) return [developLine(ctx, mode, seed)];
  const preferred =
    s.hook || ctx.linked || s.role === "Riff"
      ? "Hook"
      : ["Lead", "Walking", "Countermelody"].includes(s.role)
        ? "Melodic"
        : s.role === "Improvisation"
          ? "Adventurous"
          : "Pocket";
  const single = mode === "similar" && directions.includes(old?.direction) ? old.direction : preferred;
  const kinds = s.hook && mode !== "rhythm" ? ["Hook"] : count === 1 ? [single] : directions;
  const seen = new Set(),
    takes = [];
  const need = Math.ceil(count / kinds.length);
  for (const kind of kinds) {
    const pool = [];
    for (let v = 0; v < (s.hook && mode !== "rhythm" ? 1 : count === 1 ? 4 : 6); v++) {
      const key = (seed + v * 7919 + directions.indexOf(kind) * 79177) >>> 0;
      const pattern =
        s.phrase >= 0
          ? s.phrase
          : mode === "similar" && old?.pattern != null
            ? old.pattern
            : mod([1, 0, 2, 4][directions.indexOf(kind)] + v + seed, 7);
      const slots = writeRhythm(ctx, kind, pattern, key, mode, v);
      const result = writePitches(ctx, slots, kind, key, v);
      const desired = ["Foundation", "Atmosphere"].includes(s.role) ? 2 : 3 + s.density / 17;
      const score = result.score - Math.abs(slots.length / s.bars - desired) * 0.06 + rng(key)() * 0.05;
      let notes = perform(s, ctx.player, result.notes, key, ctx.drums, p.rig.disabled);
      if (mode !== "rhythm" && mode !== "arrange" && canShapeEnding(s))
        notes = changeLanding(ctx, notes, landingStyle(ctx));
      const signature = notes.map((n) => n.t + "_" + n.p).join(",");
      if (pool.some((t) => t.signature === signature)) continue;
      pool.push({ signature, score, kind, seed: key, pattern, notes });
    }
    pool.sort((a, b) => b.score - a.score);
    let selected = 0;
    for (const { signature, kind, ...take } of pool) {
      if (seen.has(signature)) continue;
      seen.add(signature);
      const name =
        mode === "rhythm"
          ? "New pitches"
          : s.hook
            ? "Hook · " + s.hook.mode
            : kind + (selected ? " " + (selected + 1) : "");
      takes.push({ ...take, id: uid(), direction: kind, name, parent: old?.id });
      if (++selected === need) break;
    }
  }
  return takes.slice(0, count);
}

function canShapeEnding(s) {
  return (
    !s.hook &&
    s.relation !== "Unison" &&
    s.role !== "Guitar unison" &&
    (s.role !== "Simplify guitar" || (s.landing && s.landing !== "Auto"))
  );
}

// Resolve dependencies first, then write transitions against the selected
// registers. Only the newly added takes are touched by this second pass.
function arrange(p, count = 1, seed) {
  const planned = new Map(),
    visiting = new Set();
  function write(s) {
    if (planned.has(s)) return;
    if (visiting.has(s)) throw Error("Choose a motif source without a circular link.");
    visiting.add(s);
    const parent = p.sections.find((x) => x.id === s.link);
    if (parent && !s.hook) write(parent);
    const takes = generate(p, s, count, seed == null ? undefined : seed + p.sections.indexOf(s), "arrange");
    planned.set(s, takes);
    s.takes.push(...takes);
    const choice = s.role === "Riff" || s.link ? "Hook" : "Pocket";
    s.active = (takes.find((t) => t.name === choice) || takes[0]).id;
    s.stale = false;
    visiting.delete(s);
  }
  for (const s of p.sections) write(s);
  for (const [s, takes] of planned) {
    if (!canShapeEnding(s)) continue;
    const ctx = composition(p, s),
      style = landingStyle(ctx);
    if (style) for (const t of takes) t.notes = changeLanding(ctx, t.notes, style);
  }
}
