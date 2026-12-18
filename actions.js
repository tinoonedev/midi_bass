"use strict";
const storeKey = "bassforge.v1",
  libKey = "bassforge.library.v1";
let fileKind;
function persist() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(project));
    saved = "Saved locally";
  } catch {
    saved = "Download JSON to save";
    toast("Local storage unavailable. Use Save to keep your project.");
  }
  if ($("saved")) $("saved").textContent = saved;
}
function remember(state) {
  historyBack.push({ state, index });
  if (historyBack.length > 32) historyBack.shift();
  historyNext = [];
}
function resetView() {
  page = 0;
  range = [0, 0];
  selected = null;
  queuedTake = null;
}
function edit(fn, keep = false) {
  const before = JSON.stringify(project),
    prev = index;
  try {
    fn();
    if (playing) stop();
    const after = index;
    index = prev;
    remember(before);
    index = after;
    if (!keep) resetView();
    if ($("modal").open) $("modal").close();
    persist();
    render();
  } catch (e) {
    index = prev;
    project = JSON.parse(before);
    throw e;
  }
}
function restore(from, to) {
  const snap = from.pop();
  if (!snap) return;
  stop();
  to.push({ state: JSON.stringify(project), index });
  project = JSON.parse(snap.state);
  index = snap.index;
  resetView();
  persist();
  render();
}
function numeric(id) {
  const el = $(id),
    n = el.valueAsNumber;
  if (!Number.isFinite(n) || !el.checkValidity())
    throw Error("Check " + (el.closest("label")?.textContent || id) + " (" + el.min + "–" + el.max + ").");
  return n;
}
const val = (id) => $(id).value.trim(),
  checked = (id) => $(id).checked;
function validate(p) {
  if (
    p?.version !== 1 ||
    !Array.isArray(p.sections) ||
    !p.sections.length ||
    p.sections.length > 512 ||
    !p.players?.length ||
    !p.tempos?.length ||
    !p.guides ||
    !p.rig
  )
    throw Error("Select a Bassforge project JSON file.");
  const int = (x, l, h) => Number.isInteger(x) && x >= l && x <= h;
  if (
    !int(p.rig.profile, 0, 2) ||
    !Array.isArray(p.rig.disabled) ||
    !int(p.rig.offset, 0, 24) ||
    !int(p.rig.lead, 1, 120) ||
    !int(p.rig.overlap, 1, 120) ||
    !int(p.rig.drop, 5, 80)
  )
    throw Error("Invalid instrument settings.");
  if (
    p.tempos[0].tick !== 0 ||
    p.tempos.some((a) => !int(a.tick, 0, 1e10) || !Number.isFinite(a.bpm) || a.bpm < 4 || a.bpm > 999)
  )
    throw Error("Invalid tempo map.");
  for (const pl of p.players)
    if (!Array.isArray(pl.gestures) || !pl.shape?.length || !Number.isFinite(pl.move))
      throw Error("Invalid player.");
  for (const g of Object.values(p.guides))
    if (
      !Array.isArray(g.notes) ||
      !int(g.end, 1, 1e10) ||
      !Number.isFinite(g.offset) ||
      g.notes.some((n) => !int(n.pitch, 0, 127) || !int(n.tick, 0, 1e10))
    )
      throw Error("Invalid MIDI guide.");
  for (const s of p.sections) {
    if (
      !meters.includes(s.meter) ||
      !int(s.bars, 1, 64) ||
      !int(s.low, 0, 115) ||
      !int(s.high, s.low + 11, 127) ||
      !int(s.style, 0, 6) ||
      !int(s.player, 0, p.players.length - 1) ||
      !Array.isArray(s.locks) ||
      !s.takes?.length ||
      !s.weights ||
      !validGroup(s.meter, s.group)
    )
      throw Error("Invalid section data.");
    for (const k of [
      "energy",
      "density",
      "melody",
      "kick",
      "expression",
      "human",
      "gate",
      "sync",
      "risk",
      "fills",
      "pocket",
    ])
      if (!int(s[k], -100, 100)) throw Error("Invalid player controls.");
    for (const v of Object.values(s.weights)) if (!int(v, 0, 100)) throw Error("Invalid technique weights.");
    for (const [key, choices] of Object.entries({
      touch: touches,
      arc: arcs,
      landing: landings,
      vocal: vocalModes,
    }))
      if (s[key] != null && !choices.includes(s[key])) throw Error("Invalid phrasing setting.");
    const h = s.hook;
    if (
      h &&
      (!hookModes.includes(h.mode) ||
        !int(h.start, 0, 63) ||
        !int(h.bars, 1, 64) ||
        !int(h.bar, 1, 5760) ||
        !Array.isArray(h.notes) ||
        !h.notes.length ||
        h.notes.some(
          (n) =>
            !int(n.t, 0, h.bar * h.bars - 1) ||
            !int(n.p, 0, 127) ||
            !int(n.degree, -1, 12) ||
            !int(n.interval, -127, 127) ||
            !int(n.d, 1, 5760 * 64) ||
            !int(n.v, 1, 127),
        ))
    )
      throw Error("Invalid hook in " + s.name);
    const f = s.feelMap;
    if (
      f &&
      (!int(f.steps, 1, 24) ||
        !Array.isArray(f.traits) ||
        !f.cells ||
        [f.average, ...Object.values(f.cells)].some(
          (x) =>
            !x ||
            !int(x.shift, -180, 180) ||
            !Number.isFinite(x.gate) ||
            x.gate <= 0 ||
            x.gate > 1 ||
            !int(x.accent, -127, 127),
        ))
    )
      throw Error("Invalid learned feel in " + s.name);
    harmony(s);
    for (const t of s.takes)
      if (
        !Array.isArray(t.notes) ||
        t.notes.some(
          (n) =>
            !int(n.t, 0, lengthOf(s) - 1) ||
            !int(n.d, 1, lengthOf(s) - n.t) ||
            !int(n.p, 0, 127) ||
            !int(n.v, 1, 127) ||
            !techniques.includes(n.fx),
        )
      )
        throw Error("Invalid notes in " + s.name);
  }
  return p;
}
function saveLibrary() {
  try {
    localStorage.setItem(libKey, JSON.stringify(personal));
  } catch {
    toast("Library storage full. Download your library JSON.");
  }
}
function validGroup(meter, group) {
  return (
    typeof group === "string" &&
    /^\d+(\+\d+)*$/.test(group) &&
    group.split("+").every((n) => +n > 0) &&
    group.split("+").reduce((a, b) => a + Number(b), 0) === +meter.split("/")[0]
  );
}
function addTakes(s, takes) {
  if (!takes.length) throw Error("No takes available.");
  s.takes.push(...takes);
  s.active = takes[0].id;
  s.stale = false;
  selected = null;
}
function revision(t, name) {
  return { ...copy(t), name, id: uid(), star: false };
}
function performAgain(s, name) {
  const [v] = generate(project, s, 1, undefined, "performance");
  v.name = name;
  addTakes(s, [v]);
}
function configureSection(add, keep) {
  const s = current(),
    a = add ? copy(s) : s;
  const bars = numeric("bars"),
    meter = val("meter"),
    group = val("group");
  if (!validGroup(meter, group)) throw Error("The beat groups must add up to " + meter.split("/")[0] + ".");
  if (!add && (meter !== s.meter || bars !== s.bars)) {
    if (s.locks.length || s.takes.some((t) => t.notes.some((n) => n.lock)))
      throw Error("Unlock notes and bars before resizing.");
    const old = barTicks(s),
      next = barTicks({ meter });
    for (const t of s.takes)
      t.notes = t.notes
        .map((n) => ({
          ...n,
          t: Math.round((n.t * next) / old),
          d: Math.max(1, Math.round((n.d * next) / old)),
        }))
        .filter((n) => n.t < next * bars)
        .map((n) => ({ ...n, d: Math.min(n.d, next * bars - n.t) }));
  }
  Object.assign(a, {
    name: val("name") || "Section",
    bars,
    meter,
    group,
    chords: val("chords"),
    link: val("link"),
    scale: null,
  });
  if (add) {
    a.id = uid();
    a.takes = [];
    a.locks = [];
    project.sections.splice(++index, 0, a);
  }
  harmony(a);
  const seen = new Set([a.id]);
  let ref = a.link;
  while (ref) {
    if (seen.has(ref)) throw Error("Choose a source without a circular link.");
    seen.add(ref);
    ref = project.sections.find((x) => x.id === ref)?.link;
  }
  if (!keep) addTakes(a, generate(project, a, 1));
  else a.stale = true;
}
function readRig() {
  return {
    profile: +val("profile"),
    offset: numeric("offset"),
    lead: numeric("lead"),
    overlap: numeric("overlap"),
    drop: numeric("drop"),
    status: val("status"),
    disabled: techniques.slice(1).filter((_, i) => !checked("tech" + i)),
  };
}
function download(data, name) {
  const link = document.createElement("a");
  link.download = name;
  link.href = URL.createObjectURL(
    data instanceof Blob
      ? data
      : new Blob([data], { type: name.endsWith(".mid") ? "audio/midi" : "application/json" }),
  );
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
}
const safe = (x) =>
  String(x)
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .slice(0, 70) || "Bassforge";
function midiFor(list, rig) {
  const start = startOf(project, list[0].s),
    total = list.reduce((v, a) => v + lengthOf(a.s), 0);
  return encodeSong(
    list.map(({ s, t }) => ({ meter: s.meter, name: s.name, end: lengthOf(s), notes: t.notes })),
    tempoSlice(project, start, start + total),
    rig,
  );
}
function exportFiles(a) {
  const title = safe(project.title),
    rig = { ...project.rig };
  if ($("modal").open && $("profile")) rig.profile = +val("profile");
  const list = project.sections.map((s) => ({ s, t: active(s) }));
  if (a === "save") download(JSON.stringify(project), title + ".json");
  else if (a === "songMidi") download(midiFor(list, rig), title + ".mid");
  else if (a === "takeMidi")
    download(
      midiFor([list[index]], rig),
      title + "-" + (index + 1) + "-" + safe(current().name) + "-" + safe(take().name) + ".mid",
    );
  else {
    const files = [];
    if (a === "zip")
      files.push(
        { name: title + ".mid", data: midiFor(list, rig) },
        { name: "project.json", data: JSON.stringify({ ...project, rig }) },
      );
    list.forEach(({ s, t }, i) => {
      const label = String(i + 1).padStart(2, "0") + "-" + safe(s.name);
      if (a === "zip") files.push({ name: "sections/" + label + ".mid", data: midiFor([{ s, t }], rig) });
      else
        s.takes.forEach((v, j) => {
          if (a === "allZip" || v.star)
            files.push({
              name: "takes/" + label + "/" + (j + 1) + "-" + safe(v.name) + ".mid",
              data: midiFor([{ s, t: v }], rig),
            });
        });
    });
    if (!files.length) throw Error("Star a take first.");
    download(zipStore(files), title + "-" + a + ".zip");
  }
  $("modal").close();
}
function choose(kind) {
  fileKind = kind;
  $("file").value = "";
  $("file").accept = ["open", "importLib"].includes(kind) ? ".json" : ".mid,.midi";
  $("file").click();
}
async function load(file, kind) {
  try {
    if (!file) return;
    if (kind === "open") {
      const p = validate(JSON.parse(await file.text()));
      edit(() => {
        project = p;
        index = 0;
      });
      return;
    }
    if (kind === "importLib") {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.entries)) throw Error("Invalid library.");
      data.entries.forEach((x) =>
        validate({ ...project, players: [x.player], sections: [{ ...x.s, player: 0 }] }),
      );
      const added = data.entries.filter((x) => !personal.some((y) => y.id === x.id));
      personal.push(...added);
      saveLibrary();
      $("modal").close();
      renderLeft();
      toast(added.length + " new entries imported.");
      return;
    }
    pending = { name: file.name, midi: parseMidiFile(await file.arrayBuffer()), kind };
    importPanel();
  } catch (e) {
    toast(e.message);
  }
}
function adoptedSections(m, chart) {
  const sections = [];
  let tick = 0,
    bars = 0;
  while (tick < m.endTick) {
    if (++bars > 2048) throw Error("Guide is longer than 2,048 bars.");
    const at = m.meters.findLast((x) => x.tick <= tick),
      meter = at.numerator + "/" + at.denominator;
    if (!meters.includes(meter))
      throw Error("Unsupported meter " + meter + ". Load the guide without adopting its timeline.");
    const bar = barTicks({ meter }),
      marker = m.markers.find((x) => x.tick >= tick - bar / 2 && x.tick < tick + bar / 2);
    if (!sections.length || marker || meter !== sections.at(-1).meter || sections.at(-1).bars >= 64) {
      sections.push(section(marker?.text || "Part " + (sections.length + 1), 1, chart, meter));
    } else sections.at(-1).bars++;
    tick += bar;
  }
  return sections;
}
function applyGuide() {
  const { midi: m, kind, name, tracks } = pending,
    { track, ch } = tracks[+val("track")];
  const notes = m.tracks[track].notes.filter((n) => n.channel === ch);
  const g = {
    name,
    notes,
    end: Math.max(1, m.endTick),
    loop: val("placement") === "Repeat from start",
    offset:
      numeric("delay") +
      (val("placement") === "Once from selected section" ? startOf(project, current()) : 0),
  };
  project.guides[kind] = g;
  if (kind === "drums") {
    Object.assign(g, { kick: numeric("kick"), snare: numeric("snare"), hat: numeric("hat") });
    if (checked("adoptTempo")) project.tempos = m.tempos;
    if (checked("adopt")) {
      if (!m.endTick) throw Error("Empty guide.");
      g.loop = false;
      g.offset = 0;
      project.sections = adoptedSections(m, current().chords);
      index = 0;
      arrange(project);
    }
  }
}
function calibrationAction(a) {
  const rig = { ...readRig(), profile: 0 },
    parts = calibration(rig),
    part = parts[+val("cal")],
    file = (x) => ({ name: x.name + ".mid", data: encodeSong([x], [{ tick: 0, bpm: 100 }], rig) });
  if (a === "inspect") {
    $("events").hidden = false;
    $("events").textContent = renderMidi(part.notes, part.end, rig)
      .sort((a, b) => a.t - b.t || a.order - b.order)
      .map((e) => String(e.t).padStart(6) + "   " + e.bytes.join(" "))
      .join("\n");
  } else if (a === "example") {
    const f = file(part);
    download(f.data, f.name);
  } else download(zipStore(parts.map(file)), "Bassforge-calibration.zip");
}
function run(action) {
  try {
    dispatch(action);
  } catch (e) {
    toast(e.message);
  }
}
function dispatch(action) {
  const [a, arg, extra] = action.split(":"),
    i = Number(arg),
    s = current(),
    t = take(),
    n = selectedNote();
  if (["save", "songMidi", "takeMidi", "zip", "allZip", "starsZip"].includes(a)) return exportFiles(a);
  if (["example", "inspect", "calZip"].includes(a)) return calibrationAction(a);
  if (["open", "importLib", "import"].includes(a)) return choose(arg || a);
  switch (a) {
    case "close":
      $("modal").close();
      return;
    case "play":
      playing ? stop() : play();
      return;
    case "back":
      if (playing) play();
      else {
        page = 0;
        draw();
      }
      return;
    case "loop":
      loop = !loop;
      $("loop").classList.toggle("lit", loop);
      return;
    case "undo":
      return restore(historyBack, historyNext);
    case "redo":
      return restore(historyNext, historyBack);
    case "prev":
    case "next":
      page += a === "next" ? 1 : -1;
      draw();
      return;
    case "tab":
      tab = arg;
      renderLeft();
      return;
    case "section":
      if (index === i) return panel("edit");
      stop();
      index = i;
      resetView();
      render();
      return;
    case "take":
      if (playing && loop) {
        queuedTake = s.takes[i].id;
        toast("Switching to " + s.takes[i].name + " on the next loop.");
        return;
      }
      return edit(() => {
        s.active = s.takes[i].id;
        selected = null;
      }, true);
    case "star":
      return edit(() => {
        s.takes[i].star = !s.takes[i].star;
      }, true);
    case "player":
      return edit(() => {
        s.player = i;
        addTakes(s, generate(project, s, 1));
      }, true);
    case "phrase":
      return edit(() => {
        s.style = i;
        s.phrase = +extra;
        s.role = +extra === 3 ? "Riff" : "Groove";
        addTakes(s, generate(project, s, 1));
      });
    case "generate":
      return edit(() => addTakes(s, generate(project, s)), true);
    case "generateAll":
      return edit(() => arrange(project));
    case "useHook":
      return edit(() => {
        const target = project.sections[+val("hookSection")];
        target.hook = captureHook(s, t, range, val("hookMode"));
        addTakes(target, generate(project, target, 1));
        index = project.sections.indexOf(target);
      });
    case "clearHook":
      return edit(() => delete s.hook, true);
    case "clearFeel":
      return edit(() => delete s.feelMap, true);
    case "follow":
      return edit(() => {
        s.touch = val("drumTouch");
        delete s.feelMap;
        performAgain(s, "Drums · " + s.touch);
      }, true);
    case "learnApply":
      return edit(() => {
        const entry = arg == null ? null : personal[i];
        const source = entry?.s || s;
        s.feelMap = learnFeel(
          source,
          entry ? [0, source.bars - 1] : range,
          entry?.name || s.name + " · " + t.name,
          ["timing", "accents", "lengths"].filter(checked),
        );
        performAgain(s, "Learned feel");
      }, true);
    case "applyLanding":
      return edit(() => {
        const style = val("endingType");
        const v = revision(t, style);
        v.notes = changeLanding(composition(project, s), v.notes, style, true);
        addTakes(s, [v]);
      }, true);
    case "audition":
      $("modal").close();
      $("scope").value = "Transition";
      play();
      return;
    case "blank":
    case "demo":
    case "form":
      return edit(() => {
        project = song(a === "form" ? i : -1);
        index = 0;
        if (a === "blank") {
          project.title = "Untitled";
          const x = section();
          x.takes = [{ id: uid(), name: "Empty", notes: [] }];
          x.active = x.takes[0].id;
          project.sections = [x];
        }
      });
    case "rename":
      return edit(() => (project.title = val("title") || "Untitled"));
    case "insert":
    case "applySec":
    case "metadata":
      return edit(() => configureSection(a === "insert", a === "metadata"));
    case "moveLeft":
    case "moveRight":
      return edit(() => {
        const dest = clamp(index + (a === "moveLeft" ? -1 : 1), 0, project.sections.length - 1);
        project.sections.splice(index, 1);
        project.sections.splice(dest, 0, s);
        index = dest;
      });
    case "duplicate":
      return edit(() =>
        project.sections.splice(++index, 0, { ...copy(s), name: s.name + " copy", id: uid() }),
      );
    case "remove":
      return edit(() => {
        if (project.sections.length === 1) throw Error("Keep at least one section.");
        project.sections.splice(index, 1);
        project.sections.forEach((x) => {
          if (x.link === s.id) x.link = null;
        });
        index = Math.min(index, project.sections.length - 1);
      });
    case "split":
      return edit(() => {
        const b = range[0];
        if (!b) throw Error("Select the first bar of the second part in the ruler, then reopen this menu.");
        const at = b * barTicks(s),
          x = copy(s);
        x.id = uid();
        x.name += " B";
        x.bars -= b;
        s.bars = b;
        const chart = s.chords
          .replace(/\s*[x×]\d+\s*$/i, "")
          .split("|")
          .filter((x) => x.trim());
        x.chords = Array.from({ length: x.bars }, (_, i) => chart[(i + b) % chart.length]).join(" | ");
        x.locks = x.locks.filter((n) => n >= b).map((n) => n - b);
        s.locks = s.locks.filter((n) => n < b);
        for (const a of s.takes)
          a.notes = a.notes.filter((n) => n.t < at).map((n) => ({ ...n, d: Math.min(n.d, at - n.t) }));
        for (const a of x.takes)
          a.notes = a.notes.filter((n) => n.t >= at).map((n) => ({ ...n, t: n.t - at }));
        project.sections.splice(++index, 0, x);
      });
    case "mixApply": {
      for (const k of Object.keys(mix)) mix[k] = checked("mix" + k);
      $("modal").close();
      if (playing) play();
      return;
    }
    case "saveRig":
      return edit(() => {
        const rig = readRig();
        const delta = project.rig.offset - rig.offset;
        // Recalibration keeps the Maschine input keys of existing performances.
        if (delta)
          for (const part of project.sections) {
            part.low += delta;
            part.high += delta;
            for (const variant of part.takes) for (const note of variant.notes) note.p += delta;
            if (part.hook) for (const note of part.hook.notes) note.p += delta;
          }
        project.rig = rig;
      });
    case "setRange":
      return edit(() => {
        const l = $("lo").selectedIndex + 48 - project.rig.offset,
          h = $("hi").selectedIndex + 48 - project.rig.offset;
        if (h - l < 11) throw Error("Allow at least twelve consecutive keys.");
        s.low = l;
        s.high = h;
        addTakes(s, generate(project, s, 1));
      });
    case "applyPlayer":
    case "clonePlayer":
      return edit(() => {
        const gestures = val("gestures")
          .split(",")
          .map((g) => g.trim());
        if (gestures.some((g) => !techniques.includes(g))) throw Error("Use technique names from the list.");
        const pl = {
          ...project.players[s.player],
          name: val("name") || "Player",
          bio: val("bio"),
          density: numeric("activity") / 100,
          move: numeric("movement") / 100,
          gestures,
        };
        if (a === "clonePlayer") s.player = project.players.push(pl) - 1;
        else project.players[s.player] = pl;
      });
    case "songPlayer":
      return edit(() => project.sections.forEach((x) => (x.player = s.player)));
    case "reset":
      return edit(() => {
        const defaults = section(s.name);
        for (const k of [
          "energy",
          "density",
          "melody",
          "kick",
          "expression",
          "human",
          "gate",
          "sync",
          "risk",
          "fills",
          "pocket",
          "relation",
          "weights",
          "phrase",
          "touch",
          "landing",
          "vocal",
          "arc",
        ])
          s[k] = defaults[k];
        delete s.feelMap;
      });
    case "vary":
      return edit(() => {
        if (arg === "clean") {
          const v = revision(t, "Unplugged");
          v.notes.forEach((n) => {
            if (!n.lock && !n.fxLock && !s.locks.includes(Math.floor(n.t / barTicks(s)))) {
              n.fx = "Open";
              n.shift = 0;
            }
          });
          addTakes(s, [v]);
        } else if (["ending", "selected"].includes(arg)) {
          const keep = s.locks,
            span = arg === "ending" ? [Math.max(0, s.bars - 2), s.bars - 1] : range;
          s.locks = Array.from({ length: s.bars }, (_, i) => i).filter(
            (i) => keep.includes(i) || i < span[0] || i > span[1],
          );
          addTakes(s, generate(project, s, 1));
          s.locks = keep;
        } else addTakes(s, generate(project, s, 1, undefined, arg));
      }, true);
    case "feelApply":
      return edit(() => {
        const [human, pocket, gate, energy, expression] = [
          [12, 0, 85, 65, 35],
          [63, 0, 73, 81, 75],
          [42, 22, 78, 56, 48],
          [20, -16, 60, 95, 55],
          [36, 19, 97, 49, 86],
        ][$("feel").selectedIndex];
        Object.assign(s, { human, pocket, gate, energy, expression });
        const v = generate(project, s, 1, undefined, "performance")[0];
        v.name = val("feel");
        addTakes(s, [v]);
      });
    case "createRiff":
      return edit(() => {
        if (!validGroup(val("meter"), val("group"))) throw Error("Check the grouping.");
        const x = section("Riff", numeric("bars"), val("root"), val("meter"), +val("rplayer"));
        x.style = Math.min(6, x.player);
        x.role = "Riff";
        x.group = val("group");
        x.scale = [
          [0, 2, 3, 5, 7, 9, 10],
          [0, 3, 5, 7, 10],
          [0, 2, 3, 5, 7, 8, 10],
          [0, 2, 4, 5, 7, 9, 10],
          [0, 3, 5, 6, 7, 10],
          [0, 2, 4, 5, 7, 9, 11],
        ][$("scale").selectedIndex];
        project.sections.splice(++index, 0, x);
        addTakes(x, generate(project, x, 8));
      });
    case "nameTake":
      return edit(() => (t.name = val("name") || t.name), true);
    case "cloneTake":
      return edit(() => addTakes(s, [revision(t, t.name + " copy")]), true);
    case "dropTake":
      return edit(() => {
        if (s.takes.length < 2) throw Error("Keep at least one take.");
        s.takes = s.takes.filter((x) => x !== t);
        s.active = s.takes[0].id;
      });
    case "compTake":
      return edit(() => {
        const source = s.takes[+val("comp")],
          v = revision(t, "Composite");
        const inside = (n) => {
          const b = Math.floor(n.t / barTicks(s));
          return b >= range[0] && b <= range[1] && !s.locks.includes(b);
        };
        v.notes = v.notes.filter((n) => !inside(n) || n.lock || n.fxLock);
        v.notes.push(
          ...copy(source.notes.filter((n) => inside(n) && !v.notes.some((x) => x.t === n.t))).map((n) => ({
            ...n,
            id: uid(),
          })),
        );
        v.notes.sort((a, b) => a.t - b.t);
        addTakes(s, [v]);
      }, true);
    case "storeTake":
      personal.push({
        id: uid(),
        name: s.name + " · " + t.name,
        s: copy({ ...s, takes: [t], active: t.id, link: null }),
        player: copy(project.players[s.player]),
      });
      saveLibrary();
      tab = "Saved";
      $("modal").close();
      renderLeft();
      return;
    case "exportLib":
      return download(JSON.stringify({ version: 1, entries: personal }), "Bassforge-library.json");
    case "forget":
      personal.splice(i, 1);
      saveLibrary();
      renderLeft();
      return panel("library");
    case "original":
    case "adapt":
      return edit(() => {
        const x = copy(personal[i].s);
        x.id = uid();
        x.player = project.players.push(copy(personal[i].player)) - 1;
        if (a === "original") project.sections.splice(++index, 0, x);
        else {
          const from = active(x).notes;
          const notes = Array.from({ length: s.bars }, (_, i) =>
            from
              .filter((n) => Math.floor(n.t / barTicks(x)) === i % x.bars)
              .map((n) => ({
                ...n,
                id: uid(),
                t: i * barTicks(s) + Math.floor(((n.t % barTicks(x)) * barTicks(s)) / barTicks(x)),
                lock: false,
                fxLock: false,
              })),
          ).flat();
          const kept = t.notes.filter((n) => protectedNote(s, n));
          const adapted = notes.filter(
            (n) =>
              !s.locks.includes(Math.floor(n.t / barTicks(s))) && !kept.some((k) => Math.abs(k.t - n.t) < 60),
          );
          const v = { id: uid(), notes: adapted.concat(kept).sort((a, b) => a.t - b.t) };
          const tmp = { ...s, takes: [v], active: v.id };
          const arrangement = {
            ...project,
            sections: project.sections.map((part) => (part === s ? tmp : part)),
          };
          addTakes(s, generate(arrangement, tmp, 1, undefined, "rhythm"));
        }
      });
    case "clearGuide":
      return edit(() => delete project.guides[arg]);
    case "loadGuide": {
      const kind = pending.kind;
      edit(applyGuide);
      if (kind === "harmony") run("detect");
      else toast("Guide loaded. Generate takes to use it.");
      return;
    }
    case "detect":
      panel("edit");
      $("chords").value = detectChords(project.guides.harmony, s, project);
      return;
    case "lock":
      return edit(() => {
        const remove = s.locks.includes(range[0]);
        for (let b = range[0]; b <= range[1]; b++)
          s.locks = remove ? s.locks.filter((x) => x !== b) : [...new Set([...s.locks, b])];
      }, true);
    case "deselect":
      selected = null;
      draw();
      noteBar();
      return;
    case "up":
    case "down":
    case "delete":
    case "pin":
    case "fxLock":
      if (!n) return;
      return edit(() => {
        if (a === "pin") n.lock = !n.lock;
        else if (a === "fxLock") n.fxLock = !n.fxLock;
        else if (n.lock || s.locks.includes(Math.floor(n.t / barTicks(s))))
          throw Error("Unlock this note or bar first.");
        else if (a === "delete") {
          t.notes = t.notes.filter((x) => x !== n);
          selected = null;
        } else n.p = clamp(n.p + (a === "up" ? 1 : -1), s.low, s.high);
      }, true);
    default:
      panel(a, arg);
  }
}
document.addEventListener("click", (e) => {
  const target = e.target.closest("[data-a]");
  if (target) run(target.dataset.a);
});
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "search") renderPhrases();
  if (el.dataset.slider) {
    el.style.setProperty("--pct", ((el.value - el.min) * 100) / (el.max - el.min) + "%");
    el.parentElement.querySelector("output").value = el.value;
  }
});
document.addEventListener("change", (e) => {
  try {
    const el = e.target,
      s = current(),
      key = el.dataset.param,
      slider = el.dataset.slider;
    if (slider || key) {
      remember(JSON.stringify(project));
      if (slider?.startsWith("fx:")) s.weights[slider.slice(3)] = +el.value;
      else if (slider) s[slider] = +el.value;
      else {
        s[key] = key === "style" ? +el.value : el.value;
        if (key === "style") s.phrase = -1;
      }
      persist();
      document.querySelector("[data-a=undo]").disabled = false;
      document.querySelector("[data-a=redo]").disabled = true;
      return;
    }
    switch (el.id) {
      case "scope":
        if (playing) play();
        break;
      case "file":
        load(el.files[0], fileKind);
        break;
      case "tempo":
        edit(() => {
          const ratio = numeric("tempo") / project.tempos[0].bpm;
          project.tempos.forEach((x) => (x.bpm = clamp(x.bpm * ratio, 4, 999)));
        }, true);
        break;
      case "libStyle":
        libraryFilter = el.value;
        renderLeft();
        break;
      case "meter":
        $("group").value = groups[meters.indexOf(el.value)];
        break;
      case "snap":
        snap = +el.value;
        break;
      case "zoom":
        zoom = +el.value;
        page = Math.floor(range[0] / zoom);
        draw();
        break;
      case "lane":
        lane = el.value;
        draw();
        break;
      case "duration":
      case "velocity":
      case "fx":
        edit(() => {
          const n = selectedNote();
          if (!n || n.lock || s.locks.includes(Math.floor(n.t / barTicks(s))))
            throw Error("Unlock this note or bar first.");
          if (el.id === "fx") {
            n.fx = el.value;
            n.fxLock = true;
          } else if (el.id === "velocity") n.v = numeric("velocity");
          else n.d = numeric("duration");
        }, true);
        break;
    }
  } catch (err) {
    toast(err.message);
    if (!$("modal").open) render();
  }
});
document.addEventListener("keydown", (e) => {
  if ($("modal").open || e.target.matches("input,select,textarea")) return;
  const mod = e.metaKey || e.ctrlKey,
    k = e.key.toLowerCase();
  if (e.key === " ") {
    e.preventDefault();
    run("play");
  }
  if (e.key === "Enter" && e.target.matches(".take")) run(e.target.dataset.a);
  if (mod && ["z", "s"].includes(k)) {
    e.preventDefault();
    run(k === "s" ? "save" : e.shiftKey ? "redo" : "undo");
  }
  if (selected && ["Backspace", "Delete", "Escape", "ArrowUp", "ArrowDown"].includes(e.key)) {
    e.preventDefault();
    run({ Escape: "deselect", ArrowUp: "up", ArrowDown: "down" }[e.key] || "delete");
  }
});
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => {
  e.preventDefault();
  const f = e.dataTransfer.files[0];
  if (f) load(f, f.name.endsWith(".json") ? "open" : "drums");
});
try {
  const data = localStorage.getItem(storeKey);
  if (data) {
    project = validate(JSON.parse(data));
    index = 0;
    saved = "Saved locally";
  }
  const lib = JSON.parse(localStorage.getItem(libKey) || "[]");
  if (Array.isArray(lib)) personal = lib;
} catch (e) {
  saved = "Autosave unavailable";
  toast(e.message);
}
render();
