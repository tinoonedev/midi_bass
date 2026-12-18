"use strict";
// Reader and ZIP helpers adapted from Drumforge.
const TICKS_PER_QUARTER = 960;
function parseMidiFile(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const ascii = function (start, length) {
    return String.fromCharCode.apply(null, Array.from(bytes.slice(start, start + length)));
  };
  const uint16 = function (offset) {
    return (bytes[offset] << 8) | bytes[offset + 1];
  };
  const uint32 = function (offset) {
    return (
      ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0
    );
  };
  if (ascii(0, 4) !== "MThd") throw new Error("This file is not a Standard MIDI File.");
  const headerLength = uint32(4);
  if (headerLength < 6 || bytes.length < 8 + headerLength) throw new Error("The MIDI header is incomplete.");
  const format = uint16(8),
    trackCount = uint16(10),
    division = uint16(12);
  if (format > 1)
    throw new Error(
      "Format 2 MIDI files contain independent patterns and are not supported as guide tracks.",
    );
  if (division & 0x8000)
    throw new Error("SMPTE-timed MIDI files are not supported. Export the guide using musical PPQ timing.");
  const ppq = division & 0x7fff;
  if (!ppq) throw new Error("The MIDI file has an invalid PPQ resolution.");
  let offset = 8 + headerLength;
  const tracks = [],
    tempos = [],
    meters = [],
    markers = [];
  let rawEndTick = 0;
  const decoder = new TextDecoder();
  for (let trackIndex = 0; trackIndex < trackCount; trackIndex++) {
    if (ascii(offset, 4) !== "MTrk")
      throw new Error("MIDI track " + (trackIndex + 1) + " is missing or damaged.");
    const trackLength = uint32(offset + 4),
      trackStart = offset + 8,
      trackEnd = trackStart + trackLength;
    if (trackEnd > bytes.length) throw new Error("MIDI track " + (trackIndex + 1) + " is truncated.");
    let cursor = trackStart,
      tick = 0,
      runningStatus = 0,
      name = "",
      trackEndTick = 0;
    const notes = [],
      active = Object.create(null);
    const readVlq = function () {
      let value = 0,
        byte = 0,
        count = 0;
      do {
        if (cursor >= trackEnd || count++ >= 4) throw new Error("A MIDI variable-length value is invalid.");
        byte = bytes[cursor++];
        value = (value << 7) | (byte & 0x7f);
      } while (byte & 0x80);
      return value;
    };
    while (cursor < trackEnd) {
      tick += readVlq();
      if (cursor >= trackEnd) throw new Error("A MIDI event is incomplete.");
      let status = bytes[cursor];
      if (status < 0x80) {
        if (!runningStatus) throw new Error("A MIDI event has no running status.");
        status = runningStatus;
      } else {
        cursor++;
        if (status >= 0x80 && status <= 0xef) runningStatus = status;
        else runningStatus = 0;
      }
      if (status === 0xff) {
        if (cursor >= trackEnd) throw new Error("A MIDI meta event is incomplete.");
        const metaType = bytes[cursor++],
          length = readVlq();
        if (cursor + length > trackEnd) throw new Error("A MIDI meta event exceeds its track.");
        const data = bytes.slice(cursor, cursor + length);
        cursor += length;
        if (metaType === 0x03) name = decoder.decode(data);
        else if (metaType === 0x06)
          markers.push({ tick: Math.round((tick * TICKS_PER_QUARTER) / ppq), text: decoder.decode(data) });
        else if (metaType === 0x51 && data.length >= 3) {
          const micros = (data[0] << 16) | (data[1] << 8) | data[2];
          if (micros > 0)
            tempos.push({ tick: Math.round((tick * TICKS_PER_QUARTER) / ppq), bpm: 60000000 / micros });
        } else if (metaType === 0x58 && data.length >= 2) {
          meters.push({
            tick: Math.round((tick * TICKS_PER_QUARTER) / ppq),
            numerator: data[0],
            denominator: Math.pow(2, data[1]),
          });
        }
        if (metaType === 0x2f) {
          trackEndTick = tick;
          break;
        }
      } else if (status === 0xf0 || status === 0xf7) {
        const length = readVlq();
        cursor += length;
        if (cursor > trackEnd) throw new Error("A MIDI system-exclusive event exceeds its track.");
      } else if (status >= 0x80 && status <= 0xef) {
        const command = status & 0xf0,
          channel = status & 0x0f,
          dataCount = command === 0xc0 || command === 0xd0 ? 1 : 2;
        if (cursor + dataCount > trackEnd) throw new Error("A MIDI channel event is incomplete.");
        const data1 = bytes[cursor++],
          data2 = dataCount === 2 ? bytes[cursor++] : 0;
        if (command === 0x90 && data2 > 0) {
          const key = channel + ":" + data1,
            note = { tick: tick, pitch: data1, velocity: data2, channel: channel, duration: 0 };
          (active[key] || (active[key] = [])).push(note);
          notes.push(note);
        } else if (command === 0x80 || (command === 0x90 && data2 === 0)) {
          const key = channel + ":" + data1,
            queue = active[key];
          if (queue && queue.length) {
            const note = queue.shift();
            note.duration = Math.max(1, tick - note.tick);
          }
        }
      } else throw new Error("The MIDI file contains an unsupported event.");
      trackEndTick = Math.max(trackEndTick, tick);
    }
    rawEndTick = Math.max(rawEndTick, trackEndTick);
    Object.keys(active).forEach(function (key) {
      active[key].forEach(function (note) {
        note.duration = Math.max(1, trackEndTick - note.tick);
      });
    });
    const scale = TICKS_PER_QUARTER / ppq;
    tracks.push({
      index: trackIndex,
      name: name || "Track " + (trackIndex + 1),
      channel: notes.length ? notes[0].channel : null,
      noteCount: notes.length,
      notes: notes
        .map(function (note) {
          return {
            tick: Math.round(note.tick * scale),
            duration: Math.round(note.duration * scale),
            pitch: note.pitch,
            velocity: note.velocity,
            channel: note.channel,
          };
        })
        .sort(function (a, b) {
          return a.tick - b.tick || a.pitch - b.pitch;
        }),
      endTick: Math.round(trackEndTick * scale),
    });
    offset = trackEnd;
  }
  const normalizeTimeline = function (events, fallback) {
    events.sort(function (a, b) {
      return a.tick - b.tick;
    });
    const unique = [];
    events.forEach(function (event) {
      if (unique.length && unique[unique.length - 1].tick === event.tick) unique[unique.length - 1] = event;
      else unique.push(event);
    });
    if (!unique.length || unique[0].tick > 0) unique.unshift(Object.assign({ tick: 0 }, fallback));
    return unique;
  };
  return {
    format: format,
    ppq: TICKS_PER_QUARTER,
    sourcePpq: ppq,
    endTick: Math.round((rawEndTick * TICKS_PER_QUARTER) / ppq),
    tracks: tracks,
    hasTempo: tempos.length > 0,
    hasMeter: meters.length > 0,
    tempos: normalizeTimeline(tempos, { bpm: 120 }),
    meters: normalizeTimeline(meters, { numerator: 4, denominator: 4 }),
    markers: markers.sort(function (a, b) {
      return a.tick - b.tick;
    }),
  };
}

const crcTable = (function () {
  const table = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function u16(n) {
  return [n & 255, (n >>> 8) & 255];
}
function u32(n) {
  return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
}
function zipStore(files) {
  let local = [],
    central = [],
    offset = 0;
  files.forEach(function (file) {
    const name = new TextEncoder().encode(file.name),
      data = file.data instanceof Uint8Array ? file.data : new TextEncoder().encode(file.data),
      crc = crc32(data);
    const head = [0x50, 0x4b, 3, 4].concat(
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(crc),
      u32(data.length),
      u32(data.length),
      u16(name.length),
      u16(0),
      Array.from(name),
    );
    local.push(new Uint8Array(head), data);
    const chead = [0x50, 0x4b, 1, 2].concat(
      u16(20),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(crc),
      u32(data.length),
      u32(data.length),
      u16(name.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      Array.from(name),
    );
    central = central.concat(chead);
    offset += head.length + data.length;
  });
  const end = [0x50, 0x4b, 5, 6].concat(
    u16(0),
    u16(0),
    u16(files.length),
    u16(files.length),
    u32(central.length),
    u32(offset),
    u16(0),
  );
  return new Blob([...local, new Uint8Array(central.concat(end))], { type: "application/zip" });
}
const clamp = (v, l, h) => Math.max(l, Math.min(h, v)),
  copy = (o) => JSON.parse(JSON.stringify(o));
const techniques = [
  "Open",
  "Muted",
  "Harmonic",
  "Slap",
  "Pop",
  "Dead",
  "Slide in",
  "Slide up",
  "Slide down",
  "Legato",
  "Vibrato",
  "Bend",
  "High fret",
];
const profiles = ["Prime Bass Expressive", "Prime Bass Basic", "Universal MIDI"];
const defaultRig = {
  profile: 0,
  offset: 12,
  lead: 24,
  overlap: 45,
  drop: 32,
  disabled: [],
  status: "Unverified",
};
function performed(notes, end, rig) {
  const out = notes
    .filter((n) => n.t >= 0 && n.t < end)
    .slice()
    .sort((a, b) => a.t - b.t)
    .map((n) => ({ ...n, fx: rig.disabled.includes(n.fx) ? "Open" : n.fx }));
  out.forEach((n, i) => {
    const prev = out[i - 1],
      next = out[i + 1];
    n.start = clamp(n.t + (n.shift || 0), prev ? prev.start + 1 : 0, (next?.t ?? end) - 1);
    n.stop = Math.min(end, n.start + n.d);
    if (!prev && n.fx === "Slide in") n.fx = "Open";
    if (prev) prev.stop = Math.min(prev.stop, n.start);
    if (n.fx === "Legato") {
      if (
        prev &&
        ["Open", "Legato"].includes(prev.fx) &&
        Math.abs(prev.p - n.p) <= 3 &&
        prev.p !== n.p &&
        n.start - prev.stop < 100
      ) {
        prev.stop = Math.min(n.start + rig.overlap, n.stop - 1, next?.t - 1 || end);
        n.v = Math.max(1, prev.v - rig.drop);
      } else n.fx = "Open";
    }
  });
  return out;
}
function renderMidi(notes, end, rig) {
  const events = [],
    full = rig.profile === 0,
    prime = rig.profile !== 2;
  const emit = (t, order, ...bytes) => events.push({ t: Math.round(t), order, bytes });
  const note = (t, stop, p, v, sw = false) => {
    if (
      t < 0 ||
      stop <= t ||
      stop > end ||
      !Number.isInteger(p) ||
      p < 0 ||
      p > 127 ||
      (prime && (sw ? ![36, 37, 38, 39, 44, 45, 46, 47].includes(p) : p < 48))
    )
      throw Error("Check the pitch range, offset and note lengths.");
    emit(t, sw ? 3 : 5, 144, p, clamp(Math.round(v), 1, 127));
    emit(stop, 1, 128, p, 0);
  };
  const cc = (t, num, v) => emit(t, 2, 176, num, v);
  const bend = (t, v) => emit(t, 2, 224, v & 127, v >> 7);
  const list = performed(notes, end, rig);
  if (full) {
    const f = list.map((n) => n.fx);
    if (f.includes("Bend")) bend(0, 8192);
    if (f.includes("Vibrato")) cc(0, 1, 0);
    if (f.includes("High fret")) cc(0, 114, 0);
  }
  let art = -1,
    last = 0;
  for (const [index, n] of list.entries()) {
    const { start: t, stop: b, fx, v } = n,
      span = b - t;
    let p = n.p;
    if (prime) {
      p += rig.offset;
      const lead = Math.max(last, t - rig.lead),
        tap = Math.min(b, lead + Math.max(1, Math.floor(rig.lead / 2)));
      let key = { Muted: 37, Harmonic: 38, Slap: 39, Pop: 39 }[fx] || 36;
      if (key === 38 && p >= 60) p -= 12;
      else if (key === 38) key = 36;
      if (fx === "Pop") note(lead, b, 39, 75, true);
      else if (key !== art) {
        if (key === 39 && t === lead) key = 36;
        note(lead, tap, key, 80, true);
      }
      art = key;
      if (fx === "Dead" || fx === "Slide in") note(lead, b, fx === "Dead" ? 46 : 47, v, true);
      if (span > 4 && ["Slide up", "Slide down"].includes(fx))
        note(t + Math.floor(span * 0.68), b, fx === "Slide up" ? 44 : 45, v, true);
      if (full && span > 12) {
        if (fx === "Vibrato") {
          cc(t, 112, 64);
          cc(t + Math.floor(span * 0.4), 1, 42);
          cc(t + Math.floor(span * 0.72), 1, 70);
          cc(b - 1, 1, 0);
        }
        if (fx === "Bend") {
          for (let i = 1; i <= 8; i++)
            bend(t + Math.floor((span * i) / 10), 8192 + Math.round(Math.sin((Math.PI * i) / 8) * 3100));
          bend(b - 1, 8192);
        }
        if (fx === "High fret") {
          cc(t, 114, 75);
          cc(b - 1, 114, 0);
        }
      }
    } else if (fx === "Dead") continue;
    note(t, b, p, v);
    last = Math.min(b, list[index + 1]?.start ?? b);
  }
  return events;
}
function encodeSong(parts, tempos, rig) {
  const events = [],
    utf = new TextEncoder(),
    vlq = (n) => {
      const a = [n & 127];
      while ((n >>>= 7)) a.unshift(128 | (n & 127));
      return a;
    };
  let end = 0;
  for (const part of parts) {
    const [num, den] = part.meter.split("/").map(Number),
      label = utf.encode(part.name);
    events.push(
      { t: end, order: 0, bytes: [255, 88, 4, num, Math.log2(den), 24, 8] },
      { t: end, order: 0, bytes: [255, 6, ...vlq(label.length), ...label] },
    );
    for (const e of renderMidi(part.notes, part.end, rig)) events.push({ ...e, t: end + e.t });
    end += part.end;
  }
  for (const { tick, bpm } of tempos) {
    if (tick >= end) continue;
    const u = Math.round(60000000 / bpm);
    events.push({ t: tick, order: 0, bytes: [255, 81, 3, u >> 16, (u >> 8) & 255, u & 255] });
  }
  const track = [];
  let last = 0;
  for (const e of events.sort((a, b) => a.t - b.t || a.order - b.order)) {
    track.push(...vlq(e.t - last), ...e.bytes);
    last = e.t;
  }
  track.push(...vlq(end - last), 255, 47, 0);
  const l = track.length;
  return new Uint8Array([
    77,
    84,
    104,
    100,
    0,
    0,
    0,
    6,
    0,
    0,
    0,
    1,
    3,
    192,
    77,
    84,
    114,
    107,
    l >>> 24,
    (l >> 16) & 255,
    (l >> 8) & 255,
    l & 255,
    ...track,
  ]);
}
function calibration(rig) {
  const labels = [
    "Range",
    "Open and mute",
    "Harmonics",
    "Slap and pop",
    "Dead notes",
    "Slide endings",
    "Slide entry",
    "Legato",
    "Vibrato and bend",
    "Fret position",
    "Loop and handoff",
  ];
  const groups = labels.map((name, i) => {
    const notes = Array.from({ length: i === 0 ? 24 : 8 }, (_, j) => {
      const fx = [
        "Open",
        j >= 2 && j < 6 ? "Muted" : "Open",
        j % 2 ? "Harmonic" : "Open",
        j % 4 === 1 ? "Slap" : j % 4 === 2 ? "Pop" : "Open",
        j % 2 ? "Dead" : "Open",
        j % 2 ? "Slide up" : "Slide down",
        j % 2 ? "Slide in" : "Open",
        j % 2 ? "Legato" : "Open",
        j % 4 === 1 ? "Vibrato" : j % 4 === 2 ? "Bend" : "Open",
        j % 2 ? "High fret" : "Open",
        j < 4 ? "Muted" : "Open",
      ][i];
      return {
        t: j * 960,
        d: i === 7 ? 955 : 830,
        // Calibration targets fixed input keys regardless of sounding-pitch offset.
        p: (i === 0 ? 48 + j : i === 2 ? 64 : [55, 57, 59, 57][j % 4]) - rig.offset,
        fx,
        v: i === 5 ? 50 + j * 10 : j < 4 ? 85 : 110,
      };
    });
    return {
      name: String(i + 1).padStart(2, "0") + " " + name,
      meter: "4/4",
      notes,
      end: notes.length * 960,
    };
  });
  return groups;
}
