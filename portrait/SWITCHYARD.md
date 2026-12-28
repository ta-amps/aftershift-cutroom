# Switchyard · the settings behind the split screen

Watch the pool of orange light in the road and the edge of the windshield. These two renders use the same scene and camera timing. Both came from the Switchyard renderer. The question about Claude is a way to ask for better changes to a scene you already have.

| Before | After |
| --- | --- |
| ![Original coupe and road](examples/before.jpg) | ![Same camera after the material and lighting pass](examples/after.jpg) |

**A detail I would fix next.** In the selected frame the WEST QUAY lettering has a second edge. The side panel and wheel look more detailed, but the sign is harder to read. Try shutter values of 0, 0.075 and 0.15 with everything else pinned. Check the moving sign across five consecutive frames before picking one.

## A prompt to try in your own project

> Save the current scene as a baseline. Keep the camera path, random seed, vehicle geometry, frame rate and exposure fixed. First show me the same three frames with and without a thin clear coat. Track a lamp across the paint. Next, add a small trail of spray from the rear contact patches. Let it fade before it obscures the wheel. Finally, double the width and height of the reflection buffer. Show the wet road at a shallow angle. Report which files changed, the render time for each version and one thing that got worse. Keep each change reversible.

If the model starts with a box, give it **one silhouette problem** first. Supply an authorized reference and ask for the side profile, wheel centers and roofline to line up in an unlit render. Check the front three-quarter view before adding materials.

## What I changed in this shot

| Control | Original | Selected | What to inspect |
| --- | ---: | ---: | --- |
| `clearcoat` | off | on | The moving highlight on the door and glass |
| `vapor` | 0 | 1 | Two trails behind the wheels, with 660 particles in total |
| `mirror` | 0.25 | 0.50 | The edges of reflected signs in the road |
| `exposure` | 1.09 | 1.2831 | The dark side of the cabin |
| `glow` | 1.04 | 0.92 | Legibility of bright signs |
| `shutter` | 0 | 0.15 | Wheel spokes and poles in motion |

The reflection setting is a fraction of render width. At 3840 pixels, those values request widths of 960 and 1920 pixels. The buffer keeps a 16:9 aspect, so the second setting has four times the pixels. Check render time before applying it to a game.

For the body I used a physical material with roughness 0.24, metalness 0.58, clear coat 1 and coat roughness 0.092. These are scene-specific values. [All 17 changed settings](switchyard.json) include the additional geometry, anti-aliasing and grading choices.

## How to tell whether it helped

1. Start with a few fixed frames to tune on. Keep other frames out of the tuning loop. Record camera, resolution, seed, lighting and renderer version.
2. Export the neighboring frame too. Inspect for crawling reflections, light leaking through the wheel and mist that slides sideways. Scrub the full shot at normal speed.
3. Compare a dense render from the same viewpoint when measuring sampling error. Compare an unrelated reference photograph by silhouette, light direction and broad color relationships.
4. Keep a change only if it survives the other frames and fits the time budget. A new camera angle makes a good final check.

In this study I used four tuning frames, three validation frames and five final test frames. The internal score on the final group went from 72.50 to 80.29. Mean temporal error went from 11.00 to 5.34. Native render time on that group went from 15.041 to 16.305 seconds in one run. The 17 settings changed together. The comparison cannot tell us how much each contributed or predict live game performance.

The frame numbers in the JSON belong to the longer scene study. To make a social edit, export matching excerpts from the two versions and use the [comparison renderer](README.md). See [Picture Lab](https://github.com/ta-amps/picture-lab) for the image and motion checks.
