# Redstone

A mechanical Web Component library powered by a redstone simulation engine. Design and test a physical circuit in the project. Import its interactive animation into a website with one browser script.

## Choose a mode

| Where | How to use it | What runs |
| --- | --- | --- |
| Application | Import `@erovelli/redstone/ui` | Five minified Web Components play recorded motion, switch textures, handle input and fire events. No simulation, validation or asset downloads run on the site. |
| Repository | Run `npm run validate` | The project compares the engine with a temporary Java Edition 26.3 GameTest world, then compares playback with the source mechanisms. GitHub Actions requires these checks before publishing. |

The component gallery uses exactly the same minified script as the npm UI entry. The circuit benches run the live engine so you can change the builds. The npm package also retains the catalogue and `/engine` exports for developers. Importing `/ui` never imports either one.

## Install from npm

```sh
npm install @erovelli/redstone
```

Compiled playback is available starting with 0.2.0. To upgrade from 0.1.x, run `npm install @erovelli/redstone@0.2.0` in your application. Keep the same `/ui` import and commit your lockfile for reproducible builds.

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

For plain HTML, pin a published version on jsDelivr.

```html
<script defer src="https://cdn.jsdelivr.net/npm/@erovelli/redstone@0.2.0/dist/redstone-ui.js"></script>
```

## Self-host the browser script

After installing the development tools, run `npm run build:ui` and copy `dist/redstone-ui.js` beside your page. One script registers five elements and includes their animations, textures, styles and note playback. It has no runtime dependencies.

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

### Inspect any control

Use the controls directly in the [catalogue](https://redstone.erovel.li/) or set these optional properties on any of the five elements. The catalogue built from this checkout is `dist/catalogue.html`.

| API | Behavior |
| --- | --- |
| `cutaway` | Shows the machinery or signal readout. |
| `paused` | Holds the current state until a step or resume. |
| `step()` | Advances an active mechanism by one redstone tick. |
| `busy` | Reports whether a transition is pending. |
| `ticks` | Counts the ticks in the current or most recent transition. |

```js
const panel = document.querySelector('redstone-panel');
panel.cutaway = true;
panel.paused = true;
panel.open = true;
panel.step();
console.log(panel.ticks, panel.busy);
panel.paused = false;
```

Switches and progress bars settle synchronously during normal use. Motion-sensitive controls run synchronously under reduced motion. Manual stepping takes precedence when paused.

### Flying machine carousel

```html
<redstone-carousel label="Featured projects">
  <article>Project A</article>
  <article>Project B</article>
  <article>Project C</article>
</redstone-carousel>
```

Each direct child element is one slide. Use the arrow buttons or call `next()` and `previous()`. The selected `index` is zero-based. Listen for `change` when a trip completes. Input is locked while `busy` is true. Changing the list of children resets the shuttle at the west dock.

The [shuttle](src/contraptions/shuttle.js) sends one pulse to both stations through an observer, stepped dust and repeaters. Only the docked piston is beside a powered station. Two observers, two sticky pistons and four slime blocks move between obsidian stops. The first push is on step 3, both halves arrive on step 21 and the final observer pulse settles on step 24. The midpoint between the observers determines how far the HTML moves.

### Flush piston disclosure

```html
<redstone-panel label="Specifications" cutaway>
  <p>Any HTML can go behind the wall.</p>
</redstone-panel>
```

Use `open` as a boolean attribute or property. Listen for `toggle` when the mechanism settles. A change requested during motion waits for the current cycle to finish. The content stays hidden until all 28 brick positions are clear through three layers. The slot can expand to accommodate longer content.

The [plaque](src/contraptions/plaque.js) uses observer chains, copper bulbs, comparators and delayed repeater paths. Face pistons retract first. Alternating slime and honey carriages then move the bricks and the retracted pistons together. The opening is clear on step 11. The controller waits for the remaining signal to settle on step 13 before showing the slot. Closing takes 15 steps.

### Comparator progress

```html
<redstone-progress label="Upload" value="30" max="50"></redstone-progress>
```

Update `value` and `max` from JavaScript or HTML. The default maximum is 100. The numeric progress remains available to assistive technology. The value selects one of 16 recorded comparator levels. The project checks all 256 transitions using a 27-slot barrel. The component reads the corresponding dust pattern and timing from the recording.

### Navigation

Each link gets a [launcher](src/contraptions/launcher.js). Its recording starts with a pearl in stasis and includes the wait for a clear crossing, shutter movement, three note cues, two slime piston strikes and the landing on step 39. The project checks one to six destinations, including every bay in each configuration. Longer menus repeat the verified tile and six pitch combinations. Each activation starts from the same recorded state.

Use short labels to fit the plaques. The wall scales to its container and scrolls horizontally on narrow screens. Links remain usable before the script loads. Editing the links rebuilds the wall and cancels any pending launch.

- Normal activation follows the original link at the recorded impact. Reduced motion goes straight to the result silently. Modified clicks, downloads and links targeting other windows retain browser behavior.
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

Set the accessible name with `label`. The boolean attributes `checked` and `disabled` also work as JavaScript properties. User activation emits a bubbling `change` once the lamp settles, including during manual stepping. Assigning `checked` updates the lamp silently. Your page decides what the switch controls.

The elements use Shadow DOM. Customize them with `--redstone-accent`, `--redstone-label-font` and `--redstone-display` on the host.

## Develop and test

Use Node 18 or newer and Python 3. Run `npm ci --ignore-scripts` once to install the locked development tools. The live comparison also needs JDK 25. Set `JAVA_HOME` if the JDK is outside your path.

| Command | Purpose |
| --- | --- |
| `npm test` | Run local tests and replay the complete scenario set against stored checksums, offline. |
| `npm run validate` | Run local tests and compare the simulation with a fresh game world. Verify that the results match the reviewed checksums. |
| `npm run validate:record` | Recreate the checksums after an intentional circuit or validation change. All live comparisons must pass first. Review the diff in `validation/reference.json`. |
| `npm run build:ui` | Recreate the verified recordings, check playback and compile just the minified UI offline with Node and the locked build tools. |
| `npm run build` | Regenerate the recordings offline, check their digests and build the standalone UI, complete library and self-contained catalogue. |
| `npm run test:package` | Install the archive offline and verify the exports, exact compiled bytes and browser import graph. |

To try a local build in another application, run `npm run build && npm run test:package` in this checkout. Install the resulting archive in your application with `npm install /path/to/redstone/release/redstone.tgz`.

The live runner fetches the pinned official server archive into a temporary directory, verifies its SHA-256 digest, and starts the GameTest runtime in a disposable world. To supply a cached copy, set `REDSTONE_SERVER_JAR` to the local path to the Java Edition 26.3 server JAR. The same digest check applies. No game files or saved worlds are distributed with this repository.

Open `dist/catalogue.html` for interactive demos. Press `/` to search. Each component guide has copyable HTML, manual stepping and a circuit inspector. In a paused circuit bench, press comma for one 50 ms game tick or period for one 100 ms redstone tick. The browser test dashboard runs the local behavior checks and shows the saved Java scenario counts separately.

## Layout

```text
src/engine.js             World, block behavior, scheduled events and projectile motion
src/contraptions/         Physical layouts shared by tests and rendering
src/machines.js           Common factories for the five Web Components
src/catalogue.js          Circuit metadata, parameters, controls and monitors
src/render.js             Live circuit renderer
src/textures.js           Original pixel art shared by the renderer and compiler
compiler/                 Capture verified traces, compact tracks and bundle the UI
ui/                       Five controls, playback clock, sampling and canvas drawing
pages/                    Catalogue layout, router and component guides
test/                     Behavior, browser and package checks
validation/               Project-only Java Edition comparisons and reviewed checksums
build.py                  Assembles the HTML guide and browser bundles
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
| | Copper bulb toggle (`bulb-toggle`) | lever | stored bit | |
| | Open/close sequencer (`sequencer`) | lever | P1, P2, P3 | |
| Clocks & pulses | Observer pulse (`observer-pulse`) | lever | 1-tick pulse per change | |
| | Rising-edge detector (`edge-detector`) | lever | 1-tick pulse on rising edge | |
| | Torch clock (`torch-clock`) | stop lever, repeater delays | blinking lamp | |
| | Repeater delay line (`delay-line`) | lever, repeater delays | lamp per stage | stages |
| Signals | Comparator fill reader (`comparator-reader`) | barrel fill | signal 0 to 15 | fill |
| | Comparator subtractor (`comparator-subtractor`) | barrel A, barrel B | A - B, or A unless B is stronger | a, b, mode |
| Inventory | Hopper transfer (`hopper-transfer`) | locking lever | inventory counts, lamp | |
| | Dropper feed (`dropper-feed`) | button | inventory counts, lamp | |
| Sensors | Sculk presence latch (`sculk-latch`) | vibrations, reset | Q (latched) | |
| Reveals | Pull-down cover reveal (`plate-reveal`) | pressure plate | one row revealed | width |
| Flying machines | Carousel shuttle (`shuttle`) | lever | dock and observer positions | |
| Flying machines | 2-way flying machine (`flying-machine`) | lever | column position | cargo |
| | Flying-machine split door (`split-door`) | lever or sculk latch | opening 2L tall | width, cargo, trigger |
| Doors | 2x2 piston door (`piston-door-2x2`) | lever | 2x2 passage | |
| | Flush 2x2 hidden door (`hidden-2x2`) | lever or sculk latch, reset | 2x2 passage | trigger |
| | Hidden plaque (`hidden-plaque`) | lever or sculk latch, reset | text bands | width, bands, trigger |
| Navigation | Ender pearl launcher (`pearl-launcher`) | button per bay | projectile impact and three notes | items |

The catalogue site lists the same entries with timing, footprint, part counts, notes, and a live bench.

## Using an entry

```js
const entry = Catalogue.entries.find(e => e.id === 'split-door');
const c = entry.build({ width: 8, cargo: 2, trigger: 'lever' });   // { world, box, io, ... }
const view = RSR.makeView(stageElement, c);
c.world.run(5); // settle the circuit before the first input
c.io.lever.on = true;
const clock = setInterval(() => {
  c.world.tick();
  view.draw(performance.now());
  if (c.world.t >= 100) clearInterval(clock);
}, 100);
```

In another page, load `dist/redstone.js` (one script tag). It defines `RS`, `Logic`, `Scenes`, the `build*` functions, `Catalogue` and `RSR`. In Node, `require('@erovelli/redstone')` returns the catalogue and `require('@erovelli/redstone/engine')` the engine.

Toggle a lever with `lever.on = !lever.on`. Use `world.press(button)` for a stone button, `world.stand(plate, occupied)` for a pressure plate and `world.vibrate(x, y, z)` for footsteps. Barrels expose `stacks` and a `fill` convenience property. On a launcher, call `c.release(c.items[index])` to time the button press. A new pearl comes from `c.restock(c.items[index])`.

The core catalogue exports the entries, categories and defaults. Project tests reside in `test/catalogue.js`. Applications that used `Catalogue.runTests` or `Catalogue.testsOf` from an earlier release should use the repository test runner for those checks.

## Add a mechanical component

1. Build a physical circuit in `src/contraptions/` using the engine's blocks. Expose the inputs and the condition that signals completion. Keep host-side navigation, sound and user content separate from block movement.
2. Register the build and its documented parameters, controls and monitors in `src/catalogue.js`. Share any Web Component factory through `src/machines.js`.
3. Add repeatable behavior checks to `test/catalogue.js` and a physical interaction with independent expected results in `validation/scenarios.js`. Add new block mappings and reference observations as needed. A missing scenario or an unknown block fails validation.
4. Mark the scenarios used for playback with `animation`. Record their poses and completion events in `compiler/record.js` and check them in `validation/playback.mjs`. Keep all imports from the engine inside the compiler or project code.
5. Implement the Web Component in `ui/`, register it in `ui/index.mjs` and list any new browser files in `compiler/build.js`. Add a preview to `pages/library.js` and exercise the element in `test/components.html` and `test/playback.html`.
6. Run `npm run validate:record` and review the reference diff. Then run the release checks below.

## What authenticity covers

The [validation harness](validation/README.md) runs every documented combination of build parameters, plus targeted tests of timings and failure cases. At every 50 ms game tick it compares block states, wire connections, signals, piston travel, inventory slots, and projectile position, velocity and survival. Mechanisms that cycle must return to their starting blocks.

One `world.tick()` spans two 50 ms game ticks. Use `world.gameTick()` to advance just one of them. The simulation includes stepped dust, repeater locks, torch burnout, comparator inventory reads, Java quasi-connectivity, piston block dropping, the 12-block push limit, moving observers, slime and honey adhesion, wool occlusion and bubble-column projectile motion.

The checks establish agreement for the tested builds, inputs and edition. Arbitrary constructions, all possible timings of simultaneous user actions, multiplayer behavior, world generation and general fluid flow are outside that scope. Rendering, sound synthesis, click timing, supplying a fresh pearl, routing and HTML accessibility are browser responsibilities.

## Release a version

The primary distribution channel is [npm](https://www.npmjs.com/package/@erovelli/redstone). GitHub Releases mirror the tested archive, browser scripts and checksums. Main builds deploy the docs to GitHub Pages.

1. Update the version in `package.json` and `package-lock.json` and merge into main. Run `npm run validate && npm run build && npm run test:package` for a local rehearsal. The installable archive is `release/redstone.tgz`.
2. Tag that commit with the matching stable version. Use the version from the manifest.

   ```sh
   version=$(node -p "require('./package.json').version")
   git tag -a "v$version" -m "Redstone $version"
   git push origin "v$version"
   ```

3. GitHub Actions checks the version, runs live Java Edition comparisons and browser tests and installs the archive in a clean consumer. The publish job verifies checksums and publishes that archive with provenance. A separate job creates the GitHub Release. If only that last job fails, rerun failed jobs so the published version stays untouched.

### Maintainer setup

npm must already have a public package under the maintainer's scope before it accepts a trusted publisher. For a brand-new package, use an authenticated npm account with 2FA to publish the verified archive once with `npm publish ./release/redstone.tgz --access public`. Do not tag that same version for automated publishing.

In npm package settings, configure GitHub Actions as a [trusted publisher](https://docs.npmjs.com/trusted-publishers/) for owner `erovelli`, repository `redstone`, workflow filename `ci.yml`, environment `npm`, with direct `npm publish` allowed. The equivalent command is:

```sh
npm trust github @erovelli/redstone --repo erovelli/redstone --file ci.yml --env npm --allow-publish
```

Complete a successful automated publish within two days of creating the trust configuration. Use the next unpublished version. No npm token is needed in GitHub secrets. Keep the GitHub environment name and workflow filename in sync with npm if either changes.

## License

Not yet chosen.
