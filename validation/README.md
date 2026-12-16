# Comparing Redstone with Java Edition

The repository checks the mechanics against a pinned [Java Edition 26.3](https://www.minecraft.net/en-us/article/minecraft-java-edition-26-3) game world. It records animations from the same engine pass. The embedded components play those recordings with no engine or validation code.

## Run the checks

Use Node 18 or newer and Python 3. Live comparisons also require a JDK with `javac` and `java` version 25 or newer. Set `JAVA_HOME` if necessary. Run commands from the repository root.

| Command | What it verifies |
| --- | --- |
| `npm run validate` | Local behavior tests, an independent game run for every scenario, playback comparisons and agreement with the reviewed checksums. This is the CI gate. |
| `npm test` | Local behavior tests, the same JavaScript scenarios and playback comparisons against the saved checksums. Works offline with Node alone. |
| `npm run validate:record` | Runs the live checks and replaces `validation/reference.json` only after all the comparisons pass. Review the diff with the circuit change. |

The live runner fetches the official server bundle listed in the [Minecraft version manifest](https://piston-meta.mojang.com/mc/game/version_manifest_v2.json). The URL and SHA-256 are pinned in [oracle.py](oracle.py). To use a cached copy, set `REDSTONE_SERVER_JAR` to its path. Both paths verify the archive before compiling anything.

```sh
REDSTONE_SERVER_JAR=/path/to/server-26.3.jar npm run validate
```

A missing JDK, failed download, wrong digest or failed GameTest run stops live validation. The browser dashboard shows the saved scenario counts separately from the JavaScript tests it can run locally.

## What gets compared

1. [scenarios.js](scenarios.js) enumerates every declared combination of catalogue parameters, including both comparator truth tables and every destination in each launcher size. [probes.js](probes.js) adds tests for broken circuits, timing, inventory limits and other boundary conditions. Every circuit has explicit expected outcomes. The catalogue and compiler share the five control factories in [machines.js](../src/machines.js).
2. [adapter.js](adapter.js) translates blocks and inputs into a structure. It rejects unknown blocks, scripted world overrides, queued actions and unaccounted entities. The library uses east, south, up for x, y, z. Java uses east, up, south. Diodes point along the output in the library and toward the input in the game state.
3. [Oracle.java](Oracle.java) loads the structures in a temporary GameTest world. Placement is atomic so assembly does not trigger observers. The game computes wire connections, checks that blocks can survive, notifies neighbours and settles the circuit. Inputs use native levers, buttons, a visitor on a pressure plate, step vibrations, inventory changes and thrown ender pearls. The game receives no expected outputs or scripted piston moves.
4. Every 50 ms of simulated time, [compare.js](compare.js) checks occupied cells and the swept spaces of moving mechanisms. It compares signals, wire connections, lamp and torch states, observer and piston directions, half and full piston strokes, inventory slots and sensor phases. Projectile positions must agree within `0.00001` blocks and velocities within `0.00001` blocks per game tick. Survival and impact timing must match exactly. Cyclic mechanisms must restore the original structure, including raw game block states.
5. [verify.js](verify.js) hashes the structure, inputs, checked outcomes and matched simulation traces per circuit. A stale digest, missing case, extra case or mismatch fails the run. Review changes to each affected entry. The digest is useful for offline regression tests. A fresh game run is required to validate changed mechanics.

The game runs in a disposable working directory with a new world. The runner removes scratch structures, temporary game files and observations after the run. The npm library excludes the validation harness, game files, saved results and browser test dashboard.

## From a verified circuit to a Web Component

The [compiler](../compiler/index.js) observes marked scenarios directly after each engine frame has passed comparison. The [recorder](../compiler/record.js) keeps the poses and readouts for the front and cutaway views. It removes unchanged frames, shares identical movement between columns and collects the required [pixel art](../src/textures.js). The recording contains no executable machine logic.

| Control | What playback preserves |
| --- | --- |
| Switch | Both edges, the dust levels and the lamp's four-game-tick delay on shutoff |
| Panel | Both strokes, three feed indicators, clearance and the final settling time |
| Carousel | Both trips between docks and the observer midpoint used to move the slides |
| Progress | All 256 ordered transitions, reduced to 16 distinct outputs only after confirming the delay and each frame |
| Navigation | A launch from each of six bays, including the waiting pearls, shutter, piston strokes, note positions, pitches, flight and impact |

[playback.mjs](playback.mjs) uses the actual [browser sampler](../ui/sample.mjs) on serialized clips. It checks the decoded poses, cues and readouts against a fresh engine pass every 50 ms. The [browser comparison](../test/playback.html) also compares the component canvases pixel by pixel with the live circuit renderer at manual steps in both views. These checks cover the supplied controls and measured input sequences. They do not establish correctness for arbitrary worlds or every possible timing of human input.

The `animations` section of [reference.json](reference.json) records SHA-256 digests of the source scenarios and the complete compiled data, including textures. Run `npm ci --ignore-scripts` for the build tools. Then `npm run build` can reproduce and check the recordings offline. A mismatch stops the build. Only `npm run validate:record` refreshes the digests after a successful live run.

[build.js](../compiler/build.js) bundles only the player, the five custom elements, styles and verified data. Its dependency check rejects unexpected files and external imports. [The package test](../test/package.js) installs the archive offline and bundles a consumer's `import '@erovelli/redstone/ui'` to check the boundary again. Developers can still opt into the simulation through the catalogue, `/engine` or the full `dist/redstone.js` script.

## Extending coverage

Add the physical build, parameter definitions and behavior tests first. Share any new Web Component factory in [machines.js](../src/machines.js). Add a scenario with an explicit input, expected game result, watched positions and a restoration check where appropriate. Include a failure case for a disconnected or obstructed machine. Extend the adapter and both observation formats for new block properties. Generate the reference using `npm run validate:record`, review the changes and run `npm run validate` again.

The host selects a clip, handles HTML, routing, audio and accessibility, and resets the launcher to its recorded starting state. The [component tests](../test/components.html) exercise those interfaces separately. The [standalone browser tests](../test/library.html) load the full script, check every registered tag and render each circuit in a plain document.
