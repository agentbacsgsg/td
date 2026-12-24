# TD

**Briarwatch** is a single-player pixel-art tower defense prototype. Choose six different defenders from seven available placeholders. Mix oil slicks, fire, timed charges and ranged attacks to keep slimes away from the castle across five waves.

![Choose a squad](docs/squads.png)

## Play locally

Use Node.js 22.12 or newer in the 22.x line and npm. Run `npm ci`, then `npm run dev`. Open the local URL printed by Vite. For a standalone Windows copy, run `npm run offline` and open the printed `private/Briarwatch-v<version>.html` file in a browser.

1. Open **Map** to preview Mosswood Pass, Amber Ravine and Frostmere. Choose six different defenders, then start a run.
2. Select a defender below the map or press 1–6. Tap open ground to deploy. A tap too close to a defender to build there selects it, and a touch just beside one asks for a second tap before buying. You can place multiple copies. Try Yusuf and Capri near bends.
3. Tap a deployed defender to see its range, next upgrade and price. Level 2 improves stats. Level 3 unlocks a special ability for that copy. Choose which enemy that copy attacks: first, last, strongest or weakest. New copies start on first, the enemy furthest along the route. Press E to cycle through deployed defenders from the keyboard. A greyed-out Upgrade says how much gold is missing. Tap **Sell**, then **Confirm**, to recover 70% of the gold spent on that copy. Escape or pausing cancels the sale. Tap **Done** to build again.
4. Start wave one. Phones work upright or sideways, and turning one keeps the run. Double speed affects combat only. Later waves start after five unpaused seconds unless you start them early.
5. Watch for runners, tanks, shielded enemies and healers. Each escape costs one life, or three for a boss. The bosses in waves 2 and 4 speed up at half health.
6. Defeat a boss and finish its wave to choose one of three rewards. The countdown waits for your choice. Open the reward summary below the lineup to review your picks.
7. Clear wave five with lives remaining to win. Restart or Play again returns to the picker with your previous squad and map selected. Gold, lives, defenders and bonuses reset.
8. Victory or defeat adds a run report at the bottom of the screen: run totals, then each deployed copy with damage, kills, damage per second, damage per gold and crowd control. Sold copies stay listed. Tap **See run report** to jump to it.
9. An unfinished run is handed to the browser to save about twice a second. Reopen the page to resume it or discard it. A resumed run is paused, and a pending reward choice opens again with the same offers. Finishing or restarting removes the save. If the browser blocks storage, the game says so and keeps running.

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
