# Architecture

The planned stack is TypeScript for game code, Phaser for browser rendering and input, Vite for development and builds, and Vitest for automated checks.

## Simulation and presentation

The simulation owns the run state and rules, including gold, placement, enemy movement, combat, wave progression, and results. It takes player actions and advances in fixed time steps. Phaser scenes translate player input into actions and render the resulting state. Simulation code can run in tests without a browser or Phaser.

Define characters as data with costs, stats, abilities, and upgrade options. Define paths and wave schedules as data too. Give the simulation a random seed when boss rewards are added so the same inputs can reproduce a run in tests.

## Repository layout

- `src/` contains simulation, game data, and Phaser presentation code.
- `tests/` contains Vitest files named `*.test.ts`.
- `public/assets/` contains static assets as needed.

## Verification

Use Vitest to cover valid and invalid placement, gold spending, path movement, combat, wave progression, win and loss conditions, and reset behavior. Add regression tests for bug fixes. Check rendered placement, combat feedback, result screens, and restart by playing in a browser. Document prerequisites and root-level commands with the first runnable component.
