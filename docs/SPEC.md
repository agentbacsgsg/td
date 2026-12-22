# Briarwatch · working specification

Briarwatch is a working title. Build a single-player browser tower defense game for friends. Source is public. Keep deployment private and use original placeholders until the owner supplies a roster and publishable art.

## First playable run

[Issue #1](https://github.com/agentbacsgsg/td/issues/1) covers these acceptance criteria.

1. Open on one pixel-art forest map. Show gold, lives, wave count, deployment price and a castle at the end of a fixed route.
2. Start with gold for two pistol defenders. Click or tap grass to deploy. Reject placements on the road, outside the board, too close to another archer or beyond budget. Invalid actions preserve gold. Preview range on hover.
3. Start the first wave manually. Later waves start automatically after five unpaused seconds. The start button skips the wait. Double speed affects combat only. Slimes follow the route. Defenders target enemies in range. Each kill pays gold once. Each escape costs a life once. Allow deployment during combat.
4. Support pause, resume, normal and double speed. Win after clearing wave five with lives left. Lose at zero lives. Stop combat on either result. Restart restores initial state.
5. Test combat and both outcomes in Vitest. Build for production and play both outcomes in a browser. Record results in the PR. Run checks locally to conserve GitHub Actions minutes.

## Squad milestone

Follow the [squad flow](SQUAD.md). Pick six distinct characters before combat. Each may be deployed repeatedly. Reopen the previous lineup in memory between runs. Seven placeholder defenders are available and one remains locked. Their names, art and stats are provisional. The offline build embeds code, fonts and artwork in one HTML file.

## Combat modifiers

Display one buff for the upcoming or active wave. The five waves apply armor (40% less physical damage), magic resistance (40% less magic damage), speed (+35%), health (+50%) and double quantity, in order. Buffs never stack. Show damage type, skill description, range and cooldown before deployment. The air commander starts locked. See [roster](../src/roster.ts) for provisional stats.

## Later scope

Follow the [game design](GAME_DESIGN.md) for upgrades, synergies and run-long boss bonuses. Roster, balance, reward pools and unlock rules remain open. Daily challenges are optional. Multiplayer, accounts, public hosting and leaderboards are outside the prototype.

## Collaboration

Check issues and open pull requests before editing. Coordinate via issue comments and PRs. External workers do not consume local slots. Distinguish proposals from approved decisions. Follow [repository guidelines](../AGENTS.md) and [architecture](ARCHITECTURE.md).
