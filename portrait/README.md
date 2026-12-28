# Replay Cuts

Build a portrait video from local footage, a finished audio mix and an edit specified in frames. Start with the [Switchyard settings and prompt](SWITCHYARD.md) to see how the before and after were made.

![Eight moments from the comparison edit](examples/sequence.jpg)

## Render a short

Use Python 3.9 or newer on macOS and FFmpeg with libx264. The font table at the top of `render.py` uses the Mac versions of Avenir Next, Menlo and Georgia. For other platforms, supply your own font paths and face indices. Put your media in `assets/`. Each WAV should cover the entire edit. The renderer discards the source movie audio.

| Edit | Footage | Stereo mix | Length |
| --- | --- | --- | --- |
| compare | `before.mp4` and `after.mp4` aligned from frame zero | `compare.wav` | 16 s |
| replay | `rush.mp4`, at least 22 seconds | `replay.wav` | 16 s |
| crossing | `manta.mp4` | `crossing.wav` | 24 s |
| stillwater | `lantern.mp4` | `stillwater.wav` | 24 s |

```sh
python3 -m pip install -r requirements.txt
python3 -m unittest
python3 render.py compare assets output/comparison.mp4
```

Set `FFMPEG` to the executable path if necessary. Output is 1080 × 1920 at 24 fps, H.264 with 48 kHz AAC audio. The renderer refuses to overwrite an existing file. Replace the sample titles and prompts in the edit function to match your material. Check subject placement after the center crop and listen through the last second.

The comparison aligns two 384-frame excerpts. The car replay uses seven sections and a source timecode. Both panels in the replay use the same frame with different crops. The fictional crossing story has a timed script in `SCRIPT`. The quiet landscape edit leaves room for the music.

## Capture an actual game

The optional [Wake Circuit](https://github.com/ta-amps/wake-circuit) example renders the final seven gates of route 2176 from the expert pilot's inputs. Build the game in a sibling checkout of Aftershift Cutroom, then run the commands below from Replay Cuts. Use a fresh capture directory and provide a 16-second soundtrack.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
../../wake-circuit/node_modules/.bin/esbuild ../../wake-circuit/wake/race.mjs --bundle --format=iife --global-name=Drive --outfile=drive.js
python3 capture.py ../../wake-circuit capture
python3 wake.py capture assets/wake.wav output/wake.mp4
```

Capture uses a WebGL 2 browser and saves 341 JPEGs at 630 × 1120 plus the gate log, about 100 MB in this run. It advances five simulation ticks per output frame at 120 Hz. The driver enters with 25 gates and finishes with 32 at 68.28 seconds. The edit holds the last frame to show the result. The route, camera sequence and final title are specific to this example. If you change the simulation, check the log and update the titles and tests.

The footage, soundtrack, voices and system fonts stay on the editing machine. The included stills show the layout.
