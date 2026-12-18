# Bassforge

Open [index.html](index.html) in a recent desktop browser. Keep the JavaScript files and stylesheet beside it. Bassforge works offline. There is no installation, server or sign-in.

## Start with a song

1. **Press Space** to hear the selected section of Midnight Run, a 32-bar demo at 112 BPM. Switch Section to Song to hear the full form, including the 7/8 build. The mixer beside the tempo controls drums, chords, guitar, bass, expression, click and count-in.
2. **Choose Import MIDI → Drums** to load a Drumforge song or a loop. Select the track and channel. Confirm the kit's kick, snare and hat numbers. For a full Drumforge file, enable the new arrangement option to use its markers and time signatures. For a short groove, choose Repeat from start.
3. **Click Chords** above the piano roll. Enter `Am7 | Fmaj7 | C | G`. A shorter chart repeats to fill the section. Use `Am G@4` to change on beat four, `C/E` for an inversion or `-` for silence. Check the beat grouping in odd meters. You can also import a chord MIDI file and correct the suggested chord per bar.
4. **Pick a player** to add an interpretation to the selected section. Style and player are independent. Set the role, drum relationship, energy and expression, then click **Generate takes**. The spark beside the arrangement generates for all sections. Older takes stay available.
5. **Compare takes** at the bottom of the editor. During loop playback your choice takes effect at the next loop. The selected take is used for song playback and export. Star favourites, or open Take options to save one to the personal library. Use Develop take to keep the notes and change the performance.
6. **Export MIDI** for the selected take, full song, sections or alternatives. **Save** downloads a portable JSON project with notes, settings, takes and imported guide data. Open a project using the folder icon beside Import MIDI. Autosave and the personal library use browser storage, which may be limited or specific to this folder. Export your library separately from the folder icon in Library.

The menu beside the song title includes New blank project and Load Midnight Run demo. Song forms starts a new arrangement. Riff Lab inserts a new section in the current song. Undo and redo are available during the session.

## Shape the groove

**Generate takes** explores four directions. Pocket catches the kick, Hook repeats a short figure, Melodic connects chord tones and Adventurous tries displaced accents and register changes. The composer varies the answers over four and eight bars. It considers travel between strings and frets when picking octaves. This is a playing heuristic, with no string assignment sent to the instrument. A strict role, hook or set of locks may yield fewer distinct ideas.

- **Keep hook** uses the highlighted bars as a snapshot. Pick the destination section and choose Repeat, Answer or Lift an octave. The figure follows the chord chart and the destination range. A meter change scales the positions to fit the bar. The hook keeps its rests even when density increases. While the hook is active, it takes priority over new rhythm, guide and ending choices. Release it with × in Performance. To follow the current take in another section instead, use Develop a motif from in the section editor.
- **Develop take → Follow drummer** keeps the written pitches and attacks. Tight cuts selected notes before the snare. Behind delays the replies. Let ring sustains through the backbeat. Auto chooses by section and role. Imported kick and hi-hat offsets are applied during performance. Pocket shifts the entire performance. Use Independent for a separate pulse.
- **Develop take → Learn feel** samples the selected bars. You can also open a take in Saved and learn from its full length. Choose timing, accents or lengths independently. The averages by subdivision travel with the section in the project JSON. Shared kicks still take timing priority. Release the learned feel with × or use Follow drummer.
- **Import MIDI → Vocal melody** accepts a guide track of pitched MIDI notes. Pink marks under the chords show vocal phrases. Choose Answer gaps, Leave room or Ignore in Feel & phrasing. Generate a take or use Develop take → Simplify under vocals. Enable the guide in the mixer to hear it. The guide stays out of bass exports.
- **Ending** changes the tail of a take. Try Lead in or Walk up into a sounding downbeat, Leave space for a fill, Stop together for a short hit or Ring out to sustain. Choose Transition in the transport to loop the last two bars into the next section's first bar. At the end of the song it plays the last two bars.
- **Feel & phrasing** sets the energy curve and ending for future takes. Develop take also offers Leave more space, Make it heavier and Build into chorus as one-off variations. Full arrangement generation resolves linked sections before writing their transitions. Existing takes remain available.

Try the updated Midnight Run demo from the song title menu. Compare the verse takes, then select Build and play Transition to hear G♯ resolve into the lifted chorus hook. Save your current work before loading the demo because changing projects replaces the autosave.

## Editing

- Click a section to select it. Click it again or use the pencil to rename, move, duplicate, link, split, resize or delete it.
- Select a bar in the numbered ruler and Shift-click to extend. Lock the range, loop Selection, borrow the same bars from another take in Take options, or regenerate only the selected bars.
- Click an empty pitch cell to add a note. Drag a note to move it or drag its right edge to resize it. Right-click or press Delete to remove it. Select a note to edit its duration in ticks, velocity, articulation and locks. Use the up and down arrows for semitones.
- Switch the lower lane between velocity and expression with no note selected. Drag a velocity stem vertically. The orange marks on the notes indicate articulations.
- The Phrases tab contains 49 rhythm patterns across seven rock families. Selecting one creates a take. The Saved tab can insert an original saved section or apply its rhythm over a new chart.
- Use Cmd/Ctrl+S to save a JSON copy, Cmd/Ctrl+Z to undo and Shift+Cmd/Ctrl+Z to redo.

## Prime Bass in Maschine

Load **Prime Bass Melody** on one Sound, select Melody mode, start in Mono with Octave Down off, and choose fingers or pick in the instrument. Import the .mid onto the Sound in Maschine software. A single import replaces the selected Sound's data in that Pattern. Dropping several files onto the Sound creates separate Patterns. Check the project tempo, meter and Pattern lengths in Maschine.

Open **Prime Bass** in the library for the 11 calibration examples and event inspector. Start with Range and Open and mute. The proposed offset is +12 semitones from sounding pitch to input key, using Maschine C2–B3 for the default range. Confirm the actual register and keyswitch response on your installation. See the [mapping and calibration guide](PRIME_BASS.md).

- **Prime Bass Expressive** includes keyswitches, note lengths, velocities, legato and applicable controllers and bends.
- **Prime Bass Basic** omits controller and bend automation.
- **Universal MIDI** uses sounding pitches without instrument keyswitches. Purely percussive dead notes are omitted.

The browser synthesises a guide sound. It does not host Kontakt. The instrument profile and automation have yet to be auditioned in Maschine. The chord detector estimates one chord per bar. Guide imports accept format 0 and 1 files with musical PPQ timing.

## Project files

[Build plan](BUILD_PLAN.md) documents the design and planned release checks. The browser loads the MIDI, composition, audio and interface scripts directly. The composition code lives in `music.js`, `performance.js` and `composer.js`. In the source checkout, run `node --test tests/*.test.mjs` for the musical and MIDI checks. To rebuild the optional distribution ZIP, example song and calibration downloads in `release/`, run `node package.mjs` with Node 20 or newer.
