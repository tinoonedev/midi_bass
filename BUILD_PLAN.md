# Bassforge build plan

**Working name · Planning stage · 18 December 2026**

The goal is to find a bass part worth keeping for each section of a rock song. Load the drums, give the player the chords, audition several distinct ideas in context, then shape the performance and take it into Maschine. A saved take must sound musically the same when reopened, even after the generator changes.

[Workflow](#1-the-writing-session) · [Musical engine](#2-how-the-bassist-writes) · [Players and styles](#3-players-styles-and-library) · [Engineering](#4-implementation) · [Delivery](#5-build-order) · [Release checks](#6-release-checks) · [Prime Bass reference](PRIME_BASS.md)

## 1. The writing session

### The first useful session

1. **Bring in drums.** Drop a Drumforge song MIDI or a short loop. Audition the selected track, confirm kick and snare, and choose whether to adopt the song markers, meter and tempo. A two-bar loop can repeat under an eight-bar verse. Starting without drums is fine.
2. **Enter harmony.** Paste `| Am7 | Fmaj7 | C | G | ×2` or edit chord blocks. Split a bar by beat, set a slash bass, add a break, or hold one root for a riff. Hear simple chord backing and the drum guide together.
3. **Choose a player and a job.** Select the song's bassist, style and feel. Give the verse a restrained groove and ask for a hook in the chorus. Set overrides only where desired.
4. **Audition four takes.** Start with contrasting ideas such as a kick-led pocket, a riff with rests, a descending counterline and a pedal figure. Label the musical difference. Switch on a loop boundary without restarting the backing. Preview the transition with one bar on either side.
5. **Keep the good bits.** Star a take, lock bars 1–6, rewrite the last two, or borrow a turnaround from another take. Undo any edit. Keep the original performances available.
6. **Develop the arrangement.** Reuse the verse motif in verse two. Preserve the chorus hook while changing its ending. Generate all empty sections in one pass. Existing chosen takes change only on an explicit replace or revision.
7. **Finish the performance.** Edit notes and articulations, or audition a different performance of the chosen line. Compare with expression bypassed. Save the project, download one take, or export the whole song and section pack.

### Workspace

| Area | Primary interaction |
|---|---|
| Transport | Play song, section or selection. Loop, count in, set tempo and solo or mute bass, drums, chord guide and click. |
| Song strip | Reorder, duplicate, split and link sections. Show bars, meter grouping, chords, energy and chosen take. Flag sections missing a take. |
| Library | Filter players, styles, forms, grooves, riffs, fills and favourites. Preview over the current chords before applying. |
| Piano roll | Show chord boundaries and kick accents behind notes. Drag pitch, start and duration. Draw, delete, copy, select bars and edit velocity. Snap to straight, triplet or free timing. |
| Expression lane | Show named techniques attached to notes. Add, suppress, lock or regenerate a gesture. Reveal raw MIDI on demand. |
| Player panel | Keep player, role, energy, density, melody, kick relationship and expression visible. Expand timing, harmonic risk, technique weights, range and fills. |
| Take strip | Audition, compare, rename, star, duplicate, combine, lock, commit and download takes. Show an unsaved change indicator. |

Use the familiar Drumforge desktop layout. Provide keyboard transport, labelled controls, visible focus, undo/redo and text labels for colour-coded states. Keep editing and auditioning available on a laptop without opening a second window.

### What counts as a good song

Use this **32-bar reference arrangement** throughout development. It exercises repeated chords, different musical roles, several transitions and a return to a recognisable idea. Tempo is 112 quarter notes per minute.

| Bars | Section | Meter and harmony | What to hear |
|---|---|---|---|
| 1–4 | Intro | 4/4 · Am7 for four bars | A short, repeatable bass hook with an intentional rest. |
| 5–12 | Verse | 4/4 · Am7, Fmaj7, C, G twice | A low, restrained line that catches the kick. A pickup leads out of bar 12. |
| 13–16 | Build | 7/8 grouped 2+2+3 · Dm, F, G, E7 | Group accents and a clear G♯ leading into A. Leave space for the drum fill. |
| 17–24 | Chorus | 4/4 · Am, F, C, G twice | Open up the intro hook. More sustain and register can supply the lift. |
| 25–32 | Final chorus | Same progression | Keep the hook recognisable, vary the response, land the final ending on G. |

## 2. How the bassist writes

Build a deterministic, phrase-based generator from original musical examples and explicit rules. Store the composition separately from its performance and final MIDI. This makes “same notes, different player” possible.

### Inputs and decisions

| Input | How it affects a take |
|---|---|
| Drums | Identify structural kicks, syncopations, backbeats, hat subdivision, accents, fills and breaks. Preserve actual hit timing alongside a quantised analysis grid. Let the user correct roles for custom kits. |
| Chords | Track current and next chord, allowed tones, preferred bass, key or mode, and time to the next change. Give an explicit bass note priority at the change. |
| Section | Set phrase lengths, repetition, energy contour, transition target and space for fills. Account for the previous section's ending and the next one's entry. |
| Player | Choose preferred interval shapes, repetitions, timing, note lengths, register and techniques. All players can play difficult parts and can choose restraint. |
| Style and role | Style supplies a rhythmic and harmonic vocabulary. Role defines the part's function, such as driving, supporting or leading. |
| User edits | Locked notes, rests and expressions take precedence. Show a conflict if an edit can no longer fit the meter, range or target instrument. |

**Chord entry.** Support major, minor, power chords, suspended, diminished, augmented, sixths, sevenths, extensions, accidentals and slash chords in stages. Two symbols in one bar default to equal spans where possible. Use explicit beat positions for uneven divisions. Distinguish a repeated chord, a no-chord passage and a hard rest. Highlight unsupported symbols in place. Never silently substitute a different chord.

**Drum relationships.** Locked follows important kicks. Interlocking answers in the gaps. Conversational trades short phrases. Independent preserves a separate figure. Unison follows selected accents. Adaptive changes the relationship by phrase. Strength controls how much the drums affect the chosen approach. No guide means the meter, style and phrase supply the pulse.

### Generation sequence

1. Resolve the timeline, harmony and locks. Divide a section into phrases, including short or irregular endings. Plan an opening idea, answer, development and cadence where length allows.
2. Choose a motif from the style library or a linked section. Describe rhythm in beats or beat groups and pitch as chord degrees, scale steps, octave moves and approaches to a destination. Preserve rests and accents as part of the motif.
3. Generate several rhythmic candidates. Anchor strong attacks, reserve breathing room, and decide whether to join or leave a drum fill. Keep density, energy and complexity independent.
4. Assign pitches across the whole phrase. Prefer strong chord targets and smooth connections. Allow passing notes and chromatic approaches with a planned resolution. Choose octaves within range, accounting for the next phrase. A transposed riff must retain its contour where possible.
5. Reject invalid candidates first. Check locks, breaks, boundaries, range, playable intervals and unintentional overlaps. Rank valid candidates by rhythmic fit, harmonic direction, motif identity, contrast and playability. Score according to role, so an independent line can succeed without matching every kick.
6. Select a diverse set by comparing onset patterns and interval contours. Begin with a bounded pool of 24 candidates for four takes. Preserve the best valid results if constraints are tight. Never present duplicates as new ideas.
7. Shape velocity, duration, pocket, accents and techniques in a separate pass. Translate gestures into the selected instrument profile only when previewing or exporting. See [performance rules](PRIME_BASS.md).

Use separate random seeds for rhythm, pitch and performance. A timing edit should never redraw pitches. **Keep rhythm** freezes attacks and rests. **Keep notes** preserves the ordered pitches. **Perform again** preserves the written line including its rhythmic positions. **More like this** creates a child take with the source motif. Regeneration always produces a recoverable revision.

### Musical memory

Keep stable IDs for motifs and their source takes. A section can repeat exactly, develop a linked motif, or become an independent copy. Develop rhythm and pitch against the destination chords and beat grouping. If the source changes, offer to audition an update or keep the current take. Prevent circular links. For incompatible meters, preserve the accent shape where possible and show a proposed rewrite. Never stretch a locked passage silently.

## 3. Players, styles and library

Start with three players that should be easy to tell apart on identical backing. Complete seven core rock families for the first full release. Names and content counts are working proposals. Each player can perform any style.

| Player | Home style | Signature choice | First library material |
|---|---|---|---|
| **The Minimalist** | Alternative and grunge | Repeat a low figure, shorten notes before the snare, let chorus notes ring | Quiet verse, heavy chorus, stop-start riff |
| **The Architect** | Progressive rock | Group accents across the bar and bring a motif back in another meter | 7/8 pedal, 5/4 riff, displaced answer |
| **The Groovemaster** | Funk rock | Leave sixteenth-note gaps, answer the kick and punctuate with dead notes | Fingerstyle pocket, octave hook, selective slap |
| The Melodist | Indie and post-punk | Singable upper voice with contrary motion under chords | Driving pick line, descending hook, sparse verse |
| The Alchemist | Psychedelic and space rock | Sustain a pedal through changes and slowly shift a repeating figure | Drone, modal ostinato, atmospheric breakdown |
| The Bluesman | Blues rock | Shuffle with the drums and approach targets from a semitone away | 12-bar shuffle, straight blues riff, turnaround |
| The Improviser | Jazz rock and fusion | Develop chord extensions, chromatic connections and syncopated answers | Walking fragment, fusion groove, solo accompaniment |

**Library target.** For each family, author at least three contrasting grooves, two memorable riffs and two transitions with an example progression and listening notes. That gives 49 starting phrases, plus seven player profiles and seven matching song forms. Expand into hard rock, classic rock, stoner, post-rock, shoegaze, math rock, alternative metal and heavier progressive styles as the vocabulary grows.

**Library behaviour.** Search by family, player, meter, role, feel, technique and energy. Keep bundled content versioned and read-only. Users can clone, edit, tag, favourite and exchange their own entries. Store exact performances separately from adaptable phrases. Preview a groove over the current song, show meter conflicts and preserve the original when adapting. Import personal libraries with a duplicate preview and rename or skip options.

**Role palette.** Start with foundation, driver, riff, groove, pedal and countermelody. Add atmosphere, walking, lead, improvisation and guitar unison as the supporting features arrive. Offer studio, live, vintage, aggressive and atmospheric performance presets independently of the composition.

## 4. Implementation

### Proposed platform and reuse

Follow Drumforge's standalone browser model. Ship an offline folder opened through `index.html`, with plain JavaScript, CSS, bundled data files and Web Audio. Keep initial scripts compatible with local file loading, with no runtime package install, remote resources, accounts or build step. Keep the musical core usable from Node for later automated checks. Treat the browser preview as a writing aid. The target sound comes from Prime Bass in Maschine.

| Drumforge source | Reuse or adaptation |
|---|---|
| `drumforge-core.js` | Adapt PPQ conversion, meter/grouping arithmetic, seeded random generation and format 0/1 parsing. Preserve track/channel choices, durations, markers, tempo and meter maps. Extend event handling for controllers and pitch bend. |
| `drumforge-core.js` MIDI encoder | Reuse variable-length encoding, markers and explicit end ticks. Replace the drum-only status bytes and event ordering with the [bass writer contract](PRIME_BASS.md#3-midi-export-contract). |
| `drumforge-presets.js` | Adapt the rock forms and section attributes into independent, versioned data. Pair forms with optional editable harmony templates. |
| `index.html` | Use the transport, arrangement, library, guide selection, file naming, JSON and ZIP workflows as references. Split UI, persistence and export into separate files. Use the drum grid as a timing reference for the piano roll. |

Keep Bassforge independently distributable. Avoid a runtime dependency on the sibling checkout. A Drumforge MIDI contains the actual drum hits. Its editable JSON can supply form, energy and grouping through a later importer. If both are provided, match bar boundaries and flag differences before applying structure.

### Module boundaries

| Proposed location | Responsibility |
|---|---|
| `index.html`, `styles/`, `ui/` | Shell, transport, arrangement, chord editor, piano roll, library, take and export panels |
| `core/project.js`, `core/timeline.js` | Versioned project state, edit commands, stable IDs, bar and tick conversions, history |
| `midi/reader.js`, `midi/writer.js` | Parse and encode Standard MIDI Files independently of the generator |
| `music/harmony.js`, `music/drums.js` | Chord analysis, voice-leading targets, kit mapping, beat and accent analysis |
| `music/phrases.js`, `music/generator.js`, `music/performance.js` | Motifs, candidates, selection, expression and reproducible revisions |
| `profiles/`, `library/` | Prime Bass mapping, universal tuning, player data, groove vocabulary, styles and forms |
| `audio/preview.js` | One clock for guide drums, chords, click and bass. Schedule ahead, cancel pending notes on stop and switch takes at phrase boundaries. |
| `storage/`, `export/` | Autosave, file validation, migrations, personal library, MIDI downloads, ZIP assembly |
| `tests/`, `fixtures/` | Future regression cases, small MIDI examples and listening arrangements |

### Project data and editing

| Record | Store |
|---|---|
| Project | Schema and engine versions, ID, title, seed, tempo map, meter and groupings, section order, defaults, guides, embedded player snapshots, instrument profile and export settings |
| Guide | Source name, optional source hash, selected track and channel, role map, normalised events, offset, source length, loop or song mode and alignment |
| Section | ID, label, bar count, meter override, chord spans, energy, role, overrides, source links, locks, take IDs and active take |
| Take | ID, name, parent, source settings, component seeds, motif, exact notes and performance data, edits, favourite status, generator version |
| Note and gesture | Stable ID, section-local tick, duration, intended sounding pitch, accent, velocity, timing offset, technique, target note, amount and locks |
| Personal library | Schema version, ID, type, provenance, tags, reusable phrase or exact take and required player data |

Use 960 ticks per quarter note. One 4/4 bar is 3,840 ticks and one 7/8 bar is 3,360. Accumulate actual bar lengths. Store chord spans and notes relative to their section. Resolve absolute positions for playback and export. Keep the musical pitch separate from the key sent to Kontakt. The instrument profile is the only place that converts between them.

Keep full-song guides anchored to the imported timeline by default. When moving a section offer to move its guide slice too. Copy section loops with their section. After chord, length, meter or guide changes, mark affected takes for review and retain the prior version. Save complete notes and expression with every kept take, so reopening never requires regeneration or the original guide file.

**Persistence.** Autosave to a Bassforge-specific browser store, preferably IndexedDB for large arrangements. Detect unavailable or full storage, show the save state and keep manual JSON downloads available. Validate and migrate files before replacing the current project. Keep the last good revision. Make portable project JSON the reliable backup across browsers and file locations.

### Import, preview and download

- Accept PPQ format 0 and 1 MIDI. Convert absolute source ticks once. Handle running status, note-on with zero velocity, note pairing, empty tracks and trailing rests. Report invalid files, SMPTE timing or unsupported formats without changing the open project.
- Support Drumforge's 3/4, 4/4, 5/4, 6/8, 7/8, 9/8, 11/8 and 12/8. Retain grouping in JSON. Ask for grouping when MIDI alone is ambiguous. Offer a boundary correction for mid-bar markers. Distinguish missing tempo data from an explicit tempo event.
- Show track names, channels, drum role assignments, offset and alignment before import. Keep full song, repeat loop and use once distinct. Offer to preserve the existing timeline or adopt the file's metadata. A guide's trailing silence counts toward its loop.
- Preview the same note and gesture decisions used for export. Approximate mutes, attacks, slides and dynamics using synthesis. Keep keyswitches silent in the browser. Label preview limitations. Audition original and revised takes against the same backing.
- Match Drumforge's **Save editable project**, **Download full song**, **Download selected section** and **Download MIDI pack**. Add single take, favourite takes, all alternatives and personal library JSON. The default pack includes the full bass MIDI, numbered committed sections and project JSON. Alternative takes are optional. Identify any empty sections before exporting. Preserve deliberate silence.
- Example pack names are `Night-Drive.mid`, `sections/02-Verse-1.mid`, `takes/02-Verse-1/B-Pedal.mid` and `project.json`. Use stable order and unique, sanitised filenames. Keep guides out of bass MIDI. Import the resulting MIDI files into the Prime Bass **Sound** in Maschine.

## 5. Build order

Each milestone ends with a playable or reviewable deliverable. The proposed sequence prioritises hearing a real bassline in Maschine early. The first writing beta is M4. The full rock release is M7.

| Milestone | Work in order | Ready when |
|---|---|---|
| **M0 · Instrument compatibility** | Define the note model, timeline and writer. Build a minimal download page, three profiles and the [calibration pack](PRIME_BASS.md#4-calibration-pack-to-build-first). Record installed behaviour when the rig is available. | A four-bar phrase and the calibration files download. Their events can be inspected. Profile status distinguishes documented behaviour from observed results. |
| **M1 · One playable section** | Build the offline shell, transport, 4/4 bar grid, chord entry, minimal kick guide importer, basic root/fifth generator, preview, project JSON and one-section export. | Open the app, load drums, enter four chords, hear an eight-bar line, download it and reopen the same project. |
| **M2 · Musical alternatives** | Add drum analysis, slash chords and approaches, motif generation, the first three players, six roles, contrasting takes, selection, favourites and separate performance controls. | Four takes over one progression differ in groove or contour. Reperforming a selected take preserves its notes. The chosen part survives a reload. |
| **M3 · Full song** | Add song forms, section operations, tempo and meter maps, markers, guide alignment, linked returns, phrase transitions and full-song playback. Export numbered sections, full MIDI and ZIP. | The reference arrangement plays end to end. Its 7/8 build resolves on time, and its chorus returns recognisably. Each section can play in isolation. |
| **M4 · Writing beta** | Complete piano roll, gesture lane, note and rest locks, partial regeneration, take comping, undo, autosave, personal library and multi-take export. Integrate calibrated Prime Bass gestures. | Assemble a verse from two takes, keep its opening, revise its ending, save it and audition the exported variations in Maschine. |
| **M5 · Rock library** | Complete seven player profiles and core families, author the initial phrase collection, add remaining harmonic vocabulary and roles, preset editor, search and adaptable library previews. | The same drum and chord guide yields recognisably different parts from each player. Every library phrase has an audition example and an adaptation check. |
| **M6 · Guide instruments and riffs** | Add editable chord suggestions from polyphonic MIDI, optional guitar MIDI with unison, simplification and response modes, and Riff Lab from key, mode, drums and meter. Promote favourite riffs into linked sections. | Correct a detected chord, generate a guitar response, then create a new arrangement from a two-bar bass riff. All three routes use the same take editor. |
| **M7 · Release** | Complete the checks below, tune defaults from listening sessions, document installed profile results and limitations, package the offline app, demo project and quick start. | A clean download opens offline. A song can travel from Drumforge to Bassforge to Maschine and back to an editable Bassforge project without losing chosen work. |

**Dependencies.** M0 defines the shared timing and export contract for M1. Work on input and composition can proceed while the physical calibration pass is pending. M2 supplies the take model for M3 and M4. Author library content as soon as the motif format stabilises in M2. Build the guitar and riff features on the existing timeline and take editor. A technique earns a supported label only after the installed instrument reproduces it.

### First implementation checklist

- [ ] Create the no-install entry point with a profile selector, calibration file downloads and an event inspector.
- [ ] Define source notes, named gestures and rendered MIDI as three separate data types. Implement tick arithmetic and explicit clip lengths.
- [ ] Write an open four-bar phrase containing a final rest. Export it with all three profiles, then add a muted bar and a return to open.
- [ ] Complete the 11 calibration examples, document the target rig and collect timing and pitch observations. Keep unverified features switchable.
- [ ] Wire in the first Drumforge MIDI guide and the editable four-chord example. Add play, stop, loop, save, reopen and download before expanding the player roster.

### Later experiments

Blend two player profiles, extract reusable grooves from user-supplied bass MIDI, add an optional fretboard, explore direct MIDI audition through a configured external port, and import Drumforge project JSON alongside its MIDI. Consider two-way drummer and bassist responses once single-direction imports are dependable. These features can reuse stored takes, guides and motifs. They do not require changing the portable project format for the first prototype.

## 6. Release checks

These are planned checks for implementation. No application or hardware checks have been run as part of this plan.

| Area | Acceptance evidence |
|---|---|
| Timing and files | Independent MIDI readback confirms PPQ, channels, marker positions, changing meter, pitch and velocity bounds, note pairing and trailing silence. The reference song spans 120,960 ticks. Its build begins at 46,080 and the chorus at 59,520. |
| Import | Use a full Drumforge song, an unmarked two-bar loop, a format 1 multi-track file with non-GM drum assignments, a different PPQ and a malformed file. Check offsets, timing, metadata conflicts and recovery. |
| Musicianship | Compare each player with the same backing, then the same player across contrasting styles. Listen for memorable repetition, space, clear changes, an intentional transition and an identifiable returning hook. Record which take a songwriter would actually keep and why. |
| Variety and controls | Compare take onset and interval patterns. Verify that density, energy, syncopation and kick strength can change independently. Locked bars, deliberate silence and protected expressions survive regeneration. |
| Editing and persistence | Combine takes, undo and redo, move a section, save JSON, clear local state and reopen. Compare the chosen notes, gestures, guide alignment, stars and exports. Check unavailable storage, migration, missing guide data and invalid files. |
| Preview | Keep drums, chords and bass aligned through tempo and meter changes. Loop 32 times, switch takes and stop mid-slide. Listen for drift, hanging notes, orphan clicks and leaked switch tones. |
| Prime Bass | Audition the calibration pack on the intended rig. Compare the three exports, first attacks and ending gestures. Play clips in different orders and inspect modulation and pitch bend after import. |
| Delivery | Extract the ZIP and import numbered files onto a scratch Prime Bass Sound. Compare every committed section with its full-song counterpart, allowing for documented boundary adjustments. Check repeat labels, filenames and deliberate gaps. |
| Desktop use | Open the offline folder on the target Mac in the chosen primary browser and a second browser. Check audio unlock, file downloads, undo, keyboard use, narrow laptop layout and a long arrangement. Record supported combinations. |

### Decisions to revisit with evidence

| Uncertainty | Starting choice | What would change it |
|---|---|---|
| Instrument mapping and host automation | Use the preferred input range and documented controls behind a configurable profile. | Measured pitch offset, missing controllers or unreliable keyswitch order in Maschine. |
| Musical quality | Start with authored phrases and deterministic variation. | If auditioned takes feel interchangeable, improve the phrase collection and ranking before adding controls. |
| Offline storage and playback | Browser folder with self-contained JSON backups and synthesised preview. | If local-file restrictions interfere with everyday use, evaluate a packaged desktop build. |
| Scope of the first release | Finish the rock workflow and Prime Bass integration first. | Compare actual writing sessions with and without the later guide and riff features before expanding the scope further. |
