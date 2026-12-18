// Optional release packaging. The offline app itself needs no Node installation.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const read = (name) => readFile(name, "utf8");
const core = (await Promise.all(["midi.js", "music.js", "performance.js", "composer.js"].map(read))).join(
  "\n",
);
const { song, zipStore, defaultRig, calibration, active, encodeSong, lengthOf } = runInNewContext(
  core + "\n;({song,zipStore,defaultRig,calibration,active,encodeSong,lengthOf})",
  { Blob, TextEncoder, TextDecoder, Uint8Array },
);
const out = "release/";
await mkdir(out, { recursive: true });
const saveZip = async (name, files) =>
  writeFile(out + name, Buffer.from(await zipStore(files).arrayBuffer()));
const demo = song();
const parts = demo.sections.map((s) => ({
  name: s.name,
  meter: s.meter,
  end: lengthOf(s),
  notes: active(s).notes,
}));
const midi = encodeSong(parts, demo.tempos, defaultRig);
const examples = calibration(defaultRig).map((x) => ({
  name: x.name + ".mid",
  data: encodeSong([x], [{ tick: 0, bpm: 100 }], defaultRig),
}));
await saveZip("Prime-Bass-Calibration.zip", [
  ...examples,
  { name: "Guide.md", data: await read("PRIME_BASS.md") },
]);
await writeFile(out + "Midnight-Run.mid", midi);
await saveZip("Midnight-Run.zip", [
  { name: "Midnight-Run.mid", data: midi },
  { name: "project.json", data: JSON.stringify(demo) },
  ...parts.map((part, i) => ({
    name: "sections/0" + (i + 1) + "-" + part.name + ".mid",
    data: encodeSong([part], demo.tempos, defaultRig),
  })),
]);
const files = [
  "index.html",
  "style.css",
  "midi.js",
  "music.js",
  "performance.js",
  "composer.js",
  "audio.js",
  "studio.js",
  "panels.js",
  "actions.js",
  "PRIME_BASS.md",
  "README.md",
  "BUILD_PLAN.md",
];
await saveZip(
  "Bassforge.zip",
  await Promise.all(files.map(async (name) => ({ name: "Bassforge/" + name, data: await read(name) }))),
);
