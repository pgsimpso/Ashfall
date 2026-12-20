# Ashfall asset notes

The supplied video and twelve design sheets guided the original Three.js models, animation and environments. The first nine sheets cover the investigator, Ash Fiend, parish, flooded street, cistern, nave, evidence, Bell Keeper battle and mantle. The final three informed the Glassback Hound, candle-covered Bell Keeper and pounce animation. The two watchmen use original diver and choir designs.

The game samples the audio of the supplied `gemini_generated_video_1e71a765.mp4` via `src/assets/encounter.mp3`. Web Audio synthesizes additional music, weather, machinery, footsteps and combat sounds. The reference video and concept sheets are omitted from the game bundle. The README screenshots show the game running in a browser.

The build includes the license texts for Three.js and the Cinzel typeface and the motion capture acknowledgment in `dist/THIRD-PARTY-NOTICES.txt`. The portable HTML also contains those notices.

## Human motion capture

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

The [CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/) permits use in games, including commercial products, and prohibits selling the motion data itself, including conversions. The [BVH conversion](https://github.com/Shriinivas/cmubvh/blob/main/READMEFIRST.txt) adds no restrictions. The supplied animation reel guided the timing and poses.

| Recording | Action | Source frames at 120 Hz |
| --- | --- | --- |
| [07_01](https://github.com/Shriinivas/cmubvh/blob/main/Sequence-001-009/07/Data/07_01.zip) | Walk | 130–260 |
| [09_01](https://github.com/Shriinivas/cmubvh/blob/main/Sequence-001-009/09/Data/09_01.zip) | Run | 38–126 |
| [127_23](https://github.com/Shriinivas/cmubvh/blob/main/Sequence-113-128/127/Data/127_23.zip) | Shoulder roll | 20–248 |
| [02_08](https://github.com/Shriinivas/cmubvh/blob/main/Sequence-001-009/02/Data/02_08.zip) | Forehand and return | 140–456 |
| [79_01](https://github.com/Shriinivas/cmubvh/blob/main/Sequence-076-080/79/Data/79_01.zip) | Overhead chop | 40–200 |
| [14_01](https://github.com/Shriinivas/cmubvh/blob/main/Sequence-010-014/14/Data/14_01.zip) | Right punch | 1360–1450 |

The runtime uses rig-space joint tracks in `src/view/captureData.json`. The game controls root travel, foot placement, equipment clearance and the moment each strike lands. The whole recordings are unnecessary for playing or building the game.

To regenerate the tracks, unpack the linked archives into a single directory containing `07_01.bvh`, `09_01.bvh` and the other four matching filenames. From the repository root, run `node scripts/bake-mocap.mjs path/to/directory`. Frame numbers count from 1 and include the calibration pose. The bake samples at 60 Hz, overlaps adjacent strides to close the walk and run loops and rounds positions and angles to millimetres and milliradians.

## Surface materials

The following [Poly Haven materials are CC0](https://polyhaven.com/license). Local WebP versions under `src/assets/` use the listed base name, with `-n` for OpenGL normal maps and `-height` for displacement.

| Files | Source | Artist |
| --- | --- | --- |
| flagstone | [Stone Pavers](https://polyhaven.com/a/stone_pavers) | Amal Kumar |
| slate | [Pavement 01](https://polyhaven.com/a/pavement_01) | Rob Tuytel |
| ashlar | [Stone Brick Wall 001](https://polyhaven.com/a/stone_brick_wall_001) | Dimitrios Savva and Rico Cilliers |
| iron | [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) | Rob Tuytel |
| basalt | [Dark Rock](https://polyhaven.com/a/dark_rock) | Amal Kumar |
| grain-n | [Leather Red 02](https://polyhaven.com/a/leather_red_02) | Rob Tuytel |

## Artwork

The storm dome uses `src/assets/overcast.webp`, a procedural cloud field rendered from a three-dimensional noise volume and mapped over the upper hemisphere. The sky, vehicle and water share the moving cloud layers. The ground mist and shafts of light are computed at runtime.

The five local WebP images below were created with the built-in imagegen tool. The Houston panorama also supplies the floodwater reflections, and the hound’s glass shards sample the stained-glass texture. These are the full generation prompts.

### `src/assets/sky.webp`

stylized-concept
wide 16:9 environment matte painting projected on a far sky plane in a realistic dark fantasy 3D videogame.
Paint an immersive gothic city lost in a blue moonlit thunderstorm. View from high up, facing outward from a distant cathedral. The central 35 percent of the image is filled with luminous icy silver pale blue storm clouds breaking around a hazy full moon at x=50%, y=30%. The moon is small and nearly hidden by the edges of ragged moving clouds backlit in brilliant white with soft silver edges. Rays through deep swirling blue-grey clouds and bands of drifting fog. Bottom half: a deep chasm filled with cold mist between two masses of ominous neo-gothic towers and ornate cathedral spires, silhouettes very finely detailed, needle pointed towers, flying buttresses and steep roofs in layers of atmospheric perspective. Some distant pointed towers reach the center third, visible through mist against luminous sky. Cloudy white-blue mist in the center at 70 percent height for a silhouette to stand out against. Dark blue black outer edges. A handful of warm golden window pinpoints in the towers. Ground completely shrouded in fog. Gorgeous atmospheric texture, painterly photoreal, cinematic film, dramatic dynamic range, rich steel blue, stormy cyan cast, utterly immersive. Edge to edge art, no foreground, no figures, no borders, no interior or arch or framing, no writing or UI.

### `src/assets/angel.webp`

stylized-concept
very tall vertical aspect ratio 1:2 flat diffuse and emissive texture sheet for a backlit stained glass window in a ruined gothic church. The entire rectangular image is edge-to-edge glass, NO wall, architecture, frame or surroundings. Perfectly frontal orthographic view. One unified symmetrical medieval mosaic of slender radiant winged archangel in flowing lapis and garnet robes holding a long flaming sword vertically, massive fanning white and gold wings behind. In the upper third is a luminous thin gold halo of sunbeams around a bowed head. Hands clasped at chest. Countless tiny sapphire, teal, ruby, gold and frosted ivory cathedral stained glass shards outlined by dark lead lines. Deep saturated blues dominate, touches of carmine red, brilliant icy pearl light in center. A blue and red floral mosaic border at each edge. Vivid luminous light transmitted straight through aged mottled imperfect glass. The art continues to every edge without white space or an outside frame. No text or labels.

### `src/assets/equipment.webp`

stylized-concept
square RPG equipment icon texture atlas, four richly painted inventory icons. Exactly 2 columns and 2 rows equally spaced, each on the same pure solid pitch black background. NO dividers, corners, lettering or frame. Each object fits fully in its own 50% x 50% quadrant with ample identical black padding on all sides. Center each object in its quadrant. Use about 78 percent of each square's diameter.
TOP LEFT: heroic antique fire department badge, in the shape of a firefighter's Maltese cross, aged solid gold beveled bright trim around dark gunmetal inset, little fine etchings and rivets, a single prominent golden flame in raised relief on a black round centerpiece. Perfectly frontal, symmetrical. No writing.
TOP RIGHT: One squat rounded scarlet red glowing glass potion flask containing bright crimson liquid with a metal antique brass crown stopper, a delicate gold filigree harness and a tiny gothic gold cross across the front, faint red embers. Upright.
BOTTOM LEFT: One gothic dark iron hexagonal handheld hanging lantern with a ring on top, holding brilliant ethereal ice BLUE glowing ghost flame, blue wisps, silver trim, slight tilt.
BOTTOM RIGHT: One blazing battle-worn firefighter pick-head axe with an orange hot blade at upper right, spike behind, diagonal leather wrapped dark wooden haft to lower left. Beautiful curling bright tangerine yellow flames streak upward from its hot blade.
Unified painterly realism, highly legible iconic silhouettes at small size. Fine aged metal detail with deep shadows and very bright edge highlights, crisp hand painted gothic dark fantasy action RPG art. NO borders, no text or symbols outside the objects, no overlap.

### `src/assets/print.webp`

Archived concept only. The current jacket uses a modeled insignia with no text. This image is excluded from the game.

logo-brand
square distressed print decal texture for back of a black jacket in a dark fantasy video game. An authentic vintage fire brigade turnout gear insignia. Pure flat art filling the square, isolated on solid pitch black. Strictly single-color warm cream ink screen printed on pure solid black field. No lighting, no cloth folds, no gradients. The design is centered, VERY bold, solemn, symmetrical and legible at small size. Scuffed weathered ink, clean outer edges and deep black negative spaces. Top third: the word "HOUSTON" in large arched, very bold slightly condensed block college lettering. The slightly smaller text "FIRE DEPT" just below, also arched. In the middle a glorious iconic wide spread eagle with wings outstretched behind two crossed firefighter pickhead axes and a small fire service Maltese cross with a five-pointed star in it. Engraved vintage tattoo style, clean woodcut lines, condensed, not too complex. Bottom third has the word "ARSON" in a very bold straight horizontal line and "INVESTIGATOR" in a slightly smaller bold block condensed sans serif line beneath filling the whole width. No additional words, no outer frame, no enclosing circle, no rounded badge shape, just the four lines of text and the center artwork. Spelling must be perfect.

### `src/assets/houston.webp`

stylized-concept
Ultra wide cinematic 2.5:1 horizontal panoramic environment texture for the far distance in a realistic gothic dark fantasy 3D game set in an inundated Texas city. An ominous, luminous warm storm breaks over the unmistakable downtown Houston skyline. Eerie modern skyscrapers, clustered downtown to the right, a couple of thin distant gothic church spires in haze left, all rising out of dense churning pearly mist. No trees, poles, wires, rocks, monuments, ships, people, flames, vehicles, text, borders, or nearby foreground whatsoever. Very far away from all the buildings, the entire lower quarter of frame fades into featureless luminous blue-grey fog over floodwater. Smooth low clean horizon, base of buildings at 73% image height, tallest buildings reach halfway up the frame. Top 60 percent a magnificent backdrop of towering volumetric storm clouds, streaks of rain, fractured beams of brilliant yellow-white late afternoon sun angling downward into the haze, brilliantly backlit billowing smoke. Deep slate blue, sepia, beautiful desaturated honey-gold highlights. Sun hidden behind the thinnest clouds at 40% from left 30% from top, soft-edged. Richly textured painterly realism, sweeping oil paint brush marks in the sky, fine detailed distant city silhouette. Clouds fill top corners while soft at the edges. This is a background panorama, open sky dominates, level horizon, no tilt.
