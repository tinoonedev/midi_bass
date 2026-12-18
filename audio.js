"use strict";
const mix = {
  bass: true,
  expression: true,
  drums: true,
  guitar: false,
  vocal: false,
  chords: false,
  click: false,
  count: false,
};
let ctx,
  bus,
  noise,
  clock,
  playing = false,
  loop = true,
  session,
  queuedTake;
function tempoSlice(p, start, end) {
  return [
    { tick: 0, bpm: p.tempos.findLast((t) => t.tick <= start).bpm },
    ...p.tempos.filter((t) => t.tick > start && t.tick < end).map((t) => ({ ...t, tick: t.tick - start })),
  ];
}
function timeMap(tempos) {
  let seconds = 0;
  const points = tempos.map((v, i) => {
    if (i) seconds += ((v.tick - tempos[i - 1].tick) * 60) / 960 / tempos[i - 1].bpm;
    return { ...v, seconds, rate: 60 / 960 / v.bpm };
  });
  return {
    sec(t) {
      const a = points.findLast((p) => p.tick <= t) || points[0];
      return a.seconds + (t - a.tick) * a.rate;
    },
    tick(sec) {
      const a = points.findLast((p) => p.seconds <= sec) || points[0];
      return a.tick + (sec - a.seconds) / a.rate;
    },
  };
}
function sound(e, when, duration) {
  const gain = ctx.createGain(),
    v = e.v / 127,
    amp = gain.gain;
  let osc,
    peak = 0.14 * v,
    attack = 0.006,
    decay = duration;
  const freq = (p) => 440 * 2 ** ((p - 69) / 12);
  if (["hat", "snare", "kit", "Dead"].includes(e.type)) {
    osc = ctx.createBufferSource();
    osc.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = e.type === "hat" ? 6800 : e.type === "Dead" ? 220 : 1300;
    osc.connect(filter).connect(gain);
    decay = e.type === "snare" ? 0.135 : 0.052;
    peak = e.type === "hat" ? 0.095 * v : 0.18 * v;
    attack = 0.001;
  } else {
    osc = ctx.createOscillator();
    osc.connect(gain);
    const hz = osc.frequency;
    if (e.type === "kick") {
      hz.setValueAtTime(148, when);
      hz.exponentialRampToValueAtTime(44, when + 0.095);
      decay = 0.18;
      peak = 0.38 * v;
      attack = 0.002;
    } else if (e.type === "click") {
      hz.value = e.v > 80 ? 1220 : 920;
      decay = 0.045;
      peak = 0.09;
      attack = 0.001;
    } else if (e.type === "chord") {
      hz.value = freq(e.p);
      peak = 0.031;
      attack = 0.025;
    } else {
      const f = freq(e.p);
      osc.type = ["Pop", "Slap"].includes(e.type) ? "sawtooth" : e.type === "Harmonic" ? "sine" : "triangle";
      peak = 0.35 * v;
      if (e.type === "Muted") decay = Math.min(0.14, duration);
      hz.setValueAtTime(e.type === "Slide in" ? freq(e.prev ?? e.p - 3) : f, when);
      hz.exponentialRampToValueAtTime(f, when + Math.min(0.11, decay * 0.5));
      if (e.type.startsWith("Slide "))
        hz.exponentialRampToValueAtTime(
          f * (e.type === "Slide up" ? 2 : e.type === "Slide down" ? 0.5 : 1),
          when + decay,
        );
      if (e.type === "Bend" || e.type === "Vibrato")
        for (let t = 0.06; t < decay; t += 0.025)
          hz.linearRampToValueAtTime(
            f * (1 + (e.type === "Bend" ? 0.05 * Math.sin((t / decay) * Math.PI) : 0.013 * Math.sin(t * 35))),
            when + t,
          );
    }
  }
  decay = Math.max(0.02, decay);
  attack = Math.min(attack, decay / 3);
  gain.connect(bus);
  amp.setValueAtTime(0.0001, when);
  amp.exponentialRampToValueAtTime(peak, when + attack);
  amp.exponentialRampToValueAtTime(peak * 0.42, when + decay * 0.72);
  amp.exponentialRampToValueAtTime(0.0001, when + decay + 0.012);
  osc.start(when);
  osc.stop(when + decay + 0.025);
}
function audioPlan() {
  const s = current(),
    scope = $("scope").value,
    all = scope === "Song",
    transition = scope === "Transition",
    next = transition && project.sections[project.sections.indexOf(s) + 1],
    sel = scope === "Selection" || transition;
  const firstBar = transition ? Math.max(0, s.bars - 2) : sel ? range[0] : 0;
  const begin = all ? 0 : startOf(project, s) + firstBar * barTicks(s),
    end = all
      ? project.sections.reduce((a, x) => a + lengthOf(x), 0)
      : startOf(project, s) +
        (transition
          ? lengthOf(s) + (next ? barTicks(next) : 0)
          : sel
            ? (range[1] + 1) * barTicks(s)
            : lengthOf(s));
  const map = timeMap(tempoSlice(project, begin, end)),
    events = [];
  for (const item of all ? project.sections : next ? [s, next] : [s]) {
    const off = startOf(project, item) - begin;
    function add(t, d, type, v, p, prev) {
      const a = t + off;
      if (a < 0 || a >= end - begin) return;
      events.push({
        time: map.sec(a),
        duration: map.sec(Math.min(end - begin, a + d)) - map.sec(a),
        type,
        v,
        p,
        prev,
      });
    }
    if (mix.bass) {
      const source = active(item)?.notes || [];
      const notes = mix.expression ? source : source.map((n) => ({ ...n, fx: "Open", shift: 0, v: 90 }));
      performed(notes, lengthOf(item), project.rig).forEach((n, i, a) => {
        const attack = sel && n.t + off === 0 ? 0 - off : n.start;
        if (!sel || (n.t + off >= 0 && n.t + off < end - begin))
          add(attack, Math.max(1, n.stop - attack), n.fx, n.v, n.p, a[i - 1]?.p);
      });
    }
    for (const guide of ["guitar", "vocal"])
      if (mix[guide])
        guideSlice(project, item, guide, true).forEach((n) => {
          const t = Math.max(n.t, -off);
          const d = Math.min(lengthOf(item), n.t + n.duration) - t;
          if (d > 0) add(t, d, "chord", n.velocity, n.pitch);
        });
    if (mix.drums) drumNotes(project, item).forEach((n) => add(n.t, 180, n.role, n.velocity));
    if (mix.click)
      for (let t = 0; t < lengthOf(item); t += 3840 / item.meter.split("/")[1])
        add(t, 50, "click", t % barTicks(item) ? 60 : 100);
    if (mix.chords)
      harmony(item).forEach((c, i, a) => {
        if (!c.rest)
          c.tones.forEach((x) =>
            add(c.t, (a[i + 1]?.t ?? lengthOf(item)) - c.t, "chord", 80, 48 + c.root + x),
          );
      });
  }
  return {
    begin,
    end,
    map,
    events: events.sort((a, b) => a.time - b.time),
    duration: map.sec(end - begin),
    index: 0,
  };
}
function stop() {
  clearInterval(clock);
  playing = false;
  queuedTake = null;
  if (bus) {
    bus.disconnect();
    bus = null;
  }
  $("play").innerHTML = ic("play");
  $("cursor")?.setAttribute("hidden", "");
  $("counter").textContent = "01.01";
}
function play() {
  stop();
  ctx ??= new AudioContext();
  ctx.resume();
  bus = ctx.createGain();
  bus.gain.value = 0.72;
  bus.connect(ctx.destination);
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  session = audioPlan();
  session.origin = ctx.currentTime + 0.045;
  if (mix.count) {
    const beat = 60 / project.tempos[0].bpm;
    for (let i = 0; i < 4; i++) sound({ type: "click", v: i ? 60 : 100 }, session.origin + i * beat, 0.04);
    session.origin += 4 * beat;
  }
  playing = true;
  $("play").innerHTML = ic("stop");
  clock = setInterval(pump, 22);
  pump();
}
function pump() {
  const now = ctx.currentTime,
    elapsed = now - session.origin;
  while (session.index < session.events.length && session.events[session.index].time <= elapsed + 0.105) {
    const e = session.events[session.index++];
    sound(e, Math.max(now, e.time + session.origin), e.duration);
  }
  // Schedule the next downbeat before reaching it, even when switching takes.
  if (elapsed >= session.duration - (loop ? 0.075 : 0)) {
    if (!loop) {
      stop();
      return;
    }
    if (queuedTake) {
      current().active = queuedTake;
      queuedTake = null;
      persist();
      render();
    }
    const next = session.origin + session.duration;
    session = audioPlan();
    session.origin = Math.max(next, now);
    while (session.index < session.events.length && session.events[session.index].time <= 0.035) {
      const e = session.events[session.index++];
      sound(e, session.origin + e.time, e.duration);
    }
    return;
  }
  const absolute = session.begin + session.map.tick(Math.max(0, elapsed)),
    s = current(),
    pos = absolute - startOf(project, s);
  let t = absolute,
    bars = 0;
  for (const a of project.sections) {
    if (t < lengthOf(a)) {
      const beat = 3840 / a.meter.split("/")[1];
      $("counter").textContent =
        String(1 + bars + Math.floor(t / barTicks(a))).padStart(2, "0") +
        "." +
        String(1 + Math.floor((t % barTicks(a)) / beat)).padStart(2, "0");
      break;
    }
    bars += a.bars;
    t -= lengthOf(a);
  }
  if (pos >= 0 && pos < lengthOf(s) && view && (pos < view.start || pos >= view.end)) {
    page = Math.floor(pos / (barTicks(s) * zoom));
    draw();
  }
  if (view && $("cursor")) {
    $("cursor").hidden = pos < view.start || pos >= view.end;
    $("cursor").style.left = view.x(pos) + "px";
  }
}
