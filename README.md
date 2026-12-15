# Redstone

A mechanical Web Component library powered by a redstone simulation engine. Follow the signal from an input to moving blocks and back to the interface. The same circuits run in the embeddable controls and the browser test bench.

## Install from npm

```sh
npm install @erovelli/redstone
```

Commit your lockfile for reproducible builds. For an exact version, use `npm install --save-exact @erovelli/redstone@0.1.1`.

Import `@erovelli/redstone/ui` once in the browser entry point. In Astro, put the import in a plain script in a shared layout, outside the server frontmatter.

```astro
<script>
  import '@erovelli/redstone/ui';
</script>

<redstone-nav label="Portfolio">
  <a href="/">Home</a>
  <a href="/projects/">Projects</a>
  <a href="/about/">About</a>
</redstone-nav>
```

For plain HTML, load a pinned browser bundle from jsDelivr.

```html
<script defer src="https://cdn.jsdelivr.net/npm/@erovelli/redstone@0.1.1/dist/redstone-ui.js"></script>
```

## Self-host the browser script

Run `npm run build` in this repository and copy `dist/redstone-ui.js` beside your page. One script registers five elements. It includes the textures, styles, audio synthesis and simulation, with no runtime dependencies or global engine variables.

```html
<script defer src="./redstone-ui.js"></script>

<redstone-nav label="Main">
  <a href="/">Home</a>
  <a href="/projects/">Projects</a>
  <a href="/about/">About</a>
</redstone-nav>

<redstone-switch label="Light theme" checked></redstone-switch>
<script>
  const lights = document.querySelector('redstone-switch');
  function updateTheme() {
    document.documentElement.style.colorScheme = lights.checked ? 'light' : 'dark';
  }
  lights.addEventListener('change', updateTheme);
  customElements.whenDefined('redstone-switch').then(updateTheme);
</script>
```

### Flying machine carousel

```html
<redstone-carousel label="Featured projects">
  <article>Project A</article>
  <article>Project B</article>
  <article>Project C</article>
</redstone-carousel>
```

Each direct child element is one slide. Use the arrow buttons or call `next()` and `previous()`. The selected `index` is zero-based. Listen for `change` when a trip completes. Input is locked while `busy` is true. Changing the list of children resets the shuttle at the west dock.

A lever change pulses both stations through an observer and repeater. Only the docked piston is beside a station. Two outward-facing observers, two sticky pistons and four slime blocks carry the machine between obsidian stops. The first push occurs at tick 3. Both halves arrive at tick 14 and the remaining pulses settle at tick 16.

The shuttle alternates between docks. The requested direction determines which HTML slide enters. The midpoint of the two observers determines how far it moves. HTML adds no weight to the piston load. In the [shuttle builder](src/contraptions/shuttle.js), `world.floor` links stand in for buried wiring. The test suite disconnects those links and checks that the machine stays put.

### Flush piston disclosure

```html
<redstone-panel label="Specifications" cutaway>
  <p>Any HTML can go behind the wall.</p>
</redstone-panel>
```

Use `open` as a boolean attribute or property. Listen for `toggle` when the mechanism settles. A change requested during motion waits for the current cycle to finish. The content stays hidden until all 28 brick positions are clear through three layers. The slot can expand to accommodate longer content.

Add `cutaway` to expose the mechanism and the three sequencer outputs. P1 pulls the bricks inward, P2 moves them vertically and P3 clears the rear pistons. Closing reverses that order. The [plaque builder](src/contraptions/plaque.js) uses links between the sequencer and piston stations.

Both the carousel and panel accept `paused`. Set it before activation and call `step()` to inspect one redstone tick at a time. Read `ticks` for the current cycle. Without manual stepping, reduced motion runs the same simulation to completion synchronously.

### Comparator progress

```html
<redstone-progress label="Upload" value="30" max="50"></redstone-progress>
```

Update `value` and `max` from JavaScript or HTML. The default maximum is 100. The numeric progress remains available to assistive technology. The simulated barrel uses the nearest of 16 fill levels, and the comparator's `signal` ranges from 0 to 15. Each successive dust block loses one level.

### Navigation

Each link gets its own chamber. Use short labels to fit the plaques. The wall scales to its container and scrolls horizontally on narrow screens. Links remain usable before the script loads. Editing the links rebuilds the wall and cancels any pending launch.

- Normal activation follows the original link when the pearl leaves the viewport. Reduced motion skips the launch and sound. Modified clicks, downloads and links targeting other windows retain browser behavior.
- Add `muted` to silence the wall. Set `label` for the navigation landmark. The current link matches the full browser URL by default. Set `current` to a literal link href to override it.
- For client-side routing, handle the bubbling, cancelable `redstone-navigate` event. Its detail contains the original `link`, raw `href` and zero-based `index`. Call `nav.cancel()` if another action supersedes a pending launch.

```js
const nav = document.querySelector('redstone-nav');
nav.addEventListener('redstone-navigate', event => {
  event.preventDefault();
  const { href } = event.detail;
  router.push(href); // Your application's router
  nav.setAttribute('current', href);
});
```

### Switch

Set the accessible name with `label`. The boolean attributes `checked` and `disabled` also work as JavaScript properties. User activation emits a bubbling `change` after the circuit settles. Assigning `checked` updates the lamp silently. Your page decides what the switch controls.

The elements use Shadow DOM. Customize them with `--redstone-accent`, `--redstone-label-font` and `--redstone-display` on the host.

## Design a mechanical component

1. Build the circuit independently of the DOM. Identify the input, the output and the physical condition for a completed cycle.
2. Test repeated cycles, timing and failure cases. A broken signal path should prevent the corresponding motion.
3. Map browser input to the circuit. Drive the display from block positions or signal strength and keep user content in native HTML.
4. Document any simplified wiring or movement. Give people a way to inspect the mechanism in the catalogue.
5. Include the builder and its adapter in the UI bundle in `build.py`. Exercise the public element in `test/components.html`, including reduced motion and teardown.

## Develop and test

Building requires Python 3. The engine tests use Node 18+.

```sh
npm test
npm run build
```

Open `dist/catalogue.html` to browse live controls. Press `/` to search by name or mechanism. Each component guide includes copyable HTML, API details and a link to the circuit bench. The navbar preview intercepts navigation to keep you in the gallery. Open `test/components.html` after building to run the browser tests. The other catalogue entries are available through the builder API.

## Layout

```
src/components.js          Web Components for navigation and switches
src/mechanical.js          Carousel, panel, progress and their simulation clock
src/engine.js              World (3D tick engine) and shared sub-circuits: addLatch, addSequencer
src/render.js              Renderer: front + top faces, sprites, depth tint and ghosting, entities; nav wall (makeNavView)
src/catalogue.js           Registry: metadata, params, controls, build(), monitor(), tests
src/contraptions/          Builders: logic.js, scenes.js, door.js, pistondoor.js, hidden.js, plaque.js, launcher.js, shuttle.js
pages/                     Catalogue site (hash-routed, single file after build)
test/run.js                Test runner
build.py                   Inlines everything into dist/catalogue.html; builds redstone-ui.js and the full redstone.js API
```

## Catalogue

| Category | Entry (id) | Inputs | Outputs | Parameters |
|---|---|---|---|---|
| Toggles & logic | Lever and lamp (`lever-lamp`) | lever | lamp | |
| | Torch inverter (`inverter`) | lever | inverted lamp | |
| | OR gate (`or-gate`) | lever A, lever B | A OR B | |
| | AND gate (`and-gate`) | lever A, lever B | A AND B | |
| | XOR gate (`xor-gate`) | lever A, lever B | A XOR B | |
| | Torch RS latch (`rs-latch`) | set, reset | Q | |
| | T flip-flop (`t-flip-flop`) | button | toggling output | |
| | Open/close sequencer (`sequencer`) | lever | P1, P2, P3 | |
| Clocks & pulses | Observer pulse (`observer-pulse`) | lever | 1-tick pulse per change | |
| | Rising-edge detector (`edge-detector`) | lever | 1-tick pulse on rising edge | |
| | Torch clock (`torch-clock`) | stop lever, repeater delays | blinking lamp | |
| | Repeater delay line (`delay-line`) | lever, repeater delays | lamp per stage | stages |
| Signals | Comparator fill reader (`comparator-reader`) | barrel fill | signal 0 to 15 | fill |
| | Comparator subtractor (`comparator-subtractor`) | barrel A, barrel B | A - B, or A unless B is stronger | a, b, mode |
| Sensors | Sculk presence latch (`sculk-latch`) | vibrations, reset | Q (latched) | |
| Reveals | Pull-down cover reveal (`plate-reveal`) | pressure plate | one row revealed | width |
| Flying machines | Carousel shuttle (`shuttle`) | lever | dock and observer positions | |
| Flying machines | 2-way flying machine (`flying-machine`) | lever | column position | cargo |
| | Flying-machine split door (`split-door`) | lever or sculk latch | opening 2L tall | width, cargo, trigger |
| Doors | 2x2 piston door (`piston-door-2x2`) | lever | 2x2 passage | |
| | Flush 2x2 hidden door (`hidden-2x2`) | lever or sculk latch, reset | 2x2 passage | trigger |
| | Hidden plaque (`hidden-plaque`) | lever or sculk latch, reset | text bands | width, bands, trigger |
| Navigation | Ender pearl launcher (`pearl-launcher`) | button per item | item launched toward the viewer | items |

The catalogue site lists the same entries with timing, footprint, part counts, notes, and a live bench.

The navbar preview uses `buildHiddenLauncherNav(n)`, drawn by `RSR.makeNavView` at real block scale: barrels, wall blocks, pistons and slime are all one block. It uses the bench renderer and sprites, like the hidden plaque: front and top faces, and darker tint for blocks set back in the wall. Each destination is an ender pearl stasis chamber on a note-block wall that has an interior: a water block in front of the wall, standing on soul sand (an upward bubble column that holds the pearl), with a dispenser holding a bucket in the wall directly behind the water, a sticky piston holding the soul sand out, a stone button on the wall above, and its label above that. Its upward and eastward sticky pistons and their slime blocks wait 2 blocks inside the wall, behind stone covers. On release, the covers are pulled 1 block back into the wall, then move two cells aside into pockets inside the wall. A hidden carriage then pushes the pistons and slime 3 blocks forward, so they stand 1 block proud of the wall. Pressing the button (it stays in for 10 ticks, like a stone button) releases the pearl: the piston pulls the soul sand into the wall, so the bubble column stops and the pearl starts to sink, then the dispenser scoops up the water with its empty bucket (a bucket-fill sound) and the pearl falls 2.375 blocks onto the lower slime block, 3 below the chamber. After the launch the soul sand is pushed back out and the dispenser pours the water back (a bucket-empty sound), ready for the next pearl. In water a pearl slows by 0.8 per game tick, as in the game. Each launch piston is fired by a redstone block that rides out with it two cells behind, then moves into the cell directly behind the piston (in depth, inside the wall) to power it. The up piston fires first, then the side piston one tick later; the side piston, in line with the chamber and left of the column, pushes the rising pearl east in front of the chamber, sending it up and to the right. The redstone blocks then move back and the launch pistons retract. The redstone block is drawn dimmed and only shows through the open parts of the extended piston. The two slime blocks are never face to face: slime sticks to slime, so if they touched, one piston would drag the other's slime and break the launcher. With both extended, one row of air still separates them. That is why the lower slime must sit 3 below the barrel: any higher and it would meet the side slime. Both pistons retract, the carriage withdraws, and the covers return flush. In the game a slime block moved by a piston drags every movable block it touches. The wall is a music wall: note blocks, which pistons can move, so they serve as covers; every wall block a slime block touches is a jukebox instead, which looks nearly the same but can't be moved, so slime slides past it. Parked covers sit where no slime block reaches them. Each cover move powers its note blocks: a rising chord in that barrel's own key as the launcher opens, a falling one as it closes, with note particles colored by pitch as in the game. The sound is synthesized with the Web Audio API (a plucked harp tone, F#3 to F#5) and is skipped when reduced motion is preferred. The cover, carriage and redstone block moves are direct block moves standing in for a hidden extender, because a covered recess needs 3 blocks of travel, more than one piston can push. The launch is real redstone block, piston and slime contact. The engine records where the pushing slime face meets the pearl, and the renderer holds the pearl still until the slime visibly reaches it, so it never starts moving before it is hit. Flight uses the Java 1.11–1.21.1 pearl update order: position, 0.99 drag, then 0.03 downward acceleration per game tick ([reference model](https://github.com/LegendsOfSky/PearlCalculatorCore/blob/main/PearlCalculatorLib/PearlCalculationLib/Entity/PearlEntity.cs)). The pearl is drawn on a page overlay, so it flies past the edge of the wall and off the screen. When its sprite leaves the viewport, it lands: the old dimension-change screen (dark dirt, "Downloading terrain") shows for half a second while the destination page loads. Collisions and slime impulses use the simplified engine; the water holding in front of the wall and a new pearl appearing in stasis after each launch are website simplifications. The catalogue's standalone `buildLauncherNav(n)` remains the independently wired launcher example, and `buildSharedLauncherNav(n)` remains available for a shared rail layout.

## Using an entry

```js
const entry = Catalogue.entries.find(e => e.id === 'split-door');
const c = entry.build({ width: 8, cargo: 2, trigger: 'lever' });   // { world, box, io, ... }
c.io.lever.on = true;                    // inputs are block objects
setInterval(() => c.world.tick(), 100);  // 1 redstone tick = 100 ms
RSR.makeView(stageElement, c);           // render (browser)
```

In another page, load `dist/redstone.js` (one script tag). It defines `RS`, `Logic`, `Scenes`, the `build*` functions, `Catalogue` and `RSR`. In Node, `require('@erovelli/redstone')` returns the catalogue and `require('@erovelli/redstone/engine')` the engine.

Inputs: levers (`on`), buttons and plates (`on`; the caller releases them after 10 or 30 ticks), sculk sensors (`world.vibrate(x, y, z)`), barrels (`fill`), repeaters (`delay`).

## Entry schema

```js
{
  id, name, category, summary,
  inputs: [String], outputs: [String], timing: String, notes: [String],
  params:   [{ key, label, min, max, def } | { key, label, options, def }],
  controls: [{ kind: 'lever'|'button'|'plate'|'walk'|'repeaters'|'action', io?, label?, fn? }],   // params get sliders automatically
  build(params) -> { world, box: [x0,x1,y0,y1,z0,z1], io: { name: block }, ... },
  monitor?(built) -> { label: value },        // extra live rows on the bench
  tests: [{ name, fn() -> boolean }],
  depth?, plaque?                              // renderer hints (peel and tilt controls, plaque layers)
}
```

## Adding an entry

1. Write a builder in `src/contraptions/` that returns `{ world, box, io }`. Coordinates: x east, y toward the viewer, z up. Place a ground layer at z = -1.
2. Register it in `src/catalogue.js` with metadata, params, controls, and at least one test that drives inputs and asserts outputs. If the `timing` string gives tick counts, add a test that asserts them.
3. If it can be repeated (doors, launchers), test that a full cycle returns every block to its starting state.
4. If it is a new file, add it to `parts` in `build.py` and a placeholder in `pages/catalogue.html`.
5. Run `npm test`.

Every entry also gets generic tests from `testsOf(entry)`: it is built through `build(params)` at each parameter's min, default and max (and every option), and `box`, `io`, `controls` and `monitor` must be consistent. Entries with a `lever` control must return every block to its start after two on/off cycles at each of those settings.

## Engine model

- 1 redstone tick = 100 ms = 2 game ticks.
- Dust: level 15 at the source, minus 1 per block. Powers what it points into.
- Torches flip 1 tick after their block changes and strongly power the block above them (torch towers). Repeaters delay 1 to 4 ticks on both edges.
- Comparators compare (pass the rear unless a side is stronger) or subtract (rear minus side). Side inputs are dust, repeaters and comparators.
- Observers pulse (on at +1, off at +2) when the watched block changes or when they are moved.
- Pistons push at most 12 blocks. Extensions resolve before retractions within a tick. Blocks moved this tick are in motion and cannot be grabbed by other pistons.
- Slime and honey drag movable neighbors, but not each other. Slime conducts power; honey does not.
- A sticky piston that retracts 1 tick after pushing leaves its blocks behind (block dropping).
- Sculk sensors hear vibrations within 8 blocks unless wool lies on the line. Vibrations travel about 1 block per game tick. Active 15 ticks, cooldown 5.
- Redstone blocks are movable power sources.
- Item entities use Java item physics (gravity 0.04, drag 0.98, ground friction 0.6 per game tick). A slime block moved by a piston into an item sets its velocity in the push direction. Trapdoors open while powered.

## Accuracy and simplifications

- Updates run per redstone tick in a fixed order. Java's block-event queue, update order, and 0-tick behavior are not modeled, so contraptions that depend on same-tick ordering may behave differently in the game.
- Not modeled: quasi-connectivity, dust on slopes, dust powering the block beneath it, torch burnout, container reading other than barrels, hoppers, droppers, and most other blocks.
- Some builders use wiring links (`world.floor`: a feed block strongly powers listed cells) to stand in for vertical or buried wiring. They predate torch towers; each entry's notes say where. The 2x2 piston door uses none.
- Sculk signal strength is approximated from distance. Frequency outputs are not modeled. Vibration sources are pistons, buttons, levers, and explicit `vibrate` calls.
- Items are points with simple per-axis collision. Trapdoors are immovable top-half trapdoors.
- Rendering is a fixed oblique projection showing front and top faces.

## Known constraints

- Touching flying-machine columns must move in lockstep. Offset neighbors line slime up against non-sticky blocks and stick together.
- A fully hidden flush opening is at most 2 blocks tall (or 2 wide), because each brick must slide into an empty neighbor after pulling in.
- A sculk sensor must be more than 8 blocks from the pistons it drives, or the machine hears itself. Wool blocks a reset button's vibration.
- Dust next to a strongly powered block picks up power. Use a repeater as a diode where that would create feedback.
- Two pistons cannot both push one slime plate: the first drags the second. Drive one through a honey spacer and retract it a tick earlier.
- Seeing 3 blocks deep through a 2-tall slot requires a low camera tilt.

## Release a version

The primary distribution channel is [npm](https://www.npmjs.com/package/@erovelli/redstone). GitHub Releases mirror the tested archive, browser scripts and checksums. Main builds deploy the docs to GitHub Pages.

1. Update the version in `package.json` and merge into main. Run `npm test && npm run build && npm run test:package` for a local rehearsal. The installable archive is `release/redstone.tgz`.
2. Tag that commit with the matching stable version. For example, for a new version of `0.1.1`:

   ```sh
   git tag -a v0.1.1 -m "Redstone 0.1.1"
   git push origin v0.1.1
   ```

3. GitHub Actions checks the version, runs engine and browser tests and installs the archive in a clean consumer. The publish job verifies checksums and publishes that archive with provenance. A separate job creates the GitHub Release. If only that last job fails, rerun failed jobs so the published version stays untouched.

### Maintainer setup

npm must already have a public package under the maintainer's scope before it accepts a trusted publisher. For a brand-new package, use an authenticated npm account with 2FA to publish the verified archive once with `npm publish ./release/redstone.tgz --access public`. Do not tag that same version for automated publishing.

In npm package settings, configure GitHub Actions as a [trusted publisher](https://docs.npmjs.com/trusted-publishers/) for owner `erovelli`, repository `redstone`, workflow filename `ci.yml`, environment `npm`, with direct `npm publish` allowed. The equivalent command is:

```sh
npm trust github @erovelli/redstone --repo erovelli/redstone --file ci.yml --env npm --allow-publish
```

Complete a successful automated publish within two days of creating the trust configuration. Use the next unpublished version. No npm token is needed in GitHub secrets. Keep the GitHub environment name and workflow filename in sync with npm if either changes.

## License

Not yet chosen.
