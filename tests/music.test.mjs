import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// Load the same offline scripts, without starting the browser or a package server.
const scripts = ["midi", "music", "performance", "composer", "audio"].map((file) =>
  readFileSync(new URL("../" + file + ".js", import.meta.url), "utf8"),
);
const lib = runInNewContext(
  scripts.join("\n") +
    `
  let project,selection;
  const current=()=>selection,$=()=>({value:"Transition"});
  ({song, section, active, lengthOf, barTicks, generate, arrange, captureHook,
     learnFeel, composition, changeLanding, vocalPhrases, performed,
     parseMidiFile, encodeSong, meters, defaultRig, roster, fingerings, movement, forms,
     preview: (p,s) => {
       project=p; selection=s;
       return audioPlan();
     }})
`,
  { TextEncoder, TextDecoder, Uint8Array },
);
const { song, section, active, generate, lengthOf, barTicks, composition, performed, changeLanding } = lib;
function setup(s = section("Verse", 4, "Am7 | Fmaj7 | C | G"), next = section("Bridge", 1, "A")) {
  const p = { sections: [s, next], guides: {}, players: lib.roster, rig: lib.defaultRig };
  return { s, p, next };
}
function write(s, rows) {
  const take = {
    id: "base",
    name: "Base",
    notes: rows.map(([t, p, d = 200, v = 90, shift = 0], i) => ({
      id: String(i),
      t,
      p,
      d,
      v,
      fx: "Open",
      shift,
    })),
  };
  s.takes = [take];
  s.active = take.id;
  return take;
}
const line = (t) => Array.from(t.notes, (n) => [n.t, n.p]);
const times = (t) => Array.from(t.notes, (n) => n.t);
const normalise = (x) => JSON.parse(JSON.stringify(x));
const guide = (rows, end = 3840) => ({
  kick: 36,
  snare: 38,
  hat: 42,
  loop: true,
  offset: 0,
  end,
  notes: rows.map(([tick, pitch, duration = 120, velocity = 106]) => ({ tick, pitch, velocity, duration })),
});

test("four distinct, reproducible directions and a recurring phrase", () => {
  const { p, s } = setup();
  const a = generate(p, s, 4, 125),
    b = generate(p, s, 4, 125);
  assert.deepEqual(
    Array.from(a, (t) => t.name),
    ["Pocket", "Hook", "Melodic", "Adventurous"],
  );
  assert.equal(new Set(a.map((t) => JSON.stringify(line(t)))).size, 4);
  const performance = (ts) =>
    Array.from(ts, (t) => Array.from(t.notes, (n) => [n.t, n.p, n.v, n.d, n.shift, n.fx]));
  assert.deepEqual(performance(a), performance(b));
  const hook = times(a[1]);
  assert.deepEqual(
    hook.filter((t) => t < 3840),
    hook.filter((t) => t >= 7680 && t < 11520).map((t) => t - 7680),
  );
  s.human = 0;
  s.expression = 0;
  const c = generate(p, s, 4, 125);
  assert.deepEqual(Array.from(a, line), Array.from(c, line));
  assert.ok(c.every((t) => t.notes.every((n) => n.fx === "Open")));
});

test("arrangement resolves to the actual next octave and retains previous takes", () => {
  const p = song();
  const [intro, , build, chorus, final] = p.sections;
  assert.equal(active(build).notes.at(-1).p, active(chorus).notes[0].p - 1);
  assert.equal(active(build).notes.at(-1).p % 12, 8);
  assert.equal(active(chorus).notes[0].p, active(intro).notes[0].p + 12);
  assert.equal(active(final).notes.at(-1).p % 12, 7);
  assert.ok(active(final).notes.at(-1).d >= 1900);
  const original = JSON.stringify(build.takes);
  lib.arrange(p, 1, 55);
  assert.equal(JSON.stringify(build.takes.slice(0, -1)), original);
  assert.equal(active(build).notes.at(-1).p, active(chorus).notes[0].p - 1);
  const plan = lib.preview(p, build);
  assert.equal(plan.begin, 52800);
  assert.equal(plan.end, 63360);
});

test("hook snapshots preserve rests, adapt chord degrees, respect inversions and scale to odd meters", () => {
  const { s, p } = setup(section("Verse", 4, "C/E | - | Dm | G", "7/8"));
  const source = section("Intro", 1, "Am");
  const a = write(source, [
    [0, 45],
    [960, 48],
    [1920, 52],
  ]);
  s.hook = normalise(lib.captureHook(source, a, [0, 0], "Repeat"));
  a.notes[0].p = 47;
  s.density = 100;
  s.fills = 100;
  const t = generate(p, s, 1, 98)[0];
  assert.deepEqual(times(t), [0, 840, 1680, 6720, 7560, 8400, 10080, 10920, 11760]);
  assert.deepEqual(
    line(t)
      .slice(0, 3)
      .map(([, pitch]) => pitch % 12),
    [4, 4, 7],
  );
  assert.equal(t.notes[4].p % 12, 5);
  s.hook.mode = "Answer";
  assert.notEqual(generate(p, s, 1, 98)[0].notes.at(-1).p, t.notes.at(-1).p);
});

test("follow the actual kick and swung hat offsets once while preserving the written score", () => {
  const { p, s } = setup();
  s.human = 0;
  s.expression = 0;
  p.guides.drums = guide([
    [12, 36],
    [640, 42],
    [960, 38],
    [1600, 42],
    [1920, 36],
  ]);
  const a = write(s, [
    [0, 45],
    [480, 45],
    [1920, 45],
  ]);
  const play = () => generate(p, s, 1, 20, "performance")[0];
  const tight = play();
  assert.deepEqual(line(tight), line(a));
  assert.equal(tight.notes[0].shift, 12);
  assert.equal(tight.notes[1].shift, 160);
  assert.ok(tight.notes[1].d + 640 < 960);
  s.touch = "Behind";
  assert.equal(play().notes[1].shift, 189);
  assert.equal(play().notes[0].shift, 12);
  s.touch = "Let ring";
  assert.ok(play().notes[1].d > tight.notes[1].d);
  s.relation = "Unison";
  assert.deepEqual(
    Array.from(performed(generate(p, s, 1, 20)[0].notes, lengthOf(s), p.rig), (n) => n.start),
    [12, 1920, 3852, 5760, 7692, 9600, 11532, 13440],
  );
});

test("learned feel transfers only selected traits and keeps a separate melody", () => {
  const { s, p } = setup();
  const src = section("Source", 1, "D");
  write(src, [
    [0, 38, 120, 105],
    [480, 42, 240, 64, 28],
    [960, 45, 300, 91],
  ]);
  s.expression = 0;
  s.human = 0;
  const orig = write(s, [
    [0, 45],
    [480, 48],
    [960, 52],
  ]);
  s.feelMap = normalise(lib.learnFeel(src, [0, 0], "saved", ["timing", "lengths", "accents"]));
  const a = generate(p, s, 1, 11, "performance")[0];
  assert.deepEqual(line(a), line(orig));
  assert.equal(a.notes[1].shift, 28);
  assert.equal(a.notes[0].d, 120);
  assert.equal(a.notes[1].d, 240);
  assert.equal(a.notes[0].v - a.notes[1].v, 41);
  s.feelMap.traits = ["accents"];
  assert.equal(generate(p, s, 1, 11, "performance")[0].notes[1].shift, 0);
});

test("vocal spaces, optional answers and sustained vocals crossing a section boundary", () => {
  const { s, p, next } = setup(section("Verse", 1, "Am"));
  p.guides.vocal = {
    ...guide(
      [
        [0, 64, 1220],
        [3400, 65, 880],
      ],
      7680,
    ),
    loop: false,
  };
  const t = generate(p, s, 1, 4)[0];
  assert.ok(!times(t).some((t) => t > 0 && t < 1220));
  assert.ok(times(t).includes(1440) && times(t).includes(1680));
  assert.deepEqual(normalise(lib.vocalPhrases(p, next)), [{ t: 0, end: 440 }]);
  const orig = write(s, [
    [0, 45],
    [240, 48],
    [1440, 47],
    [1920, 48],
  ]);
  const reduced = generate(p, s, 1, 12, "vocals")[0];
  assert.deepEqual(times(reduced), [0, 1440, 1920]);
  assert.deepEqual(normalise(reduced.notes.at(-1)), orig.notes.at(-1));
});

test("tail edits preserve earlier notes and respect breaks, bar locks and note locks", () => {
  const { p, s, next } = setup(section("Build", 1, "E7"));
  const t = write(s, [
    [0, 40],
    [1440, 43],
    [2880, 47],
    [3360, 40],
  ]);
  const ctx = composition(p, s);
  const edit = (style) => changeLanding(ctx, t.notes, style, true);
  assert.deepEqual(edit("Leave space"), t.notes.slice(0, 2));
  assert.equal(edit("Stop together").at(-1).d, 360);
  assert.equal(edit("Lead in").at(-1).p, 44);
  assert.deepEqual(
    edit("Walk up")
      .slice(-3)
      .map((n) => n.p),
    [40, 43, 44],
  );
  assert.equal(t.notes.at(-1).p, 40);
  t.notes.at(-1).fxLock = true;
  assert.throws(() => edit("Lead in"), /Unlock/);
  s.locks = [0];
  assert.throws(() => edit("Ring out"), /locked/);
  s.locks = [];
  next.chords = "-";
  assert.throws(() => changeLanding(composition(p, s), t.notes, "Walk up", true), /sounding entry/);
});

test("every development command preserves locked notes, expressions and bars", () => {
  const { s, p } = setup();
  const t = write(s, [
    [0, 45],
    [240, 47],
    [1440, 49],
    [3840, 41],
    [4080, 41],
    [7680, 48],
    [11520, 43],
  ]);
  t.notes[1].fxLock = true;
  t.notes[2].lock = true;
  s.locks = [1];
  for (const mode of ["new", "performance", "similar", "notes", "rhythm", "space", "heavy", "build"]) {
    const out = generate(p, s, 1, 15, mode)[0];
    assert.deepEqual(
      normalise(out.notes.filter((n) => n.t >= 240 && n.t < 7680 && (n.t >= 3840 || n.lock || n.fxLock))),
      t.notes.slice(1, 5),
      mode,
    );
  }
  assert.deepEqual(times(generate(p, s, 1, 15, "rhythm")[0]), times(t));
  assert.deepEqual(
    line(generate(p, s, 1, 15, "notes")[0]).map((x) => x[1]),
    line(t).map((x) => x[1]),
  );
});

test("all meters honor slash bass, hard silence, range and the per-bar gesture limit", () => {
  for (const meter of lib.meters) {
    const { s, p } = setup(section("Verse", 4, "C/E | - | D/G | Am", meter));
    s.low = 39;
    s.high = 50;
    s.density = 95;
    s.expression = 100;
    const bar = barTicks(s);
    for (const t of generate(p, s, 4, 17)) {
      assert.equal(t.notes[0].p % 12, 4);
      assert.equal(t.notes.find((n) => n.t === bar * 2).p % 12, 7);
      const played = performed(t.notes, lengthOf(s), p.rig);
      assert.ok(played.every((n) => n.start >= bar * 2 || n.stop <= bar));
      assert.ok(played.every((n) => n.p >= s.low && n.p <= s.high && n.stop > n.start));
      for (let b = 0; b < s.bars; b++)
        assert.ok(t.notes.filter((n) => Math.floor(n.t / bar) === b && n.fx !== "Open").length <= 2);
    }
  }
});

test("all song forms can export all three profiles and read back with intact timing", () => {
  for (let form = -1; form < lib.forms.length; form++) {
    const p = song(form);
    const parts = p.sections.map((s) => ({
      name: s.name,
      meter: s.meter,
      end: lengthOf(s),
      notes: active(s).notes,
    }));
    for (const profile of [0, 1, 2]) {
      const file = lib.encodeSong(parts, p.tempos, { ...p.rig, profile });
      const read = lib.parseMidiFile(file);
      assert.equal(
        read.endTick,
        parts.reduce((sum, s) => sum + s.end, 0),
      );
      if (form === -1)
        assert.deepEqual(
          Array.from(read.markers, (x) => x.tick),
          [0, 15360, 46080, 59520, 90240],
        );
      assert.equal(
        read.tracks[0].notes.filter((n) => profile === 2 || n.pitch >= 48).length,
        parts.flatMap((part) => part.notes.filter((n) => profile !== 2 || n.fx !== "Dead")).length,
      );
    }
  }
});

test("fret movement favours staying close, and energy curves lift the same phrase", () => {
  assert.ok(lib.fingerings(45).some((x) => x.key === 43 && x.fret === 2));
  const low = { key: 33, fret: 2 };
  assert.ok(lib.movement(low, { key: 38, fret: 4 }) < lib.movement(low, { key: 43, fret: 10 }));
  const { p, s } = setup();
  s.human = 0;
  s.expression = 0;
  write(s, [
    [0, 45],
    [3840, 41],
    [7680, 36],
    [11520, 43],
  ]);
  for (const [arc, sign] of [
    ["Build", 1],
    ["Steady", 0],
    ["Ease back", -1],
  ]) {
    s.arc = arc;
    const notes = generate(p, s, 1, 7, "performance")[0].notes;
    assert.equal(Math.sign(notes.at(-1).v - notes[0].v), sign);
  }
});

test("interlocking avoids shared attacks and guitar unison retains guide pitch classes", () => {
  const { p, s } = setup(section("Verse", 1, "Am"));
  s.relation = "Interlocking";
  s.density = 100;
  s.kick = 100;
  for (const t of generate(p, s, 4, 91))
    assert.ok(times(t).every((tick) => ![960, 1440, 1920, 2880].includes(tick)));
  s.role = "Guitar unison";
  p.guides.guitar = guide([
    [0, 69],
    [360, 67],
    [1200, 64],
    [2304, 66],
  ]);
  const take = generate(p, s, 1, 28)[0];
  assert.deepEqual(
    line(take).map(([tick, pitch]) => [tick, pitch % 12]),
    [
      [0, 9],
      [360, 7],
      [1200, 4],
      [2304, 6],
    ],
  );
});
