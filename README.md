# Aftershift Cutroom

Three edits of the same fourteen films, represented by numbers. Cutroom searches for transitions that fit a palette, motion level and pacing target. An editor can lock the shots that work, change the seed and audition alternatives around them. The result is a saved edit decision and a non-drop-frame EDL.

## Try it in Node 20 or newer

```sh
node demo.cjs
node demo.cjs plan Night-Run > edit.json
node demo.cjs edl < edit.json > proof.edl
node demo.cjs fixture | node cut_test.cjs > checks.json
```

No installation, footage or audio is required. These are the three presets with the included visual index and synthetic energy curves.

| Plan | Key | Shots | Runtime at 24 fps |
|---|---|---:|---:|
| Foundry | Night-Run | 60 | 10 min |
| Littoral | Blue-Depths | 28 | 10 min |
| Day Shift | Last-Local | 44 | 10 min |

The plans each cover **14,400 frames**. The EDL references placeholder reel names. Relinking requires matching sources. The example is useful for testing decisions and timecode, without distributing the recordings or movie files.

## Keep the first and sixth shots

```js
const model = require('./cut_model.cjs')
const data = require('./demo.cjs').catalog()
const options = model.makePreset(data, 'Night-Run')
const a = model.compose(data, options).edit
const pins = {0: a.shots[0], 5: a.shots[5]}
const b = model.compose(data, {...options, seed: options.seed + 7}, pins).edit
console.log(b.pins, model.edl(data, b).slice(0, 180))
```

## What's in a decision

Each scene in [scenes.json](scenes.json) contributes 300 observations, one every 48 frames. Each observation stores 16 numbers. The first half describes the accent color, brightness, detail and motion. The other eight describe spatial zones at a potential cut. The search weighs the quality of each window, both joins and the cost of repeating sources. The settings and catalog identity travel with the edit.

[The regression suite](cut_test.cjs) checks deterministic replay, locks, rejected edits and the two extremes of the pacing control. A higher search score measures fit to the requested settings. Judging whether a cut plays well is still an editorial decision.

## Portrait edits

[Replay Cuts](portrait/README.md) uses Python and FFmpeg to build a 16-second comparison from two matched renders. Seven sections form a car replay with a close crop and a wider crop taken at the same instant. The two 24-second edits cover a narrated story and a landscape. An optional game capture samples an expert pilot at 24 fps.

[Switchyard settings and prompt](portrait/SWITCHYARD.md) shows the 17 changes in the comparison, with matching stills and a downloadable JSON file. The road reflection buffer changes from 0.25 to 0.50 of the render width.
