# Briarwatch · working specification

Briarwatch is a working title. Build a single-player browser tower defense game for friends. Source is public. Keep deployment private and use original placeholders until the owner supplies a roster and publishable art.

## First playable run

[Issue #1](https://github.com/agentbacsgsg/td/issues/1) covers these acceptance criteria.

1. Open on one pixel-art forest map. Show gold, lives, wave count, archer price and a castle at the end of a fixed route.
2. Start with gold for two archers. Click or tap grass to deploy. Reject placements on the road, outside the board, too close to another archer or beyond budget. Invalid actions preserve gold. Preview range on hover.
3. Start each of five waves manually. Slimes follow the route. Archers shoot enemies in range. Each kill pays gold once. Each escape costs a life once. Allow deployment during combat.
4. Support pause, resume, normal and double speed. Win after clearing wave five with lives left. Lose at zero lives. Stop combat on either result. Restart restores initial state.
5. Test combat and both outcomes in Vitest. Build for production and play both outcomes in a browser. Record results in the PR. Run checks locally to conserve GitHub Actions minutes.

## Squad milestone

Follow the [squad flow](SQUAD.md). Pick six distinct characters before combat. Each may be deployed repeatedly. Reopen the previous lineup in memory between runs. Seven placeholder defenders are available and one remains locked. Their names, art and stats are provisional. The offline build embeds code, fonts and artwork in one HTML file.

## Later scope

Follow the [game design](GAME_DESIGN.md) for upgrades, synergies and run-long boss bonuses. Roster, balance, reward pools and unlock rules remain open. Daily challenges are optional. Multiplayer, accounts, public hosting and leaderboards are outside the prototype.

## Collaboration

Check issues and open pull requests before editing. While #1 is open, reserve runtime, tests, toolchain and prototype screenshots for `feature/first-playable`. A separate contributor can draft squad selection flows in `docs/SQUAD.md` on a separate branch. Coordinate via issue comments and PRs. External workers do not consume local slots. Distinguish proposals from approved decisions. Follow [repository guidelines](../AGENTS.md) and [architecture](ARCHITECTURE.md).
