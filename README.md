# Grand Theft Christmas

A desktop first-person holiday heist game set in Frostfall Valley. The ski trails, streets, shops, frozen lake and summit lodge share one continuous coordinate system. Everything runs in the browser, including the simulation, procedural dialogue and save slots.

## Run locally

Use Node 22.12+ and a desktop browser with WebGL 2. Run `npm ci` and `npm run dev -- --host 127.0.0.1`. Open the address printed by Vite. Use the same origin when returning to your game. Changing between localhost and 127.0.0.1, changing ports, or using another browser creates a separate save.

`npm run build` checks TypeScript and produces a static site in `dist/`. Serve it at the domain root or under a project path, or use `npm run preview` locally. The character-free title illustration, fonts, snow sounds and engine loops are bundled locally. No external service is needed at runtime.

## Deploy to GitHub Pages

The game is a static site. The production build uses relative asset paths so a project URL such as `https://OWNER.github.io/REPO/` works without hard-coding a repository name.

1. Choose a GitHub repository and set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. GitHub Free supports Pages for public repositories. Check the visibility of your source and published site before pushing.
2. Commit the project, including `.github/workflows/pages.yml`, and push `main` to that repository. Subsequent pushes to `main` redeploy the game.
3. Open **Actions → Deploy game to GitHub Pages** for the deployment URL. If the workflow was already on GitHub before Pages was enabled, choose **Run workflow** on `main`.

The workflow builds from the lockfile with Node 22 and publishes only `dist/`. Saves and settings stay in the player's browser. A localhost save will not appear automatically on the hosted site.

## Your first run

Bring all six districts to **0% cheer** to steal Christmas. The first win is saved automatically. Choose **Keep playing** to explore or finish jobs. Raising cheer later keeps your win on record.

Select **Play Game**, then press **Tab** and choose **Downhill Dash**. Hold W to push off and aim down the green run. Carve with A and D. Use S to brake before a turn. In town, switch to boots with Q, find a wrapped parcel and press E. Press T once you have no wanted level to face the lodge. Walk inside and take your haul to the gift vault on the right. Bank gifts with G for one bolt each. Press **Tab → Workshop** or click the bolt balance in the menu to buy permanent upgrades. Racing edges cost 2 bolts, and the Bottomless sack costs 3 and doubles your carrying capacity on foot.

The lift west of the main run goes both ways. Board beside the terminal. Lift towers and lamp posts are solid even when the lights go out. The summit sign points to the four runs. Downhill Dash follows the green Easy run. Slalom Special follows the steep black run to the east. The purple forest chute has an unlockable barrier. Look for the cave west of the slopes. The map uses north at the top and the minimap rotates with your heading.

**Ski races.** Pass between matching red or blue gates. Look ahead to the next colour as you start your turn. Checkered panels mark the finish. A wipeout or missed gate costs the clean-run bonus.

- **Downhill Dash** gives you 21 seconds for 13 Super-G gates on skis or a sled. Alternate between red gates on the left and blue gates on the right. Cross back to the left for the checkered finish. One miss adds four seconds to your time. A second miss ends the run.
- **Slalom Special** starts on the black run below the traverse. You have 19 seconds for eleven narrower pairs of poles. Use skis and brake before the sharp turns. One missed gate ends the run.

Each course saves its own personal best. On replays, Operations and the race HUD show the time to beat. Finish faster to earn the payout and set a new target. Ties and slower runs leave your record intact. Times from the earlier ring, arch and nine-gate courses remain in History. Start a fresh run if you saved during an old race.

**Park Session.** The terrain park has no clock. Slide the rail for at least 0.35 seconds, spin at least 35° in the air and land two jumps off the snow ramps below the rail. One landing can count for both a spin and a jump. Tricks count when your skis touch down safely on snow. Press T on skis when clear of the patrol to take another lap with your progress intact. Finish for 4 bolts, plus 1 if you avoid wipeouts and stay below three canes.

**Park rail.** Start Park Session and hold W, or take the orange Park route at the summit sign and aim for the red flags in free roam. The snow kicker launches you onto the steel rail automatically at speed. Either pair of skis works. Land centered to grind, hold A or D to slide off the side, or press Space to jump off. S slows you down. Ride the curve to the end to line up with the blue lip of the first jump.

**Park jumps.** Start a carve with A or D just before the lip and keep holding through takeoff to spin. Release to slow the rotation or press the other direction to check it faster. The same technique works with a Space jump at speed. Aim to land with your skis lined up with your direction of travel. Landing sideways can cause a wipeout.

**Twin-tip skis** cost 10 bolts in the Workshop and equip automatically. They rotate faster and let you land a half turn facing uphill while sliding downhill. The HUD shows **Switch** when you're skiing backward. W keeps you moving and S brakes. Swap between twin tips and the original all-mountain skis for free in Inventory while grounded. Racing edges work with both pairs.

## Default controls

| Action | Input |
| --- | --- |
| Walk or drive | W A S D |
| Look | Move mouse or use arrows |
| Sprint, crouch, jump | Left Shift, C, Space |
| Use, enter, exit, talk | E |
| Fit or remove skis, sled | Q, F |
| Carve, brake, push off | A/D, S, W |
| Snowmobile throttle, steering, brake | W, A/D, Space |
| Slow down, then reverse the snowmobile | Hold S |
| Face forward on skis, sled or snowmobile | Middle mouse |
| Transfer gifts, bank snowmobile cargo at the lodge garage, or bank your sack at the vault | G |
| Choose weapon | 1–8 or mouse wheel |
| Holster or draw last weapon | H |
| Send Jax to the lair or call him back | J |
| Fire, aim, reload | Left mouse, right mouse, R |
| Operations, map, inventory | Tab, M, I |
| Return to lodge when clear of the patrol, or take another lap on skis in Park Session | T |
| Pause and checkpoints | P or Escape |

Find the red snowmobile beside the summit garage. Ease off W to coast or hold Space to stop. Press E while moving to jump off. The snowmobile keeps coasting, even through a jump. It can crash, and hitting someone still raises your wanted level. To park, brake to a stop before you exit. Cargo adds weight, powder slows the track, and the skis lose grip on ice. Carry speed over a crest to lift off. The engine sound follows throttle and RPM, including when the track spins in midair.

Mouse look is independent of ski, sled and snowmobile steering. While holstered, mouse clicks never draw or fire. Press H to draw your last weapon, use 1–8 or the wheel to select one, or choose Draw in Inventory. Once armed, left click to fire. By default, hold right click to aim. Choose **Settings → Aim down sights (ADS) → Toggle on click** to aim with one right click and release with another. Switching weapons, holstering or opening a menu clears toggled aim. If your browser denies mouse capture, move the pointer within the game window.

Use **Settings → Distance & speed** to switch between metric (metres and km/h) and imperial (feet and mph). This only affects the HUD.

Change bindings under Controls. Settings include sound effects volume, render quality, sensitivity, field of view and motion effects. The gliding and carving loops respond to speed, terrain, and braking. They fade out on jumps and stop on pause.

Autosaves and manual checkpoints use separate browser storage slots. The autosave updates during play, on mission changes and on page exit. Loading a checkpoint replaces the current autosave. Controls and settings are stored separately, so loading a checkpoint keeps your latest preferences. The pre-release v2 format starts a fresh game and leaves earlier progress entries untouched.

## Jax

Jax follows you on foot and puts on little skis to keep up at speed. Press J or use Inventory to send him to his bed inside the summit lodge. Use the same control to call him back. The game saves your choice. The mint marker on the map shows his location.

## Healing, ammo and bolts

**Sleighbucks** sells hot cocoa for **1 bolt**. Press I and choose **Mark Sleighbucks**, then enter the café east of Starfall Square. Walk up to the green counter and press E to restore all your health. You need zero heat. If you already have full health, you keep your bolt. Health does not regenerate over time.

Press I and choose **Mark Armory** for an optional marker. It clears when you reach the locker on foot. Running out of ammo leaves your route alone. The T shortcut and **Return to lodge** in the pause menu are available only at zero heat. Walk through the entrance, turn right and press E at the Armory. It fills every owned weapon’s magazine and reserve at no cost. The confirmation shows how much you received. R reloads the current magazine from your reserve.

Check your surroundings before taking a present. If a civilian or officer sees the theft, you get one cane. The pickup prompt gives no warning about witnesses. Even unseen, taking **three presents within 45 seconds** trips the parcel alarm. The prompt still warns you before that pickup. Witnessed vandalism also triggers one cane. Repeat reports restart the search without adding canes.

Each collectible present respawns at its original location after two minutes of active play, even in districts with low cheer. Saves preserve the remaining time. Marked parcels already collected for an active job wait until the job ends.

At the **lodge garage**, press **G** on or beside a loaded snowmobile, or use **Bank cargo** at the terminal. This banks that snowmobile’s gifts and leaves your sack alone. At the town garage and elsewhere, **G** transfers gifts between your sack and the snowmobile. Sleigh Ride freight must go to the mission delivery point.

The lightning icon counts bolts. Banking gifts earns one bolt per gift, even when the vault is full. Excess gifts convert directly to bolts. You can also earn bolts by completing operations. Spend them on Workshop upgrades or hot cocoa.

## Weapons and holiday patrols

Scroll through owned weapons in slot order or press a number. The strip shows each weapon’s magazine and reserve. Switching during a reload cancels it. Selecting the same slot keeps the reload going. A quick click during a draw fires when the new weapon is ready.

You start with the snowball launcher and peppermint pistol. Find cases around the valley to unlock the other six weapons.

The **North Star sniper** is hidden among the pines off the Expert run. Look for a purple case with a gold star. Press E to collect it, then 8 to draw it. Right click for a 4× scope using your chosen aim mode. The Armory refills it for free.

Firing a shot or assaulting someone starts a one-cane alert. Additional shots alone cannot raise it. The first fatality triggers an armed pursuit. Further kills build toward the next tier, with more weight for officer deaths and incidents seen by patrols. The threshold increases at higher tiers. Partial progress toward the next cane stays with you until you escape. A Ribbon Rifle hit is lethal. Snowmobile collisions start dealing damage at 3 m/s. A direct impact at 8 m/s or above is lethal. Characters respawn after 25 seconds.

- **One cane** sends nearby officers to arrest you. They close in without firing.
- **Two canes** allow patrols to fire when they have a clear shot.
- **Three canes** bring a faster pursuit and a wider search.
- **Four canes** bring backup. Officers spread out and try to intercept your route.
- **Five canes** add up to two blue patrol snowmobiles. The HUD reads **Snow Patrol** while riders are active. A light blue ring marks each rider on the map. They get off to pursue you on foot at close range or when blocked. If the patrol sees you pull ahead or outrun the officers, they can run back to their own snowmobiles and resume the chase. Patrol machines are separate from your garage and disappear when the pursuit ends.

At any level, an officer within two metres can arrest you if you stay nearly still for 1.8 seconds. Watch the red bar. Run away or get behind cover to interrupt the arrest.

- **Busted** means the patrol arrested you. You keep your current health.
- **Wasted** means you ran out of health, including in a crash. You respawn at full health.

Both outcomes return you to the lodge, clear your wanted level, end the current job and empty your sack, including any extra presents carried on a sled. Vault gifts, snowmobile cargo and bolts are safe.

Patrols with sight of you appear red on the minimap. Break sight and stay hidden for **15 seconds per cane**. The wanted bar shows your progress without displaying the seconds left. Crouching on foot while hidden shortens the search to 10 seconds per cane. The patrol searches the amber area around your last known position. Your wanted level stays at full strength until the timer ends, then all canes clear together. If any officer spots you, the timer starts over. Changing transport keeps your wanted level. Checkpoints save the countdown and last known location.

## Operations

Operations shows the base pay for your next run. After your first win, the amount updates to the replay rate. Fractional payouts round up to a whole bolt.

| Job | First win | Replay |
| --- | --- | --- |
| Standard jobs and Park Session | Full pay | 50% |
| Home for the Holidays | 8 bolts | 6 bolts |
| Christmas Eve | 10 bolts | 8 bolts |
| Downhill Dash and Slalom Special | Full pay | Full pay for a new personal best |

Only base pay changes. Each banked present still pays 1 bolt. Stockings and mittens still pay 2 bolts per pickup. The clean bonus adds 1 bolt on top of base pay. Repeating a job again keeps the same replay rate and cheer effects.

- Lose the patrol before starting, restarting or replaying a job. You can continue your current job while wanted. For criminal jobs, finish the objectives and lose the patrol to get paid. The job clock stops during the escape. Getting busted or killed forfeits the payout.
- In Express Delivery, couriers run when they see you. Get within 1.8 metres with a clear path to grab a parcel. Each robbery alerts the patrol.
- Complete five different jobs to open Christmas Eve. Repeat a job to improve your time. Stay below three candy canes for an extra bolt.
- **Home for the Holidays** starts in Holly Heights. Follow the gold marker and use **E** to handle the tree. The snowmobile rack is separate from gift cargo.
- Gold markers track current targets. Use the wheel over the full map to zoom. A map click places a free-roam pin. Operations take navigation priority. The map shows all remaining targets for a multi-target stage.
- Use the depot's front entrance. Activate its three switches in the order shown in your HUD. A wrong switch resets the sequence and triggers at least two canes. Walk or drive through the open doorway to reach freight.
- For Sleigh Ride, drive through all three parcels and bring that snowmobile back to the garage. In Christmas Eve, driving through the freight transfers it into your sack for the last stages. Hijacking freight triggers two canes, the blackout three and stealing the star four.
- The locker inside HQ provides free ammunition. The workshop offers equipment, a snowmobile cargo rack, radar, cosmetics and expanded storage. After buying the Comet sled, switch between the nimble Comet and the larger Freighter from Inventory. The garage terminal retrieves a snowmobile with its cargo.
- Your last snowmobile stays where you leave it. Two minutes of play after you switch rides, the previous snowmobile returns to its original bay with cargo and damage intact. It waits until it stops, its bay is clear and you are at least 30 metres from both locations.

## Cheer

Talk to locals to hear how their neighborhood is faring. Each district starts at 100% cheer. The Operations sidebar shows all six scores and their rounded average. If the average rounds to zero while a district still has cheer, the display reads **<1%**. Decorations switch off in stages at 75%, 50%, 25% and 0%. Fewer revelers gather in Starfall Square as its cheer falls. Every 16 points lost from the valley average adds one officer to the patrol target, up to 11 officers total.

| Cheer | Stage | Changes in Starfall Square |
| --- | --- | --- |
| 76–100% | Festive | All three market rows are open. The clock follows valley time. |
| 51–75% | Dimming | The far stalls shutter and their shopkeeper leaves. |
| 26–50% | Fading | Only the front row trades. More windows and strings of lights go dark. |
| 1–25% | Last lights | All stalls are closed. The last lights on the Grand Fir stay on. |
| 0% | Dark | The clock stops at midnight, the last lights go out and the square loses its revelers. |

Raising cheer reverses these changes. The market drop-off, mission targets and shop services stay usable at every stage. Each district has its own lighting. Look for the crossed skis above the Frostpeak lodge, garden lanterns in Holly Heights, candy canes on Tinsel Row, striped chimneys at Parcel Point and fishing huts on Mirror Lake. There are 34 collectible presents across the valley.

- Taking a present or destroying a snowman on foot costs the district 6 points. Disabling a light relay costs 19.
- Running over a snowman counts as vandalism, even if your snowmobile is coasting after you jump off. The first hit costs the district 6 points and starts a **five-minute cooldown shared across all snowmen**. Further hits still draw the patrol and count toward Grumpy Neighbor without extending the cooldown. Each crushed snowman rebuilds after five minutes of play. Checkpoints preserve both timers.
- Most jobs cost the district where you finish 14 points plus 3 points in every district. Christmas Eve increases the valley-wide loss to 23.
- Lost and Found adds 20 points everywhere, clears your wanted level and resets relays, snowmen and the tree topper. It leaves present timers alone.

## Verification

With Vite running at `http://127.0.0.1:5173` and Google Chrome installed, run `npm test`. The scripts use disposable Playwright browser contexts. The simulation test steps the real game without drawing, checks the trip to HQ, plays the full beginner descent and places the player near other objectives to test their transitions. It also checks skiing and snowmobiling at 30, 60 and 144 Hz, cargo, braking, ramp jumps, landings and camera orientation through steep turns. It also tests damage, sightlines, wanted levels, weapon changes and collisions. The UI test drives the rendered game, checks mouse fire, engine response and the audio mix, switches equipment, changes preferences, starts a job and restores a checkpoint. `npm run views` captures additional locations using temporary save positions. Use `npm run views -- --districts` to compare the same square at full, half and zero cheer and visit the other five districts. Screenshots are ignored by Git.

## Code guide

- `src/valley.ts` defines the terrain, districts, equipment, job catalog and save structure. The numeric IDs in `Mission`, `Upgrade` and `Weapon` are stored in saves. Keep these IDs stable when adding or removing content.
- `src/saves.ts` manages the versioned progress slots and separate preferences. Use defaults for new fields so additions can load without a reset.
- `src/objectives.ts` resolves the current objective and waypoint targets for each mission.
- `src/parkSession.ts` tracks freestyle tricks from takeoff to landing and builds the park checklist.
- `src/world.ts` builds the valley in stages using one seeded random stream. The build order determines the scenery and NPC spawn points. Couriers and officers have explicit IDs for saved mission targets. Keep those IDs when moving or reordering spawns. The `phase` and `groupIndex` fields control animation, behavior and population changes.
- `src/cheer.ts` sets the shared cheer thresholds, Operations meter colors and local dialogue. `src/districts.ts` builds district landmarks without advancing the world’s random stream.
- `src/agents.ts` handles NPC visibility, movement and animation. `src/collision.ts` indexes static obstacles for movement and projectile checks.
- `src/shaders/` contains the GLSL that Vite bundles through `?raw` imports. The scene and shadow map share `shadowProjection.glsl` through Babylon’s `#include<valleyShadowProjection>`. `src/snowfall.ts` controls the flake count, wind and indoor boundaries.
- `src/render.ts` sets up the renderer and builds meshes with `src/models.ts` and `src/town.ts`. `src/shadows.ts` projects nearby scenery and moving objects onto a filtered shadow map. Its resolution follows the graphics quality setting. `src/sceneModels.ts` updates first-person equipment, vehicles, lifts, race gates and scenery as the player moves and completes objectives.
- `src/ski.ts` calculates the ski and sled motion. `src/snowmobile.ts` handles the drivetrain, traction and suspension. The first-person snowmobile is in `src/models.ts`. `src/sound.ts` mixes surface contact, engine loops and one-shot effects.
- `src/jax.ts` builds and animates the companion and handles following and recall.
- `src/weapons.ts` handles selection, draw timing and reloads. `src/patrol.ts` handles reports, line of sight, escalation and search behavior. `src/patrolSled.ts` steers patrol snowmobiles with the same drivetrain and suspension used by the player.
- `src/game.ts` coordinates the 120 Hz simulation, combat, mission progression, inventory and environmental changes. Movement uses metres and seconds. The wheel handler in `src/weapons.ts` takes browser timestamps in milliseconds.
- `src/atlas.ts` draws the full map and radar and handles zoom and waypoint placement. `src/ui.ts` updates the HUD. `src/main.ts` handles startup, menus and input. `src/style.css` styles the interface.

