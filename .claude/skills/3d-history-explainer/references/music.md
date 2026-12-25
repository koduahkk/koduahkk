# Music made for the picture

**Approved by the user (2026-12-25)**, with the learned volume.

For every new film (the finished ones stay as they are). Written after the rough film, from the same `plan.json`: the music knows each
shot, its feeling and tension, the silences, the blows, and when the voice speaks. No AI music and no library tracks: we write the notes,
a recorded orchestra plays them (VSCO 2 Community Edition, CC0: nothing to pay, no claims to expect; still name it in the credits).

    orchestra.py kit                              # once per session, 2 minutes, 1 GB, stays out of git
    score.py new plan.json -o score.json          # pieces of music, found from the feelings; to be thought over, not accepted
    (write the themes, the reasons, where a theme sounds)
    score.py themes score.json                    # out/themes.wav: each theme in each mood
    score.py make score.json --video out/rough.mp4 -v out/scored.mp4
    score.py sheet score.json                     # out/score.jpg
Send `scored.mp4` and `score.jpg`, **wait for the yes**. The real film gets the same file as `"score"` in shots.json
(not `"music"`: that one is levelled and ducked again); make it again when the times have changed. 12 minutes of film: about 1½ minutes.

## 1. Think first
- **What is the music's secret?** It may know what the voice has not said yet (the man's tune at sea, before he has a name).
- **One or two themes in a film, three at most.** A theme stands for a person, a plan or a question, not for a mood. 5 to 9 notes, one clear
  jump, then steps; whole bars of 4. The first three notes must be enough to know it.
- **The arc of a theme**: a piece of it early (`"notes": 4`), again in another colour in the middle, whole only when the story has earned it.
- **Silence.** Music 50 to 75 % of the time. It stops *before* the most important sentence (`quiet` in the plan), never fades out under it.
- **Do not tell the viewer twice.** A sad picture with sad words needs little. Never triumph over the dead; war is not a party: `triumph` only for
  the people who were at risk, and short. Nothing comic within a minute of a death.

## 2. The file

```json
{ "plan": "plan.json", "key": "D", "seed": 1, "level": 0,
  "themes": { "man": { "stands_for": "the dead man", "notes": "1:1.5 5:0.5 4:1 3:1 | 2:1.5 3:0.5 1:2" } },
  "cues": [ { "from": 1, "to": 4, "style": "lonely", "why": "one boat, too much sea",
              "theme": [ { "name": "man", "at": 1, "notes": 4, "lead": "oboe" } ], "end": "hang" } ] }
```
Notes are **steps of the scale** (1 to 7), `'` an octave higher, `,` lower, `#`/`b` a half step, `:beats`, `-:1` a rest. So the same theme becomes sad, brave or
funny by itself when the style has another scale.

| piece (`cues`) | |
|---|---|
| `from`, `to`, `late`, `early` | shots; seconds later or earlier than their edge |
| `style` | `score.py styles`: dread lonely pulse chase puzzle wry wonder sorrow warm hope triumph march |
| `why` | one line; without a reason there is no music |
| `theme` | list of `name`, `at` (shot; without it: the bar with the least talking), `notes` (first 4, or [4, 9]), `lead` (instrument), `octave`, `slow` (2 = twice as slow), `loud` |
| `end` | `cut` (stops dead on the cut, the hall rings on), `hang` (open, a question), `home` (comes to rest), `into` (grows into the next piece) |
| `meet` | shots whose cut must fall on a beat. Blows (`hit` in the plan) always do; other cuts when one steady tempo can reach them |
| `bpm`, `up`, `mode`, `with`, `without`, `loud`, `hits`, `double`, `breath` | exceptions: tempo, half steps higher, another scale, layers added or left out |

The higher the `tension`, the more players join; the voice makes everybody step back.

## 3. What the program looks after
Blows land within a few milliseconds of the cut. The tempo gives way a few per cent to meet cuts. Chords are chosen so that the theme fits. A theme stands 5 dB in front
of the rest. The level is ridden like a hand on a fader: part 4. All recordings are tuned, levelled, put in one hall.
`score.py check` says: theme heard only once or only under words, no reason, too much music, one colour too long, a tempo forced too far.

## 4. The right volume (`volume.py`)
Learned, not guessed. The three approved films were taken apart: under Daniel their music lies 17 dB below him, in pauses 10 to 14, a blow 7 to 8, effects 16 to 21.
`score.py make` brings every piece there, moment by moment: down before the word comes, up again only in real pauses (not in breaths), lower when he speaks softly, a little
more when the tension is high; it never comes near enough to cover a word. Works whatever level the music had before.

    volume.py show                                              # what it has learned
    volume.py say "music a bit softer under the voice" --film x  # EVERY remark of the user about loudness goes in, in their words; then make again
    volume.py undo
    volume.py learn videos/<film>                               # after a film is approved: measured and remembered
    volume.py mix voiceover.wav music.wav fx.wav -o soundtrack.wav   # the finished sound: effects levelled as well, -14 LUFS
Memory: `references/volume.json`, commit it. "a bit" = 1.5 dB, plain = 3, "much" = 5; a mood can be named ("chase music too loud"). Check that the answer it prints is what the user meant.
One film's special wish (a scene that should be loud) is `"loud": 1.4` (+3 dB) in that piece, or `"level": 2` (dB) for the whole score, not a lesson.

## 5. What it cannot hear
Whether it is beautiful. **Nobody but the user has ears here**: say so, send it, ask about the tune itself first, then the colours. If a theme does not please, write three
others and send `themes.wav` with all of them; do not repair notes one by one. Also ask: does any tune remind you of a known one? (Known melodies are often still protected.)
National anthems and period songs: only with the rights checked.

## 6. Limits
Twelve colours, strict 4/4, no songs, no electric or folk instruments (no oud, no accordion). Short solo lines sound real, fast virtuoso ones do not. No breath between slurred
notes. Pieces over about 90 s repeat themselves: change the tension, the style, or stop.
