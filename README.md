# Ashfall · St. Jude Parish

A third-person action game built with Three.js and TypeScript. Play a Houston arson investigator tracking a fire from a flooded street through the pumps under St. Jude Parish. The church doors are barred from the inside.

![The investigator beside Engine 7 at the foot of the cathedral](docs/parish.jpg)

## Play

Play online at **[pgsimpso.github.io/Ashfall](https://pgsimpso.github.io/Ashfall/)**, or open **`dist/Ashfall.html`** in a browser with WebGL 2 and hardware acceleration. The single file works offline and can be copied on its own. If you have a source checkout, follow the build steps below to create it.

Press **Enter** or move to start. Explore at your own pace. Use **E** at a nearby prompt to collect evidence, rest or operate machinery.

Enemies can chase you across the parish and join another fight. You can run past them, double back or operate a gate under pressure. Only the Bell Keeper seals the exits. Movement follows the camera and attacks follow the investigator’s facing. Press **T**, middle click or click the right stick to lock onto a nearby enemy. The diamond marks your target. Move sideways to circle it, or toggle lock again to regain free look.

At the spillway, watch the Glassbacks from the end of the street. They patrol the middle, the outer rail and the stairs, stopping to sniff and turning at different times. Wait for one to come close while the others turn away. Walk in, then back away when it raises its muzzle and its glass brightens. Locking on is silent. Sprinting, rolling or swinging an axe nearby can attract the others.

Use **lantern burst** (**Q**, **Y** or **LB**) to draw a distant enemy into a fight. The beam reaches across lock-on range. Without a lock, face the enemy you want to hit. A surviving target pursues you after it recovers. Nearby enemies in front of you can also take splash damage.

Walk up behind an unaware Glassback Hound, Watchman or Ash Fiend. When the axe icon glows gold, **tap light attack** (left click, **J** or **RB**) to backstab. You can keep walking or stop. Lock-on is optional. Sprinting or rolling nearby gives you away. The Bell Keeper is immune, and practice duels start in open combat.

A backstab deals 200 damage and staggers a survivor. On the first run this kills a hound outright. Votive glass raises the damage to 240. Follow up against either Watchman while he staggers. A longer rear hit still gets a 20% bonus against an unsuspecting guard, and a heavy opener staggers him.

Defeated enemies stay where they fall. You can walk over them. Hounds and Watchmen return when you rest or respawn. The Ash Fiend and Bell Keeper remain where you defeated them, even after reloading the save, until you start New Game Plus.

The campaign opens by default (`?parish`). For an arena fight against the Ash Fiend, choose **Practice duel** in the pause menu or open `?duel`.

| Action | Keyboard and mouse | Standard gamepad |
| --- | --- | --- |
| Start or confirm | Enter | A |
| Interact | E | A |
| Move | WASD or arrows while locked | Left stick |
| Toggle lock | T or middle click | Right stick click |
| Change target while locked | Tab, Shift+Tab or mouse wheel | Flick right stick left or right |
| Look around while unlocked | Drag or arrows | Right stick |
| Sprint | Hold Shift | Click left stick once |
| Dodge | Space | B |
| Light attack | Left click or J | RB |
| Heavy attack | Right click or K | RT |
| Lantern burst | Q | Y or LB |
| Healing flask | F | X |
| Pause or resume | Esc or P | Menu |
| Navigate menus | Arrows, Tab, Enter | D-pad, A |

Switching windows pauses the game. When you return, **Resume** is selected. Press **A** or **Menu** to continue.

Click the left stick before or during movement to run. Click it again, let the stick center or exhaust your stamina to stop. Running is free while exploring unlocked. It costs stamina when locked on, in practice and during the final fight.

**H** opens the controls and **M** toggles sound. Press **R** while paused or after **LIFE EXTINGUISHED** to retry from the last lantern. The top-right buttons include fullscreen where supported. If a browser requires interaction for gamepad audio, click or press a key once.

Prompts follow the last keyboard, mouse, touchscreen or controller input, including while paused. Standard controllers use [physical button positions](https://www.w3.org/TR/gamepad/#remapping). The game recognizes common PlayStation and Nintendo identifiers and uses Xbox labels by default. On Nintendo pads, the bottom button **B** confirms and the right button **A** dodges.

On a touchscreen, drag the left stick to move. Drag past its outer rim to sprint. Tap the crosshair to toggle lock. Drag the screen to look around or swipe sideways while locked to switch targets. Tap the axe for a light attack, use **Heavy** and **Dodge** on the right, and tap the flask or lantern on the left. Landscape gives the widest view of incoming swings.

## Finishing the campaign

Defeating the Bell Keeper saves your victory. **Game Complete** appears over the nave with a few seconds of credits, followed by your time, deaths and evidence count. Press **A** to skip the credits.

**New Game Plus** is selected by default. Press **A** to choose it and **A** again to confirm. Each victory offers the next cycle, so clearing NG+3 offers **Start NG+4**. Reopening a completed save goes straight to these results. To stay in the parish, press right on the D-pad to select **Explore**, then press **A**. You can still start New Game Plus from the pause menu.

Confirming New Game Plus replaces the campaign save. You return to Engine 7 with fresh supplies. Evidence, upgrades, checkpoints, shortcuts, defeats and the timer reset. Practice records and settings carry over.

The first campaign starts at the former NG+2 difficulty, with 152 health per hound and 1,150 for the Bell Keeper. Practice duels still start at Vigil 1. Your save keeps its run number, and the first clear unlocks NG+1.

There is no final New Game Plus cycle. Each clear adds 22 health to each hound, 47 to the Sluice Watchman, 44 to the Choir Watchman and 145 to each boss. Enemy damage rises by 10% of the original base damage per cycle. Attack speed rises by 3.5% of base speed per cycle through NG+3, then keeps rising more gradually.

<details>
<summary>Optional walkthrough and evidence locations (spoilers)</summary>

1. Follow the hose east. Three Glassback Hounds hunt together. Watch for a crouch before each pounce and a glowing tail at close range. Keep moving to avoid being surrounded.
2. Descend the spillway to the blue Intake lantern. Rest to save your checkpoint and replenish supplies. Resting or respawning brings back the hounds and watchmen. A defeated Ash Fiend or Bell Keeper stays down.
3. Take the optional Forebay loop past the Sluice Watchman or cross Chainwalk to the Ash Fiend. Sidestep the watchman’s harpoon charge. You can fight the Fiend or slip past it to turn the brass wheel. Run through the raised gate and ride the lift up.
4. Follow the west cloister past the Choir Watchman. His hook leads into a return strike. Both watchmen can block a frontal lantern burst. Hit them from behind or while their weapons are committed. Enter the church from the side, unbar the front doors for a shortcut and rest at the Narthex lantern.
5. Cross the veil. The camera locks onto the Bell Keeper as the way back seals. Give his long chain room to swing. After half health, listen for a second toll and dodge the second wave.

Look for folded yellow markers with one, two or three black studs. They grant an extra flask by Engine 7, 20% more axe damage in the Forebay and 35% more lantern damage in the cloister. After victory, choose **Explore** to return for missing evidence and pray at the altar.

</details>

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

Humanoid movement uses six [CMU motion capture recordings](CREDITS.md#human-motion-capture). The game samples the baked tracks in `src/view/capture.ts`, fits the feet to the terrain and aligns each swing with its hit frame. The tracks ship with the game. Rebuilding them from the original recordings is optional.

See [asset sources and artwork prompts](CREDITS.md) for details.
