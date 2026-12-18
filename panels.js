"use strict";
let pending = null;
function modal(title, body) {
  $("modal").innerHTML =
    '<div class="sectionHead"><h2>' +
    esc(title) +
    "</h2>" +
    btn("close", "close", "", "Close") +
    '</div><div class="stack">' +
    body +
    '</div><div id="err" role="alert" class="error"></div>';
  if (!$("modal").open) $("modal").showModal();
}
const textField = (id, value) => `<input id="${id}" maxlength="80" value="${esc(value)}">`;
const primary = (a, text) => btn(a, "", text, "", "primary");
const check = (id, label, state) =>
  `<label class="row"><input type="checkbox" id="${id}" ${state ? "checked" : ""}>${esc(label)}</label>`;
function panel(which, arg) {
  const s = current(),
    t = take(),
    pl = project.players[s.player];
  switch (which) {
    case "projectMenu":
      modal(
        "Project",
        field("Song title", textField("title", project.title)) +
          primary("rename", "Rename") +
          btn("open", "folder", "Open project JSON") +
          btn("save", "save", "Download editable project") +
          btn("blank", "plus", "New blank project") +
          btn("demo", "wave", "Load Midnight Run demo") +
          "<p>New projects replace the autosave. Undo restores the previous session.</p>",
      );
      break;
    case "forms":
      modal(
        "Start from a song form",
        "<p>Creates an arrangement with matching chord and player suggestions. Undo returns to your song.</p>" +
          forms
            .map(
              ([title, c, b, m, sections], i) =>
                `<button data-a="form:${i}" class="railitem">${wave(i)}<span><b>${title}</b><small>${roster[i].style} · ${b} BPM · ${m}</small><small>${sections}</small></span></button>`,
            )
            .join(""),
      );
      break;
    case "edit":
    case "chords":
    case "add": {
      const add = which === "add",
        other = project.sections.filter((a) => a !== s);
      modal(
        add ? "Insert after " + s.name : "Edit " + s.name,
        field("Section name", textField("name", add ? "Verse" : s.name)) +
          '<div class="three">' +
          field("Bars", num("bars", s.bars, 1, 64)) +
          field("Meter", select("meter", meters, s.meter)) +
          field("Grouping", textField("group", s.group)) +
          "</div>" +
          field("Chords · | separates bars", `<textarea id="chords" rows="3">${esc(s.chords)}</textarea>`) +
          "<p>Repeat a shorter progression across the section. Use Am G for equal spans, Am G@4 for a change on beat 4, and - for a rest.</p>" +
          field(
            "Develop a motif from",
            `<select id="link"><option value="">Independent</option>${other.map((x) => `<option value="${esc(x.id)}" ${!add && s.link === x.id ? "selected" : ""}>${project.sections.indexOf(x) + 1} · ${esc(x.name)}</option>`).join("")}</select>`,
          ) +
          (add
            ? primary("insert", "Add and generate")
            : primary("applySec", "Apply and generate a take") +
              btn("metadata", "", "Keep notes and update chart") +
              '<div class="row wrap">' +
              btn("moveLeft", "left", "Move") +
              btn("moveRight", "right", "Move") +
              btn("duplicate", "plus", "Duplicate") +
              btn("split", "", "Split at bar " + (range[0] + 1)) +
              btn("remove", "trash", "Remove", "", "danger") +
              "</div><p>Moving sections keeps full-song guides on their timeline. Duplicating copies takes. Shortening or changing meter keeps the original in Undo.</p>"),
      );
      break;
    }
    case "mixer":
      modal(
        "Preview mix",
        Object.keys(mix)
          .map((k) =>
            check(
              "mix" + k,
              {
                bass: "Bass",
                drums: project.guides.drums ? "Imported drums" : "Studio drums",
                chords: "Chord backing",
                click: "Metronome",
                count: "Four-beat count-in",
                expression: "Bass expression",
                guitar: "Guitar guide",
                vocal: "Vocal melody guide",
              }[k],
              mix[k],
            ),
          )
          .join("") +
          "<p>Synthesised monitor. MIDI exports contain only the bass performance.</p>" +
          primary("mixApply", "Apply mix"),
      );
      break;
    case "reset":
      break;
    case "range":
      modal(
        "Writing range",
        '<p>Maschine input keys, with your Prime Bass offset. Applies to generated notes.</p><div class="two">' +
          field(
            "Lowest",
            select(
              "lo",
              names.concat(names).map((_, i) => keyName(48 + i)),
              keyName(s.low + project.rig.offset),
            ),
          ) +
          field(
            "Highest",
            select(
              "hi",
              Array.from({ length: 36 }, (_, i) => keyName(48 + i)),
              keyName(s.high + project.rig.offset),
            ),
          ) +
          "</div>" +
          primary("setRange", "Apply range"),
      );
      break;
    case "playerEdit":
      modal(
        "Edit player",
        field("Name", textField("name", pl.name)) +
          field("Character", textField("bio", pl.bio)) +
          '<div class="two">' +
          field("Activity %", num("activity", Math.round(pl.density * 100), 25, 180)) +
          field("Movement %", num("movement", Math.round(pl.move * 100), 0, 100)) +
          "</div>" +
          field("Signature techniques · comma separated", textField("gestures", pl.gestures.join(", "))) +
          "<p>" +
          techniques.slice(1).join(" · ") +
          "</p>" +
          primary("applyPlayer", "Update player") +
          btn("clonePlayer", "plus", "Save as another player") +
          btn("songPlayer", "", "Use this player for all sections"),
      );
      break;
    case "variation":
      modal(
        "Develop this take",
        "<p>Each edit creates a new take and keeps your locks.</p>" +
          '<div class="two develop">' +
          btn("hook", "wave", "Keep hook") +
          btn("drummer", "mixer", "Follow drummer") +
          btn("landing", "right", "Choose ending") +
          btn("learn", "star", "Learn feel") +
          "</div><h3>Shape the line</h3>" +
          '<div class="two">' +
          btn("vary:space", "", "Leave more space") +
          btn("vary:heavy", "", "Make it heavier") +
          btn("vary:build", "", "Build into chorus") +
          (project.guides.vocal
            ? btn("vary:vocals", "", "Simplify under vocals")
            : btn("guides", "upload", "Load vocal guide")) +
          '</div><h3>Rewrite</h3><div class="two">' +
          [
            ["similar", "More like this"],
            ["rhythm", "Keep rhythm, rewrite pitches"],
            ["notes", "Keep pitches, change rhythm"],
            ["performance", "New performance"],
            ["clean", "Remove expressions"],
            ["ending", "Rewrite last two bars"],
            ["selected", "Rewrite bars " + (range[0] + 1) + "–" + (range[1] + 1)],
          ]
            .map(([a, label]) => btn("vary:" + a, "spark", label))
            .join("") +
          "</div>" +
          field(
            "Performance preset",
            select("feel", ["Studio", "Live", "Vintage", "Aggressive", "Atmospheric"], "Studio"),
          ) +
          primary("feelApply", "Perform with preset"),
      );
      break;
    case "hook":
      modal(
        "Keep hook",
        '<div class="box"><b>' +
          esc(s.name) +
          " · Bars " +
          (range[0] + 1) +
          "–" +
          (range[1] + 1) +
          "</b><p>Select bars on the ruler to change the source. Keep their rhythm, accents and rests over another chord chart.</p></div>" +
          field(
            "Write a new take in",
            select(
              "hookSection",
              project.sections.map((x, i) => i + 1 + " · " + x.name + " · " + x.meter),
              index,
            ),
          ) +
          field("Development", select("hookMode", hookModes, "Repeat")) +
          "<p>Answer changes the end of alternate repeats. Octave lifts stay within the playing range. Different meters scale the rhythm to fit.</p>" +
          primary("useHook", "Apply hook") +
          (s.hook ? btn("clearHook", "", "Release this section’s hook") : ""),
      );
      break;
    case "drummer":
      modal(
        "Follow drummer",
        "<p>Keep the written notes. Follow the kick and hi-hat timing, then set the bass releases and accents.</p>" +
          '<div class="box"><b>' +
          esc(project.guides.drums?.name || "Studio drums") +
          "</b><p>Shared kicks stay together. The Pocket slider moves the whole performance.</p></div>" +
          field("Feel", select("drumTouch", touches, s.touch || "Auto")) +
          "<p>Tight leaves a gap before the snare. Behind delays the replies. Let ring sustains through the backbeat. Auto follows the section.</p>" +
          (s.feelMap ? "<p>This replaces the learned feel for future takes in this section.</p>" : "") +
          primary("follow", "Perform with drummer"),
      );
      break;
    case "landing": {
      const next = project.sections[index + 1];
      modal(
        "Choose ending",
        '<div class="box"><b>' +
          esc(s.name) +
          " → " +
          esc(next?.name || "End of song") +
          "</b><p>" +
          (next
            ? "Hear the last two bars into the first bar of the next section."
            : "Hear the last two bars of the song.") +
          "</p></div>" +
          field(
            "Replace the end of this take",
            select("endingType", landings.slice(1), next && !harmony(next)[0].rest ? "Lead in" : "Ring out"),
          ) +
          "<p>Lead in and Walk up aim for the next bass entry. Leave space clears the last beat. Stop together plays a short accent. Ring out holds the final bass note.</p>" +
          primary("applyLanding", "Create ending") +
          btn("audition", "play", "Listen to transition"),
      );
      break;
    }
    case "learn": {
      const entry = arg == null ? null : personal[+arg];
      modal(
        "Learn feel",
        '<div class="box"><b>' +
          esc(entry?.name || s.name + " · Bars " + (range[0] + 1) + "–" + (range[1] + 1)) +
          "</b><p>Learn a repeating feel from these notes. Apply it to the current take and future takes in " +
          esc(s.name) +
          ".</p></div>" +
          check("timing", "Timing between kick hits", true) +
          check("accents", "Velocity accents", true) +
          check("lengths", "Note lengths", true) +
          primary(entry ? "learnApply:" + arg : "learnApply", "Apply to new take") +
          (s.feelMap ? btn("clearFeel", "", "Release learned feel") : ""),
      );
      break;
    }
    case "takeMenu":
      modal(
        "Take options",
        field("Name", textField("name", t.name)) +
          primary("nameTake", "Rename take") +
          btn("cloneTake", "plus", "Duplicate take") +
          btn("storeTake", "star", "Save to personal library") +
          btn("takeMidi", "download", "Download MIDI") +
          field(
            "Borrow bars " + (range[0] + 1) + "–" + (range[1] + 1) + " from",
            select(
              "comp",
              s.takes.map((a, i) => i + 1 + " · " + a.name),
              0,
            ),
          ) +
          btn("compTake", "", "Combine into new take") +
          btn("dropTake", "trash", "Delete take", "", "danger"),
      );
      break;
    case "library":
      modal(
        "Personal library",
        btn("storeTake", "plus", "Save current take") +
          btn("exportLib", "download", "Download library JSON") +
          btn("importLib", "upload", "Import library JSON") +
          personal
            .map(
              (t, i) =>
                `<div class="spread"><b>${esc(t.name)}</b>${btn("forget:" + i, "trash", "", "Remove from library")}</div>`,
            )
            .join(""),
      );
      break;
    case "recall":
      modal(
        "Use " + personal[arg].name,
        btn("learn:" + arg, "star", "Learn feel from this take") +
          btn("adapt:" + arg, "wave", "Adapt rhythm to current chords") +
          btn("original:" + arg, "plus", "Insert original section with this take"),
      );
      break;
    case "riff":
      modal(
        "Riff Lab",
        '<p>Build eight riff ideas over one root. The new section follows the current one.</p><div class="two">' +
          field("Root", select("root", names, "D")) +
          field(
            "Scale",
            select(
              "scale",
              ["Dorian", "Minor pentatonic", "Natural minor", "Mixolydian", "Blues", "Major"],
              "Dorian",
            ),
          ) +
          field("Bars", num("bars", 4, 1, 16)) +
          field("Meter", select("meter", meters, s.meter)) +
          field("Grouping", textField("group", s.group)) +
          field(
            "Player",
            select(
              "rplayer",
              project.players.map((x) => x.name),
              s.player,
            ),
          ) +
          "</div>" +
          primary("createRiff", "Create riff section"),
      );
      break;
    case "guides":
      modal(
        "MIDI guides",
        "<p>Choose a Standard MIDI file. Drumforge exports can supply the section markers and meter changes.</p>" +
          ["drums", "harmony", "guitar", "vocal"]
            .map(
              (kind, i) =>
                `<div class="box spread"><div class="grow"><b>${["Drums", "Chords", "Guitar", "Vocal melody"][i]}</b><p style="overflow-wrap:anywhere">${esc(project.guides[kind]?.name || ["Built-in studio groove", "Editable chord chart", "Optional unison guide", "Simplify under vocals and answer in gaps"][i])}</p></div>${project.guides[kind] ? btn("clearGuide:" + kind, "trash", "", "Remove") : ""}${btn("import:" + kind, "upload", "Load")}</div>`,
            )
            .join("") +
          (project.guides.harmony ? btn("detect", "", "Suggest chords for this section") : "") +
          "<p>Drum guides affect new takes. For a guitar guide choose Guitar unison as the bass role.</p>",
      );
      break;
    case "export":
      modal(
        "Export MIDI",
        field("Performance profile", select("profile", profiles, project.rig.profile)) +
          primary("songMidi", "Download full song MIDI") +
          btn("takeMidi", "download", "Selected section · active take") +
          btn("zip", "download", "Song + sections + editable project (.zip)") +
          btn("allZip", "download", "All takes (.zip)") +
          btn("starsZip", "star", "Favourites (.zip)") +
          btn("save", "save", "Save editable project (.json)") +
          btn("rig", "mixer", "Prime Bass setup & calibration") +
          "<p>Drag files onto the Prime Bass Melody Sound in Maschine. Use an empty Pattern for a single import.</p>",
      );
      break;
    case "rig":
      rigPanel();
      break;
    case "all":
      modal(
        "Generate a full arrangement",
        "<p>Choose new takes for all sections using their current settings. Existing takes stay in the project.</p>" +
          primary("generateAll", "Generate and select") +
          btn("close", "", "Cancel"),
      );
      break;
  }
}
function rigPanel() {
  const r = project.rig;
  modal(
    "Prime Bass setup",
    field("Export profile", select("profile", profiles, r.profile)) +
      '<p>Use Prime Bass Melody, Melody mode, Mono, Octave Down off. C3 = MIDI 60. The suggested +12 input offset needs checking with your sound.</p><div class="two">' +
      field("Input offset · semitones", num("offset", r.offset, 0, 24)) +
      field("Switch lead · ticks", num("lead", r.lead, 1, 120)) +
      field("Legato overlap · ticks", num("overlap", r.overlap, 1, 120)) +
      field("Velocity reduction", num("drop", r.drop, 5, 80)) +
      "</div>" +
      field("Profile status", select("status", ["Unverified", "Working", "Adjusted"], r.status)) +
      '<details><summary>Enabled techniques</summary><div class="two spaced">' +
      techniques
        .slice(1)
        .map((x, i) => check("tech" + i, x, !r.disabled.includes(x)))
        .join("") +
      "</div></details>" +
      primary("saveRig", "Save profile") +
      "<hr><h3>Calibration · 100 BPM</h3><p>Uses Expressive mode and the values above. Inspect events in ticks and MIDI bytes, then audition the files in Maschine.</p>" +
      select(
        "cal",
        calibration(r).map((x) => x.name),
        0,
      ) +
      '<div class="row">' +
      btn("inspect", "", "Inspect") +
      btn("example", "download", "MIDI") +
      btn("calZip", "download", "All 11 (.zip)") +
      '</div><pre id="events" hidden></pre><a href="PRIME_BASS.md" target="_blank" class="green">Open mapping guide</a>',
  );
}
function importPanel() {
  const { midi: m, kind } = pending;
  const tracks = [];
  for (const a of m.tracks) {
    const channels = [...new Set(a.notes.map((x) => x.channel))];
    for (const ch of channels)
      tracks.push({
        track: a.index,
        ch,
        label:
          (a.name || "Track " + (a.index + 1)) +
          " · Ch " +
          (ch + 1) +
          " · " +
          a.notes.filter((n) => n.channel === ch).length +
          " notes",
      });
  }
  if (!tracks.length) throw Error("No playable tracks in this file.");
  pending.tracks = tracks;
  modal(
    "Import " + kind,
    field(
      "Track and channel",
      select(
        "track",
        tracks.map((a) => a.label),
        Math.max(
          0,
          tracks.findIndex((x) => kind === "drums" && x.ch === 9),
        ),
      ),
    ) +
      "<p>" +
      m.markers.length +
      " markers · " +
      (m.hasTempo ? m.tempos[0].bpm.toFixed(1) + " BPM" : "No tempo") +
      " · " +
      m.meters[0].numerator +
      "/" +
      m.meters[0].denominator +
      "</p>" +
      field(
        "Guide placement",
        select(
          "placement",
          ["Full song", "Repeat from start", "Once from selected section"],
          m.markers.length ? "Full song" : "Repeat from start",
        ),
      ) +
      field("Additional offset · ticks", num("delay", 0, -96000, 96000)) +
      (kind === "drums"
        ? '<div class="three">' +
          field("Kick", num("kick", 36, 0, 127)) +
          field("Snare", num("snare", 38, 0, 127)) +
          field("Hi-hat", num("hat", 42, 0, 127)) +
          "</div>" +
          check("adopt", "Build a new arrangement from this MIDI", false) +
          check("adoptTempo", "Use the imported tempo map", m.hasTempo)
        : "") +
      "<p>New arrangements use the existing chart as a starting point. Markers between bars move to the nearest bar. Review groupings after import.</p>" +
      primary("loadGuide", "Use guide"),
  );
}
