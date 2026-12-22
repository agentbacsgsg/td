# TD

**Briarwatch** is a single-player pixel-art tower defense prototype. Deploy Rowan on the grass, defend Mosswood Pass against five waves of slimes, and spend gold from kills on more archers. The six-character squad system is planned for a later milestone.

![Briarwatch gameplay](docs/preview.png)

## Play locally

Use Node.js 22.12 or newer in the 22.x line and npm. From the repository root, run `npm ci`, then `npm run dev`. Open the local URL printed by Vite.

Place two archers near bends in the road, then choose **Start wave**. Hover to preview range. Click or tap to deploy before or during a wave. Each escaped slime costs one life. Clear the last wave with at least one life to win. Use the controls below the map to pause during combat, toggle double speed or restart.

## Local checks

- `npm test` runs the Vitest simulation suite.
- `npm run build` checks TypeScript and bundles the game into `dist/`.
- `npm run preview` serves the production build locally.

Keep GitHub Actions disabled. Include local results and browser checks in each pull request.

## Project guides

- [Working specification](docs/SPEC.md) lists acceptance criteria and collaboration boundaries.
- [Game design](docs/GAME_DESIGN.md) describes the core loop and squad choices.
- [Architecture](docs/ARCHITECTURE.md) covers the planned Phaser, TypeScript, Vite, and Vitest stack.
- [Roadmap](docs/ROADMAP.md) lays out playable milestones.
- [Contributor guidelines](AGENTS.md) explain the development workflow.
- [Security](SECURITY.md) covers public contributions and private reporting.

Track features in GitHub Issues. Use a feature branch and link the issue in your pull request. Include verification steps and screenshots for visual changes.
