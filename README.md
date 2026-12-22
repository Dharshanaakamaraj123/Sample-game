# Mycellium Periscope

A 2D HTML5 Canvas subterranean exploration and puzzle-action game set in a bioluminescent underground fungal forest. Pilot a cute subterranean explorer, gather glowing spores, align rotating prism stalks to route light beams through interconnected hyphae pathways, and evade patrolling fungal sentries, toxic spore traps, and periodic EMP surges.

## Features

- **Cute Explorer Character**: Smooth acceleration/damping movement, idle breathing, directional tilt, and animated walking feet.
- **Layered Underground Fungal Forest**: Deep purple cavern lighting, twisted roots, giant glowing mushrooms, swaying bioluminescent plants, and drifting ambient spores.
- **Rotating Prism Stalks & Hyphae Network**: Rotate prism stalks via mouse click or keyboard to route bioluminescent light beams through interconnected fungal hyphae pathways.
- **Safe Corridor Detection**: Real-time visual feedback—green bioluminescent glow when the beam reaches the Root Node, red warning glow when misaligned.
- **Patrolling Sentries & Spore Traps**: Fungal sentries with detection zones that chase on sight, plus moving dormant spore dead-ends with timed `DORMANT` → `WARNING` → `ACTIVE` cycles.
- **Periodic EMP Pulses**: In deeper strata (Levels 4–5), periodic EMP surges temporarily lock the most recently used prism with a live countdown timer.
- **Responsive Canvas & 5-Level Progression**: Scales to any viewport with `devicePixelRatio` support, automatic level progression, game-over retry, and a final victory screen.

## Controls

| Input | Action |
| :--- | :--- |
| **WASD / Arrow Keys** | Move explorer |
| **Mouse Click** (on prism) | Rotate prism stalk 45° clockwise |
| **E / Q** | Rotate nearest prism stalk clockwise / counter-clockwise |
| **Space** | Trigger Periscope Sonar Pulse |
| **P / Esc** | Pause / Resume |

## The 5 Levels

1. **Stratum 1 — Topsoil Humus**: Beginner-friendly cavern with 4 spores, 1 slow patrolling sentry, and a 2-prism alignment puzzle.
2. **Stratum 2 — Mycorrhizal Web**: Deeper cavern with 6 spores, 5 faster sentries, a 4-prism multi-bounce puzzle, and a 3-pathway hyphae activation objective.
3. **Stratum 3 — Clay Aqueducts**: Structured fungal maze with dead-end pockets, moving dormant spore traps, 6 sentries, and a 5-prism puzzle.
4. **Stratum 4 — Basalt Fissures**: Dark electrical fungal cavern introducing periodic EMP warning & surge pulses that lock the last-used prism, 8 sentries, and a 6-prism puzzle.
5. **Stratum 5 — Abyssal Root Core**: Epic final stratum combining 10 spores, 10 fast sentries, 6 moving spore traps, EMP pulses, a 7-prism puzzle, and a 5-pathway hyphae objective.

## Installation & Running

No build tools or dependencies are required.

1. Clone or download this folder (`d:\Sample game`).
2. Open `index.html` directly in any modern web browser, **or** serve the folder with a local static server:
   ```bash
   npx serve .
   ```
3. Click **DIVE INTO SOIL** to begin.
