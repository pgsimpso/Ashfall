# Ashfall · St. Jude Parish

A third-person action game built with Three.js and TypeScript. Play a Houston arson investigator tracking a fire from a flooded street through the pumps under St. Jude Parish. The church doors are barred from the inside. Follow Engine 7’s yellow hose to find another way in.

![The investigator beside Engine 7 at the foot of the cathedral](docs/parish.jpg)

## Play

Open **`dist/Ashfall.html`** in a browser with WebGL 2 and hardware acceleration. The single file works offline and can be copied on its own. If you have a source checkout, follow the build steps below to create it.

Press **Enter** or move to start. **G** opens the parish map. Use **E** at a prompt to collect evidence, rest or operate machinery. During combat the diamond marks your target. Left and right circle it, forward closes the gap, and back retreats. Use **T** or middle click to unlock. Then movement follows the camera and your attacks follow the investigator’s facing.

The campaign opens by default (`?parish`). For an arena fight against the Ash Fiend, choose **Practice duel** in the pause menu or open `?duel`.

| Action | Keyboard and mouse | Standard gamepad |
| --- | --- | --- |
| Start or confirm | Enter | A |
| Interact | E | A |
| Parish map | G | View |
| Move | WASD or arrows while locked | Left stick |
| Toggle lock | T or middle click | Right stick click |
| Look around while unlocked | Drag or arrows | Right stick |
| Sprint | Hold Shift | Hold left stick button |
| Dodge | Space | B |
| Light attack | Left click or J | RB |
| Heavy attack | Right click or K | RT |
| Lantern burst | Q | Y or LB |
| Healing flask | F | X |
| Pause or resume | Esc or P | Menu |
| Navigate menus | Arrows, Tab, Enter | D-pad, A |

**H** opens the guide, **M** toggles sound and **R** retries from a pause or result screen. The top-right buttons include fullscreen where supported. If a browser requires interaction for gamepad audio, click or press a key once.

Prompts follow the last keyboard, mouse, touchscreen or controller input, including while paused. Standard controllers use [physical button positions](https://www.w3.org/TR/gamepad/#remapping). The game recognizes common PlayStation and Nintendo identifiers and uses Xbox labels by default. On Nintendo pads, the bottom button **B** confirms and the right button **A** dodges.

On a touchscreen, drag the left stick to move. Drag past its outer rim to sprint. Tap the crosshair to toggle lock and drag the screen to look around. Tap the axe for a light attack, use **Heavy** and **Dodge** on the right, and tap the flask or lantern on the left. Landscape gives the widest view of incoming swings.

## Through the parish

1. Follow the hose east. The Glassback Hound crouches before a pounce. Sidestep once it commits and watch for a glowing tail when you get close.
2. Descend the spillway to the blue Intake lantern. Rest to save your checkpoint and replenish supplies. The hound and watchmen return when you rest or respawn. Defeated bosses stay down.
3. Take the optional Forebay loop past the Sluice Watchman or cross Chainwalk directly to the Ash Fiend. After the fight, turn the brass wheel to raise the gate and ride the lift up.
4. Follow the west cloister past the Choir Watchman. His sweep can lead into a return strike. Enter from the side, unbar the front doors for a shortcut and rest at the Narthex lantern.
5. Cross the veil. Give the Bell Keeper’s long chain room to swing. After half health, listen for a second toll and dodge the second wave.

The numbered evidence markers grant an extra flask by Engine 7, 20% more axe damage in the Forebay and 35% more lantern damage in the cloister. After victory, choose **Explore** to return for missing evidence and pray at the altar.

## Fighting the Ash Fiend

![The investigator faces the Ash Fiend in a practice duel](docs/ashfall.jpg)

- **Watch the mace.** Roll as it flares. Hold a direction to roll that way, or release movement to roll backward. A perfect dodge restores stamina and lantern power.
- **Use the opening.** Strike while the fiend recovers for extra damage. Chain three light attacks for a finishing cleave, or commit to a slower heavy strike. Leave enough green stamina to dodge.
- **Interrupt the wind-up.** The blue bar holds two lantern bursts. A burst can knock the fiend out of an attack, even in midair. Axe hits and perfect dodges refill the bar.
- **At half health**, the fiend ignites. Its first eruption cannot be interrupted. Roll through the expanding ring. Watch for a second swing after a wide sweep.
- **Heal after a missed slam.** Each flask restores up to 45 health. Taking damage before the drink completes interrupts it.

In practice mode a victory unlocks the next Vigil, a harder rematch. Pick **Rematch** to chase a better time or choose another unlocked Vigil in the pause menu. The game saves your parish checkpoint, evidence, major unlocks, practice records and settings in browser storage. Each browser and site address has its own records. If storage is blocked, records last for the current page session.

## Build and run

Use Node.js 22.13 or later and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Source edits can reload the game. For uninterrupted playtesting, build and run the preview separately.

```sh
npm test
npm run build
npm run preview
```

- `npm test` exercises combat, actor poses, camera framing, level clearance, input and saved progress in Node. Route tests play through the campaign with and without optional evidence.
- `npm run build` type-checks the source, builds a static site in `dist/`, then packages the offline `dist/Ashfall.html`.
- For hosting, serve `dist/index.html`, `dist/assets/` and `dist/THIRD-PARTY-NOTICES.txt` together. Keep the asset paths intact.
- For lower-powered hardware, pause and switch **Graphics** to **Low**. **Motion** set to **Reduced** turns off camera shake and lightning flashes and softens damage feedback.

## Project layout

`src/game/` runs combat in fixed 1/120-second steps. `src/art/` builds the parish, fighters and equipment. `src/view/` animates the rigs, camera, lighting, reflections and combat effects. `src/audio/` plays timed samples and synthesizes the score, and `src/ui/` handles the HUD and local records.

See [asset sources and artwork prompts](CREDITS.md) for details.
