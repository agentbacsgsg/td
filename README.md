# TD

**Briarwatch** is a single-player pixel-art tower defense prototype. Choose six different defenders from seven available placeholders. Mix oil slicks, fire, timed charges and ranged attacks to keep slimes away from the castle across five waves.

![Choose a squad](docs/squads.png)

## Play locally

Use Node.js 22.12 or newer in the 22.x line and npm. Run `npm ci`, then `npm run dev`. Open the local URL printed by Vite. For a standalone Windows copy, run `npm run offline` and open `private/Briarwatch-buffs.html` in a browser.

Pick six cards and start the run. Select a defender below the map or press 1–6. Click or tap grass to spend gold on a deployment. You can place multiple copies. Try Tess and Capri near bends, then start the first wave. Each later wave starts after five seconds unless paused. Start now skips the wait. Double speed affects combat only. Every escape costs a life. Kill slimes to fund more defenders. Use Restart or Play again to revisit your squad. The previous six stay selected until you reload or close the page.

![Defenders in combat](docs/preview.png)

## Local checks

- `npm test` runs the Vitest simulation suite.
- `npm run build` checks TypeScript and bundles the game into `dist/`.
- `npm run preview` serves the production build locally.

Keep GitHub Actions disabled. Include local results and browser checks in each pull request.

## Project guides

- [Working specification](docs/SPEC.md) lists acceptance criteria and collaboration boundaries.
- [Squad flow](docs/SQUAD.md) covers selection and input rules.
- [Game design](docs/GAME_DESIGN.md) describes the core loop and squad choices.
- [Architecture](docs/ARCHITECTURE.md) covers the planned Phaser, TypeScript, Vite, and Vitest stack.
- [Roadmap](docs/ROADMAP.md) lays out playable milestones.
- [Contributor guidelines](AGENTS.md) explain the development workflow.
- [Security](SECURITY.md) covers public contributions and private reporting.

Track features in GitHub Issues. Use a feature branch and link the issue in your pull request. Include verification steps and screenshots for visual changes.
