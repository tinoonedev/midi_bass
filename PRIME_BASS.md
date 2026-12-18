# Prime Bass and Maschine guide

[Back to the build plan](BUILD_PLAN.md)

**Target setup** — Native Instruments Session Bassist Prime Bass **Melody** instrument in Melody mode, hosted on one Sound in Maschine software with the MK3 controller. Start with monophonic playback, Octave Down off and a documented finger or pick setting. The regular pattern instrument has a different mapping.

This is the implementation specification. The keys below follow NI's documentation. The installed setup has yet to be auditioned. Keep measured settings in a versioned profile with the instrument, snapshot, Maschine and Kontakt versions.

## 1. Note map

Maschine labels MIDI 60 as C3. Use integer MIDI numbers internally and display the Maschine label beside the number. Follow the [MK3 note convention](https://docs.native-instruments.com/online-guides/maschine-mk3-manual/en/playing-on-the-controller) and [Prime Bass Melody manual](https://docs.native-instruments.com/online-guides/prime-bass-manual/en/using-prime-bass). The keyboard icon in the instrument opens its Mapping panel.

| Maschine | MIDI | Meaning in Melody mode | Writer rule |
|---|---:|---|---|
| C0–B0 | 24–35 | Unused in the proposed profile | Never generate here. |
| C1 | 36 | Open | Select for ordinary notes and return here after other techniques as needed. |
| C♯1 | 37 | Muted | Select for a muted phrase and explicitly restore the next articulation. |
| D1 | 38 | Flageolet | Harmonic sounds an octave up relative to open playing. Account for the intended register. |
| D♯1 | 39 | Slap or pop | Tap and release before the attack for slap. Hold across the attack for pop. Release returns to slap. The switch can make a percussive sound. |
| E1, F1, F♯1, G1 | 40–43 | Built-in pattern triggers | Exclude from all generated performance events. |
| G♯1 | 44 | Slide up out of a note | Trigger while the note sounds. Velocity changes speed. |
| A1 | 45 | Slide down out of a note | Trigger while the note sounds. Shape speed by velocity. |
| A♯1 / B♭1 | 46 | Dead notes | Hold for velocity-sensitive chromatic dead notes, release before the next pitched attack. |
| B1 | 47 | Slide into a note | Hold for the destination attack. The previous note affects direction and interval. |
| C2–B3 | 48–71 | Preferred playing keys | Default writing range per the intended workflow. Verify the low limit and sounding pitch before fixing the conversion. |
| C4 and above | 72+ | Optional high register | Disable by default. Enable only the calibrated range when requested. |

This table describes **input keys**. To map an intended sounding note, measure the open pitch for several keys against a tuner, record the offset and check that it holds across octaves. Apply the inverse offset for Prime Bass. Keep the intended sounding pitch in Universal MIDI. For out-of-range notes, refit the phrase by octaves or report an unplayable locked note. Never clamp a pitch to a different chord tone or transpose keyswitches.

## 2. Performance rules

1. **Shape every phrase.** Use velocity, duration, silence, timing relative to the guide and note connections before special techniques. Keep shared accents together. Limit timing movement so attacks stay ordered and deliberate gaps survive.
2. **Choose gestures by context.** Use a dead attack before a funk accent, mute a restrained verse, slide into a chorus from a real preceding note, or add late vibrato to a held blues note. Select a few clear gestures per phrase. Player weights express preferences among eligible moments. A master control at zero removes optional generated gestures while retaining deliberate manual edits.
3. **Protect the composition.** Render articulation changes from named gestures linked to notes. A performance pass leaves the original written pitches, rests and rhythmic positions available. Respect expression locks. Flag incompatible requests such as simultaneous muted and slap articulation.
4. **Control legato deliberately.** For open notes moving one to three semitones, a softer second attack plus overlap can trigger a hammer-on or pull-off. Calibrate velocity difference and overlap. Separate attacks elsewhere. Avoid overlap for repeated pitches and across independent clip boundaries.
5. **Use automation selectively.** CC1 controls vibrato amount. CC112 selects slow, medium or fast vibrato. Pitch bend needs a known bend range and a return to centre. CC113 chooses bend behaviour. CC114 changes fret position across articulations. Optional CC3 resets round-robin playback for repeatable comparisons. Keep finger/pick selection as an instrument setting unless separately verified.
6. **Resolve transitions.** Release held modifiers promptly. Restore the required articulation after muted, slap or harmonic passages. If a standalone clip lacks the previous note for a slide, use a plain attack. If a gesture cannot fit before the boundary, shorten or omit it and retain the musical note.

Controller meanings and articulation conditions come from [NI's performance and MIDI reference](https://docs.native-instruments.com/online-guides/prime-bass-manual/en/using-prime-bass). Sending a controller in a MIDI file and hearing its effect in the installed host are separate checks.

## 3. MIDI export contract

| Profile | Included data |
|---|---|
| Prime Bass Expressive | Mapped keys, performance timing, velocities, durations, supported switches, calibrated legato, controller curves and bends. Intended default after calibration. |
| Prime Bass Basic | Mapped keys, note timing, velocities, durations and supported note-based switches. Omit automation and bends. |
| Universal | Sounding pitches, velocities, durations and timing. Omit NI-specific switches and controllers. Preserve written notes where possible and omit purely percussive gestures. |

- Write Standard MIDI format 0, one bass track on channel 1 by default, 960 PPQ. Include tempo, meter changes, section markers and an explicit end of track preserving trailing silence. Keep controller and note values in range. Pitch bend uses 14 bits with centre 8192.
- Render the committed arrangement for full songs. For sections and takes, rebase time to zero, include the current tempo and meter, and initialise the intended articulation and any automation state used. Recompute the first and last gestures without relying on notes outside the clip.
- Sort events deterministically. Release old notes and modifiers before retriggering them. Apply required controller state and switch presses before target attacks. Respect held modifiers across their target. A tap must finish before the attack. Use measured lead times, including a separate rule for tick zero. If Maschine reorders coincident events, use the calibrated fallback or simplify the gesture. Keep the downbeat and total bar length intact.
- End every note and held switch by the clip boundary. Return used bend and modulation to neutral and restore changed profile settings where appropriate. Avoid conflicting simultaneous CC values. Initialise the next clip independently. Skip audible reset gestures over a sustained tail.
- Validate the final event list for hanging notes, accidental pattern triggers, out-of-range pitches, missing releases, negative ticks, silent unwanted leading bars and incorrect final tick. A failed export should identify the section and gesture.

**Maschine import.** Use a fresh project or scratch Pattern for calibration. Drag a single file onto the Prime Bass Sound in the software. A single import replaces the selected Sound's data in that Pattern. Dragging multiple files onto the Sound creates separate Patterns. Maschine merges channels on Sound import, so the writer must never depend on channel separation. Check Pattern length, project tempo and meter after import. A MIDI marker does not guarantee a corresponding Maschine Scene. See [NI's MIDI import rules](https://docs.native-instruments.com/online-guides/maschine-software-manual/en/working-with-patterns-and-clips).

## 4. Calibration pack to build first

Generate short, numbered A/B files using the production MIDI writer, with an event list and expected audible difference. Begin at 100 BPM in 4/4. Compare against an open baseline with identical rhythm and notes. Repeat timing-sensitive passages at slow and fast rock tempos. Use the actual Prime Bass Sound and MK3 workflow.

| File | Listen or look for | Decision to record |
|---|---|---|
| 01 Range | Ascending keys from C2 through B3 and optional high probes, switch-free | Lowest and highest reliable key, open sounding offset, octave setting |
| 02 Open and mute | Same riff in open, muted, then open playing | Switch lead time, tap duration and first-beat reliability |
| 03 Harmonics | Same attacks in open and harmonic modes | Pitch offset and usable register |
| 04 Slap and pop | Tap, hold, release, then return to open | Hold duration and audible switch transients |
| 05 Dead notes | Held A♯1 with soft and strong attacks, then an open note | Velocity response and modifier release timing |
| 06 Slide endings | Up and down exits at several velocities | Trigger position and useful speed range |
| 07 Slide entry | B1 into ascending and descending destinations | Timing and required source note |
| 08 Legato | Adjacent ascending and descending pairs with varied overlap and velocity | Reliable overlap and velocity difference, accidental triggers |
| 09 Vibrato and bend | Held notes with and without CC1, CC112 and bend followed by a clean note | Imported curves, bend range and neutral reset |
| 10 Fret position | Repeat the same pitches with different CC114 settings | Whether CC reaches Kontakt and which positions sound useful |
| 11 Loop and handoff | Muted clip then open clip, reversed order, repeated loops and exported full song | First note, final rest, independent state, Pattern length and mixed-meter alignment |

Record each result as **unverified**, **working**, **adjusted** or **disabled**. Keep observed values and the matching file name with the profile. If automation is absent on import, keep Basic available and disable unverified gestures in the recommended setup. If switches fail, retain a mapped notes-only fallback. The songwriting engine can advance while host-specific calibration is pending.
